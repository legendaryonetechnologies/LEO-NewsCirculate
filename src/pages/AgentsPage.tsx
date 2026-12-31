import { useMemo, useState } from 'react';
import { Archive, Download, Edit3, Eye, MapPin, Plus, RotateCcw } from 'lucide-react';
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
import type { Agent, AgentStatus, DayCode } from '../domain/types';
import { exportToCSV } from '../lib/exporters';
import { formatINR, formatNumber } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

const ALL_DAYS: DayCode[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const AGENT_STATUSES: AgentStatus[] = ['Active', 'On Leave', 'Suspended', 'Archived'];

export function AgentsPage() {
  const { db, activeBranchId, activeRole, globalSearch, createAgent, updateAgent, archiveAgent } = useAppStore();
  const canCreate = hasPermission(activeRole, 'agents', 'create');
  const canEdit = hasPermission(activeRole, 'agents', 'edit');
  const canArchive = hasPermission(activeRole, 'agents', 'archive');

  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Agent | null>(null);
  const [detail, setDetail] = useState<Agent | null>(null);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    branchId: activeBranchId === 'ALL' ? db.branches[0]?.id ?? 'br-chn' : activeBranchId,
    agentAlias: '',
    area: '',
    stopsText: '',
    deliveryDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as DayCode[],
    capacity: 600,
    commissionType: 'Percentage' as 'Percentage' | 'Per Copy',
    commissionValue: db.settings.defaultCommissionPercent,
    status: 'Active' as AgentStatus,
    contactPlaceholder: '+91-90000-10999',
  });

  const filtered = useMemo(() => {
    const q = (localSearch || globalSearch).trim().toLowerCase();
    return db.agents.filter((a) => {
      if (activeBranchId !== 'ALL' && a.branchId !== activeBranchId) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (q) {
        const hay = `${a.ref} ${a.agentAlias} ${a.area} ${a.assignedStops.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.agents, activeBranchId, statusFilter, localSearch, globalSearch]);

  const openCreate = () => {
    setEditing(null);
    setFormError('');
    setForm({
      branchId: activeBranchId === 'ALL' ? db.branches[0]?.id ?? 'br-chn' : activeBranchId,
      agentAlias: '',
      area: '',
      stopsText: '',
      deliveryDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      capacity: 600,
      commissionType: 'Percentage',
      commissionValue: db.settings.defaultCommissionPercent,
      status: 'Active',
      contactPlaceholder: '+91-90000-10999',
    });
    setFormOpen(true);
  };

  const openEdit = (a: Agent) => {
    setEditing(a);
    setFormError('');
    setForm({
      branchId: a.branchId,
      agentAlias: a.agentAlias,
      area: a.area,
      stopsText: a.assignedStops.join(', '),
      deliveryDays: a.deliveryDays,
      capacity: a.capacity,
      commissionType: a.commissionType,
      commissionValue: a.commissionValue,
      status: a.status,
      contactPlaceholder: a.contactPlaceholder,
    });
    setFormOpen(true);
  };

  const toggleDay = (d: DayCode) => {
    setForm((prev) => ({
      ...prev,
      deliveryDays: prev.deliveryDays.includes(d)
        ? prev.deliveryDays.filter((x) => x !== d)
        : [...prev.deliveryDays, d],
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const stops = form.stopsText.split(',').map((s) => s.trim()).filter(Boolean);
    const payload = {
      branchId: form.branchId,
      agentAlias: form.agentAlias,
      area: form.area,
      assignedStops: stops.length ? stops : [`${form.area} Main Stand`],
      deliveryDays: form.deliveryDays.length ? form.deliveryDays : (['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as DayCode[]),
      capacity: form.capacity,
      commissionType: form.commissionType,
      commissionValue: form.commissionValue,
      status: form.status,
      contactPlaceholder: form.contactPlaceholder,
    };
    const res = editing ? updateAgent(editing.id, payload) : createAgent(payload);
    if (!res.ok) {
      setFormError(res.error ?? 'Failed to save agent.');
      return;
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 03 · Distribution Network"
        title="Agent & Route Registry"
        description="Maintain agent aliases, assigned drop stops, delivery days, daily capacity and commission rules. No live GPS tracking."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                exportToCSV(
                  'leo-agents-routes',
                  filtered.map((a) => ({
                    Ref: a.ref,
                    AgentAlias: a.agentAlias,
                    Area: a.area,
                    Stops: a.assignedStops.join(' | '),
                    DeliveryDays: a.deliveryDays.join(','),
                    Capacity: a.capacity,
                    Commission: `${a.commissionValue} ${a.commissionType === 'Percentage' ? '%' : 'INR/copy'}`,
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
                Register Agent
              </Button>
            )}
          </>
        }
      />

      <Card className="p-3 flex flex-wrap items-center gap-2.5">
        <Input
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
          placeholder="Search agent, area, stop..."
          className="max-w-xs py-1.5 text-xs"
        />
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto py-1.5 text-xs">
          <option value="ALL">All Statuses</option>
          {AGENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState icon={MapPin} title="No route agents found" description="Adjust filters or register a new agent route." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((ag) => {
            const allocSum = db.allocations
              .filter((a) => a.agentId === ag.id && a.status !== 'Cancelled')
              .reduce((s, a) => s + a.allocatedCopies, 0);
            const utilPct = ag.capacity > 0 ? Math.min(100, Math.round((allocSum / ag.capacity) * 100)) : 0;
            const branch = db.branches.find((b) => b.id === ag.branchId);
            return (
              <Card key={ag.id} className="flex flex-col overflow-hidden">
                <div className="p-4 flex-1 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-bold tabular-nums text-press-600">
                      {ag.ref} · {branch?.code ?? 'DEPOT'}
                    </span>
                    <Badge tone={statusTone(ag.status)}>{ag.status}</Badge>
                  </div>
                  <div>
                    <h3 className="font-editorial text-base font-bold text-[var(--text-primary)]">{ag.agentAlias}</h3>
                    <div className="text-xs text-[var(--text-secondary)] flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3 w-3 text-press-600" /> {ag.area}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {ag.assignedStops.map((st) => (
                      <span key={st} className="px-2 py-0.5 text-[10px] rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                        {st}
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-hairline)] text-xs">
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Commission Rule</div>
                      <div className="font-bold">
                        {ag.commissionType === 'Percentage'
                          ? `${ag.commissionValue}% of gross`
                          : `${formatINR(ag.commissionValue, true)} / copy`}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Days</div>
                      <div className="font-semibold text-[11px]">{ag.deliveryDays.length === 7 ? 'All 7 days' : ag.deliveryDays.join(', ')}</div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[var(--text-muted)]">Assigned / Capacity</span>
                      <span className="font-semibold tabular-nums">{formatNumber(allocSum)} / {formatNumber(ag.capacity)}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${utilPct >= 95 ? 'bg-press-600' : 'bg-ink-700'}`}
                        style={{ width: `${utilPct}%` }}
                      />
                    </div>
                  </div>
                </div>
                <div className="px-3 py-2 bg-[var(--bg-subtle)]/50 border-t border-[var(--border-hairline)] flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setDetail(ag)}><Eye className="h-3.5 w-3.5" /> View</Button>
                  {canEdit && <Button variant="ghost" size="sm" onClick={() => openEdit(ag)}><Edit3 className="h-3.5 w-3.5" /> Edit</Button>}
                  {canArchive && (
                    <Button variant="ghost" size="sm" className="ml-auto" onClick={() => archiveAgent(ag.id)}>
                      {ag.status === 'Archived' ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Agent ${editing.ref}` : 'Register Agent Route'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSubmit}>{editing ? 'Save Changes' : 'Register'}</Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {formError && (
            <div className="sm:col-span-2 p-2.5 rounded-md bg-press-50 border border-press-200 text-xs text-press-700">{formError}</div>
          )}
          <Field label="Agent Alias" required>
            <Input value={form.agentAlias} onChange={(e) => setForm({ ...form, agentAlias: e.target.value })} placeholder="e.g. K. Muthukumar Agency" />
          </Field>
          <Field label="Area / Belt" required>
            <Input value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="e.g. Mylapore East" />
          </Field>
          <Field label="Depot / Branch" required>
            <Select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
              {db.branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
            </Select>
          </Field>
          <Field label="Daily Capacity (Copies)" required>
            <Input type="number" min={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} />
          </Field>
          <Field label="Assigned Stops / Sites (comma separated)" className="sm:col-span-2">
            <Input value={form.stopsText} onChange={(e) => setForm({ ...form, stopsText: e.target.value })} placeholder="Luz Corner Stand, Kutchery Road Block A" />
          </Field>
          <Field label="Commission Type">
            <Select value={form.commissionType} onChange={(e) => setForm({ ...form, commissionType: e.target.value as 'Percentage' | 'Per Copy' })}>
              <option value="Percentage">Percentage (%)</option>
              <option value="Per Copy">Per Copy (INR)</option>
            </Select>
          </Field>
          <Field label={form.commissionType === 'Percentage' ? 'Commission (%)' : 'Commission (INR/Copy)'}>
            <Input type="number" step={0.1} min={0} value={form.commissionValue} onChange={(e) => setForm({ ...form, commissionValue: Number(e.target.value) })} />
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AgentStatus })}>
              {AGENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Contact Placeholder">
            <Input value={form.contactPlaceholder} onChange={(e) => setForm({ ...form, contactPlaceholder: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <div className="text-xs font-semibold text-[var(--text-secondary)] mb-1.5">Delivery Days</div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_DAYS.map((d) => {
                const active = form.deliveryDays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
                      active ? 'bg-ink-700 text-white border-ink-800' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </Modal>

      <SlideOver
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.agentAlias ?? ''}
        subtitle={detail ? `${detail.ref} · ${detail.area}` : ''}
      >
        {detail && (
          <>
            <div className="flex flex-wrap gap-2">
              <Badge tone={statusTone(detail.status)}>{detail.status}</Badge>
              <Badge tone="ink">Cap {formatNumber(detail.capacity)} copies</Badge>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Assigned Drops ({detail.assignedStops.length})
              </h3>
              <ul className="space-y-1 text-xs text-[var(--text-secondary)] list-disc pl-4">
                {detail.assignedStops.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Recent Allocations
              </h3>
              <div className="space-y-1.5">
                {db.allocations.filter((a) => a.agentId === detail.id).map((a) => (
                  <div key={a.id} className="flex items-center justify-between text-xs p-2 rounded border border-[var(--border-hairline)]">
                    <div>
                      <span className="font-semibold">{a.ref}</span> · {a.issueDate}
                      <div className="text-[10px] text-[var(--text-muted)] tabular-nums">{a.allocatedCopies} allocated (short {a.shortageCount})</div>
                    </div>
                    <Badge tone={statusTone(a.status)}>{a.status}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </SlideOver>
    </div>
  );
}
