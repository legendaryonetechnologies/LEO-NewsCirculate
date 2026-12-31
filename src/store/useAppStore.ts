import { create } from 'zustand';
import { appRepository } from '../data/repository';
import {
  computeAllocationStatus,
  computeDeliveryVariance,
  computeInvoiceTotals,
  computeSubscriberDemand,
  computeSubscriptionStatus,
  derivePaymentStatus,
} from '../domain/calculations';
import type {
  Agent,
  AppNotification,
  AppSettings,
  AuditLogEntry,
  BillingRecord,
  Branch,
  CommunicationDraft,
  CopyAllocation,
  DeliveryReturnRecord,
  DeliveryReviewStatus,
  DemoRoleId,
  Edition,
  InvoiceLineItem,
  ModuleKey,
  PaymentMethod,
  PaymentReceipt,
  PersistedDatabase,
  Subscription,
  ToastItem,
} from '../domain/types';
import { nextRef, todayISO, uid } from '../lib/utils';

const UI_PREF_KEY = 'leo_newscirculate_ui_v1';

interface UIPrefs {
  activeRole: DemoRoleId;
  activeBranchId: string; // 'ALL' or branch.id
  sidebarCollapsed: boolean;
}

function loadUIPrefs(): UIPrefs {
  try {
    const raw = window.localStorage.getItem(UI_PREF_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        activeRole: p.activeRole || 'super_admin',
        activeBranchId: p.activeBranchId || 'ALL',
        sidebarCollapsed: Boolean(p.sidebarCollapsed),
      };
    }
  } catch {
    // ignore
  }
  return {
    activeRole: 'super_admin',
    activeBranchId: 'ALL',
    sidebarCollapsed: false,
  };
}

function saveUIPrefs(prefs: UIPrefs) {
  try {
    window.localStorage.setItem(UI_PREF_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

function applyTheme(theme: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface AppState {
  db: PersistedDatabase;
  activeRole: DemoRoleId;
  activeBranchId: string;
  sidebarCollapsed: boolean;
  globalSearch: string;
  toasts: ToastItem[];

  // UI & session actions
  setActiveRole: (role: DemoRoleId) => void;
  setActiveBranchId: (branchId: string) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setGlobalSearch: (q: string) => void;
  toggleTheme: () => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Branch & Settings
  updateSettings: (patch: Partial<AppSettings>) => void;
  addBranch: (branch: Omit<Branch, 'id'>) => ActionResult<Branch>;
  updateBranch: (id: string, patch: Partial<Branch>) => ActionResult;

  // 01. Editions
  createEdition: (input: Omit<Edition, 'id' | 'ref' | 'createdAt' | 'updatedAt'>) => ActionResult<Edition>;
  updateEdition: (id: string, patch: Partial<Edition>) => ActionResult;
  duplicateEdition: (id: string) => ActionResult<Edition>;
  toggleArchiveEdition: (id: string) => ActionResult;

  // 02. Subscribers
  createSubscription: (
    input: Omit<Subscription, 'id' | 'ref' | 'pauseHistory' | 'status' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<Subscription>;
  updateSubscription: (id: string, patch: Partial<Subscription>) => ActionResult;
  togglePauseSubscription: (id: string, reason: string, fromDate?: string, toDate?: string) => ActionResult;
  renewSubscription: (id: string, newEndDate: string, newTerm?: Subscription['term']) => ActionResult;
  archiveSubscription: (id: string) => ActionResult;
  importSubscriptions: (
    rows: Array<Omit<Subscription, 'id' | 'ref' | 'pauseHistory' | 'status' | 'createdAt' | 'updatedAt'>>
  ) => { added: number; skipped: number; errors: string[] };

  // 03. Agents
  createAgent: (input: Omit<Agent, 'id' | 'ref' | 'createdAt' | 'updatedAt'>) => ActionResult<Agent>;
  updateAgent: (id: string, patch: Partial<Agent>) => ActionResult;
  archiveAgent: (id: string) => ActionResult;

  // 04. Allocations
  generateDailyDemand: (issueDate: string, branchId?: string) => { created: number; updated: number };
  createAllocation: (
    input: Omit<CopyAllocation, 'id' | 'ref' | 'shortageCount' | 'status' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<CopyAllocation>;
  updateAllocation: (id: string, patch: Partial<CopyAllocation>) => ActionResult;
  recordPickup: (id: string, pickupCount: number) => ActionResult;
  cancelAllocation: (id: string, reason: string) => ActionResult;

  // 05. Deliveries & Returns
  createDeliveryRecord: (input: {
    allocationId: string;
    deliveredCount: number;
    returnedUnsoldCount: number;
    damagedLostCount: number;
    recordedDate: string;
    exceptions: string;
  }) => ActionResult<DeliveryReturnRecord>;
  updateDeliveryRecord: (id: string, patch: Partial<DeliveryReturnRecord>) => ActionResult;
  reviewDeliveryRecord: (id: string, status: DeliveryReviewStatus, notes: string) => ActionResult;

  // 06. Billing & Settlement
  createBillingRecord: (input: {
    branchId: string;
    partyType: BillingRecord['partyType'];
    partyId: string;
    issueOrPeriod: string;
    dueDate: string;
    lineItems: Omit<InvoiceLineItem, 'id' | 'amount'>[];
    discountAmount: number;
    commissionAmount: number;
    taxLabel: string;
    taxRate: number;
    notes?: string;
    postImmediately?: boolean;
  }) => ActionResult<BillingRecord>;
  postBillingRecord: (id: string) => ActionResult;
  recordPayment: (id: string, amount: number, method: PaymentMethod, date: string, note?: string) => ActionResult;
  voidBillingRecord: (id: string, reason: string) => ActionResult;

  // Communications (Demo)
  createCommunicationDraft: (
    input: Omit<CommunicationDraft, 'id' | 'ref' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<CommunicationDraft>;
  updateCommunicationDraft: (id: string, patch: Partial<CommunicationDraft>) => ActionResult;

  // Backup / Restore / Reset
  exportBackupJson: () => string;
  restoreBackupJson: (rawJson: string) => ActionResult;
  resetDemoData: () => void;
}

const initialDb = appRepository.load();
const initialPrefs = loadUIPrefs();
applyTheme(initialDb.settings.theme);

function withAudit(
  db: PersistedDatabase,
  actorRole: DemoRoleId,
  branchId: string,
  module: ModuleKey,
  action: string,
  entityRef: string,
  summary: string
): AuditLogEntry[] {
  const entry: AuditLogEntry = {
    id: uid('aud'),
    timestamp: new Date().toISOString(),
    actorRole,
    branchId,
    module,
    action,
    entityRef,
    summary,
  };
  return [entry, ...db.auditLogs].slice(0, 250);
}

function addNotification(
  db: PersistedDatabase,
  branchId: string,
  severity: AppNotification['severity'],
  title: string,
  message: string,
  targetRoute: string
): AppNotification[] {
  const n: AppNotification = {
    id: uid('ntf'),
    createdAt: new Date().toISOString(),
    branchId,
    severity,
    title,
    message,
    targetRoute,
    read: false,
  };
  return [n, ...db.notifications].slice(0, 60);
}

export const useAppStore = create<AppState>((set, get) => {
  const commitDb = (nextDb: PersistedDatabase) => {
    appRepository.save(nextDb);
    set({ db: nextDb });
  };

  return {
    db: initialDb,
    activeRole: initialPrefs.activeRole,
    activeBranchId: initialPrefs.activeBranchId,
    sidebarCollapsed: initialPrefs.sidebarCollapsed,
    globalSearch: '',
    toasts: [],

    setActiveRole: (activeRole) => {
      const prefs = { ...loadUIPrefs(), activeRole };
      saveUIPrefs(prefs);
      set({ activeRole });
      get().pushToast({
        title: `Switched demo role`,
        description: `Viewing as ${activeRole.replace(/_/g, ' ')} (demo role — not secure auth).`,
        variant: 'info',
      });
    },

    setActiveBranchId: (activeBranchId) => {
      const prefs = { ...loadUIPrefs(), activeBranchId };
      saveUIPrefs(prefs);
      set({ activeBranchId });
    },

    setSidebarCollapsed: (sidebarCollapsed) => {
      const prefs = { ...loadUIPrefs(), sidebarCollapsed };
      saveUIPrefs(prefs);
      set({ sidebarCollapsed });
    },

    setGlobalSearch: (globalSearch) => set({ globalSearch }),

    toggleTheme: () => {
      const { db } = get();
      const nextTheme = db.settings.theme === 'dark' ? 'light' : 'dark';
      applyTheme(nextTheme);
      commitDb({
        ...db,
        settings: { ...db.settings, theme: nextTheme },
      });
    },

    pushToast: (toast) => {
      const id = uid('tst');
      set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
      window.setTimeout(() => {
        get().dismissToast(id);
      }, 4200);
    },

    dismissToast: (id) => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    },

    markNotificationRead: (id) => {
      const { db } = get();
      commitDb({
        ...db,
        notifications: db.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      });
    },

    markAllNotificationsRead: () => {
      const { db } = get();
      commitDb({
        ...db,
        notifications: db.notifications.map((n) => ({ ...n, read: true })),
      });
    },

    updateSettings: (patch) => {
      const { db, activeRole, activeBranchId } = get();
      const merged = { ...db.settings, ...patch };
      if (patch.theme) applyTheme(patch.theme);
      commitDb({
        ...db,
        settings: merged,
        auditLogs: withAudit(
          db,
          activeRole,
          activeBranchId === 'ALL' ? db.branches[0]?.id ?? 'br-chn' : activeBranchId,
          'settings',
          'UPDATE',
          'SETTINGS',
          `Updated configuration (${Object.keys(patch).join(', ')}).`
        ),
      });
      get().pushToast({ title: 'Settings saved locally', variant: 'success' });
    },

    addBranch: (input) => {
      const { db, activeRole } = get();
      if (!input.code.trim() || !input.name.trim()) {
        return { ok: false, error: 'Branch code and name are required.' };
      }
      if (db.branches.some((b) => b.code.toLowerCase() === input.code.trim().toLowerCase())) {
        return { ok: false, error: 'Branch code already exists.' };
      }
      const created: Branch = { ...input, id: uid('br') };
      commitDb({
        ...db,
        branches: [...db.branches, created],
        auditLogs: withAudit(db, activeRole, created.id, 'settings', 'CREATE', created.code, `Added depot ${created.name}.`),
      });
      get().pushToast({ title: `Depot ${created.name} added`, variant: 'success' });
      return { ok: true, data: created };
    },

    updateBranch: (id, patch) => {
      const { db, activeRole } = get();
      commitDb({
        ...db,
        branches: db.branches.map((b) => (b.id === id ? { ...b, ...patch } : b)),
        auditLogs: withAudit(db, activeRole, id, 'settings', 'UPDATE', id, 'Updated depot configuration.'),
      });
      get().pushToast({ title: 'Depot updated', variant: 'success' });
      return { ok: true };
    },

    // 01. Editions
    createEdition: (input) => {
      const { db, activeRole } = get();
      if (!input.title.trim() || !input.editionName.trim() || !input.issueDate) {
        return { ok: false, error: 'Title, edition name and issue date are required.' };
      }
      if (input.coverPrice <= 0 || input.printRunCapacity < 0) {
        return { ok: false, error: 'Cover price must be > 0 and print run capacity cannot be negative.' };
      }
      const now = new Date().toISOString();
      const ref = nextRef(db.settings.editionPrefix, db.editions.map((e) => e.ref));
      const created: Edition = {
        ...input,
        id: uid('ed'),
        ref,
        createdAt: now,
        updatedAt: now,
      };
      commitDb({
        ...db,
        editions: [created, ...db.editions],
        auditLogs: withAudit(
          db,
          activeRole,
          created.branchId,
          'editions',
          'CREATE',
          created.ref,
          `Created edition "${created.title} — ${created.editionName}" for ${created.issueDate}.`
        ),
      });
      get().pushToast({ title: `Edition ${created.ref} created`, variant: 'success' });
      return { ok: true, data: created };
    },

    updateEdition: (id, patch) => {
      const { db, activeRole } = get();
      const existing = db.editions.find((e) => e.id === id);
      if (!existing) return { ok: false, error: 'Edition not found.' };
      const now = new Date().toISOString();
      commitDb({
        ...db,
        editions: db.editions.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: now } : e)),
        auditLogs: withAudit(db, activeRole, existing.branchId, 'editions', 'UPDATE', existing.ref, `Updated edition ${existing.title}.`),
      });
      get().pushToast({ title: `Edition ${existing.ref} updated`, variant: 'success' });
      return { ok: true };
    },

    duplicateEdition: (id) => {
      const { db, activeRole } = get();
      const src = db.editions.find((e) => e.id === id);
      if (!src) return { ok: false, error: 'Source edition not found.' };
      const now = new Date().toISOString();
      const ref = nextRef(db.settings.editionPrefix, db.editions.map((e) => e.ref));
      const copy: Edition = {
        ...src,
        id: uid('ed'),
        ref,
        editionName: `${src.editionName} (Copy)`,
        status: 'Scheduled',
        createdAt: now,
        updatedAt: now,
      };
      commitDb({
        ...db,
        editions: [copy, ...db.editions],
        auditLogs: withAudit(db, activeRole, copy.branchId, 'editions', 'DUPLICATE', copy.ref, `Duplicated from ${src.ref}.`),
      });
      get().pushToast({ title: `Duplicated as ${copy.ref}`, variant: 'success' });
      return { ok: true, data: copy };
    },

    toggleArchiveEdition: (id) => {
      const { db, activeRole } = get();
      const existing = db.editions.find((e) => e.id === id);
      if (!existing) return { ok: false, error: 'Edition not found.' };
      const isArchiving = existing.status !== 'Archived';
      const now = new Date().toISOString();
      commitDb({
        ...db,
        editions: db.editions.map((e) =>
          e.id === id
            ? { ...e, status: isArchiving ? 'Archived' : 'Active', active: !isArchiving, updatedAt: now }
            : e
        ),
        auditLogs: withAudit(
          db,
          activeRole,
          existing.branchId,
          'editions',
          isArchiving ? 'ARCHIVE' : 'RESTORE',
          existing.ref,
          `${isArchiving ? 'Archived' : 'Restored'} edition ${existing.title}.`
        ),
      });
      get().pushToast({
        title: isArchiving ? `${existing.ref} archived` : `${existing.ref} restored`,
        variant: 'info',
      });
      return { ok: true };
    },

    // 02. Subscribers
    createSubscription: (input) => {
      const { db, activeRole } = get();
      if (!input.subscriberAlias.trim()) return { ok: false, error: 'Subscriber alias is required.' };
      if (input.copiesPerDay <= 0) return { ok: false, error: 'Copies/day must be at least 1.' };
      if (input.endDate < input.startDate) return { ok: false, error: 'End date cannot precede start date.' };
      if (input.ratePerMonth <= 0) return { ok: false, error: 'Monthly rate must be positive.' };

      const now = new Date().toISOString();
      const ref = nextRef(db.settings.subscriberPrefix, db.subscriptions.map((s) => s.ref));
      const status = computeSubscriptionStatus(
        { status: 'Active', deliveryPaused: input.deliveryPaused, endDate: input.endDate },
        todayISO(),
        db.settings.expiryWarningDays
      );
      const created: Subscription = {
        ...input,
        id: uid('sub'),
        ref,
        pauseHistory: [],
        status,
        createdAt: now,
        updatedAt: now,
      };
      commitDb({
        ...db,
        subscriptions: [created, ...db.subscriptions],
        auditLogs: withAudit(
          db,
          activeRole,
          created.branchId,
          'subscribers',
          'CREATE',
          created.ref,
          `Created subscription for "${created.subscriberAlias}" (${created.copiesPerDay} copies/day).`
        ),
      });
      get().pushToast({ title: `Subscription ${created.ref} created`, variant: 'success' });
      return { ok: true, data: created };
    },

    updateSubscription: (id, patch) => {
      const { db, activeRole } = get();
      const existing = db.subscriptions.find((s) => s.id === id);
      if (!existing) return { ok: false, error: 'Subscription not found.' };
      const merged = { ...existing, ...patch };
      if (merged.endDate < merged.startDate) {
        return { ok: false, error: 'End date cannot precede start date.' };
      }
      const nextStatus = computeSubscriptionStatus(
        { status: merged.status, deliveryPaused: merged.deliveryPaused, endDate: merged.endDate },
        todayISO(),
        db.settings.expiryWarningDays
      );
      const now = new Date().toISOString();
      commitDb({
        ...db,
        subscriptions: db.subscriptions.map((s) =>
          s.id === id ? { ...merged, status: patch.status ?? nextStatus, updatedAt: now } : s
        ),
        auditLogs: withAudit(db, activeRole, existing.branchId, 'subscribers', 'UPDATE', existing.ref, `Updated subscription ${existing.subscriberAlias}.`),
      });
      get().pushToast({ title: `Subscription ${existing.ref} updated`, variant: 'success' });
      return { ok: true };
    },

    togglePauseSubscription: (id, reason, fromDate, toDate) => {
      const { db, activeRole } = get();
      const existing = db.subscriptions.find((s) => s.id === id);
      if (!existing) return { ok: false, error: 'Subscription not found.' };
      const pausing = !existing.deliveryPaused;
      const now = new Date().toISOString();
      const nextHistory = pausing
        ? [
            {
              id: uid('ps'),
              fromDate: fromDate || todayISO(),
              toDate: toDate || todayISO(),
              reason: reason.trim() || 'Temporary delivery pause',
              createdAt: now,
            },
            ...existing.pauseHistory,
          ]
        : existing.pauseHistory;
      const nextStatus = computeSubscriptionStatus(
        { status: existing.status, deliveryPaused: pausing, endDate: existing.endDate },
        todayISO(),
        db.settings.expiryWarningDays
      );
      commitDb({
        ...db,
        subscriptions: db.subscriptions.map((s) =>
          s.id === id
            ? { ...s, deliveryPaused: pausing, pauseHistory: nextHistory, status: nextStatus, updatedAt: now }
            : s
        ),
        auditLogs: withAudit(
          db,
          activeRole,
          existing.branchId,
          'subscribers',
          pausing ? 'PAUSE' : 'RESUME',
          existing.ref,
          `${pausing ? 'Paused' : 'Resumed'} delivery for ${existing.subscriberAlias}.`
        ),
      });
      get().pushToast({
        title: pausing ? `${existing.ref} delivery paused` : `${existing.ref} delivery resumed`,
        variant: 'info',
      });
      return { ok: true };
    },

    renewSubscription: (id, newEndDate, newTerm) => {
      const { db, activeRole } = get();
      const existing = db.subscriptions.find((s) => s.id === id);
      if (!existing) return { ok: false, error: 'Subscription not found.' };
      if (newEndDate < existing.startDate) return { ok: false, error: 'Renewal end date must be after start date.' };
      const now = new Date().toISOString();
      const nextStatus = computeSubscriptionStatus(
        { status: 'Active', deliveryPaused: false, endDate: newEndDate },
        todayISO(),
        db.settings.expiryWarningDays
      );
      commitDb({
        ...db,
        subscriptions: db.subscriptions.map((s) =>
          s.id === id
            ? {
                ...s,
                endDate: newEndDate,
                term: newTerm ?? s.term,
                deliveryPaused: false,
                status: nextStatus,
                updatedAt: now,
              }
            : s
        ),
        auditLogs: withAudit(
          db,
          activeRole,
          existing.branchId,
          'subscribers',
          'RENEW',
          existing.ref,
          `Renewed subscription through ${newEndDate}.`
        ),
      });
      get().pushToast({ title: `${existing.ref} renewed through ${newEndDate}`, variant: 'success' });
      return { ok: true };
    },

    archiveSubscription: (id) => {
      const { db, activeRole } = get();
      const existing = db.subscriptions.find((s) => s.id === id);
      if (!existing) return { ok: false, error: 'Subscription not found.' };
      const isArchiving = existing.status !== 'Archived';
      const now = new Date().toISOString();
      const nextStatus = isArchiving
        ? 'Archived'
        : computeSubscriptionStatus(
            { status: 'Active', deliveryPaused: existing.deliveryPaused, endDate: existing.endDate },
            todayISO(),
            db.settings.expiryWarningDays
          );
      commitDb({
        ...db,
        subscriptions: db.subscriptions.map((s) =>
          s.id === id ? { ...s, status: nextStatus, updatedAt: now } : s
        ),
        auditLogs: withAudit(db, activeRole, existing.branchId, 'subscribers', isArchiving ? 'ARCHIVE' : 'RESTORE', existing.ref, `${isArchiving ? 'Archived' : 'Restored'} ${existing.subscriberAlias}.`),
      });
      get().pushToast({ title: `${existing.ref} ${isArchiving ? 'archived' : 'restored'}`, variant: 'info' });
      return { ok: true };
    },

    importSubscriptions: (rows) => {
      const { db, activeRole } = get();
      const errors: string[] = [];
      let added = 0;
      let skipped = 0;
      const now = new Date().toISOString();
      const createdList: Subscription[] = [];
      const currentRefs = db.subscriptions.map((s) => s.ref);

      rows.forEach((row, idx) => {
        if (!row.subscriberAlias?.trim()) {
          errors.push(`Row ${idx + 1}: Missing subscriber alias.`);
          skipped++;
          return;
        }
        if (!db.editions.some((e) => e.id === row.editionId)) {
          errors.push(`Row ${idx + 1}: Invalid edition reference.`);
          skipped++;
          return;
        }
        if (!db.agents.some((a) => a.id === row.agentId)) {
          errors.push(`Row ${idx + 1}: Invalid agent reference.`);
          skipped++;
          return;
        }
        if (row.copiesPerDay <= 0) {
          errors.push(`Row ${idx + 1}: Copies/day must be > 0.`);
          skipped++;
          return;
        }
        const duplicate = [...db.subscriptions, ...createdList].some(
          (s) =>
            s.subscriberAlias.toLowerCase() === row.subscriberAlias.trim().toLowerCase() &&
            s.editionId === row.editionId &&
            s.status !== 'Archived'
        );
        if (duplicate) {
          errors.push(`Row ${idx + 1}: Duplicate active alias for same edition.`);
          skipped++;
          return;
        }
        const ref = nextRef(db.settings.subscriberPrefix, [...currentRefs, ...createdList.map((c) => c.ref)]);
        createdList.push({
          ...row,
          id: uid('sub'),
          ref,
          pauseHistory: [],
          status: computeSubscriptionStatus(
            { status: 'Active', deliveryPaused: row.deliveryPaused, endDate: row.endDate },
            todayISO(),
            db.settings.expiryWarningDays
          ),
          createdAt: now,
          updatedAt: now,
        });
        added++;
      });

      if (createdList.length > 0) {
        commitDb({
          ...db,
          subscriptions: [...createdList, ...db.subscriptions],
          auditLogs: withAudit(
            db,
            activeRole,
            db.branches[0]?.id ?? 'br-chn',
            'subscribers',
            'IMPORT',
            'CSV',
            `Imported ${added} subscriptions (${skipped} skipped).`
          ),
        });
      }
      return { added, skipped, errors };
    },

    // 03. Agents
    createAgent: (input) => {
      const { db, activeRole } = get();
      if (!input.agentAlias.trim() || !input.area.trim()) {
        return { ok: false, error: 'Agent alias and area are required.' };
      }
      if (input.capacity <= 0) return { ok: false, error: 'Capacity must be greater than 0.' };
      const now = new Date().toISOString();
      const ref = nextRef(db.settings.agentPrefix, db.agents.map((a) => a.ref));
      const created: Agent = { ...input, id: uid('ag'), ref, createdAt: now, updatedAt: now };
      commitDb({
        ...db,
        agents: [created, ...db.agents],
        auditLogs: withAudit(db, activeRole, created.branchId, 'agents', 'CREATE', created.ref, `Registered route agent ${created.agentAlias}.`),
      });
      get().pushToast({ title: `Agent ${created.ref} registered`, variant: 'success' });
      return { ok: true, data: created };
    },

    updateAgent: (id, patch) => {
      const { db, activeRole } = get();
      const existing = db.agents.find((a) => a.id === id);
      if (!existing) return { ok: false, error: 'Agent not found.' };
      const now = new Date().toISOString();
      commitDb({
        ...db,
        agents: db.agents.map((a) => (a.id === id ? { ...a, ...patch, updatedAt: now } : a)),
        auditLogs: withAudit(db, activeRole, existing.branchId, 'agents', 'UPDATE', existing.ref, `Updated agent ${existing.agentAlias}.`),
      });
      get().pushToast({ title: `Agent ${existing.ref} updated`, variant: 'success' });
      return { ok: true };
    },

    archiveAgent: (id) => {
      const { db, activeRole } = get();
      const existing = db.agents.find((a) => a.id === id);
      if (!existing) return { ok: false, error: 'Agent not found.' };
      const isArchiving = existing.status !== 'Archived';
      const now = new Date().toISOString();
      commitDb({
        ...db,
        agents: db.agents.map((a) =>
          a.id === id ? { ...a, status: isArchiving ? 'Archived' : 'Active', updatedAt: now } : a
        ),
        auditLogs: withAudit(db, activeRole, existing.branchId, 'agents', isArchiving ? 'ARCHIVE' : 'RESTORE', existing.ref, `${isArchiving ? 'Archived' : 'Restored'} ${existing.agentAlias}.`),
      });
      get().pushToast({ title: `${existing.ref} ${isArchiving ? 'archived' : 'restored'}`, variant: 'info' });
      return { ok: true };
    },

    // 04. Allocations
    generateDailyDemand: (issueDate, branchId) => {
      const { db, activeRole } = get();
      const now = new Date().toISOString();
      const scopeBranches = branchId && branchId !== 'ALL' ? [branchId] : db.branches.map((b) => b.id);
      const activeSubs = db.subscriptions.filter(
        (s) =>
          scopeBranches.includes(s.branchId) &&
          !s.deliveryPaused &&
          s.status !== 'Archived' &&
          s.status !== 'Cancelled' &&
          s.status !== 'Expired' &&
          s.startDate <= issueDate &&
          s.endDate >= issueDate
      );

      // Unique (editionId, agentId) pairs with demand
      const pairs = new Map<string, { editionId: string; agentId: string; branchId: string }>();
      for (const s of activeSubs) {
        pairs.set(`${s.editionId}__${s.agentId}`, {
          editionId: s.editionId,
          agentId: s.agentId,
          branchId: s.branchId,
        });
      }

      let created = 0;
      let updated = 0;
      const nextAllocs = [...db.allocations];

      for (const p of pairs.values()) {
        const subDemand = computeSubscriberDemand(db.subscriptions, p.editionId, p.agentId, issueDate);
        const existingIdx = nextAllocs.findIndex(
          (a) =>
            a.editionId === p.editionId &&
            a.agentId === p.agentId &&
            a.issueDate === issueDate &&
            a.status !== 'Cancelled'
        );
        if (existingIdx >= 0) {
          const ex = nextAllocs[existingIdx];
          const totalDemand = subDemand + ex.bulkCounterDemand;
          const { status, shortageCount } = computeAllocationStatus(
            totalDemand,
            ex.allocatedCopies,
            ex.pickupCount,
            ex.status
          );
          nextAllocs[existingIdx] = {
            ...ex,
            subscriberDemand: subDemand,
            shortageCount,
            status,
            updatedAt: now,
          };
          updated++;
        } else {
          const ref = nextRef(db.settings.allocationPrefix, nextAllocs.map((a) => a.ref));
          const { status, shortageCount } = computeAllocationStatus(subDemand, subDemand, 0);
          nextAllocs.unshift({
            id: uid('al'),
            ref,
            branchId: p.branchId,
            issueDate,
            editionId: p.editionId,
            agentId: p.agentId,
            subscriberDemand: subDemand,
            bulkCounterDemand: 0,
            allocatedCopies: subDemand,
            pickupCount: 0,
            shortageCount,
            status,
            notes: 'Auto-generated from active subscriptions.',
            createdAt: now,
            updatedAt: now,
          });
          created++;
        }
      }

      commitDb({
        ...db,
        allocations: nextAllocs,
        auditLogs: withAudit(
          db,
          activeRole,
          branchId && branchId !== 'ALL' ? branchId : db.branches[0]?.id ?? 'br-chn',
          'allocations',
          'GENERATE_DEMAND',
          issueDate,
          `Generated daily demand for ${issueDate}: ${created} created, ${updated} refreshed.`
        ),
      });
      get().pushToast({
        title: `Demand refreshed for ${issueDate}`,
        description: `${created} new allocation(s), ${updated} updated from active subscriptions.`,
        variant: 'success',
      });
      return { created, updated };
    },

    createAllocation: (input) => {
      const { db, activeRole } = get();
      if (input.allocatedCopies < 0 || input.bulkCounterDemand < 0 || input.subscriberDemand < 0) {
        return { ok: false, error: 'Copy counts cannot be negative.' };
      }
      const duplicate = db.allocations.some(
        (a) =>
          a.editionId === input.editionId &&
          a.agentId === input.agentId &&
          a.issueDate === input.issueDate &&
          a.status !== 'Cancelled'
      );
      if (duplicate) {
        return { ok: false, error: 'An active allocation already exists for this edition, agent and issue date.' };
      }
      const totalDemand = input.subscriberDemand + input.bulkCounterDemand;
      const { status, shortageCount } = computeAllocationStatus(totalDemand, input.allocatedCopies, input.pickupCount);
      const now = new Date().toISOString();
      const ref = nextRef(db.settings.allocationPrefix, db.allocations.map((a) => a.ref));
      const created: CopyAllocation = {
        ...input,
        id: uid('al'),
        ref,
        shortageCount,
        status,
        createdAt: now,
        updatedAt: now,
      };
      const nextNotifications =
        shortageCount > 0
          ? addNotification(
              db,
              created.branchId,
              'warning',
              `Shortage on ${created.ref}`,
              `${shortageCount} copies short for ${created.issueDate}.`,
              '/allocations'
            )
          : db.notifications;

      commitDb({
        ...db,
        allocations: [created, ...db.allocations],
        notifications: nextNotifications,
        auditLogs: withAudit(db, activeRole, created.branchId, 'allocations', 'CREATE', created.ref, `Allocated ${created.allocatedCopies} copies (demand ${totalDemand}).`),
      });
      get().pushToast({
        title: `Allocation ${created.ref} saved`,
        description: shortageCount > 0 ? `${shortageCount} copy shortage flagged.` : undefined,
        variant: shortageCount > 0 ? 'warning' : 'success',
      });
      return { ok: true, data: created };
    },

    updateAllocation: (id, patch) => {
      const { db, activeRole } = get();
      const existing = db.allocations.find((a) => a.id === id);
      if (!existing) return { ok: false, error: 'Allocation not found.' };
      const merged = { ...existing, ...patch };
      if (merged.allocatedCopies < 0 || merged.bulkCounterDemand < 0 || merged.pickupCount < 0) {
        return { ok: false, error: 'Copy counts cannot be negative.' };
      }
      const totalDemand = merged.subscriberDemand + merged.bulkCounterDemand;
      const { status, shortageCount } = computeAllocationStatus(
        totalDemand,
        merged.allocatedCopies,
        merged.pickupCount,
        patch.status ?? merged.status
      );
      const now = new Date().toISOString();
      commitDb({
        ...db,
        allocations: db.allocations.map((a) =>
          a.id === id ? { ...merged, shortageCount, status, updatedAt: now } : a
        ),
        auditLogs: withAudit(db, activeRole, existing.branchId, 'allocations', 'UPDATE', existing.ref, `Updated allocation (${merged.allocatedCopies} copies, shortage ${shortageCount}).`),
      });
      get().pushToast({ title: `Allocation ${existing.ref} updated`, variant: 'success' });
      return { ok: true };
    },

    recordPickup: (id, pickupCount) => {
      const { db } = get();
      const existing = db.allocations.find((a) => a.id === id);
      if (!existing) return { ok: false, error: 'Allocation not found.' };
      if (pickupCount < 0) return { ok: false, error: 'Pickup count cannot be negative.' };
      return get().updateAllocation(id, { pickupCount, status: pickupCount >= existing.allocatedCopies ? 'Picked Up' : existing.status });
    },

    cancelAllocation: (id, reason) => {
      const { db, activeRole } = get();
      const existing = db.allocations.find((a) => a.id === id);
      if (!existing) return { ok: false, error: 'Allocation not found.' };
      const now = new Date().toISOString();
      commitDb({
        ...db,
        allocations: db.allocations.map((a) =>
          a.id === id ? { ...a, status: 'Cancelled', notes: reason || a.notes, updatedAt: now } : a
        ),
        auditLogs: withAudit(db, activeRole, existing.branchId, 'allocations', 'CANCEL', existing.ref, `Cancelled allocation: ${reason || 'No reason provided'}.`),
      });
      get().pushToast({ title: `${existing.ref} cancelled`, variant: 'info' });
      return { ok: true };
    },

    // 05. Deliveries & Returns
    createDeliveryRecord: (input) => {
      const { db, activeRole } = get();
      const alloc = db.allocations.find((a) => a.id === input.allocationId);
      if (!alloc) return { ok: false, error: 'Linked allocation not found.' };
      if (
        input.deliveredCount < 0 ||
        input.returnedUnsoldCount < 0 ||
        input.damagedLostCount < 0
      ) {
        return { ok: false, error: 'Counts cannot be negative.' };
      }
      const existingForAlloc = db.deliveries.some((d) => d.allocationId === input.allocationId);
      if (existingForAlloc) {
        return { ok: false, error: `A delivery record already exists for allocation ${alloc.ref}.` };
      }
      const varianceCount = computeDeliveryVariance(
        alloc.allocatedCopies,
        input.deliveredCount,
        input.returnedUnsoldCount,
        input.damagedLostCount
      );
      const now = new Date().toISOString();
      const ref = nextRef(db.settings.deliveryPrefix, db.deliveries.map((d) => d.ref));
      const reviewStatus: DeliveryReviewStatus = varianceCount !== 0 ? 'Flagged' : 'Pending Review';
      const created: DeliveryReturnRecord = {
        id: uid('dlv'),
        ref,
        branchId: alloc.branchId,
        allocationId: alloc.id,
        issueDate: alloc.issueDate,
        editionId: alloc.editionId,
        agentId: alloc.agentId,
        allocatedSnapshot: alloc.allocatedCopies,
        deliveredCount: input.deliveredCount,
        returnedUnsoldCount: input.returnedUnsoldCount,
        damagedLostCount: input.damagedLostCount,
        varianceCount,
        recordedDate: input.recordedDate,
        exceptions: input.exceptions,
        reviewStatus,
        createdAt: now,
        updatedAt: now,
      };

      const nextNotifications =
        varianceCount !== 0
          ? addNotification(
              db,
              alloc.branchId,
              'danger',
              `Variance Flagged: ${created.ref}`,
              `${Math.abs(varianceCount)} copy variance detected on ${alloc.ref}.`,
              '/deliveries'
            )
          : db.notifications;

      commitDb({
        ...db,
        deliveries: [created, ...db.deliveries],
        allocations: db.allocations.map((a) =>
          a.id === alloc.id ? { ...a, status: 'Reconciled', updatedAt: now } : a
        ),
        notifications: nextNotifications,
        auditLogs: withAudit(
          db,
          activeRole,
          alloc.branchId,
          'deliveries',
          'CREATE',
          created.ref,
          `Recorded delivery for ${alloc.ref}: ${created.deliveredCount} delivered, ${created.returnedUnsoldCount} returned, variance ${varianceCount}.`
        ),
      });
      get().pushToast({
        title: `Delivery record ${created.ref} saved`,
        description: varianceCount !== 0 ? `Variance of ${varianceCount} flagged for audit.` : 'Counts reconcile cleanly.',
        variant: varianceCount !== 0 ? 'warning' : 'success',
      });
      return { ok: true, data: created };
    },

    updateDeliveryRecord: (id, patch) => {
      const { db, activeRole } = get();
      const existing = db.deliveries.find((d) => d.id === id);
      if (!existing) return { ok: false, error: 'Delivery record not found.' };
      const merged = { ...existing, ...patch };
      const varianceCount = computeDeliveryVariance(
        merged.allocatedSnapshot,
        merged.deliveredCount,
        merged.returnedUnsoldCount,
        merged.damagedLostCount
      );
      const now = new Date().toISOString();
      commitDb({
        ...db,
        deliveries: db.deliveries.map((d) =>
          d.id === id ? { ...merged, varianceCount, updatedAt: now } : d
        ),
        auditLogs: withAudit(db, activeRole, existing.branchId, 'deliveries', 'UPDATE', existing.ref, `Updated counts (variance ${varianceCount}).`),
      });
      get().pushToast({ title: `${existing.ref} updated`, variant: 'success' });
      return { ok: true };
    },

    reviewDeliveryRecord: (id, status, notes) => {
      const { db, activeRole } = get();
      const existing = db.deliveries.find((d) => d.id === id);
      if (!existing) return { ok: false, error: 'Delivery record not found.' };
      const now = new Date().toISOString();
      commitDb({
        ...db,
        deliveries: db.deliveries.map((d) =>
          d.id === id
            ? {
                ...d,
                reviewStatus: status,
                reviewedBy: activeRole.replace(/_/g, ' '),
                reviewedAt: now,
                reviewNotes: notes,
                updatedAt: now,
              }
            : d
        ),
        auditLogs: withAudit(db, activeRole, existing.branchId, 'deliveries', 'REVIEW', existing.ref, `Set review status to ${status}.`),
      });
      get().pushToast({ title: `${existing.ref} marked ${status}`, variant: status === 'Approved' ? 'success' : 'info' });
      return { ok: true };
    },

    // 06. Billing & Settlement
    createBillingRecord: (input) => {
      const { db, activeRole } = get();
      if (!input.partyId) return { ok: false, error: 'Please select a subscriber or agent.' };
      if (!input.lineItems.length) return { ok: false, error: 'At least one line item is required.' };
      const party =
        input.partyType === 'Agent'
          ? db.agents.find((a) => a.id === input.partyId)?.agentAlias
          : db.subscriptions.find((s) => s.id === input.partyId)?.subscriberAlias;
      if (!party) return { ok: false, error: 'Linked party not found.' };

      const lineItems: InvoiceLineItem[] = input.lineItems.map((li) => ({
        ...li,
        id: uid('li'),
        amount: Math.round((li.quantity * li.rate + Number.EPSILON) * 100) / 100,
      }));
      const totals = computeInvoiceTotals(
        lineItems,
        input.discountAmount,
        input.commissionAmount,
        input.taxRate,
        0
      );
      const now = new Date().toISOString();
      const ref = nextRef(db.settings.invoicePrefix, db.billings.map((b) => b.ref));
      const baseStatus = input.postImmediately ? 'Posted' : 'Draft';
      const paymentStatus = derivePaymentStatus(totals.netPayable, 0, input.dueDate, todayISO(), baseStatus);
      const created: BillingRecord = {
        id: uid('inv'),
        ref,
        branchId: input.branchId,
        partyType: input.partyType,
        partyId: input.partyId,
        partyAlias: party,
        issueOrPeriod: input.issueOrPeriod,
        dueDate: input.dueDate,
        lineItems,
        grossCharge: totals.grossCharge,
        discountAmount: totals.discountAmount,
        commissionAmount: totals.commissionAmount,
        taxableAmount: totals.taxableAmount,
        taxLabel: input.taxLabel,
        taxRate: input.taxRate,
        taxAmount: totals.taxAmount,
        netPayable: totals.netPayable,
        receipts: [],
        paidAmount: 0,
        balanceAmount: totals.balanceAmount,
        paymentStatus,
        notes: input.notes,
        createdAt: now,
        updatedAt: now,
      };

      commitDb({
        ...db,
        billings: [created, ...db.billings],
        auditLogs: withAudit(db, activeRole, created.branchId, 'billing', 'CREATE', created.ref, `Created ${created.partyType} invoice for ${created.partyAlias} (₹${created.netPayable}).`),
      });
      get().pushToast({ title: `Invoice ${created.ref} created`, variant: 'success' });
      return { ok: true, data: created };
    },

    postBillingRecord: (id) => {
      const { db, activeRole } = get();
      const existing = db.billings.find((b) => b.id === id);
      if (!existing) return { ok: false, error: 'Invoice not found.' };
      const now = new Date().toISOString();
      const nextStatus = derivePaymentStatus(existing.netPayable, existing.paidAmount, existing.dueDate, todayISO(), 'Posted');
      commitDb({
        ...db,
        billings: db.billings.map((b) => (b.id === id ? { ...b, paymentStatus: nextStatus, updatedAt: now } : b)),
        auditLogs: withAudit(db, activeRole, existing.branchId, 'billing', 'POST', existing.ref, `Posted invoice ${existing.ref}.`),
      });
      get().pushToast({ title: `${existing.ref} posted`, variant: 'success' });
      return { ok: true };
    },

    recordPayment: (id, amount, method, date, note) => {
      const { db, activeRole } = get();
      const existing = db.billings.find((b) => b.id === id);
      if (!existing) return { ok: false, error: 'Invoice not found.' };
      if (existing.paymentStatus === 'Voided') return { ok: false, error: 'Cannot record payment on a voided invoice.' };
      if (amount <= 0) return { ok: false, error: 'Payment amount must be greater than 0.' };
      if (amount > existing.balanceAmount + 0.01) {
        return { ok: false, error: `Amount exceeds outstanding balance of ₹${existing.balanceAmount}.` };
      }

      const allRcptRefs = db.billings.flatMap((b) => b.receipts.map((r) => r.ref));
      const rcpt: PaymentReceipt = {
        id: uid('rc'),
        ref: nextRef('RCP', allRcptRefs),
        amount,
        date,
        method,
        note,
      };
      const receipts = [...existing.receipts, rcpt];
      const paidAmount = Math.round((receipts.reduce((s, r) => s + r.amount, 0) + Number.EPSILON) * 100) / 100;
      const totals = computeInvoiceTotals(
        existing.lineItems,
        existing.discountAmount,
        existing.commissionAmount,
        existing.taxRate,
        paidAmount
      );
      const nextStatus = derivePaymentStatus(totals.netPayable, totals.paidAmount, existing.dueDate, todayISO(), 'Posted');
      const now = new Date().toISOString();

      commitDb({
        ...db,
        billings: db.billings.map((b) =>
          b.id === id
            ? {
                ...b,
                receipts,
                paidAmount: totals.paidAmount,
                balanceAmount: totals.balanceAmount,
                paymentStatus: nextStatus,
                updatedAt: now,
              }
            : b
        ),
        auditLogs: withAudit(db, activeRole, existing.branchId, 'billing', 'PAYMENT', existing.ref, `Recorded demo receipt ${rcpt.ref} of ₹${amount} (${method}).`),
      });
      get().pushToast({ title: `Receipt ${rcpt.ref} recorded`, description: `Status: ${nextStatus}`, variant: 'success' });
      return { ok: true };
    },

    voidBillingRecord: (id, reason) => {
      const { db, activeRole } = get();
      const existing = db.billings.find((b) => b.id === id);
      if (!existing) return { ok: false, error: 'Invoice not found.' };
      const now = new Date().toISOString();
      commitDb({
        ...db,
        billings: db.billings.map((b) =>
          b.id === id
            ? { ...b, paymentStatus: 'Voided', voidReason: reason || 'Reversed by admin', balanceAmount: 0, updatedAt: now }
            : b
        ),
        auditLogs: withAudit(db, activeRole, existing.branchId, 'billing', 'VOID', existing.ref, `Voided invoice: ${reason || 'Reversed'}.`),
      });
      get().pushToast({ title: `${existing.ref} voided`, variant: 'info' });
      return { ok: true };
    },

    // Communications
    createCommunicationDraft: (input) => {
      const { db, activeRole } = get();
      const now = new Date().toISOString();
      const ref = nextRef('MSG', db.communications.map((c) => c.ref));
      const created: CommunicationDraft = { ...input, id: uid('com'), ref, createdAt: now, updatedAt: now };
      commitDb({
        ...db,
        communications: [created, ...db.communications],
        auditLogs: withAudit(db, activeRole, created.branchId, 'communications', 'CREATE', created.ref, `Created ${created.channel} draft for ${created.recipientAlias}.`),
      });
      get().pushToast({ title: `Draft ${created.ref} saved locally`, variant: 'success' });
      return { ok: true, data: created };
    },

    updateCommunicationDraft: (id, patch) => {
      const { db } = get();
      const now = new Date().toISOString();
      commitDb({
        ...db,
        communications: db.communications.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: now } : c)),
      });
      return { ok: true };
    },

    // Backup / Restore / Reset
    exportBackupJson: () => {
      return JSON.stringify(get().db, null, 2);
    },

    restoreBackupJson: (rawJson) => {
      const validation = appRepository.validateBackup(rawJson);
      if (!validation.ok || !validation.data) {
        return {
          ok: false,
          error: validation.errors.join(' '),
        };
      }
      applyTheme(validation.data.settings.theme);
      commitDb(validation.data);
      get().pushToast({ title: 'Backup restored successfully', variant: 'success' });
      return { ok: true };
    },

    resetDemoData: () => {
      const fresh = appRepository.reset();
      applyTheme(fresh.settings.theme);
      set({ db: fresh, activeBranchId: 'ALL', globalSearch: '' });
      get().pushToast({ title: 'Demo data reset to initial fixtures', variant: 'info' });
    },
  };
});
