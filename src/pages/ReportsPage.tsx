import { useMemo, useState } from 'react';
import { BarChart3, Download, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Button, Card, Input, PageHeader, statusTone } from '../components/ui';
import { exportToCSV, exportToExcel } from '../lib/exporters';
import { formatINR, formatNumber } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

type ReportTab = 'circulation' | 'returns' | 'billing' | 'expiry';

export function ReportsPage() {
  const { db, activeBranchId } = useAppStore();
  const [tab, setTab] = useState<ReportTab>('circulation');
  const [dateFrom, setDateFrom] = useState('2026-12-01');
  const [dateTo, setDateTo] = useState('2027-01-31');

  const matchBranch = (bId: string) => activeBranchId === 'ALL' || bId === activeBranchId;

  const circRows = useMemo(
    () =>
      db.allocations
        .filter((a) => matchBranch(a.branchId) && a.issueDate >= dateFrom && a.issueDate <= dateTo)
        .map((a) => ({
          Ref: a.ref,
          IssueDate: a.issueDate,
          Edition: db.editions.find((e) => e.id === a.editionId)?.title ?? '—',
          Agent: db.agents.find((x) => x.id === a.agentId)?.agentAlias ?? '—',
          SubDemand: a.subscriberDemand,
          BulkDemand: a.bulkCounterDemand,
          Allocated: a.allocatedCopies,
          Shortage: a.shortageCount,
          Status: a.status,
        })),
    [db, activeBranchId, dateFrom, dateTo]
  );

  const returnRows = useMemo(
    () =>
      db.deliveries
        .filter((d) => matchBranch(d.branchId) && d.recordedDate >= dateFrom && d.recordedDate <= dateTo)
        .map((d) => ({
          Ref: d.ref,
          Date: d.recordedDate,
          Agent: db.agents.find((a) => a.id === d.agentId)?.agentAlias ?? '—',
          Allocated: d.allocatedSnapshot,
          Delivered: d.deliveredCount,
          Returned: d.returnedUnsoldCount,
          Damaged: d.damagedLostCount,
          Variance: d.varianceCount,
          Status: d.reviewStatus,
        })),
    [db, activeBranchId, dateFrom, dateTo]
  );

  const billingRows = useMemo(
    () =>
      db.billings
        .filter((b) => matchBranch(b.branchId) && b.paymentStatus !== 'Voided')
        .map((b) => ({
          Ref: b.ref,
          PartyType: b.partyType,
          Party: b.partyAlias,
          Period: b.issueOrPeriod,
          GrossINR: b.grossCharge,
          CommissionINR: b.commissionAmount,
          NetINR: b.netPayable,
          PaidINR: b.paidAmount,
          BalanceINR: b.balanceAmount,
          Status: b.paymentStatus,
        })),
    [db, activeBranchId]
  );

  const expiryRows = useMemo(
    () =>
      db.subscriptions
        .filter((s) => matchBranch(s.branchId) && s.status !== 'Archived')
        .map((s) => ({
          Ref: s.ref,
          Subscriber: s.subscriberAlias,
          Edition: db.editions.find((e) => e.id === s.editionId)?.title ?? '—',
          CopiesPerDay: s.copiesPerDay,
          EndDate: s.endDate,
          Term: s.term,
          Status: s.status,
        })),
    [db, activeBranchId]
  );

  const activeRows =
    tab === 'circulation' ? circRows : tab === 'returns' ? returnRows : tab === 'billing' ? billingRows : expiryRows;

  const chartData = useMemo(() => {
    if (tab === 'circulation') {
      return circRows.slice(0, 10).map((r) => ({
        name: r.Ref,
        Allocated: r.Allocated,
        Shortage: r.Shortage,
      }));
    }
    if (tab === 'returns') {
      return returnRows.slice(0, 10).map((r) => ({
        name: r.Ref,
        Delivered: r.Delivered,
        Returned: r.Returned,
      }));
    }
    if (tab === 'billing') {
      return billingRows.slice(0, 10).map((r) => ({
        name: r.Ref,
        Paid: r.PaidINR,
        Balance: r.BalanceINR,
      }));
    }
    return expiryRows.slice(0, 10).map((r) => ({
      name: r.Ref,
      CopiesPerDay: r.CopiesPerDay,
    }));
  }, [tab, circRows, returnRows, billingRows, expiryRows]);

  const handleExportCSV = () => exportToCSV(`leo-report-${tab}`, activeRows);
  const handleExportXLSX = () => exportToExcel(`leo-report-${tab}`, tab, activeRows);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Analytics & Reconciliation"
        title="Report Centre"
        description="Operational circulation, return ratios, settlement balances and subscription expiry reports — exports match the exact filtered rows shown below."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportCSV}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="primary" size="sm" onClick={handleExportXLSX}>
              <Download className="h-3.5 w-3.5" /> Excel
            </Button>
          </>
        }
      />

      <Card className="p-3 flex flex-wrap items-center gap-2.5 no-print">
        {(
          [
            ['circulation', 'Copy Allocation'],
            ['returns', 'Delivery & Returns'],
            ['billing', 'Billing & Dues'],
            ['expiry', 'Subscription Expiry'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
              tab === k ? 'bg-ink-700 text-white' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            {label}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)]">From</span>
          <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-auto py-1 text-xs" />
          <span className="text-[var(--text-muted)]">To</span>
          <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-auto py-1 text-xs" />
        </div>
      </Card>

      {/* Chart */}
      <Card className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <BarChart3 className="h-4 w-4 text-ink-700 dark:text-ink-200" />
          <h2 className="font-editorial text-base font-bold">Visual Breakdown ({activeRows.length} rows)</h2>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData as Record<string, string | number>[]}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
              <Tooltip contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)', fontSize: '12px' }} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {tab === 'circulation' && (
                <>
                  <Bar dataKey="Allocated" fill="#162a45" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Shortage" fill="#b91c1c" radius={[3, 3, 0, 0]} />
                </>
              )}
              {tab === 'returns' && (
                <>
                  <Bar dataKey="Delivered" fill="#15803d" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Returned" fill="#b91c1c" radius={[3, 3, 0, 0]} />
                </>
              )}
              {tab === 'billing' && (
                <>
                  <Bar dataKey="Paid" fill="#15803d" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Balance" fill="#b91c1c" radius={[3, 3, 0, 0]} />
                </>
              )}
              {tab === 'expiry' && <Bar dataKey="CopiesPerDay" fill="#162a45" radius={[3, 3, 0, 0]} />}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Data Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] text-left text-[var(--text-secondary)]">
              <tr>
                {Object.keys(activeRows[0] ?? { Info: '' }).map((h) => (
                  <th key={h} className="px-3 py-2.5 font-semibold whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {activeRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-[var(--bg-subtle)]/35">
                  {Object.entries(row).map(([k, v]) => (
                    <td key={k} className="px-3 py-2 whitespace-nowrap tabular-nums">
                      {k === 'Status' ? (
                        <Badge tone={statusTone(String(v))}>{String(v)}</Badge>
                      ) : k.endsWith('INR') ? (
                        formatINR(Number(v))
                      ) : typeof v === 'number' ? (
                        formatNumber(v)
                      ) : (
                        String(v)
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
