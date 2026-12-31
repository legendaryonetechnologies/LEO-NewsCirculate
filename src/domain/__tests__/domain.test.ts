import { describe, expect, it } from 'vitest';
import {
  computeAgentCommission,
  computeAllocationStatus,
  computeDashboardKPIs,
  computeDeliveryVariance,
  computeInvoiceTotals,
  computeSubscriberDemand,
  computeSubscriptionStatus,
  derivePaymentStatus,
} from '../calculations';
import { hasPermission } from '../permissions';
import { createSeedDatabase } from '../../data/seed';
import { validateDatabaseIntegrity } from '../../data/repository';

describe('LEO NewsCirculate domain calculations', () => {
  it('calculates subscriber demand excluding paused and expired plans', () => {
    const db = createSeedDatabase();
    // ed-001 + ag-003 has sub-005 which is paused
    const demand = computeSubscriberDemand(db.subscriptions, 'ed-001', 'ag-003', '2026-12-31');
    expect(demand).toBe(0);

    // ed-001 + ag-001 has sub-001 (active, 45 copies)
    expect(computeSubscriberDemand(db.subscriptions, 'ed-001', 'ag-001', '2026-12-31')).toBe(45);
  });

  it('flags allocation shortages accurately', () => {
    const res = computeAllocationStatus(465, 420, 0);
    expect(res.shortageCount).toBe(45);
    expect(res.status).toBe('Shortage');

    const ok = computeAllocationStatus(400, 400, 400);
    expect(ok.shortageCount).toBe(0);
    expect(ok.status).toBe('Picked Up');
  });

  it('reconciles delivery variance cleanly', () => {
    expect(computeDeliveryVariance(425, 398, 24, 3)).toBe(0);
    expect(computeDeliveryVariance(420, 374, 32, 6)).toBe(8);
  });

  it('computes agent commission for percentage and per-copy rules', () => {
    const db = createSeedDatabase();
    const pctAgent = db.agents.find((a) => a.commissionType === 'Percentage')!;
    expect(computeAgentCommission(pctAgent, 100, 1000)).toBe(180);

    const perCopyAgent = db.agents.find((a) => a.commissionType === 'Per Copy')!;
    expect(computeAgentCommission(perCopyAgent, 100, 600)).toBe(115);
  });

  it('computes invoice totals with commission, discount and tax rounding', () => {
    const totals = computeInvoiceTotals(
      [{ id: '1', description: 'Copies', quantity: 1000, unit: 'copies', rate: 6, amount: 6000 }],
      200,
      1000,
      5,
      1000
    );
    expect(totals.grossCharge).toBe(6000);
    expect(totals.taxableAmount).toBe(4800);
    expect(totals.taxAmount).toBe(240);
    expect(totals.netPayable).toBe(5040);
    expect(totals.balanceAmount).toBe(4040);
  });

  it('derives subscription and payment statuses accurately', () => {
    expect(computeSubscriptionStatus({ status: 'Active', deliveryPaused: true, endDate: '2027-02-01' }, '2026-12-31')).toBe('Paused');
    expect(computeSubscriptionStatus({ status: 'Active', deliveryPaused: false, endDate: '2027-01-05' }, '2026-12-31', 14)).toBe('Expiring Soon');
    expect(computeSubscriptionStatus({ status: 'Active', deliveryPaused: false, endDate: '2026-12-20' }, '2026-12-31')).toBe('Expired');

    expect(derivePaymentStatus(5000, 5000, '2026-12-20', '2026-12-31', 'Posted')).toBe('Paid');
    expect(derivePaymentStatus(5000, 1000, '2026-12-20', '2026-12-31', 'Posted')).toBe('Partially Paid');
    expect(derivePaymentStatus(5000, 0, '2026-12-20', '2026-12-31', 'Posted')).toBe('Overdue');
  });

  it('validates backup integrity and rejects broken foreign keys', () => {
    const seed = createSeedDatabase();
    expect(validateDatabaseIntegrity(seed).ok).toBe(true);

    const broken = structuredClone(seed);
    broken.subscriptions[0].editionId = 'ed-missing';
    const check = validateDatabaseIntegrity(broken);
    expect(check.ok).toBe(false);
    expect(check.errors.length).toBeGreaterThan(0);
  });

  it('enforces demo role permissions matrix', () => {
    expect(hasPermission('super_admin', 'settings', 'configure')).toBe(true);
    expect(hasPermission('delivery_agent', 'billing', 'create')).toBe(false);
    expect(hasPermission('delivery_agent', 'deliveries', 'create')).toBe(true);
    expect(hasPermission('accounts', 'billing', 'approve')).toBe(true);
  });

  it('reconciles dashboard KPIs from seed database', () => {
    const db = createSeedDatabase();
    const kpis = computeDashboardKPIs({
      subscriptions: db.subscriptions,
      allocations: db.allocations,
      deliveries: db.deliveries,
      billings: db.billings,
      today: '2026-12-31',
      expiryWarningDays: 14,
    });
    expect(kpis.activeSubscriptions).toBeGreaterThan(0);
    expect(kpis.editionsAllocated).toBeGreaterThan(0);
    expect(kpis.totalShortages).toBe(87);
  });
});
