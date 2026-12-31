import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarClock,
  ClipboardCheck,
  Grid3x3,
  Newspaper,
  ReceiptIndianRupee,
  RotateCcw,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AllocationMatrix } from '../components/AllocationMatrix';
import { Badge, Button, Card, PageHeader, StatCard, statusTone } from '../components/ui';
import { computeDashboardKPIs } from '../domain/calculations';
import { formatDate, formatINR, formatNumber, todayISO } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

export function DashboardPage() {
  const { db, activeBranchId, generateDailyDemand } = useAppStore();
  const navigate = useNavigate();

  const scope = useMemo(() => {
    const match = (bId: string) => activeBranchId === 'ALL' || bId === activeBranchId;
    return {
      editions: db.editions.filter((e) => match(e.branchId)),
      subscriptions: db.subscriptions.filter((s) => match(s.branchId)),
      agents: db.agents.filter((a) => match(a.branchId)),
      allocations: db.allocations.filter((a) => match(a.branchId)),
      deliveries: db.deliveries.filter((d) => match(d.branchId)),
      billings: db.billings.filter((b) => match(b.branchId)),
      auditLogs: db.auditLogs.filter((l) => match(l.branchId)),
    };
  }, [db, activeBranchId]);

  const kpis = useMemo(
    () =>
      computeDashboardKPIs({
        subscriptions: scope.subscriptions,
        allocations: scope.allocations,
        deliveries: scope.deliveries,
        billings: scope.billings,
        today: todayISO(),
        expiryWarningDays: db.settings.expiryWarningDays,
      }),
    [scope, db.settings.expiryWarningDays]
  );

  // Chart 1: Edition-wise Allocated vs Delivered vs Returns
  const editionChartData = useMemo(() => {
    return scope.editions
      .filter((e) => e.status !== 'Archived')
      .map((ed) => {
        const alloc = scope.allocations
          .filter((a) => a.editionId === ed.id && a.status !== 'Cancelled')
          .reduce((s, a) => s + a.allocatedCopies, 0);
        const deliv = scope.deliveries
          .filter((d) => d.editionId === ed.id)
          .reduce((s, d) => s + d.deliveredCount, 0);
        const ret = scope.deliveries
          .filter((d) => d.editionId === ed.id)
          .reduce((s, d) => s + d.returnedUnsoldCount, 0);
        return {
          name: ed.title.length > 16 ? `${ed.title.slice(0, 15)}…` : ed.title,
          fullName: `${ed.title} (${ed.editionName})`,
          Allocated: alloc,
          Delivered: deliv,
          Returns: ret,
        };
      })
      .filter((row) => row.Allocated > 0 || row.Delivered > 0);
  }, [scope]);

  // Chart 2: Billing Status Breakdown
  const billingBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const b of scope.billings) {
      if (b.paymentStatus === 'Voided') continue;
      counts[b.paymentStatus] = (counts[b.paymentStatus] ?? 0) + b.netPayable;
    }
    const palette: Record<string, string> = {
      Paid: '#15803d',
      'Partially Paid': '#d97706',
      Posted: '#1e3a5f',
      Overdue: '#b91c1c',
      Draft: '#64748b',
    };
    return Object.entries(counts).map(([name, value]) => ({
      name,
      value: Math.round(value),
      color: palette[name] ?? '#1e3a5f',
    }));
  }, [scope.billings]);

  const pendingQueue = useMemo(
    () =>
      scope.deliveries.filter(
        (d) =>
          d.reviewStatus === 'Flagged' ||
          d.reviewStatus === 'Pending Review' ||
          d.reviewStatus === 'Reopened'
      ),
    [scope.deliveries]
  );

  const overdueBillings = useMemo(
    () => scope.billings.filter((b) => b.paymentStatus === 'Overdue'),
    [scope.billings]
  );

  const activeBranchName =
    activeBranchId === 'ALL'
      ? 'All Depots (Combined)'
      : db.branches.find((b) => b.id === activeBranchId)?.name ?? 'Selected Depot';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Morning Circulation Desk · ${activeBranchName}`}
        title="Edition & Agent Circulation Command"
        description="Live local metrics derived from your stored editions, subscriptions, copy allocations, delivery reconciliations and settlements."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => generateDailyDemand('2026-12-31', activeBranchId)}
            >
              <Grid3x3 className="h-3.5 w-3.5" />
              Refresh Demand
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate('/assistant')}>
              <Bot className="h-3.5 w-3.5" />
              Local Assistant
            </Button>
            <Button variant="primary" size="sm" onClick={() => navigate('/allocations')}>
              Manage Allocations
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </>
        }
      />

      {/* Primary KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3.5" aria-label="Key circulation metrics">
        <StatCard
          label="Active Subscriptions"
          value={formatNumber(kpis.activeSubscriptions)}
          sublabel={`${scope.subscriptions.length} total records`}
          icon={Users}
          accent="ink"
          onClick={() => navigate('/subscribers')}
        />
        <StatCard
          label="Editions Allocated"
          value={formatNumber(kpis.editionsAllocated)}
          sublabel={kpis.totalShortages > 0 ? `${kpis.totalShortages} copies short` : 'All demand covered'}
          icon={Newspaper}
          accent={kpis.totalShortages > 0 ? 'red' : 'ink'}
          onClick={() => navigate('/allocations')}
        />
        <StatCard
          label="Delivered Copies"
          value={formatNumber(kpis.deliveredCopies)}
          sublabel={`${scope.deliveries.length} route sheets`}
          icon={ClipboardCheck}
          accent="green"
          onClick={() => navigate('/deliveries')}
        />
        <StatCard
          label="Unsold Returns"
          value={formatNumber(kpis.returnsCount)}
          sublabel={`${kpis.returnRatePct}% of reconciled`}
          icon={RotateCcw}
          accent="amber"
          onClick={() => navigate('/deliveries')}
        />
        <StatCard
          label="Agent Dues"
          value={formatINR(kpis.agentDues)}
          sublabel={overdueBillings.length > 0 ? `${overdueBillings.length} overdue` : 'Current'}
          icon={ReceiptIndianRupee}
          accent={overdueBillings.length > 0 ? 'red' : 'ink'}
          onClick={() => navigate('/billing')}
        />
        <StatCard
          label="Expiring Soon"
          value={formatNumber(kpis.expiringSoon)}
          sublabel={`Next ${db.settings.expiryWarningDays} days`}
          icon={CalendarClock}
          accent={kpis.expiringSoon > 0 ? 'amber' : 'green'}
          onClick={() => navigate('/subscribers')}
        />
      </section>

      {/* Centerpiece: Edition x Agent Allocation Matrix */}
      <Card className="overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-subtle)]/40">
          <div>
            <h2 className="font-editorial text-base font-bold text-[var(--text-primary)]">
              Edition × Agent Allocation Matrix
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Consolidated bundle allocations across active routes. Red cells indicate shortages needing pressroom action.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate('/allocations')}>
            Open Full Workbench
          </Button>
        </div>
        <AllocationMatrix
          editions={scope.editions}
          agents={scope.agents}
          allocations={scope.allocations}
          compact
          onCellClick={() => navigate('/allocations')}
        />
      </Card>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-editorial text-base font-bold text-[var(--text-primary)]">
                Edition Volume: Allocated vs Delivered vs Returns
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Actual copy counts aggregated from stored allocations and delivery records
              </p>
            </div>
          </div>
          <div className="h-[270px] w-full">
            {editionChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                No allocation records in this depot filter.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={editionChartData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Allocated" fill="#162a45" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Delivered" fill="#15803d" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Returns" fill="#b91c1c" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="p-4">
          <h2 className="font-editorial text-base font-bold text-[var(--text-primary)]">
            Billing Value by Status
          </h2>
          <p className="text-xs text-[var(--text-muted)] mb-3">
            Excludes voided documents (INR)
          </p>
          <div className="h-[230px] w-full">
            {billingBreakdown.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                No billing records yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={billingBreakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={2}
                  >
                    {billingBreakdown.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val) => formatINR(Number(val ?? 0))}
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="space-y-1.5 mt-2">
            {billingBreakdown.map((b) => (
              <div key={b.name} className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: b.color }} />
                  {b.name}
                </span>
                <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatINR(b.value)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </section>

      {/* Operational Queues */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Pending Reviews & Exceptions */}
        <Card className="overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between bg-[var(--bg-subtle)]/40">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-press-600" />
              <h2 className="font-editorial text-sm font-bold text-[var(--text-primary)]">
                Delivery Audit & Exception Queue
              </h2>
            </div>
            <Badge tone={pendingQueue.length > 0 ? 'red' : 'green'}>
              {pendingQueue.length} open
            </Badge>
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {pendingQueue.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                All delivery & return records have been approved.
              </div>
            ) : (
              pendingQueue.slice(0, 5).map((d) => {
                const agent = db.agents.find((a) => a.id === d.agentId);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => navigate('/deliveries')}
                    className="w-full text-left px-4 py-3 hover:bg-[var(--bg-subtle)]/50 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold tabular-nums text-[var(--text-primary)]">
                          {d.ref}
                        </span>
                        <span className="text-xs text-[var(--text-secondary)] truncate">
                          {agent?.agentAlias ?? 'Agent'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                        {d.exceptions || `Variance: ${d.varianceCount} copies`}
                      </p>
                    </div>
                    <Badge tone={statusTone(d.reviewStatus)}>{d.reviewStatus}</Badge>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        {/* Recent Activity Log */}
        <Card className="overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between bg-[var(--bg-subtle)]/40">
            <h2 className="font-editorial text-sm font-bold text-[var(--text-primary)]">
              Recent Operational Activity
            </h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/settings')}>
              Full Audit Log
            </Button>
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {scope.auditLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="px-4 py-2.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-[var(--text-primary)]">
                    <span className="font-semibold tabular-nums">{log.entityRef}</span> ·{' '}
                    <span className="text-[var(--text-secondary)]">{log.summary}</span>
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)] mt-0.5 capitalize">
                    {log.actorRole.replace(/_/g, ' ')} · {log.module} · {formatDate(log.timestamp)}
                  </div>
                </div>
                <Badge tone="neutral">{log.action}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </section>
    </div>
  );
}
