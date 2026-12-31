export type DemoRoleId =
  | 'super_admin'
  | 'business_admin'
  | 'circulation_manager'
  | 'subscription_clerk'
  | 'area_coordinator'
  | 'delivery_agent'
  | 'accounts'
  | 'employee';

export type ModuleKey =
  | 'dashboard'
  | 'editions'
  | 'subscribers'
  | 'agents'
  | 'allocations'
  | 'deliveries'
  | 'billing'
  | 'reports'
  | 'communications'
  | 'assistant'
  | 'settings';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'approve'
  | 'review'
  | 'archive'
  | 'export'
  | 'configure';

export type DayCode = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export type PublicationSchedule = 'Daily' | 'Weekday' | 'Weekend' | 'Sunday Special' | 'Weekly';

export type LanguageOption = 'English' | 'Tamil' | 'Telugu' | 'Hindi' | 'Bilingual (EN/TA)';

export type EditionStatus = 'Active' | 'Scheduled' | 'Closed' | 'Archived';

export type SubscriptionTerm = 'Monthly' | 'Quarterly' | 'Half-Yearly' | 'Annual';

export type SubscriptionStatus = 'Active' | 'Paused' | 'Expiring Soon' | 'Expired' | 'Cancelled' | 'Archived';

export type AgentStatus = 'Active' | 'On Leave' | 'Suspended' | 'Archived';

export type AllocationStatus =
  | 'Draft'
  | 'Allocated'
  | 'Shortage'
  | 'Picked Up'
  | 'Reconciled'
  | 'Cancelled';

export type DeliveryReviewStatus = 'Pending Review' | 'Approved' | 'Flagged' | 'Reopened';

export type BillingPartyType = 'Subscriber' | 'Agent';

export type PaymentStatus = 'Draft' | 'Posted' | 'Partially Paid' | 'Paid' | 'Overdue' | 'Voided';

export type PaymentMethod = 'Cash (Demo)' | 'UPI (Demo)' | 'Bank Transfer (Demo)' | 'Cheque (Demo)';

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  zoneLabel: string;
  dispatchCutoff: string; // HH:MM
  active: boolean;
}

export interface Edition {
  id: string;
  ref: string;
  branchId: string;
  title: string; // fictional publication title
  editionName: string; // e.g., Morning Metro, Coastal Late
  issueDate: string; // YYYY-MM-DD
  language: LanguageOption;
  coverPrice: number; // INR per copy
  schedule: PublicationSchedule;
  printRunCapacity: number; // total available copies for this issue
  active: boolean;
  status: EditionStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionPauseRecord {
  id: string;
  fromDate: string;
  toDate: string;
  reason: string;
  createdAt: string;
}

export interface Subscription {
  id: string;
  ref: string;
  branchId: string;
  subscriberAlias: string; // no real addresses or PII
  areaRouteLabel: string;
  agentId: string;
  editionId: string;
  term: SubscriptionTerm;
  copiesPerDay: number;
  startDate: string;
  endDate: string;
  ratePerMonth: number; // INR monthly base rate (snapshot)
  deliveryPaused: boolean;
  pauseHistory: SubscriptionPauseRecord[];
  status: SubscriptionStatus;
  consentOptIn: boolean;
  whatsappOptIn: boolean;
  contactPlaceholder: string; // fictional e.g. +91-90000-00101
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Agent {
  id: string;
  ref: string;
  branchId: string;
  agentAlias: string;
  area: string;
  assignedStops: string[]; // site/drop labels, no live GPS
  deliveryDays: DayCode[];
  capacity: number; // max copies per issue
  commissionType: 'Percentage' | 'Per Copy';
  commissionValue: number; // e.g. 18 (%) or 1.25 (INR/copy)
  status: AgentStatus;
  contactPlaceholder: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CopyAllocation {
  id: string;
  ref: string;
  branchId: string;
  issueDate: string;
  editionId: string;
  agentId: string;
  subscriberDemand: number; // derived from active non-paused subscriptions
  bulkCounterDemand: number; // stands, offices, hotels
  allocatedCopies: number; // approved allocated count (may be < total demand if shortage)
  pickupCount: number; // actual copies picked up at depot
  shortageCount: number; // max(0, subscriberDemand + bulkCounterDemand - allocatedCopies)
  status: AllocationStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryReturnRecord {
  id: string;
  ref: string;
  branchId: string;
  allocationId: string;
  issueDate: string;
  editionId: string;
  agentId: string;
  allocatedSnapshot: number; // snapshot at record time
  deliveredCount: number;
  returnedUnsoldCount: number;
  damagedLostCount: number;
  varianceCount: number; // allocatedSnapshot - (delivered + returned + damaged)
  recordedDate: string;
  exceptions: string; // e.g., Rain delay, Late drop, Short bundle
  reviewStatus: DeliveryReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number; // quantity * rate
}

export interface PaymentReceipt {
  id: string;
  ref: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  note?: string;
}

export interface BillingRecord {
  id: string;
  ref: string;
  branchId: string;
  partyType: BillingPartyType;
  partyId: string; // subscriberId or agentId
  partyAlias: string;
  issueOrPeriod: string; // e.g., "Dec 2026" or "2026-12-31"
  dueDate: string;
  lineItems: InvoiceLineItem[];
  grossCharge: number; // sum of lineItems
  discountAmount: number;
  commissionAmount: number; // configured agent commission deduction (for Agent statements)
  taxableAmount: number;
  taxLabel: string; // editable GST-style demo label e.g. "GST (Demo) 0% / Exempt Print" or "GST 5% (Demo)"
  taxRate: number; // percentage
  taxAmount: number;
  netPayable: number; // taxable + tax (for agent: gross - commission - discount + tax)
  receipts: PaymentReceipt[];
  paidAmount: number;
  balanceAmount: number;
  paymentStatus: PaymentStatus;
  notes?: string;
  voidReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorRole: DemoRoleId;
  branchId: string;
  module: ModuleKey;
  action: string;
  entityRef: string;
  summary: string;
}

export interface AppNotification {
  id: string;
  createdAt: string;
  branchId: string;
  severity: 'info' | 'warning' | 'danger' | 'success';
  title: string;
  message: string;
  targetRoute: string;
  read: boolean;
}

export interface CommunicationDraft {
  id: string;
  ref: string;
  branchId: string;
  channel: 'WhatsApp Demo' | 'Local Reminder';
  recipientType: 'Subscriber' | 'Agent';
  recipientId: string;
  recipientAlias: string;
  recipientPlaceholder: string;
  eventType: 'Renewal Reminder' | 'Allocation Dispatch' | 'Shortage Alert' | 'Invoice Notice' | 'Pause Confirmation';
  message: string;
  status: 'Draft' | 'Copied' | 'Simulated Sent';
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  companyName: string;
  productName: string;
  tagline: string;
  website: string;
  gstinDemoPlaceholder: string;
  defaultTaxLabel: string;
  defaultTaxRate: number; // print newspapers often 0% demo configurable
  defaultCurrency: 'INR';
  invoicePrefix: string;
  allocationPrefix: string;
  editionPrefix: string;
  subscriberPrefix: string;
  agentPrefix: string;
  deliveryPrefix: string;
  expiryWarningDays: number;
  defaultCommissionPercent: number;
  allowNegativeAllocation: boolean;
  dateFormat: 'dd MMM yyyy' | 'yyyy-MM-dd';
  theme: 'light' | 'dark';
  whatsappTemplates: {
    renewal: string;
    allocation: string;
    shortage: string;
    invoice: string;
    pause: string;
  };
  privacyAcknowledged: boolean;
}

export interface PersistedDatabase {
  schemaVersion: number;
  lastSavedAt: string;
  branches: Branch[];
  editions: Edition[];
  subscriptions: Subscription[];
  agents: Agent[];
  allocations: CopyAllocation[];
  deliveries: DeliveryReturnRecord[];
  billings: BillingRecord[];
  auditLogs: AuditLogEntry[];
  notifications: AppNotification[];
  communications: CommunicationDraft[];
  settings: AppSettings;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'warning' | 'info';
}
