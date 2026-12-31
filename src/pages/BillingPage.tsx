import { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Download,
  IndianRupee,
  Plus,
  Printer,
  ReceiptIndianRupee,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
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
  statusTone,
} from '../components/ui';
import { hasPermission } from '../domain/permissions';
import type { BillingPartyType, BillingRecord, PaymentMethod } from '../domain/types';
import { exportToCSV, exportToExcel } from '../lib/exporters';
import { addDaysISO, formatDate, formatINR, todayISO } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

export function BillingPage() {
  const {
    db,
    activeBranchId,
    activeRole,
    globalSearch,
    createBillingRecord,
    postBillingRecord,
    recordPayment,
    voidBillingRecord,
  } = useAppStore();

  const canCreate = hasPermission(activeRole, 'billing', 'create');
  const canEdit = hasPermission(activeRole, 'billing', 'edit');
  const canArchive = hasPermission(activeRole, 'billing', 'archive');

  const [partyFilter, setPartyFilter] = useState<'ALL' | BillingPartyType>('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<BillingRecord | null>(null);
  const [printTarget, setPrintTarget] = useState<BillingRecord | null>(null);
  const [formError, setFormError] = useState('');

  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI (Demo)');
  const [payDate, setPayDate] = useState(todayISO());
  const [payNote, setPayNote] = useState('');

  const [form, setForm] = useState({
    branchId: activeBranchId === 'ALL' ? db.branches[0]?.id ?? 'br-chn' : activeBranchId,
    partyType: 'Agent' as BillingPartyType,
    partyId: db.agents[0]?.id ?? '',
    issueOrPeriod: 'Dec 2026',
    dueDate: addDaysISO(todayISO(), 10),
    description: 'Delivered newspaper copies (demo period)',
    quantity: 1000,
    unit: 'copies',
    rate: 6,
    discountAmount: 0,
    commissionAmount: 1080,
    taxLabel: db.settings.defaultTaxLabel,
    taxRate: db.settings.defaultTaxRate,
    notes: '',
    postImmediately: true,
  });

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return db.billings.filter((b) => {
      if (activeBranchId !== 'ALL' && b.branchId !== activeBranchId) return false;
      if (partyFilter !== 'ALL' && b.partyType !== partyFilter) return false;
      if (statusFilter !== 'ALL' && b.paymentStatus !== statusFilter) return false;
      if (q) {
        if (!`${b.ref} ${b.partyAlias} ${b.issueOrPeriod} ${b.paymentStatus}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [db.billings, activeBranchId, partyFilter, statusFilter, globalSearch]);

  const summary = useMemo(() => {
    const valid = filtered.filter((b) => b.paymentStatus !== 'Voided');
    return {
      gross: valid.reduce((s, b) => s + b.grossCharge, 0),
      commission: valid.reduce((s, b) => s + b.commissionAmount, 0),
      paid: valid.reduce((s, b) => s + b.paidAmount, 0),
      balance: valid.reduce((s, b) => s + b.balanceAmount, 0),
    };
  }, [filtered]);

  const previewGross = form.quantity * form.rate;
  const previewTaxable = Math.max(0, previewGross - form.discountAmount - form.commissionAmount);
  const previewTax = (previewTaxable * form.taxRate) / 100;
  const previewNet = previewTaxable + previewTax;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createBillingRecord({
      branchId: form.branchId,
      partyType: form.partyType,
      partyId: form.partyId,
      issueOrPeriod: form.issueOrPeriod,
      dueDate: form.dueDate,
      lineItems: [
        {
          description: form.description,
          quantity: form.quantity,
          unit: form.unit,
          rate: form.rate,
        },
      ],
      discountAmount: form.discountAmount,
      commissionAmount: form.commissionAmount,
      taxLabel: form.taxLabel,
      taxRate: form.taxRate,
      notes: form.notes,
      postImmediately: form.postImmediately,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Failed to create document.');
      return;
    }
    setCreateOpen(false);
  };

  const exportRows = filtered.map((b) => ({
    Ref: b.ref,
    PartyType: b.partyType,
    PartyAlias: b.partyAlias,
    Period: b.issueOrPeriod,
    GrossChargeINR: b.grossCharge,
    CommissionINR: b.commissionAmount,
    TaxINR: b.taxAmount,
    NetPayableINR: b.netPayable,
    PaidINR: b.paidAmount,
    BalanceINR: b.balanceAmount,
    Status: b.paymentStatus,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 06 · Financial Settlement (Demo)"
        title="Billing & Settlement"
        description="Recurring subscriber invoices, agent commission statements, local receipts and printable demo tax breakdowns. No live payment gateway."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => exportToCSV('leo-billing-ledger', exportRows)}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => exportToExcel('leo-billing-ledger', 'Billing', exportRows)}>
              <Download className="h-3.5 w-3.5" /> Excel
            </Button>
            {canCreate && (
              <Button variant="primary" size="sm" onClick={() => { setFormError(''); setCreateOpen(true); }}>
                <Plus className="h-3.5 w-3.5" /> New Invoice / Statement
              </Button>
            )}
          </>
        }
      />

      {/* Financial Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">Gross Billed</div>
          <div className="text-xl font-bold tabular-nums mt-0.5">{formatINR(summary.gross)}</div>
        </Card>
        <Card className="p-3">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">Agent Commission</div>
          <div className="text-xl font-bold tabular-nums mt-0.5">{formatINR(summary.commission)}</div>
        </Card>
        <Card className="p-3">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">Receipts Collected</div>
          <div className="text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">{formatINR(summary.paid)}</div>
        </Card>
        <Card className="p-3 border-t-2 border-t-press-600">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">Outstanding Balance</div>
          <div className={`text-xl font-bold tabular-nums mt-0.5 ${summary.balance > 0 ? 'text-press-600' : ''}`}>
            {formatINR(summary.balance)}
          </div>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-3 flex flex-wrap items-center gap-2.5">
        <Select value={partyFilter} onChange={(e) => setPartyFilter(e.target.value as 'ALL' | BillingPartyType)} className="w-auto py-1.5 text-xs">
          <option value="ALL">All Parties</option>
          <option value="Agent">Agent Statements</option>
          <option value="Subscriber">Subscriber Invoices</option>
        </Select>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto py-1.5 text-xs">
          <option value="ALL">All Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Posted">Posted</option>
          <option value="Partially Paid">Partially Paid</option>
          <option value="Paid">Paid</option>
          <option value="Overdue">Overdue</option>
          <option value="Voided">Voided</option>
        </Select>
        <span className="ml-auto text-[11px] text-[var(--text-muted)] italic">
          All amounts are synthetic INR demo records — not legal tax invoices.
        </span>
      </Card>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState icon={ReceiptIndianRupee} title="No billing records" description="Create a subscriber invoice or agent settlement statement." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] text-left text-[var(--text-secondary)]">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Ref</th>
                  <th className="px-3 py-2.5 font-semibold">Subscriber / Agent</th>
                  <th className="px-3 py-2.5 font-semibold">Period</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Charge</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Commission</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Receipts</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Balance</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-[var(--bg-subtle)]/35">
                    <td className="px-3 py-2.5 font-bold tabular-nums">{b.ref}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[var(--text-primary)]">{b.partyAlias}</div>
                      <div className="text-[10px] text-[var(--text-muted)]">{b.partyType} · Due {formatDate(b.dueDate)}</div>
                    </td>
                    <td className="px-3 py-2.5">{b.issueOrPeriod}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatINR(b.grossCharge)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[var(--text-secondary)]">
                      {b.commissionAmount > 0 ? `-${formatINR(b.commissionAmount)}` : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatINR(b.paidAmount)}
                    </td>
                    <td className={`px-3 py-2.5 text-right tabular-nums font-bold ${b.balanceAmount > 0 ? 'text-press-600' : ''}`}>
                      {formatINR(b.balanceAmount)}
                    </td>
                    <td className="px-3 py-2.5"><Badge tone={statusTone(b.paymentStatus)}>{b.paymentStatus}</Badge></td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-0.5">
                      <Button variant="ghost" size="sm" title="Print preview" onClick={() => setPrintTarget(b)}>
                        <Printer className="h-3.5 w-3.5" />
                      </Button>
                      {canEdit && b.paymentStatus === 'Draft' && (
                        <Button variant="ghost" size="sm" title="Post invoice" onClick={() => postBillingRecord(b.id)}>
                          <CheckCircle2 className="h-3.5 w-3.5 text-ink-600" />
                        </Button>
                      )}
                      {canEdit && b.paymentStatus !== 'Voided' && b.paymentStatus !== 'Paid' && b.paymentStatus !== 'Draft' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Record demo receipt"
                          onClick={() => {
                            setPaymentTarget(b);
                            setPayAmount(b.balanceAmount);
                            setPayDate(todayISO());
                            setPayNote('');
                          }}
                        >
                          <IndianRupee className="h-3.5 w-3.5 text-emerald-600" />
                        </Button>
                      )}
                      {canArchive && b.paymentStatus !== 'Voided' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Void invoice"
                          onClick={() => voidBillingRecord(b.id, 'Voided from settlement table')}
                        >
                          <Ban className="h-3.5 w-3.5 text-press-600" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create Invoice Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Demo Invoice / Agent Statement"
        subtitle={`Preview Net Payable: ${formatINR(previewNet, true)}`}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate}>Save Document</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {formError && <div className="sm:col-span-2 p-2.5 rounded-md bg-press-50 border border-press-200 text-xs text-press-700">{formError}</div>}
          <Field label="Party Type" required>
            <Select
              value={form.partyType}
              onChange={(e) => {
                const pt = e.target.value as BillingPartyType;
                const defaultId = pt === 'Agent' ? db.agents[0]?.id ?? '' : db.subscriptions[0]?.id ?? '';
                setForm({ ...form, partyType: pt, partyId: defaultId, commissionAmount: pt === 'Agent' ? 1080 : 0 });
              }}
            >
              <option value="Agent">Agent Statement</option>
              <option value="Subscriber">Subscriber Invoice</option>
            </Select>
          </Field>
          <Field label={form.partyType === 'Agent' ? 'Select Agent' : 'Select Subscriber'} required>
            <Select value={form.partyId} onChange={(e) => setForm({ ...form, partyId: e.target.value })}>
              {form.partyType === 'Agent'
                ? db.agents.map((a) => <option key={a.id} value={a.id}>{a.ref} — {a.agentAlias}</option>)
                : db.subscriptions.map((s) => <option key={s.id} value={s.id}>{s.ref} — {s.subscriberAlias}</option>)}
            </Select>
          </Field>
          <Field label="Period / Issue Label" required>
            <Input value={form.issueOrPeriod} onChange={(e) => setForm({ ...form, issueOrPeriod: e.target.value })} placeholder="Dec 2026" />
          </Field>
          <Field label="Due Date" required>
            <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </Field>
          <Field label="Line Item Description" required className="sm:col-span-2">
            <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <Field label="Quantity" required>
            <Input type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} />
          </Field>
          <Field label="Rate (INR)" required>
            <Input type="number" min={0} step={0.5} value={form.rate} onChange={(e) => setForm({ ...form, rate: Number(e.target.value) })} />
          </Field>
          <Field label="Discount (INR)">
            <Input type="number" min={0} value={form.discountAmount} onChange={(e) => setForm({ ...form, discountAmount: Number(e.target.value) })} />
          </Field>
          <Field label="Agent Commission Deduction (INR)">
            <Input type="number" min={0} value={form.commissionAmount} onChange={(e) => setForm({ ...form, commissionAmount: Number(e.target.value) })} />
          </Field>
          <Field label="Tax Label (Demo Configurable)">
            <Input value={form.taxLabel} onChange={(e) => setForm({ ...form, taxLabel: e.target.value })} />
          </Field>
          <Field label="Tax Rate (%)">
            <Input type="number" min={0} max={28} step={0.5} value={form.taxRate} onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) })} />
          </Field>
          <label className="sm:col-span-2 flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input type="checkbox" checked={form.postImmediately} onChange={(e) => setForm({ ...form, postImmediately: e.target.checked })} />
            Post immediately (otherwise save as Draft)
          </label>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(paymentTarget)}
        onClose={() => setPaymentTarget(null)}
        title={`Record Demo Receipt — ${paymentTarget?.ref}`}
        subtitle={`Outstanding balance: ${formatINR(paymentTarget?.balanceAmount ?? 0, true)}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPaymentTarget(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (paymentTarget) {
                  const res = recordPayment(paymentTarget.id, payAmount, payMethod, payDate, payNote);
                  if (res.ok) setPaymentTarget(null);
                }
              }}
            >
              Save Receipt
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Amount (INR)" required>
            <Input type="number" min={1} step={0.5} value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} />
          </Field>
          <Field label="Method (Demo Only)">
            <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
              <option value="UPI (Demo)">UPI (Demo)</option>
              <option value="Bank Transfer (Demo)">Bank Transfer (Demo)</option>
              <option value="Cash (Demo)">Cash (Demo)</option>
              <option value="Cheque (Demo)">Cheque (Demo)</option>
            </Select>
          </Field>
          <Field label="Receipt Date">
            <Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
          </Field>
          <Field label="Note">
            <Input value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="Optional reference note" />
          </Field>
        </div>
      </Modal>

      {/* Printable Demo Invoice Preview */}
      <Modal
        open={Boolean(printTarget)}
        onClose={() => setPrintTarget(null)}
        title={`Demo Statement Preview — ${printTarget?.ref}`}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPrintTarget(null)}>Close</Button>
            <Button variant="primary" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </Button>
          </>
        }
      >
        {printTarget && (
          <div className="print-sheet p-5 border border-[var(--border-hairline)] rounded-lg bg-white text-slate-900 space-y-5">
            <div className="flex items-start justify-between border-b border-slate-300 pb-4">
              <BrandLogo />
              <div className="text-right text-xs">
                <div className="inline-block px-2 py-0.5 bg-red-50 border border-red-200 text-red-700 font-bold rounded text-[10px] mb-1">
                  DEMO DOCUMENT — NOT A TAX INVOICE
                </div>
                <div className="font-bold text-base">{printTarget.ref}</div>
                <div className="text-slate-600">Period: {printTarget.issueOrPeriod}</div>
                <div className="text-slate-600">GSTIN: {db.settings.gstinDemoPlaceholder}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 text-xs gap-4">
              <div>
                <div className="text-[10px] uppercase text-slate-500 font-semibold">Bill To ({printTarget.partyType})</div>
                <div className="font-bold text-sm mt-0.5">{printTarget.partyAlias}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase text-slate-500 font-semibold">Due Date & Status</div>
                <div className="font-semibold mt-0.5">{formatDate(printTarget.dueDate)} · {printTarget.paymentStatus}</div>
              </div>
            </div>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-y border-slate-300 text-left">
                  <th className="p-2">Description</th>
                  <th className="p-2 text-right">Qty</th>
                  <th className="p-2 text-right">Rate</th>
                  <th className="p-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {printTarget.lineItems.map((li) => (
                  <tr key={li.id} className="border-b border-slate-200">
                    <td className="p-2">{li.description}</td>
                    <td className="p-2 text-right tabular-nums">{li.quantity}</td>
                    <td className="p-2 text-right tabular-nums">{formatINR(li.rate, true)}</td>
                    <td className="p-2 text-right tabular-nums font-semibold">{formatINR(li.amount, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-end">
              <div className="w-64 space-y-1 text-xs">
                <div className="flex justify-between"><span>Gross Charge</span><span className="tabular-nums">{formatINR(printTarget.grossCharge, true)}</span></div>
                {printTarget.discountAmount > 0 && (
                  <div className="flex justify-between"><span>Discount</span><span className="tabular-nums">-{formatINR(printTarget.discountAmount, true)}</span></div>
                )}
                {printTarget.commissionAmount > 0 && (
                  <div className="flex justify-between"><span>Agent Commission</span><span className="tabular-nums">-{formatINR(printTarget.commissionAmount, true)}</span></div>
                )}
                <div className="flex justify-between"><span>{printTarget.taxLabel}</span><span className="tabular-nums">{formatINR(printTarget.taxAmount, true)}</span></div>
                <div className="flex justify-between font-bold text-sm border-t border-slate-300 pt-1">
                  <span>Net Payable</span><span className="tabular-nums">{formatINR(printTarget.netPayable, true)}</span>
                </div>
                <div className="flex justify-between text-emerald-700"><span>Paid Receipts</span><span className="tabular-nums">{formatINR(printTarget.paidAmount, true)}</span></div>
                <div className="flex justify-between font-bold text-red-700"><span>Balance Due</span><span className="tabular-nums">{formatINR(printTarget.balanceAmount, true)}</span></div>
              </div>
            </div>
            <div className="text-[10px] text-slate-500 border-t border-slate-200 pt-3 text-center">
              Powered by {db.settings.companyName} — {db.settings.tagline} · Synthetic local demo record only.
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
