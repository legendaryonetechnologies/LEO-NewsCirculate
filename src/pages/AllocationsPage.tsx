import { useMemo, useState } from 'react';
import {
  Ban,
  Download,
  Edit3,
  Grid3x3,
  List,
  PackageCheck,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { AllocationMatrix } from '../components/AllocationMatrix';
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
import { computeSubscriberDemand } from '../domain/calculations';
import { hasPermission } from '../domain/permissions';
import type { CopyAllocation } from '../domain/types';
import { exportToCSV } from '../lib/exporters';
import { formatDate, formatNumber } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

export function AllocationsPage() {
  const {
    db,
    activeBranchId,
    activeRole,
    globalSearch,
    generateDailyDemand,
    createAllocation,
    updateAllocation,
    recordPickup,
    cancelAllocation,
  } = useAppStore();

  const canCreate = hasPermission(activeRole, 'allocations', 'create');
  const canEdit = hasPermission(activeRole, 'allocations', 'edit');

  const [viewMode, setViewMode] = useState<'matrix' | 'table'>('matrix');
  const [issueDate, setIssueDate] = useState('2026-12-31');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CopyAllocation | null>(null);
  const [pickupTarget, setPickupTarget] = useState<CopyAllocation | null>(null);
  const [pickupCount, setPickupCount] = useState(0);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    branchId: activeBranchId === 'ALL' ? db.branches[0]?.id ?? 'br-chn' : activeBranchId,
    issueDate: '2026-12-31',
    editionId: db.editions[0]?.id ?? '',
    agentId: db.agents[0]?.id ?? '',
    subscriberDemand: 0,
    bulkCounterDemand: 100,
    allocatedCopies: 100,
    pickupCount: 0,
    notes: '',
  });

  const scopedEditions = useMemo(
    () => db.editions.filter((e) => activeBranchId === 'ALL' || e.branchId === activeBranchId),
    [db.editions, activeBranchId]
  );
  const scopedAgents = useMemo(
    () => db.agents.filter((a) => activeBranchId === 'ALL' || a.branchId === activeBranchId),
    [db.agents, activeBranchId]
  );

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return db.allocations.filter((a) => {
      if (activeBranchId !== 'ALL' && a.branchId !== activeBranchId) return false;
      if (issueDate && a.issueDate !== issueDate) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (q) {
        const ed = db.editions.find((e) => e.id === a.editionId)?.title ?? '';
        const ag = db.agents.find((x) => x.id === a.agentId)?.agentAlias ?? '';
        if (!`${a.ref} ${ed} ${ag} ${a.status}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [db.allocations, db.editions, db.agents, activeBranchId, issueDate, statusFilter, globalSearch]);

  const totals = useMemo(() => {
    const valid = filtered.filter((a) => a.status !== 'Cancelled');
    return {
      subDemand: valid.reduce((s, a) => s + a.subscriberDemand, 0),
      bulkDemand: valid.reduce((s, a) => s + a.bulkCounterDemand, 0),
      allocated: valid.reduce((s, a) => s + a.allocatedCopies, 0),
      shortage: valid.reduce((s, a) => s + a.shortageCount, 0),
    };
  }, [filtered]);

  const openCell = (editionId: string, agentId: string, existing?: CopyAllocation[]) => {
    if (existing && existing.length > 0) {
      openEdit(existing[0]);
      return;
    }
    if (!canCreate) return;
    const subDemand = computeSubscriberDemand(db.subscriptions, editionId, agentId, issueDate);
    const ed = db.editions.find((e) => e.id === editionId);
    setEditing(null);
    setFormError('');
    setForm({
      branchId: ed?.branchId ?? db.branches[0]?.id ?? 'br-chn',
      issueDate,
      editionId,
      agentId,
      subscriberDemand: subDemand,
      bulkCounterDemand: 100,
      allocatedCopies: subDemand + 100,
      pickupCount: 0,
      notes: '',
    });
    setFormOpen(true);
  };

  const openCreate = () => {
    const ed = scopedEditions[0] ?? db.editions[0];
    const ag = scopedAgents[0] ?? db.agents[0];
    const subDemand = ed && ag ? computeSubscriberDemand(db.subscriptions, ed.id, ag.id, issueDate) : 0;
    setEditing(null);
    setFormError('');
    setForm({
      branchId: ed?.branchId ?? 'br-chn',
      issueDate,
      editionId: ed?.id ?? '',
      agentId: ag?.id ?? '',
      subscriberDemand: subDemand,
      bulkCounterDemand: 100,
      allocatedCopies: subDemand + 100,
      pickupCount: 0,
      notes: '',
    });
    setFormOpen(true);
  };

  const openEdit = (a: CopyAllocation) => {
    setEditing(a);
    setFormError('');
    setForm({
      branchId: a.branchId,
      issueDate: a.issueDate,
      editionId: a.editionId,
      agentId: a.agentId,
      subscriberDemand: a.subscriberDemand,
      bulkCounterDemand: a.bulkCounterDemand,
      allocatedCopies: a.allocatedCopies,
      pickupCount: a.pickupCount,
      notes: a.notes ?? '',
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = editing ? updateAllocation(editing.id, form) : createAllocation(form);
    if (!res.ok) {
      setFormError(res.error ?? 'Failed to save allocation.');
      return;
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 04 · Pressroom Dispatch"
        title="Daily Copy Allocation"
        description="Calculate subscriber demand from active non-paused plans, allocate counter/bulk copies across routes and resolve shortages."
        actions={
          <>
            {canCreate && (
              <Button variant="secondary" size="sm" onClick={() => generateDailyDemand(issueDate, activeBranchId)}>
                <RefreshCw className="h-3.5 w-3.5" />
                Generate Demand
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                exportToCSV(
                  `leo-allocations-${issueDate}`,
                  filtered.map((a) => ({
                    Ref: a.ref,
                    IssueDate: a.issueDate,
                    Edition: db.editions.find((e) => e.id === a.editionId)?.title ?? a.editionId,
                    Agent: db.agents.find((x) => x.id === a.agentId)?.agentAlias ?? a.agentId,
                    SubscriberDemand: a.subscriberDemand,
                    BulkDemand: a.bulkCounterDemand,
                    Allocated: a.allocatedCopies,
                    Pickup: a.pickupCount,
                    Shortage: a.shortageCount,
                    Status: a.status,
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
                New Allocation
              </Button>
            )}
          </>
        }
      />

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">Subscriber Demand</div>
          <div className="text-xl font-bold tabular-nums mt-0.5">{formatNumber(totals.subDemand)}</div>
        </Card>
        <Card className="p-3">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">Bulk / Counter Demand</div>
          <div className="text-xl font-bold tabular-nums mt-0.5">{formatNumber(totals.bulkDemand)}</div>
        </Card>
        <Card className="p-3">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">Total Allocated</div>
          <div className="text-xl font-bold tabular-nums text-ink-700 dark:text-ink-200 mt-0.5">{formatNumber(totals.allocated)}</div>
        </Card>
        <Card className="p-3 border-t-2 border-t-press-600">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">Shortage Copies</div>
          <div className={`text-xl font-bold tabular-nums mt-0.5 ${totals.shortage > 0 ? 'text-press-600' : 'text-emerald-700'}`}>
            {formatNumber(totals.shortage)}
          </div>
        </Card>
      </div>

      {/* Controls */}
      <Card className="p-3 flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[var(--text-secondary)]">Issue Date:</span>
          <Input
            type="date"
            value={issueDate}
            onChange={(e) => setIssueDate(e.target.value)}
            className="w-auto py-1.5 text-xs"
          />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto py-1.5 text-xs">
          <option value="ALL">All Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Allocated">Allocated</option>
          <option value="Shortage">Shortage</option>
          <option value="Picked Up">Picked Up</option>
          <option value="Reconciled">Reconciled</option>
          <option value="Cancelled">Cancelled</option>
        </Select>
        <div className="ml-auto flex items-center gap-1 border border-[var(--border-hairline)] rounded-md p-0.5 bg-[var(--bg-subtle)]">
          <button
            type="button"
            onClick={() => setViewMode('matrix')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
              viewMode === 'matrix' ? 'bg-ink-700 text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            <Grid3x3 className="h-3.5 w-3.5" /> Matrix
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
              viewMode === 'table' ? 'bg-ink-700 text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            <List className="h-3.5 w-3.5" /> Table
          </button>
        </div>
      </Card>

      {viewMode === 'matrix' ? (
        <Card className="overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40">
            <h2 className="font-editorial text-sm font-bold text-[var(--text-primary)]">
              Allocation Matrix — {formatDate(issueDate)}
            </h2>
          </div>
          <AllocationMatrix
            editions={scopedEditions}
            agents={scopedAgents}
            allocations={db.allocations}
            issueDate={issueDate}
            onCellClick={openCell}
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {filtered.length === 0 ? (
            <EmptyState
              icon={Grid3x3}
              title="No allocations for this date"
              description="Click 'Generate Demand' to build rows from active subscriptions."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] text-left text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Ref</th>
                    <th className="px-3 py-2.5 font-semibold">Edition</th>
                    <th className="px-3 py-2.5 font-semibold">Agent</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Sub Demand</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Bulk</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Allocated</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Pickup</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Shortage</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filtered.map((a) => {
                    const ed = db.editions.find((e) => e.id === a.editionId);
                    const ag = db.agents.find((x) => x.id === a.agentId);
                    return (
                      <tr key={a.id} className="hover:bg-[var(--bg-subtle)]/35">
                        <td className="px-3 py-2.5 font-bold tabular-nums">{a.ref}</td>
                        <td className="px-3 py-2.5 font-medium">{ed?.title ?? '—'}</td>
                        <td className="px-3 py-2.5 text-[var(--text-secondary)]">{ag?.agentAlias ?? '—'}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(a.subscriberDemand)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(a.bulkCounterDemand)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-bold">{formatNumber(a.allocatedCopies)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(a.pickupCount)}</td>
                        <td className={`px-3 py-2.5 text-right tabular-nums font-semibold ${a.shortageCount > 0 ? 'text-press-600' : ''}`}>
                          {a.shortageCount > 0 ? `-${a.shortageCount}` : '0'}
                        </td>
                        <td className="px-3 py-2.5"><Badge tone={statusTone(a.status)}>{a.status}</Badge></td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {canEdit && a.status !== 'Cancelled' && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                title="Record pickup"
                                onClick={() => {
                                  setPickupTarget(a);
                                  setPickupCount(a.allocatedCopies);
                                }}
                              >
                                <PackageCheck className="h-3.5 w-3.5 text-emerald-600" />
                              </Button>
                              <Button variant="ghost" size="sm" title="Edit allocation" onClick={() => openEdit(a)}>
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                title="Cancel allocation"
                                onClick={() => cancelAllocation(a.id, 'Cancelled from workbench')}
                              >
                                <Ban className="h-3.5 w-3.5 text-press-600" />
                              </Button>
                            </>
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
      )}

      {/* Allocation Form Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Allocation ${editing.ref}` : 'Create Copy Allocation'}
        subtitle={`Shortage = max(0, (Subscriber + Bulk Demand) − Allocated) = ${Math.max(0, form.subscriberDemand + form.bulkCounterDemand - form.allocatedCopies)}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSubmit}>{editing ? 'Save Changes' : 'Save Allocation'}</Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {formError && (
            <div className="sm:col-span-2 p-2.5 rounded-md bg-press-50 border border-press-200 text-xs text-press-700">{formError}</div>
          )}
          <Field label="Issue Date" required>
            <Input type="date" value={form.issueDate} disabled={Boolean(editing)} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} />
          </Field>
          <Field label="Depot / Branch" required>
            <Select value={form.branchId} disabled={Boolean(editing)} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
              {db.branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.city}</option>)}
            </Select>
          </Field>
          <Field label="Edition" required>
            <Select
              value={form.editionId}
              disabled={Boolean(editing)}
              onChange={(e) => {
                const edId = e.target.value;
                const subDemand = computeSubscriberDemand(db.subscriptions, edId, form.agentId, form.issueDate);
                setForm({ ...form, editionId: edId, subscriberDemand: subDemand, allocatedCopies: subDemand + form.bulkCounterDemand });
              }}
            >
              {db.editions.filter((ed) => ed.status !== 'Archived').map((ed) => (
                <option key={ed.id} value={ed.id}>{ed.ref} — {ed.title}</option>
              ))}
            </Select>
          </Field>
          <Field label="Agent Route" required>
            <Select
              value={form.agentId}
              disabled={Boolean(editing)}
              onChange={(e) => {
                const agId = e.target.value;
                const subDemand = computeSubscriberDemand(db.subscriptions, form.editionId, agId, form.issueDate);
                setForm({ ...form, agentId: agId, subscriberDemand: subDemand, allocatedCopies: subDemand + form.bulkCounterDemand });
              }}
            >
              {db.agents.filter((a) => a.status !== 'Archived').map((a) => (
                <option key={a.id} value={a.id}>{a.ref} — {a.agentAlias}</option>
              ))}
            </Select>
          </Field>
          <Field label="Subscriber Demand (Derived)" hint="Auto-calculated from active plans">
            <Input type="number" min={0} value={form.subscriberDemand} onChange={(e) => setForm({ ...form, subscriberDemand: Number(e.target.value) })} />
          </Field>
          <Field label="Bulk / Counter Demand">
            <Input type="number" min={0} value={form.bulkCounterDemand} onChange={(e) => setForm({ ...form, bulkCounterDemand: Number(e.target.value) })} />
          </Field>
          <Field label="Allocated Copies" required>
            <Input type="number" min={0} value={form.allocatedCopies} onChange={(e) => setForm({ ...form, allocatedCopies: Number(e.target.value) })} />
          </Field>
          <Field label="Pickup Count (at Depot)">
            <Input type="number" min={0} value={form.pickupCount} onChange={(e) => setForm({ ...form, pickupCount: Number(e.target.value) })} />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Pressroom shortage or substitute route notes..." />
          </Field>
        </form>
      </Modal>

      {/* Pickup Modal */}
      <Modal
        open={Boolean(pickupTarget)}
        onClose={() => setPickupTarget(null)}
        title={`Record Depot Pickup — ${pickupTarget?.ref}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPickupTarget(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (pickupTarget) {
                  recordPickup(pickupTarget.id, pickupCount);
                  setPickupTarget(null);
                }
              }}
            >
              Confirm Pickup
            </Button>
          </>
        }
      >
        <Field label={`Pickup Count (Allocated: ${pickupTarget?.allocatedCopies ?? 0})`}>
          <Input type="number" min={0} value={pickupCount} onChange={(e) => setPickupCount(Number(e.target.value))} />
        </Field>
      </Modal>
    </div>
  );
}
