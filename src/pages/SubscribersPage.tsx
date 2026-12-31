import { useMemo, useRef, useState } from 'react';
import {
  Archive,
  CalendarPlus,
  Download,
  Edit3,
  Eye,
  PauseCircle,
  PlayCircle,
  Plus,
  Upload,
  Users,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  SlideOver,
  statusTone,
} from '../components/ui';
import { hasPermission } from '../domain/permissions';
import type { Subscription, SubscriptionTerm } from '../domain/types';
import { exportToCSV, parseSpreadsheetFile } from '../lib/exporters';
import { addDaysISO, formatDate, formatINR, todayISO } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

const TERMS: SubscriptionTerm[] = ['Monthly', 'Quarterly', 'Half-Yearly', 'Annual'];

export function SubscribersPage() {
  const {
    db,
    activeBranchId,
    activeRole,
    globalSearch,
    createSubscription,
    updateSubscription,
    togglePauseSubscription,
    renewSubscription,
    archiveSubscription,
    importSubscriptions,
    pushToast,
  } = useAppStore();

  const canCreate = hasPermission(activeRole, 'subscribers', 'create');
  const canEdit = hasPermission(activeRole, 'subscribers', 'edit');
  const canArchive = hasPermission(activeRole, 'subscribers', 'archive');

  const [tab, setTab] = useState<'all' | 'expiring' | 'paused'>('all');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [localSearch, setLocalSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [detail, setDetail] = useState<Subscription | null>(null);
  const [pauseTarget, setPauseTarget] = useState<Subscription | null>(null);
  const [pauseReason, setPauseReason] = useState('');
  const [renewTarget, setRenewTarget] = useState<Subscription | null>(null);
  const [renewDate, setRenewDate] = useState(addDaysISO(todayISO(), 90));
  const [renewTerm, setRenewTerm] = useState<SubscriptionTerm>('Quarterly');
  const [formError, setFormError] = useState('');

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importPreview, setImportPreview] = useState<Record<string, string>[]>([]);
  const [importResult, setImportResult] = useState<{ added: number; skipped: number; errors: string[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    branchId: activeBranchId === 'ALL' ? db.branches[0]?.id ?? 'br-chn' : activeBranchId,
    subscriberAlias: '',
    areaRouteLabel: '',
    agentId: db.agents[0]?.id ?? '',
    editionId: db.editions[0]?.id ?? '',
    term: 'Quarterly' as SubscriptionTerm,
    copiesPerDay: 1,
    startDate: todayISO(),
    endDate: addDaysISO(todayISO(), 90),
    ratePerMonth: 180,
    deliveryPaused: false,
    consentOptIn: true,
    whatsappOptIn: true,
    contactPlaceholder: '+91-90000-40999',
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = (localSearch || globalSearch).trim().toLowerCase();
    return db.subscriptions.filter((s) => {
      if (activeBranchId !== 'ALL' && s.branchId !== activeBranchId) return false;
      if (tab === 'expiring' && s.status !== 'Expiring Soon' && s.status !== 'Expired') return false;
      if (tab === 'paused' && !s.deliveryPaused) return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (q) {
        const hay = `${s.ref} ${s.subscriberAlias} ${s.areaRouteLabel} ${s.term} ${s.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.subscriptions, activeBranchId, tab, statusFilter, localSearch, globalSearch]);

  const openCreate = () => {
    const br = activeBranchId === 'ALL' ? db.branches[0]?.id ?? 'br-chn' : activeBranchId;
    setEditing(null);
    setFormError('');
    setForm({
      branchId: br,
      subscriberAlias: '',
      areaRouteLabel: '',
      agentId: db.agents.find((a) => a.branchId === br)?.id ?? db.agents[0]?.id ?? '',
      editionId: db.editions.find((e) => e.branchId === br)?.id ?? db.editions[0]?.id ?? '',
      term: 'Quarterly',
      copiesPerDay: 10,
      startDate: todayISO(),
      endDate: addDaysISO(todayISO(), 90),
      ratePerMonth: 180,
      deliveryPaused: false,
      consentOptIn: true,
      whatsappOptIn: true,
      contactPlaceholder: '+91-90000-40999',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEdit = (s: Subscription) => {
    setEditing(s);
    setFormError('');
    setForm({
      branchId: s.branchId,
      subscriberAlias: s.subscriberAlias,
      areaRouteLabel: s.areaRouteLabel,
      agentId: s.agentId,
      editionId: s.editionId,
      term: s.term,
      copiesPerDay: s.copiesPerDay,
      startDate: s.startDate,
      endDate: s.endDate,
      ratePerMonth: s.ratePerMonth,
      deliveryPaused: s.deliveryPaused,
      consentOptIn: s.consentOptIn,
      whatsappOptIn: s.whatsappOptIn,
      contactPlaceholder: s.contactPlaceholder,
      notes: s.notes ?? '',
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = editing ? updateSubscription(editing.id, form) : createSubscription(form);
    if (!res.ok) {
      setFormError(res.error ?? 'Failed to save subscription.');
      return;
    }
    setFormOpen(false);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseSpreadsheetFile(file);
      setImportPreview(parsed.rows);
      setImportResult(null);
      setImportModalOpen(true);
    } catch {
      pushToast({ title: 'Could not read file', description: 'Upload a valid CSV or XLSX file.', variant: 'error' });
    }
    e.target.value = '';
  };

  const confirmImport = () => {
    const defaultEdition = db.editions[0]?.id ?? 'ed-001';
    const defaultAgent = db.agents[0]?.id ?? 'ag-001';
    const defaultBranch = db.branches[0]?.id ?? 'br-chn';
    const mapped = importPreview.map((r) => ({
      branchId: db.branches.find((b) => b.code === r.BranchCode)?.id ?? defaultBranch,
      subscriberAlias: r.SubscriberAlias || r.Alias || '',
      areaRouteLabel: r.AreaRouteLabel || r.Area || 'Imported Route',
      agentId: db.agents.find((a) => a.ref === r.AgentRef)?.id ?? defaultAgent,
      editionId: db.editions.find((e) => e.ref === r.EditionRef)?.id ?? defaultEdition,
      term: (TERMS.includes(r.Term as SubscriptionTerm) ? r.Term : 'Monthly') as SubscriptionTerm,
      copiesPerDay: Number(r.CopiesPerDay || 1),
      startDate: r.StartDate || todayISO(),
      endDate: r.EndDate || addDaysISO(todayISO(), 30),
      ratePerMonth: Number(r.RatePerMonth || 180),
      deliveryPaused: false,
      consentOptIn: true,
      whatsappOptIn: false,
      contactPlaceholder: r.ContactPlaceholder || '+91-90000-00000',
    }));
    const result = importSubscriptions(mapped);
    setImportResult(result);
    pushToast({
      title: `Import finished: ${result.added} added`,
      description: result.skipped ? `${result.skipped} row(s) skipped.` : undefined,
      variant: result.added > 0 ? 'success' : 'warning',
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 02 · Subscriber Ledger"
        title="Subscribers & Plans"
        description="Manage recurring subscriber aliases, pause/resume delivery holds, renewals and consent preferences. No real street addresses stored."
        actions={
          <>
            <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFileChange} />
            {canCreate && (
              <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" />
                Import CSV
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                exportToCSV(
                  'leo-subscribers',
                  filtered.map((s) => ({
                    Ref: s.ref,
                    SubscriberAlias: s.subscriberAlias,
                    AreaRouteLabel: s.areaRouteLabel,
                    Edition: db.editions.find((e) => e.id === s.editionId)?.ref ?? s.editionId,
                    Agent: db.agents.find((a) => a.id === s.agentId)?.ref ?? s.agentId,
                    Term: s.term,
                    CopiesPerDay: s.copiesPerDay,
                    StartDate: s.startDate,
                    EndDate: s.endDate,
                    RatePerMonth: s.ratePerMonth,
                    Paused: s.deliveryPaused ? 'Yes' : 'No',
                    Status: s.status,
                  }))
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
            {canCreate && (
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" />
                New Subscription
              </Button>
            )}
          </>
        }
      />

      {/* Tabs + Filters */}
      <Card className="p-3 flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1 bg-[var(--bg-subtle)] p-0.5 rounded-md border border-[var(--border-hairline)]">
          {(
            [
              ['all', 'All Plans'],
              ['expiring', 'Renewal Queue'],
              ['paused', 'Paused Holds'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                tab === key ? 'bg-ink-700 text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <Input
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
          placeholder="Search alias, ref, area..."
          className="max-w-xs py-1.5 text-xs"
        />
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-auto py-1.5 text-xs"
        >
          <option value="ALL">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Expiring Soon">Expiring Soon</option>
          <option value="Paused">Paused</option>
          <option value="Expired">Expired</option>
          <option value="Archived">Archived</option>
        </Select>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No subscriptions found"
            description="No subscriber plans match your current view or filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] text-left text-[var(--text-secondary)]">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Ref</th>
                  <th className="px-3 py-2.5 font-semibold">Subscriber Alias</th>
                  <th className="px-3 py-2.5 font-semibold">Area / Route Label</th>
                  <th className="px-3 py-2.5 font-semibold">Edition</th>
                  <th className="px-3 py-2.5 font-semibold">Term</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Copies/Day</th>
                  <th className="px-3 py-2.5 font-semibold">Start → End</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filtered.map((s) => {
                  const ed = db.editions.find((e) => e.id === s.editionId);
                  return (
                    <tr key={s.id} className="hover:bg-[var(--bg-subtle)]/35">
                      <td className="px-3 py-2.5 font-bold tabular-nums">{s.ref}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-[var(--text-primary)]">{s.subscriberAlias}</div>
                        <div className="text-[10px] text-[var(--text-muted)]">
                          {s.whatsappOptIn ? 'WA opt-in (demo)' : 'Opted out'}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-[var(--text-secondary)]">{s.areaRouteLabel}</td>
                      <td className="px-3 py-2.5">{ed?.title ?? '—'}</td>
                      <td className="px-3 py-2.5">{s.term}</td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums">{s.copiesPerDay}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[var(--text-secondary)]">
                        {formatDate(s.startDate)} → {formatDate(s.endDate)}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone={statusTone(s.status)}>{s.status}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-0.5">
                        <Button variant="ghost" size="sm" onClick={() => setDetail(s)} title="View details">
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {canEdit && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                if (s.deliveryPaused) {
                                  togglePauseSubscription(s.id, 'Resumed from table');
                                } else {
                                  setPauseReason('');
                                  setPauseTarget(s);
                                }
                              }}
                              title={s.deliveryPaused ? 'Resume delivery' : 'Pause delivery'}
                            >
                              {s.deliveryPaused ? (
                                <PlayCircle className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <PauseCircle className="h-3.5 w-3.5 text-amber-600" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setRenewTarget(s);
                                setRenewTerm(s.term);
                                setRenewDate(addDaysISO(s.endDate, 90));
                              }}
                              title="Renew subscription"
                            >
                              <CalendarPlus className="h-3.5 w-3.5 text-ink-600" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => openEdit(s)} title="Edit">
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                        {canArchive && (
                          <Button variant="ghost" size="sm" onClick={() => archiveSubscription(s.id)} title="Archive/Restore">
                            <Archive className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Subscription ${editing.ref}` : 'Create Subscriber Plan'}
        subtitle="Uses fictional aliases & route labels only — no real street addresses."
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSubmit}>{editing ? 'Save Changes' : 'Create Plan'}</Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {formError && (
            <div className="sm:col-span-2 p-2.5 rounded-md bg-press-50 border border-press-200 text-xs text-press-700 font-medium">
              {formError}
            </div>
          )}
          <Field label="Subscriber Alias" required>
            <Input value={form.subscriberAlias} onChange={(e) => setForm({ ...form, subscriberAlias: e.target.value })} placeholder="e.g. Mylapore Reading Room" />
          </Field>
          <Field label="Area / Route Label" required>
            <Input value={form.areaRouteLabel} onChange={(e) => setForm({ ...form, areaRouteLabel: e.target.value })} placeholder="e.g. Mylapore East · Block B" />
          </Field>
          <Field label="Depot / Branch" required>
            <Select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
              {db.branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.city}</option>)}
            </Select>
          </Field>
          <Field label="Assigned Route Agent" required>
            <Select value={form.agentId} onChange={(e) => setForm({ ...form, agentId: e.target.value })}>
              {db.agents.filter((a) => a.status !== 'Archived').map((a) => (
                <option key={a.id} value={a.id}>{a.ref} — {a.agentAlias}</option>
              ))}
            </Select>
          </Field>
          <Field label="Edition" required>
            <Select value={form.editionId} onChange={(e) => setForm({ ...form, editionId: e.target.value })}>
              {db.editions.filter((ed) => ed.status !== 'Archived').map((ed) => (
                <option key={ed.id} value={ed.id}>{ed.ref} — {ed.title} ({ed.editionName})</option>
              ))}
            </Select>
          </Field>
          <Field label="Subscription Term" required>
            <Select value={form.term} onChange={(e) => setForm({ ...form, term: e.target.value as SubscriptionTerm })}>
              {TERMS.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </Field>
          <Field label="Copies / Day" required>
            <Input type="number" min={1} value={form.copiesPerDay} onChange={(e) => setForm({ ...form, copiesPerDay: Number(e.target.value) })} />
          </Field>
          <Field label="Monthly Rate (INR)" required>
            <Input type="number" min={1} value={form.ratePerMonth} onChange={(e) => setForm({ ...form, ratePerMonth: Number(e.target.value) })} />
          </Field>
          <Field label="Start Date" required>
            <Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          </Field>
          <Field label="End Date" required>
            <Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
          </Field>
          <Field label="Placeholder Contact" className="sm:col-span-2">
            <Input value={form.contactPlaceholder} onChange={(e) => setForm({ ...form, contactPlaceholder: e.target.value })} />
          </Field>
          <div className="sm:col-span-2 flex flex-wrap gap-5 pt-1">
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input type="checkbox" checked={form.consentOptIn} onChange={(e) => setForm({ ...form, consentOptIn: e.target.checked })} />
              Member communication consent recorded
            </label>
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input type="checkbox" checked={form.whatsappOptIn} onChange={(e) => setForm({ ...form, whatsappOptIn: e.target.checked })} />
              WhatsApp notification demo opt-in
            </label>
          </div>
        </form>
      </Modal>

      {/* Pause Modal */}
      <Modal
        open={Boolean(pauseTarget)}
        onClose={() => setPauseTarget(null)}
        title={`Pause Delivery — ${pauseTarget?.ref}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPauseTarget(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (pauseTarget) {
                  togglePauseSubscription(pauseTarget.id, pauseReason || 'Temporary hold');
                  setPauseTarget(null);
                }
              }}
            >
              Confirm Pause
            </Button>
          </>
        }
      >
        <Field label="Reason for Pause">
          <Input value={pauseReason} onChange={(e) => setPauseReason(e.target.value)} placeholder="e.g. Travel / holiday closure" />
        </Field>
      </Modal>

      {/* Renew Modal */}
      <Modal
        open={Boolean(renewTarget)}
        onClose={() => setRenewTarget(null)}
        title={`Renew Subscription — ${renewTarget?.ref}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRenewTarget(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (renewTarget) {
                  renewSubscription(renewTarget.id, renewDate, renewTerm);
                  setRenewTarget(null);
                }
              }}
            >
              Confirm Renewal
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="New Term">
            <Select value={renewTerm} onChange={(e) => setRenewTerm(e.target.value as SubscriptionTerm)}>
              {TERMS.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </Field>
          <Field label="New End Date">
            <Input type="date" value={renewDate} onChange={(e) => setRenewDate(e.target.value)} />
          </Field>
        </div>
      </Modal>

      {/* Import Preview Modal */}
      <Modal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Import Subscriptions Preview"
        subtitle="Expected columns: SubscriberAlias, AreaRouteLabel, EditionRef, AgentRef, Term, CopiesPerDay, StartDate, EndDate, RatePerMonth"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setImportModalOpen(false)}>Close</Button>
            {!importResult && (
              <Button variant="primary" onClick={confirmImport}>
                Import {importPreview.length} Row(s)
              </Button>
            )}
          </>
        }
      >
        {importResult ? (
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold">
              Imported {importResult.added} subscription(s). Skipped {importResult.skipped}.
            </div>
            {importResult.errors.length > 0 && (
              <ul className="list-disc pl-5 text-press-700 space-y-1">
                {importResult.errors.map((err, i) => <li key={i}>{err}</li>)}
              </ul>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto max-h-64">
            <table className="w-full text-xs">
              <thead className="bg-[var(--bg-subtle)]">
                <tr>
                  {Object.keys(importPreview[0] ?? {}).slice(0, 6).map((h) => (
                    <th key={h} className="px-2 py-1.5 text-left font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {importPreview.slice(0, 10).map((r, i) => (
                  <tr key={i}>
                    {Object.keys(importPreview[0] ?? {}).slice(0, 6).map((h) => (
                      <td key={h} className="px-2 py-1.5">{r[h]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Detail SlideOver */}
      <SlideOver
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.subscriberAlias ?? ''}
        subtitle={detail ? `${detail.ref} · ${detail.areaRouteLabel}` : ''}
      >
        {detail && (
          <>
            <div className="flex flex-wrap gap-2">
              <Badge tone={statusTone(detail.status)}>{detail.status}</Badge>
              <Badge tone="ink">{detail.copiesPerDay} copies/day</Badge>
              <Badge tone="neutral">{formatINR(detail.ratePerMonth)} / mo</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <Card className="p-3">
                <div className="text-[10px] text-[var(--text-muted)] uppercase">Edition</div>
                <div className="font-semibold mt-0.5">{db.editions.find((e) => e.id === detail.editionId)?.title ?? '—'}</div>
              </Card>
              <Card className="p-3">
                <div className="text-[10px] text-[var(--text-muted)] uppercase">Route Agent</div>
                <div className="font-semibold mt-0.5">{db.agents.find((a) => a.id === detail.agentId)?.agentAlias ?? '—'}</div>
              </Card>
              <Card className="p-3">
                <div className="text-[10px] text-[var(--text-muted)] uppercase">Period</div>
                <div className="font-semibold mt-0.5">{formatDate(detail.startDate)} → {formatDate(detail.endDate)}</div>
              </Card>
              <Card className="p-3">
                <div className="text-[10px] text-[var(--text-muted)] uppercase">Consent</div>
                <div className="font-semibold mt-0.5">
                  {detail.consentOptIn ? 'Opted in' : 'Opted out'} · WA: {detail.whatsappOptIn ? 'Yes' : 'No'}
                </div>
              </Card>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Pause History ({detail.pauseHistory.length})
              </h3>
              {detail.pauseHistory.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No delivery pauses logged.</p>
              ) : (
                <div className="space-y-2">
                  {detail.pauseHistory.map((p) => (
                    <div key={p.id} className="text-xs p-2.5 rounded border border-[var(--border-hairline)]">
                      <div className="font-semibold">{p.reason}</div>
                      <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                        {formatDate(p.fromDate)} → {formatDate(p.toDate)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </SlideOver>
    </div>
  );
}
