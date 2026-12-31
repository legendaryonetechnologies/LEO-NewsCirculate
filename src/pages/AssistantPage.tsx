import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Bot, Send, ShieldAlert } from 'lucide-react';
import { Badge, Button, Card, Input, PageHeader } from '../components/ui';
import { computeDashboardKPIs } from '../domain/calculations';
import { formatINR, formatNumber, todayISO } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

interface AssistantReply {
  id: string;
  question: string;
  summary: string;
  filterExplanation: string;
  items: { ref: string; label: string; meta: string; route: string }[];
  actionRoute?: string;
  actionLabel?: string;
}

const SUGGESTED = [
  'Which allocations have shortages?',
  'Show flagged or pending delivery reviews',
  'Which subscriptions are expiring soon?',
  'What are the overdue invoices and agent dues?',
  'Summarize circulation KPIs for this depot',
];

export function AssistantPage() {
  const { db, activeBranchId } = useAppStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<AssistantReply[]>([]);

  const scopeLabel =
    activeBranchId === 'ALL'
      ? 'All Depots (Combined)'
      : db.branches.find((b) => b.id === activeBranchId)?.name ?? activeBranchId;

  const matchBranch = (bId: string) => activeBranchId === 'ALL' || bId === activeBranchId;

  const answerQuestion = (rawQ: string) => {
    const q = rawQ.trim();
    if (!q) return;
    const ql = q.toLowerCase();

    let reply: AssistantReply = {
      id: `${Date.now()}`,
      question: q,
      summary: '',
      filterExplanation: `Scope: ${scopeLabel} · Local rule-based selector query (no external AI).`,
      items: [],
    };

    if (ql.includes('shortage') || ql.includes('short') || ql.includes('allocation')) {
      const list = db.allocations.filter(
        (a) => matchBranch(a.branchId) && a.status !== 'Cancelled' && a.shortageCount > 0
      );
      const total = list.reduce((s, a) => s + a.shortageCount, 0);
      reply.summary =
        list.length > 0
          ? `Found ${list.length} allocation record(s) with shortages totalling ${formatNumber(total)} copies.`
          : 'No allocation shortages exist in the selected depot scope.';
      reply.items = list.map((a) => ({
        ref: a.ref,
        label: db.editions.find((e) => e.id === a.editionId)?.title ?? a.editionId,
        meta: `${a.shortageCount} copies short · ${db.agents.find((x) => x.id === a.agentId)?.agentAlias ?? ''}`,
        route: '/allocations',
      }));
      reply.actionRoute = '/allocations';
      reply.actionLabel = 'Open Daily Copy Allocation';
    } else if (ql.includes('flagged') || ql.includes('review') || ql.includes('return') || ql.includes('variance')) {
      const list = db.deliveries.filter(
        (d) =>
          matchBranch(d.branchId) &&
          (d.reviewStatus === 'Flagged' || d.reviewStatus === 'Pending Review' || d.reviewStatus === 'Reopened')
      );
      reply.summary = `Found ${list.length} delivery/return record(s) awaiting manual audit or flagged for variance.`;
      reply.items = list.map((d) => ({
        ref: d.ref,
        label: db.agents.find((a) => a.id === d.agentId)?.agentAlias ?? d.agentId,
        meta: `${d.reviewStatus} · Variance: ${d.varianceCount} · ${d.exceptions || 'No note'}`,
        route: '/deliveries',
      }));
      reply.actionRoute = '/deliveries';
      reply.actionLabel = 'Open Delivery & Returns';
    } else if (ql.includes('expir') || ql.includes('renew') || ql.includes('subscription')) {
      const list = db.subscriptions.filter(
        (s) => matchBranch(s.branchId) && (s.status === 'Expiring Soon' || s.status === 'Expired')
      );
      reply.summary = `Found ${list.length} subscription(s) expiring within ${db.settings.expiryWarningDays} days or already expired.`;
      reply.items = list.map((s) => ({
        ref: s.ref,
        label: s.subscriberAlias,
        meta: `${s.status} · Ends ${s.endDate} · ${s.copiesPerDay} copies/day`,
        route: '/subscribers',
      }));
      reply.actionRoute = '/subscribers';
      reply.actionLabel = 'Open Subscribers & Plans';
    } else if (ql.includes('overdue') || ql.includes('due') || ql.includes('invoice') || ql.includes('billing') || ql.includes('agent')) {
      const list = db.billings.filter(
        (b) => matchBranch(b.branchId) && b.balanceAmount > 0 && b.paymentStatus !== 'Voided' && b.paymentStatus !== 'Draft'
      );
      const total = list.reduce((s, b) => s + b.balanceAmount, 0);
      reply.summary = `Found ${list.length} open invoice/statement record(s) with total balance due of ${formatINR(total)}.`;
      reply.items = list.map((b) => ({
        ref: b.ref,
        label: `${b.partyAlias} (${b.partyType})`,
        meta: `${b.paymentStatus} · Balance ${formatINR(b.balanceAmount)} · Due ${b.dueDate}`,
        route: '/billing',
      }));
      reply.actionRoute = '/billing';
      reply.actionLabel = 'Open Billing & Settlement';
    } else if (ql.includes('kpi') || ql.includes('summary') || ql.includes('summarize') || ql.includes('overview')) {
      const k = computeDashboardKPIs({
        subscriptions: db.subscriptions.filter((s) => matchBranch(s.branchId)),
        allocations: db.allocations.filter((a) => matchBranch(a.branchId)),
        deliveries: db.deliveries.filter((d) => matchBranch(d.branchId)),
        billings: db.billings.filter((b) => matchBranch(b.branchId)),
        today: todayISO(),
        expiryWarningDays: db.settings.expiryWarningDays,
      });
      reply.summary = `Summary for ${scopeLabel}: ${k.activeSubscriptions} active subscriptions, ${formatNumber(k.editionsAllocated)} copies allocated (${k.totalShortages} short), ${formatNumber(k.deliveredCopies)} delivered, ${formatNumber(k.returnsCount)} returned (${k.returnRatePct}%), agent dues ${formatINR(k.agentDues)}, ${k.expiringSoon} expiring soon.`;
      reply.actionRoute = '/';
      reply.actionLabel = 'Back to Circulation Desk';
    } else {
      reply.summary =
        'I cannot answer that question from stored circulation records. Try one of the suggested queries about shortages, flagged delivery reviews, expiring subscriptions, overdue invoices, or depot KPIs.';
    }

    setHistory((prev) => [reply, ...prev]);
    setQuery('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Simulated Local Assistant — No External AI"
        title="Circulation Query Assistant (Demo)"
        description="Rule-based local search over your stored fictional records. Returns verified counts, linked references and explanations without calling any external model."
      />

      <div className="p-3 rounded-lg bg-ink-50 dark:bg-ink-800/50 border border-ink-200 dark:border-ink-700 text-xs flex items-start gap-2.5">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-ink-700 dark:text-ink-200" />
        <div>
          <strong>Simulated local assistant — no external AI.</strong> Responses are generated strictly from deterministic selectors over local browser records. Does not provide financial, legal, or predictive advice.
        </div>
      </div>

      <Card className="p-4 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            answerQuestion(query);
          }}
          className="flex gap-2"
        >
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask about shortages, overdue dues, expiring subscriptions, or flagged returns..."
            className="flex-1"
          />
          <Button type="submit" variant="primary">
            <Send className="h-3.5 w-3.5" /> Query
          </Button>
        </form>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => answerQuestion(s)}
              className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--bg-subtle)] border border-[var(--border-hairline)] hover:border-ink-400 text-[var(--text-secondary)] cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>
      </Card>

      <div className="space-y-4">
        {history.map((h) => (
          <Card key={h.id} className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs font-semibold text-press-600">Q: {h.question}</div>
              <Badge tone="ink"><Bot className="h-3 w-3" /> Rule-Based</Badge>
            </div>
            <p className="text-sm text-[var(--text-primary)]">{h.summary}</p>
            <div className="text-[11px] text-[var(--text-muted)]">{h.filterExplanation}</div>
            {h.items.length > 0 && (
              <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-md">
                {h.items.map((it) => (
                  <button
                    key={it.ref}
                    type="button"
                    onClick={() => navigate(it.route)}
                    className="w-full text-left px-3 py-2 hover:bg-[var(--bg-subtle)]/50 flex items-center justify-between gap-2 text-xs cursor-pointer"
                  >
                    <div>
                      <span className="font-bold tabular-nums">{it.ref}</span> · {it.label}
                      <div className="text-[10px] text-[var(--text-muted)]">{it.meta}</div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                  </button>
                ))}
              </div>
            )}
            {h.actionRoute && (
              <div>
                <Button variant="outline" size="sm" onClick={() => navigate(h.actionRoute!)}>
                  {h.actionLabel} <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
