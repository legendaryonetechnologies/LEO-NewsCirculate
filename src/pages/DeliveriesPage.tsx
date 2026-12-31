import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Flag,
  Plus,
  RotateCcw,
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
  Textarea,
  statusTone,
} from '../components/ui';
import { hasPermission } from '../domain/permissions';
import type { DeliveryReturnRecord, DeliveryReviewStatus } from '../domain/types';
import { exportToCSV } from '../lib/exporters';
import { formatDate, formatNumber, todayISO } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

export function DeliveriesPage() {
  const {
    db,
    activeBranchId,
    activeRole,
    globalSearch,
    createDeliveryRecord,
    reviewDeliveryRecord,
  } = useAppStore();

  const canCreate = hasPermission(activeRole, 'deliveries', 'create');
  const canReview = hasPermission(activeRole, 'deliveries', 'review') || hasPermission(activeRole, 'deliveries', 'approve');

  const [reviewFilter, setReviewFilter] = useState('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<DeliveryReturnRecord | null>(null);
  const [reviewStatus, setReviewStatus] = useState<DeliveryReviewStatus>('Approved');
  const [reviewNotes, setReviewNotes] = useState('');
  const [formError, setFormError] = useState('');

  const availableAllocs = useMemo(() => {
    const usedIds = new Set(db.deliveries.map((d) => d.allocationId));
    return db.allocations.filter(
      (a) =>
        a.status !== 'Cancelled' &&
        !usedIds.has(a.id) &&
        (activeBranchId === 'ALL' || a.branchId === activeBranchId)
    );
  }, [db.allocations, db.deliveries, activeBranchId]);

  const [form, setForm] = useState({
    allocationId: '',
    deliveredCount: 0,
    returnedUnsoldCount: 0,
    damagedLostCount: 0,
    recordedDate: todayISO(),
    exceptions: '',
  });

  const selectedAlloc = db.allocations.find((a) => a.id === form.allocationId);
  const liveVariance = selectedAlloc
    ? selectedAlloc.allocatedCopies - (form.deliveredCount + form.returnedUnsoldCount + form.damagedLostCount)
    : 0;

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return db.deliveries.filter((d) => {
      if (activeBranchId !== 'ALL' && d.branchId !== activeBranchId) return false;
      if (reviewFilter !== 'ALL' && d.reviewStatus !== reviewFilter) return false;
      if (q) {
        const ag = db.agents.find((a) => a.id === d.agentId)?.agentAlias ?? '';
        const ed = db.editions.find((e) => e.id === d.editionId)?.title ?? '';
        if (!`${d.ref} ${ag} ${ed} ${d.exceptions} ${d.reviewStatus}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [db.deliveries, db.agents, db.editions, activeBranchId, reviewFilter, globalSearch]);

  const openCreate = () => {
    const first = availableAllocs[0];
    setFormError('');
    setForm({
      allocationId: first?.id ?? '',
      deliveredCount: first ? Math.max(0, first.allocatedCopies - 10) : 0,
      returnedUnsoldCount: first ? Math.min(10, first.allocatedCopies) : 0,
      damagedLostCount: 0,
      recordedDate: todayISO(),
      exceptions: '',
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createDeliveryRecord(form);
    if (!res.ok) {
      setFormError(res.error ?? 'Unable to save delivery record.');
      return;
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 05 · Field Reconciliation"
        title="Delivery & Return Records"
        description="Reconcile allocated counts against delivered, returned/unsold and damaged copies. Audit flagged variances manually."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                exportToCSV(
                  'leo-delivery-returns',
                  filtered.map((d) => ({
                    Ref: d.ref,
                    IssueDate: d.issueDate,
                    Agent: db.agents.find((a) => a.id === d.agentId)?.agentAlias ?? d.agentId,
                    Allocated: d.allocatedSnapshot,
                    Delivered: d.deliveredCount,
                    ReturnedUnsold: d.returnedUnsoldCount,
                    DamagedLost: d.damagedLostCount,
                    Variance: d.varianceCount,
                    ReviewStatus: d.reviewStatus,
                    Exceptions: d.exceptions,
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
                Record Delivery & Returns
              </Button>
            )}
          </>
        }
      />

      {/* Filter Pills */}
      <Card className="p-3 flex flex-wrap items-center gap-2">
        {['ALL', 'Pending Review', 'Flagged', 'Approved', 'Reopened'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setReviewFilter(st)}
            className={`px-3 py-1 rounded text-xs font-semibold border cursor-pointer ${
              reviewFilter === st
                ? 'bg-ink-700 text-white border-ink-800'
                : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
            }`}
          >
            {st === 'ALL' ? 'All Records' : st}
          </button>
        ))}
        <span className="ml-auto text-xs text-[var(--text-muted)]">
          {availableAllocs.length} allocation(s) awaiting delivery sheet
        </span>
      </Card>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState icon={ClipboardCheck} title="No delivery records" description="Record outcomes against an active copy allocation." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] text-left text-[var(--text-secondary)]">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Ref</th>
                  <th className="px-3 py-2.5 font-semibold">Edition / Issue</th>
                  <th className="px-3 py-2.5 font-semibold">Agent</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Alloc.</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Delivered</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Returned</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Damaged</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Variance</th>
                  <th className="px-3 py-2.5 font-semibold">Review</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filtered.map((d) => {
                  const ed = db.editions.find((e) => e.id === d.editionId);
                  const ag = db.agents.find((a) => a.id === d.agentId);
                  return (
                    <tr key={d.id} className="hover:bg-[var(--bg-subtle)]/35">
                      <td className="px-3 py-2.5 font-bold tabular-nums">{d.ref}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold">{ed?.title ?? '—'}</div>
                        <div className="text-[10px] text-[var(--text-muted)]">{formatDate(d.issueDate)}</div>
                      </td>
                      <td className="px-3 py-2.5 text-[var(--text-secondary)]">
                        <div>{ag?.agentAlias ?? '—'}</div>
                        {d.exceptions && (
                          <div className="text-[10px] text-press-600 truncate max-w-[180px]">{d.exceptions}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(d.allocatedSnapshot)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                        {formatNumber(d.deliveredCount)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(d.returnedUnsoldCount)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(d.damagedLostCount)}</td>
                      <td className={`px-3 py-2.5 text-right tabular-nums font-bold ${d.varianceCount !== 0 ? 'text-press-600' : 'text-[var(--text-muted)]'}`}>
                        {d.varianceCount}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone={statusTone(d.reviewStatus)}>{d.reviewStatus}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {canReview && (
                          <div className="inline-flex items-center gap-0.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Approve"
                              onClick={() => reviewDeliveryRecord(d.id, 'Approved', 'Approved from audit table')}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Flag / Review"
                              onClick={() => {
                                setReviewTarget(d);
                                setReviewStatus('Flagged');
                                setReviewNotes(d.reviewNotes ?? '');
                              }}
                            >
                              <Flag className="h-3.5 w-3.5 text-press-600" />
                            </Button>
                            {d.reviewStatus === 'Approved' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                title="Reopen"
                                onClick={() => reviewDeliveryRecord(d.id, 'Reopened', 'Reopened for recount')}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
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

      {/* Record Delivery Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Record Delivery & Return Sheet"
        subtitle="Counts are reconciled against the linked allocation snapshot."
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" disabled={!form.allocationId} onClick={handleSubmit}>
              Save Reconciliation
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && <div className="p-2.5 rounded-md bg-press-50 border border-press-200 text-xs text-press-700">{formError}</div>}
          {availableAllocs.length === 0 ? (
            <div className="p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-800">
              All active allocations already have delivery records. Create a new allocation in Module 04 first.
            </div>
          ) : (
            <>
              <Field label="Linked Allocation" required>
                <Select
                  value={form.allocationId}
                  onChange={(e) => {
                    const al = db.allocations.find((a) => a.id === e.target.value);
                    setForm({
                      ...form,
                      allocationId: e.target.value,
                      deliveredCount: al ? al.allocatedCopies : 0,
                      returnedUnsoldCount: 0,
                      damagedLostCount: 0,
                    });
                  }}
                >
                  {availableAllocs.map((a) => {
                    const ag = db.agents.find((x) => x.id === a.agentId);
                    return (
                      <option key={a.id} value={a.id}>
                        {a.ref} — {ag?.agentAlias} ({a.allocatedCopies} copies · {a.issueDate})
                      </option>
                    );
                  })}
                </Select>
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Delivered Count" required>
                  <Input type="number" min={0} value={form.deliveredCount} onChange={(e) => setForm({ ...form, deliveredCount: Number(e.target.value) })} />
                </Field>
                <Field label="Returned / Unsold" required>
                  <Input type="number" min={0} value={form.returnedUnsoldCount} onChange={(e) => setForm({ ...form, returnedUnsoldCount: Number(e.target.value) })} />
                </Field>
                <Field label="Damaged / Lost" required>
                  <Input type="number" min={0} value={form.damagedLostCount} onChange={(e) => setForm({ ...form, damagedLostCount: Number(e.target.value) })} />
                </Field>
              </div>
              <div className={`p-3 rounded-md border text-xs flex items-center justify-between ${liveVariance !== 0 ? 'bg-press-50 border-press-200 text-press-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  {liveVariance !== 0 ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                  Live Variance Preview
                </span>
                <span className="font-bold tabular-nums">
                  {liveVariance} copies {liveVariance !== 0 ? '(will auto-flag)' : '(balanced)'}
                </span>
              </div>
              <Field label="Recorded Date" required>
                <Input type="date" value={form.recordedDate} onChange={(e) => setForm({ ...form, recordedDate: e.target.value })} />
              </Field>
              <Field label="Exceptions / Field Notes">
                <Textarea value={form.exceptions} onChange={(e) => setForm({ ...form, exceptions: e.target.value })} placeholder="e.g. Rain delay, missing kiosk bundle, strap tear..." />
              </Field>
            </>
          )}
        </form>
      </Modal>

      {/* Review Modal */}
      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={`Audit Review — ${reviewTarget?.ref}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReviewTarget(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (reviewTarget) {
                  reviewDeliveryRecord(reviewTarget.id, reviewStatus, reviewNotes);
                  setReviewTarget(null);
                }
              }}
            >
              Save Decision
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Decision Status">
            <Select value={reviewStatus} onChange={(e) => setReviewStatus(e.target.value as DeliveryReviewStatus)}>
              <option value="Approved">Approved</option>
              <option value="Flagged">Flagged</option>
              <option value="Pending Review">Pending Review</option>
              <option value="Reopened">Reopened</option>
            </Select>
          </Field>
          <Field label="Audit Notes">
            <Textarea value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} placeholder="Verification reason or recount result..." />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
