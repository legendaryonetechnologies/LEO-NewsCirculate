import { daysBetween, round2 } from '../lib/utils';
import type {
  Agent,
  AllocationStatus,
  BillingRecord,
  CopyAllocation,
  DeliveryReturnRecord,
  Edition,
  InvoiceLineItem,
  Subscription,
  SubscriptionStatus,
} from './types';

export function computeSubscriptionStatus(
  sub: Pick<Subscription, 'status' | 'deliveryPaused' | 'endDate'>,
  referenceDate: string,
  warningDays = 14
): SubscriptionStatus {
  if (sub.status === 'Archived' || sub.status === 'Cancelled') return sub.status;
  if (sub.deliveryPaused) return 'Paused';
  const remaining = daysBetween(referenceDate, sub.endDate);
  if (remaining < 0) return 'Expired';
  if (remaining <= warningDays) return 'Expiring Soon';
  return 'Active';
}

export function computeTermMultiplier(term: Subscription['term']): number {
  switch (term) {
    case 'Monthly':
      return 1;
    case 'Quarterly':
      return 3;
    case 'Half-Yearly':
      return 6;
    case 'Annual':
      return 12;
  }
}

export function computeSubscriberDemand(
  subscriptions: Subscription[],
  editionId: string,
  agentId: string,
  issueDate: string
): number {
  return subscriptions
    .filter((s) => {
      if (s.editionId !== editionId || s.agentId !== agentId) return false;
      if (s.status === 'Archived' || s.status === 'Cancelled' || s.status === 'Expired') return false;
      if (s.deliveryPaused) return false;
      return s.startDate <= issueDate && s.endDate >= issueDate;
    })
    .reduce((sum, s) => sum + Math.max(0, s.copiesPerDay), 0);
}

export function computeAllocationStatus(
  totalDemand: number,
  allocatedCopies: number,
  pickupCount: number,
  currentStatus?: AllocationStatus
): { status: AllocationStatus; shortageCount: number } {
  if (currentStatus === 'Cancelled' || currentStatus === 'Reconciled') {
    return {
      status: currentStatus,
      shortageCount: Math.max(0, totalDemand - allocatedCopies),
    };
  }
  const shortageCount = Math.max(0, totalDemand - allocatedCopies);
  if (pickupCount > 0 && pickupCount >= allocatedCopies) {
    return { status: 'Picked Up', shortageCount };
  }
  if (shortageCount > 0) {
    return { status: 'Shortage', shortageCount };
  }
  if (allocatedCopies > 0) {
    return { status: 'Allocated', shortageCount: 0 };
  }
  return { status: 'Draft', shortageCount };
}

export function computeDeliveryVariance(
  allocatedSnapshot: number,
  deliveredCount: number,
  returnedUnsoldCount: number,
  damagedLostCount: number
): number {
  return allocatedSnapshot - (deliveredCount + returnedUnsoldCount + damagedLostCount);
}

export function computeAgentCommission(
  agent: Agent,
  deliveredCopies: number,
  grossCharge: number
): number {
  if (agent.commissionType === 'Percentage') {
    return round2((Math.max(0, grossCharge) * Math.max(0, agent.commissionValue)) / 100);
  }
  return round2(Math.max(0, deliveredCopies) * Math.max(0, agent.commissionValue));
}

export function computeInvoiceTotals(
  lineItems: InvoiceLineItem[],
  discountAmount: number,
  commissionAmount: number,
  taxRate: number,
  paidAmount: number
) {
  const grossCharge = round2(
    lineItems.reduce((sum, item) => sum + round2(item.quantity * item.rate), 0)
  );
  const safeDiscount = round2(Math.max(0, discountAmount));
  const safeCommission = round2(Math.max(0, commissionAmount));
  const taxableAmount = round2(Math.max(0, grossCharge - safeDiscount - safeCommission));
  const taxAmount = round2((taxableAmount * Math.max(0, taxRate)) / 100);
  const netPayable = round2(taxableAmount + taxAmount);
  const safePaid = round2(Math.max(0, paidAmount));
  const balanceAmount = round2(Math.max(0, netPayable - safePaid));
  return {
    grossCharge,
    discountAmount: safeDiscount,
    commissionAmount: safeCommission,
    taxableAmount,
    taxAmount,
    netPayable,
    paidAmount: safePaid,
    balanceAmount,
  };
}

export function derivePaymentStatus(
  netPayable: number,
  paidAmount: number,
  dueDate: string,
  today: string,
  currentStatus: BillingRecord['paymentStatus']
): BillingRecord['paymentStatus'] {
  if (currentStatus === 'Voided' || currentStatus === 'Draft') return currentStatus;
  if (paidAmount >= netPayable && netPayable > 0) return 'Paid';
  if (paidAmount > 0 && paidAmount < netPayable) return 'Partially Paid';
  if (dueDate < today && paidAmount < netPayable) return 'Overdue';
  return 'Posted';
}

export function buildAllocationMatrix(
  editions: Edition[],
  agents: Agent[],
  allocations: CopyAllocation[],
  issueDate?: string
) {
  const activeEditions = editions.filter((e) => e.status !== 'Archived');
  const activeAgents = agents.filter((a) => a.status !== 'Archived');
  const filteredAlloc = issueDate
    ? allocations.filter((a) => a.issueDate === issueDate && a.status !== 'Cancelled')
    : allocations.filter((a) => a.status !== 'Cancelled');

  const cellMap = new Map<string, CopyAllocation[]>();
  for (const a of filteredAlloc) {
    const key = `${a.editionId}__${a.agentId}`;
    const list = cellMap.get(key) ?? [];
    list.push(a);
    cellMap.set(key, list);
  }

  return {
    editions: activeEditions,
    agents: activeAgents,
    getCell(editionId: string, agentId: string) {
      const list = cellMap.get(`${editionId}__${agentId}`) ?? [];
      if (list.length === 0) return null;
      const subscriberDemand = list.reduce((s, r) => s + r.subscriberDemand, 0);
      const bulkCounterDemand = list.reduce((s, r) => s + r.bulkCounterDemand, 0);
      const allocatedCopies = list.reduce((s, r) => s + r.allocatedCopies, 0);
      const shortageCount = list.reduce((s, r) => s + r.shortageCount, 0);
      const pickupCount = list.reduce((s, r) => s + r.pickupCount, 0);
      return {
        records: list,
        subscriberDemand,
        bulkCounterDemand,
        totalDemand: subscriberDemand + bulkCounterDemand,
        allocatedCopies,
        shortageCount,
        pickupCount,
        hasShortage: shortageCount > 0,
      };
    },
  };
}

export function computeDashboardKPIs(params: {
  subscriptions: Subscription[];
  allocations: CopyAllocation[];
  deliveries: DeliveryReturnRecord[];
  billings: BillingRecord[];
  today: string;
  expiryWarningDays: number;
}) {
  const { subscriptions, allocations, deliveries, billings, today, expiryWarningDays } = params;

  const activeSubscriptions = subscriptions.filter(
    (s) => s.status === 'Active' || s.status === 'Expiring Soon'
  ).length;

  const expiringSoon = subscriptions.filter((s) => {
    if (s.status === 'Archived' || s.status === 'Cancelled' || s.status === 'Expired') return false;
    const rem = daysBetween(today, s.endDate);
    return rem >= 0 && rem <= expiryWarningDays;
  }).length;

  const validAllocations = allocations.filter((a) => a.status !== 'Cancelled');
  const editionsAllocated = validAllocations.reduce((sum, a) => sum + a.allocatedCopies, 0);
  const totalShortages = validAllocations.reduce((sum, a) => sum + a.shortageCount, 0);

  const deliveredCopies = deliveries.reduce((sum, d) => sum + d.deliveredCount, 0);
  const returnsCount = deliveries.reduce((sum, d) => sum + d.returnedUnsoldCount, 0);
  const damagedCount = deliveries.reduce((sum, d) => sum + d.damagedLostCount, 0);

  const agentDues = round2(
    billings
      .filter((b) => b.partyType === 'Agent' && b.paymentStatus !== 'Voided' && b.paymentStatus !== 'Draft')
      .reduce((sum, b) => sum + b.balanceAmount, 0)
  );

  const subscriberDues = round2(
    billings
      .filter((b) => b.partyType === 'Subscriber' && b.paymentStatus !== 'Voided' && b.paymentStatus !== 'Draft')
      .reduce((sum, b) => sum + b.balanceAmount, 0)
  );

  const pendingReviews = deliveries.filter(
    (d) => d.reviewStatus === 'Pending Review' || d.reviewStatus === 'Flagged' || d.reviewStatus === 'Reopened'
  ).length;

  const returnRatePct =
    deliveredCopies + returnsCount + damagedCount > 0
      ? round2((returnsCount / (deliveredCopies + returnsCount + damagedCount)) * 100)
      : 0;

  return {
    activeSubscriptions,
    editionsAllocated,
    deliveredCopies,
    returnsCount,
    damagedCount,
    returnRatePct,
    totalShortages,
    agentDues,
    subscriberDues,
    expiringSoon,
    pendingReviews,
  };
}
