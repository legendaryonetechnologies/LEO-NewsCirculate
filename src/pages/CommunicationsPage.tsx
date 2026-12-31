import { useState } from 'react';
import { CheckCircle2, Copy, MessageSquareText, Plus, ShieldAlert } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Field,
  Modal,
  PageHeader,
  Select,
  Textarea,
  statusTone,
} from '../components/ui';
import type { CommunicationDraft } from '../domain/types';
import { formatDateTime } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

export function CommunicationsPage() {
  const { db, activeBranchId, createCommunicationDraft, updateCommunicationDraft, pushToast } = useAppStore();
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    recipientType: 'Agent' as 'Agent' | 'Subscriber',
    recipientId: db.agents[0]?.id ?? '',
    eventType: 'Shortage Alert' as CommunicationDraft['eventType'],
    message:
      '[DEMO] LEO NewsCirculate Alert: Please review today’s morning bundle allocation and confirm pickup status.',
  });

  const drafts = db.communications.filter((c) => activeBranchId === 'ALL' || c.branchId === activeBranchId);

  const handleCopy = async (draft: CommunicationDraft) => {
    try {
      await navigator.clipboard.writeText(draft.message);
      updateCommunicationDraft(draft.id, { status: 'Copied' });
      pushToast({ title: `Draft ${draft.ref} copied`, description: 'No external message was sent.', variant: 'info' });
    } catch {
      pushToast({ title: 'Copy unavailable', description: 'Select the text manually to copy.', variant: 'warning' });
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const entity =
      form.recipientType === 'Agent'
        ? db.agents.find((a) => a.id === form.recipientId)
        : db.subscriptions.find((s) => s.id === form.recipientId);
    if (!entity) return;
    createCommunicationDraft({
      branchId: entity.branchId,
      channel: 'WhatsApp Demo',
      recipientType: form.recipientType,
      recipientId: entity.id,
      recipientAlias:
        form.recipientType === 'Agent'
          ? (entity as (typeof db.agents)[0]).agentAlias
          : (entity as (typeof db.subscriptions)[0]).subscriberAlias,
      recipientPlaceholder: entity.contactPlaceholder,
      eventType: form.eventType,
      message: form.message,
      status: 'Draft',
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Local Notification Drafts"
        title="Communications Workspace (Demo)"
        description="Compose and preview WhatsApp notification demo messages for renewals, shortages and invoices using fictional aliases only."
        actions={
          <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> New WhatsApp Demo Draft
          </Button>
        }
      />

      <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <strong>Simulated Local Demo Only:</strong> This workspace never sends real WhatsApp messages, SMS, or emails, and holds no external credentials. Actions update local draft status only.
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {drafts.map((d) => (
          <Card key={d.id} className="p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <MessageSquareText className="h-4 w-4 text-emerald-700" />
                  <span className="text-xs font-bold tabular-nums">{d.ref}</span>
                  <Badge tone="neutral">{d.eventType}</Badge>
                </div>
                <div className="text-sm font-semibold mt-1">
                  {d.recipientAlias}{' '}
                  <span className="text-xs font-normal text-[var(--text-muted)]">({d.recipientPlaceholder})</span>
                </div>
              </div>
              <Badge tone={statusTone(d.status)}>{d.status}</Badge>
            </div>
            <div className="rounded-lg bg-[#eaf6ec] dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 p-3 text-xs leading-relaxed text-slate-900 dark:text-emerald-100">
              {d.message}
            </div>
            <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--text-muted)]">
              <span>{formatDateTime(d.updatedAt)}</span>
              <div className="flex items-center gap-1.5">
                <Button variant="secondary" size="sm" onClick={() => handleCopy(d)}>
                  <Copy className="h-3.5 w-3.5" /> Copy Text
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    updateCommunicationDraft(d.id, { status: 'Simulated Sent' });
                    pushToast({ title: `${d.ref} marked Simulated Sent`, description: 'Local state only — nothing sent externally.', variant: 'info' });
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark Simulated Sent
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New WhatsApp Notification Demo Draft"
        subtitle="Preview message text using fictional recipient alias."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate}>Save Draft</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <Field label="Recipient Type">
            <Select
              value={form.recipientType}
              onChange={(e) => {
                const rt = e.target.value as 'Agent' | 'Subscriber';
                const id = rt === 'Agent' ? db.agents[0]?.id ?? '' : db.subscriptions[0]?.id ?? '';
                setForm({ ...form, recipientType: rt, recipientId: id });
              }}
            >
              <option value="Agent">Agent</option>
              <option value="Subscriber">Subscriber</option>
            </Select>
          </Field>
          <Field label="Recipient Alias (Opt-in checked)">
            <Select value={form.recipientId} onChange={(e) => setForm({ ...form, recipientId: e.target.value })}>
              {form.recipientType === 'Agent'
                ? db.agents.map((a) => <option key={a.id} value={a.id}>{a.ref} — {a.agentAlias}</option>)
                : db.subscriptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.ref} — {s.subscriberAlias} {s.whatsappOptIn ? '' : '(Opted out)'}
                    </option>
                  ))}
            </Select>
          </Field>
          <Field label="Event Type">
            <Select
              value={form.eventType}
              onChange={(e) => setForm({ ...form, eventType: e.target.value as CommunicationDraft['eventType'] })}
            >
              <option value="Shortage Alert">Shortage Alert</option>
              <option value="Renewal Reminder">Renewal Reminder</option>
              <option value="Allocation Dispatch">Allocation Dispatch</option>
              <option value="Invoice Notice">Invoice Notice</option>
              <option value="Pause Confirmation">Pause Confirmation</option>
            </Select>
          </Field>
          <Field label="Message Text (Demo)">
            <Textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
