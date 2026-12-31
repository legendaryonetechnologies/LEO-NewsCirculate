import { useMemo, useState } from 'react';
import {
  Archive,
  Copy,
  Download,
  Edit3,
  Eye,
  LayoutGrid,
  List,
  Newspaper,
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
  SlideOver,
  Textarea,
  statusTone,
} from '../components/ui';
import { hasPermission } from '../domain/permissions';
import type { Edition, EditionStatus, LanguageOption, PublicationSchedule } from '../domain/types';
import { exportToCSV } from '../lib/exporters';
import { formatDate, formatINR, formatNumber, todayISO } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

const LANGUAGES: LanguageOption[] = ['English', 'Tamil', 'Telugu', 'Hindi', 'Bilingual (EN/TA)'];
const SCHEDULES: PublicationSchedule[] = ['Daily', 'Weekday', 'Weekend', 'Sunday Special', 'Weekly'];
const STATUSES: EditionStatus[] = ['Active', 'Scheduled', 'Closed', 'Archived'];

export function EditionsPage() {
  const {
    db,
    activeBranchId,
    activeRole,
    globalSearch,
    createEdition,
    updateEdition,
    duplicateEdition,
    toggleArchiveEdition,
  } = useAppStore();

  const canCreate = hasPermission(activeRole, 'editions', 'create');
  const canEdit = hasPermission(activeRole, 'editions', 'edit');
  const canArchive = hasPermission(activeRole, 'editions', 'archive');

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [langFilter, setLangFilter] = useState<string>('ALL');
  const [localSearch, setLocalSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Edition | null>(null);
  const [detail, setDetail] = useState<Edition | null>(null);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    branchId: activeBranchId === 'ALL' ? db.branches[0]?.id ?? 'br-chn' : activeBranchId,
    title: '',
    editionName: '',
    issueDate: todayISO(),
    language: 'English' as LanguageOption,
    coverPrice: 6,
    schedule: 'Daily' as PublicationSchedule,
    printRunCapacity: 2500,
    status: 'Active' as EditionStatus,
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = (localSearch || globalSearch).trim().toLowerCase();
    return db.editions.filter((e) => {
      if (activeBranchId !== 'ALL' && e.branchId !== activeBranchId) return false;
      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
      if (langFilter !== 'ALL' && e.language !== langFilter) return false;
      if (q) {
        const hay = `${e.ref} ${e.title} ${e.editionName} ${e.language} ${e.schedule}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.editions, activeBranchId, statusFilter, langFilter, localSearch, globalSearch]);

  const openCreate = () => {
    setEditing(null);
    setFormError('');
    setForm({
      branchId: activeBranchId === 'ALL' ? db.branches[0]?.id ?? 'br-chn' : activeBranchId,
      title: '',
      editionName: '',
      issueDate: todayISO(),
      language: 'English',
      coverPrice: 6,
      schedule: 'Daily',
      printRunCapacity: 2500,
      status: 'Active',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEdit = (ed: Edition) => {
    setEditing(ed);
    setFormError('');
    setForm({
      branchId: ed.branchId,
      title: ed.title,
      editionName: ed.editionName,
      issueDate: ed.issueDate,
      language: ed.language,
      coverPrice: ed.coverPrice,
      schedule: ed.schedule,
      printRunCapacity: ed.printRunCapacity,
      status: ed.status,
      notes: ed.notes ?? '',
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.editionName.trim()) {
      setFormError('Publication title and edition name are required.');
      return;
    }
    if (form.coverPrice <= 0) {
      setFormError('Cover price must be greater than ₹0.');
      return;
    }
    const res = editing
      ? updateEdition(editing.id, { ...form, active: form.status === 'Active' || form.status === 'Scheduled' })
      : createEdition({ ...form, active: form.status === 'Active' || form.status === 'Scheduled' });
    if (!res.ok) {
      setFormError(res.error ?? 'Failed to save edition.');
      return;
    }
    setFormOpen(false);
  };

  const handleExport = () => {
    exportToCSV(
      'leo-editions-catalogue',
      filtered.map((e) => ({
        Ref: e.ref,
        Title: e.title,
        Edition: e.editionName,
        IssueDate: e.issueDate,
        Language: e.language,
        CoverPriceINR: e.coverPrice,
        Schedule: e.schedule,
        Capacity: e.printRunCapacity,
        Status: e.status,
      }))
    );
  };

  const detailSubs = detail ? db.subscriptions.filter((s) => s.editionId === detail.id) : [];
  const detailAllocs = detail ? db.allocations.filter((a) => a.editionId === detail.id) : [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 01 · Publication Master"
        title="Edition & Publication Catalogue"
        description="Manage original fictional titles, edition schedules, issue dates, cover pricing and print run capacities."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
            {canCreate && (
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" />
                New Edition
              </Button>
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <Card className="p-3 flex flex-wrap items-center gap-2.5">
        <Input
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
          placeholder="Filter by title, ref, edition..."
          className="max-w-xs py-1.5 text-xs"
        />
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-auto py-1.5 text-xs"
          aria-label="Filter by status"
        >
          <option value="ALL">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
        <Select
          value={langFilter}
          onChange={(e) => setLangFilter(e.target.value)}
          className="w-auto py-1.5 text-xs"
          aria-label="Filter by language"
        >
          <option value="ALL">All Languages</option>
          {LANGUAGES.map((l) => (
            <option key={l} value={l}>{l}</option>
          ))}
        </Select>
        <div className="ml-auto flex items-center gap-1 border border-[var(--border-hairline)] rounded-md p-0.5 bg-[var(--bg-subtle)]">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded cursor-pointer ${viewMode === 'grid' ? 'bg-[var(--bg-surface)] shadow-xs text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}
            aria-label="Catalogue card view"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`p-1.5 rounded cursor-pointer ${viewMode === 'table' ? 'bg-[var(--bg-surface)] shadow-xs text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}
            aria-label="Table view"
          >
            <List className="h-3.5 w-3.5" />
          </button>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Newspaper}
            title="No editions match your filters"
            description="Adjust the status, language, or search filter, or register a new fictional edition."
            action={canCreate ? <Button variant="primary" size="sm" onClick={openCreate}>Add Edition</Button> : undefined}
          />
        </Card>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((ed) => {
            const branch = db.branches.find((b) => b.id === ed.branchId);
            const allocatedTotal = db.allocations
              .filter((a) => a.editionId === ed.id && a.status !== 'Cancelled')
              .reduce((s, a) => s + a.allocatedCopies, 0);
            const subCount = db.subscriptions.filter((s) => s.editionId === ed.id && s.status !== 'Archived').length;
            const utilPct = ed.printRunCapacity > 0 ? Math.min(100, Math.round((allocatedTotal / ed.printRunCapacity) * 100)) : 0;

            return (
              <Card key={ed.id} className="flex flex-col overflow-hidden border-t-[3px] border-t-ink-700">
                <div className="p-4 flex-1 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-bold tracking-wider text-press-600 tabular-nums">
                      {ed.ref} · {branch?.code ?? 'DEPOT'}
                    </span>
                    <Badge tone={statusTone(ed.status)}>{ed.status}</Badge>
                  </div>
                  <div>
                    <h3 className="font-editorial text-lg font-bold text-[var(--text-primary)] leading-snug">
                      {ed.title}
                    </h3>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {ed.editionName} · {ed.language}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border-hairline)] text-xs">
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Cover</div>
                      <div className="font-bold tabular-nums">{formatINR(ed.coverPrice, true)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Issue</div>
                      <div className="font-semibold">{formatDate(ed.issueDate)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Schedule</div>
                      <div className="font-semibold">{ed.schedule}</div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[var(--text-muted)]">Allocated / Print Run</span>
                      <span className="font-semibold tabular-nums">
                        {formatNumber(allocatedTotal)} / {formatNumber(ed.printRunCapacity)} ({utilPct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div className="h-full bg-ink-700 dark:bg-ink-400 rounded-full" style={{ width: `${utilPct}%` }} />
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">{subCount} active/linked subscription plans</div>
                  </div>
                </div>
                <div className="px-3 py-2 bg-[var(--bg-subtle)]/50 border-t border-[var(--border-hairline)] flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setDetail(ed)}>
                    <Eye className="h-3.5 w-3.5" /> View
                  </Button>
                  {canEdit && (
                    <Button variant="ghost" size="sm" onClick={() => openEdit(ed)}>
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </Button>
                  )}
                  {canCreate && (
                    <Button variant="ghost" size="sm" onClick={() => duplicateEdition(ed.id)} title="Duplicate edition">
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  {canArchive && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-auto"
                      onClick={() => toggleArchiveEdition(ed.id)}
                      title={ed.status === 'Archived' ? 'Restore edition' : 'Archive edition'}
                    >
                      {ed.status === 'Archived' ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] text-left text-[var(--text-secondary)]">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Ref</th>
                  <th className="px-3 py-2.5 font-semibold">Publication Title</th>
                  <th className="px-3 py-2.5 font-semibold">Edition</th>
                  <th className="px-3 py-2.5 font-semibold">Issue Date</th>
                  <th className="px-3 py-2.5 font-semibold">Language</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Cover Price</th>
                  <th className="px-3 py-2.5 font-semibold">Schedule</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filtered.map((ed) => (
                  <tr key={ed.id} className="hover:bg-[var(--bg-subtle)]/35">
                    <td className="px-3 py-2.5 font-bold tabular-nums">{ed.ref}</td>
                    <td className="px-3 py-2.5 font-semibold text-[var(--text-primary)]">{ed.title}</td>
                    <td className="px-3 py-2.5 text-[var(--text-secondary)]">{ed.editionName}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(ed.issueDate)}</td>
                    <td className="px-3 py-2.5">{ed.language}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-semibold">{formatINR(ed.coverPrice, true)}</td>
                    <td className="px-3 py-2.5">{ed.schedule}</td>
                    <td className="px-3 py-2.5"><Badge tone={statusTone(ed.status)}>{ed.status}</Badge></td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <Button variant="ghost" size="sm" onClick={() => setDetail(ed)}>View</Button>
                      {canEdit && <Button variant="ghost" size="sm" onClick={() => openEdit(ed)}>Edit</Button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Edition ${editing.ref}` : 'Register New Edition'}
        subtitle="Original fictional publication metadata only — no copyrighted articles or assets."
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSubmit}>
              {editing ? 'Save Changes' : 'Create Edition'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {formError && (
            <div className="sm:col-span-2 p-2.5 rounded-md bg-press-50 border border-press-200 text-xs text-press-700 font-medium">
              {formError}
            </div>
          )}
          <Field label="Publication Title (Fictional)" required className="sm:col-span-2">
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. The Coromandel Chronicle"
            />
          </Field>
          <Field label="Edition Name" required>
            <Input
              value={form.editionName}
              onChange={(e) => setForm({ ...form, editionName: e.target.value })}
              placeholder="e.g. Morning Metro"
            />
          </Field>
          <Field label="Depot / Branch" required>
            <Select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
              {db.branches.map((b) => (
                <option key={b.id} value={b.id}>{b.code} — {b.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Issue Date" required>
            <Input type="date" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} />
          </Field>
          <Field label="Language" required>
            <Select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value as LanguageOption })}>
              {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Cover Price (INR)" required>
            <Input
              type="number"
              min={0.5}
              step={0.5}
              value={form.coverPrice}
              onChange={(e) => setForm({ ...form, coverPrice: Number(e.target.value) })}
            />
          </Field>
          <Field label="Print Run Capacity (Copies)" required>
            <Input
              type="number"
              min={0}
              value={form.printRunCapacity}
              onChange={(e) => setForm({ ...form, printRunCapacity: Number(e.target.value) })}
            />
          </Field>
          <Field label="Publication Schedule" required>
            <Select value={form.schedule} onChange={(e) => setForm({ ...form, schedule: e.target.value as PublicationSchedule })}>
              {SCHEDULES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Status" required>
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as EditionStatus })}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Dispatch or supplement notes..." />
          </Field>
        </form>
      </Modal>

      {/* Detail SlideOver */}
      <SlideOver
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.title ?? ''}
        subtitle={detail ? `${detail.ref} · ${detail.editionName} · ${detail.language}` : ''}
      >
        {detail && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone(detail.status)}>{detail.status}</Badge>
              <Badge tone="neutral">{detail.schedule}</Badge>
              <Badge tone="ink">{formatINR(detail.coverPrice, true)} / copy</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <Card className="p-3">
                <div className="text-[10px] text-[var(--text-muted)] uppercase">Issue Date</div>
                <div className="font-semibold mt-0.5">{formatDate(detail.issueDate)}</div>
              </Card>
              <Card className="p-3">
                <div className="text-[10px] text-[var(--text-muted)] uppercase">Print Run Capacity</div>
                <div className="font-semibold mt-0.5 tabular-nums">{formatNumber(detail.printRunCapacity)} copies</div>
              </Card>
            </div>
            {detail.notes && (
              <div className="text-xs text-[var(--text-secondary)] surface-subtle rounded-md p-3">
                {detail.notes}
              </div>
            )}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Linked Subscriptions ({detailSubs.length})
              </h3>
              <div className="space-y-1.5">
                {detailSubs.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">No subscriptions linked yet.</p>
                ) : (
                  detailSubs.map((s) => (
                    <div key={s.id} className="flex items-center justify-between text-xs p-2 rounded border border-[var(--border-hairline)]">
                      <div>
                        <span className="font-semibold">{s.ref}</span> · {s.subscriberAlias}
                        <div className="text-[10px] text-[var(--text-muted)]">{s.copiesPerDay} copies/day · {s.term}</div>
                      </div>
                      <Badge tone={statusTone(s.status)}>{s.status}</Badge>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Copy Allocations ({detailAllocs.length})
              </h3>
              <div className="space-y-1.5">
                {detailAllocs.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">No allocations created for this edition.</p>
                ) : (
                  detailAllocs.map((a) => {
                    const ag = db.agents.find((x) => x.id === a.agentId);
                    return (
                      <div key={a.id} className="flex items-center justify-between text-xs p-2 rounded border border-[var(--border-hairline)]">
                        <div>
                          <span className="font-semibold">{a.ref}</span> · {ag?.agentAlias ?? 'Agent'}
                          <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
                            {formatNumber(a.allocatedCopies)} allocated · {a.issueDate}
                          </div>
                        </div>
                        <Badge tone={statusTone(a.status)}>{a.status}</Badge>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </>
        )}
      </SlideOver>
    </div>
  );
}
