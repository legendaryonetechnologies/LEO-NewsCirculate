import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { buildAllocationMatrix } from '../domain/calculations';
import type { Agent, CopyAllocation, Edition } from '../domain/types';
import { cn, formatNumber } from '../lib/utils';

interface AllocationMatrixProps {
  editions: Edition[];
  agents: Agent[];
  allocations: CopyAllocation[];
  issueDate?: string;
  compact?: boolean;
  onCellClick?: (editionId: string, agentId: string, existing?: CopyAllocation[]) => void;
}

export function AllocationMatrix({
  editions,
  agents,
  allocations,
  issueDate,
  compact = false,
  onCellClick,
}: AllocationMatrixProps) {
  const matrix = buildAllocationMatrix(editions, agents, allocations, issueDate);

  if (matrix.editions.length === 0 || matrix.agents.length === 0) {
    return (
      <div className="p-8 text-center text-xs text-[var(--text-muted)]">
        No active editions or route agents in the selected depot scope to build the matrix.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 bg-[var(--bg-subtle)] border-b border-r border-[var(--border-hairline)] px-3 py-2.5 text-left font-semibold text-[var(--text-secondary)] min-w-[180px]">
              Agent Route \ Edition
            </th>
            {matrix.editions.map((ed) => (
              <th
                key={ed.id}
                className="bg-[var(--bg-subtle)] border-b border-r border-[var(--border-hairline)] px-2.5 py-2 text-left min-w-[125px] last:border-r-0"
              >
                <div className="font-editorial font-bold text-[var(--text-primary)] text-[12px] leading-tight truncate max-w-[140px]">
                  {ed.title}
                </div>
                <div className="text-[10px] text-[var(--text-muted)] font-normal flex items-center justify-between gap-1 mt-0.5">
                  <span className="truncate">{ed.editionName}</span>
                  <span className="tabular-nums font-medium">{ed.ref}</span>
                </div>
              </th>
            ))}
            <th className="bg-[var(--bg-subtle)] border-b border-l border-[var(--border-hairline)] px-3 py-2.5 text-right font-semibold text-[var(--text-primary)] min-w-[90px]">
              Row Total
            </th>
          </tr>
        </thead>
        <tbody>
          {matrix.agents.map((ag) => {
            let rowAlloc = 0;
            let rowShort = 0;
            return (
              <tr key={ag.id} className="hover:bg-[var(--bg-subtle)]/35 transition-colors">
                <td className="sticky left-0 z-10 bg-[var(--bg-surface)] border-b border-r border-[var(--border-hairline)] px-3 py-2">
                  <div className="font-semibold text-[var(--text-primary)] truncate max-w-[175px]">
                    {ag.agentAlias}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)] flex items-center justify-between gap-1 mt-0.5">
                    <span className="truncate">{ag.area}</span>
                    <span className="tabular-nums">Cap {formatNumber(ag.capacity)}</span>
                  </div>
                </td>
                {matrix.editions.map((ed) => {
                  const cell = matrix.getCell(ed.id, ag.id);
                  if (cell) {
                    rowAlloc += cell.allocatedCopies;
                    rowShort += cell.shortageCount;
                  }
                  const hasShort = Boolean(cell?.hasShortage);
                  const isReconciled = cell?.records.every((r) => r.status === 'Reconciled');
                  return (
                    <td
                      key={ed.id}
                      className="border-b border-r border-[var(--border-hairline)] p-1 last:border-r-0 align-top"
                    >
                      <button
                        type="button"
                        onClick={() => onCellClick?.(ed.id, ag.id, cell?.records)}
                        className={cn(
                          'w-full rounded px-2 py-1.5 text-left transition-all cursor-pointer border',
                          !cell &&
                            'border-dashed border-[var(--border-hairline)] bg-transparent text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]',
                          cell &&
                            hasShort &&
                            'bg-press-50 border-press-200 text-press-800 dark:bg-press-900/35 dark:border-press-700 dark:text-red-200',
                          cell &&
                            !hasShort &&
                            isReconciled &&
                            'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200',
                          cell &&
                            !hasShort &&
                            !isReconciled &&
                            'bg-ink-50 border-ink-200 text-ink-800 dark:bg-ink-800/50 dark:border-ink-600 dark:text-ink-100'
                        )}
                      >
                        {!cell ? (
                          <div className="text-[10px] text-center py-1 opacity-70">+ Assign</div>
                        ) : (
                          <div className="space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold tabular-nums text-[12px]">
                                {formatNumber(cell.allocatedCopies)}
                              </span>
                              {hasShort ? (
                                <AlertTriangle className="h-3 w-3 text-press-600 dark:text-red-400 shrink-0" />
                              ) : isReconciled ? (
                                <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              ) : (
                                <Clock className="h-3 w-3 text-ink-500 dark:text-ink-300 shrink-0" />
                              )}
                            </div>
                            {!compact && (
                              <div className="text-[10px] opacity-80 tabular-nums">
                                Sub {cell.subscriberDemand} · Blk {cell.bulkCounterDemand}
                              </div>
                            )}
                            {hasShort && (
                              <div className="text-[10px] font-semibold text-press-700 dark:text-red-300 tabular-nums">
                                -{cell.shortageCount} short
                              </div>
                            )}
                          </div>
                        )}
                      </button>
                    </td>
                  );
                })}
                <td className="border-b border-l border-[var(--border-hairline)] px-3 py-2 text-right tabular-nums bg-[var(--bg-subtle)]/30">
                  <div className="font-bold text-[var(--text-primary)]">{formatNumber(rowAlloc)}</div>
                  {rowShort > 0 && (
                    <div className="text-[10px] font-semibold text-press-600 dark:text-red-400">
                      -{formatNumber(rowShort)} short
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="flex flex-wrap items-center gap-4 px-3 py-2 text-[11px] text-[var(--text-muted)] border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/30">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-200 border border-emerald-400" />
          Reconciled
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-ink-100 border border-ink-400" />
          Allocated / Picked Up
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-press-100 border border-press-500" />
          Shortage Flagged
        </span>
        <span className="ml-auto italic">Click any cell to inspect or edit allocation</span>
      </div>
    </div>
  );
}
