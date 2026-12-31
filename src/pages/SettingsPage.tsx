import { useRef, useState } from 'react';
import {
  Download,
  RotateCcw,
  Save,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
} from '../components/ui';
import { DEMO_ROLE_LIST } from '../domain/permissions';
import { downloadTextFile } from '../lib/exporters';
import { formatDateTime } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

export function SettingsPage() {
  const {
    db,
    updateSettings,
    addBranch,
    exportBackupJson,
    restoreBackupJson,
    resetDemoData,
    pushToast,
  } = useAppStore();

  const [tab, setTab] = useState<'brand' | 'branches' | 'roles' | 'policies' | 'audit' | 'backup'>('brand');
  const [resetOpen, setResetOpen] = useState(false);
  const [restoreError, setRestoreError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const [brandForm, setBrandForm] = useState({
    companyName: db.settings.companyName,
    productName: db.settings.productName,
    tagline: db.settings.tagline,
    gstinDemoPlaceholder: db.settings.gstinDemoPlaceholder,
    defaultTaxLabel: db.settings.defaultTaxLabel,
    defaultTaxRate: db.settings.defaultTaxRate,
    theme: db.settings.theme,
  });

  const [policyForm, setPolicyForm] = useState({
    expiryWarningDays: db.settings.expiryWarningDays,
    defaultCommissionPercent: db.settings.defaultCommissionPercent,
    invoicePrefix: db.settings.invoicePrefix,
    allocationPrefix: db.settings.allocationPrefix,
    editionPrefix: db.settings.editionPrefix,
    subscriberPrefix: db.settings.subscriberPrefix,
    agentPrefix: db.settings.agentPrefix,
    deliveryPrefix: db.settings.deliveryPrefix,
  });

  const [newBranch, setNewBranch] = useState({
    code: '',
    name: '',
    city: '',
    zoneLabel: '',
    dispatchCutoff: '04:30',
  });

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = restoreBackupJson(text);
    if (!res.ok) {
      setRestoreError(res.error ?? 'Backup validation failed.');
      pushToast({ title: 'Restore failed safely', description: 'Existing data was not modified.', variant: 'error' });
    } else {
      setRestoreError('');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration & Local Data"
        title="Settings, Roles & Backup"
        description="Configure branding, depot branches, numbering prefixes, GST-style demo tax placeholders, audit history and JSON backup/restore."
      />

      <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-hairline)] pb-2">
        {(
          [
            ['brand', 'Brand & Print'],
            ['branches', 'Depots / Branches'],
            ['roles', 'Demo Roles Matrix'],
            ['policies', 'Policies & Numbering'],
            ['audit', 'Activity Audit Log'],
            ['backup', 'Backup & Reset'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              tab === k ? 'bg-ink-700 text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'brand' && (
        <Card className="p-5 max-w-2xl space-y-4">
          <h2 className="font-editorial text-base font-bold">Company, Branding & Tax Demo Profile</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Company Name">
              <Input value={brandForm.companyName} onChange={(e) => setBrandForm({ ...brandForm, companyName: e.target.value })} />
            </Field>
            <Field label="Product Name">
              <Input value={brandForm.productName} onChange={(e) => setBrandForm({ ...brandForm, productName: e.target.value })} />
            </Field>
            <Field label="Tagline" className="sm:col-span-2">
              <Input value={brandForm.tagline} onChange={(e) => setBrandForm({ ...brandForm, tagline: e.target.value })} />
            </Field>
            <Field label="GSTIN Demo Placeholder">
              <Input value={brandForm.gstinDemoPlaceholder} onChange={(e) => setBrandForm({ ...brandForm, gstinDemoPlaceholder: e.target.value })} />
            </Field>
            <Field label="Appearance Theme">
              <Select value={brandForm.theme} onChange={(e) => setBrandForm({ ...brandForm, theme: e.target.value as 'light' | 'dark' })}>
                <option value="light">Newsprint Ivory (Light)</option>
                <option value="dark">Pressroom Ink (Dark)</option>
              </Select>
            </Field>
            <Field label="Default Tax Label (Demo)">
              <Input value={brandForm.defaultTaxLabel} onChange={(e) => setBrandForm({ ...brandForm, defaultTaxLabel: e.target.value })} />
            </Field>
            <Field label="Default Tax Rate (%)">
              <Input type="number" min={0} max={28} step={0.5} value={brandForm.defaultTaxRate} onChange={(e) => setBrandForm({ ...brandForm, defaultTaxRate: Number(e.target.value) })} />
            </Field>
          </div>
          <Button variant="primary" size="sm" onClick={() => updateSettings(brandForm)}>
            <Save className="h-3.5 w-3.5" /> Save Brand Settings
          </Button>
        </Card>
      )}

      {tab === 'branches' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {db.branches.map((b) => (
              <Card key={b.id} className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-press-600">{b.code}</span>
                  <Badge tone="green">Active</Badge>
                </div>
                <div className="font-editorial font-bold text-base">{b.name}</div>
                <div className="text-xs text-[var(--text-secondary)]">{b.city} · {b.zoneLabel}</div>
                <div className="text-[11px] text-[var(--text-muted)]">Dispatch cutoff: {b.dispatchCutoff}</div>
              </Card>
            ))}
          </div>
          <Card className="p-4 max-w-2xl space-y-3">
            <h3 className="text-sm font-bold">Add Depot Branch</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Code"><Input value={newBranch.code} onChange={(e) => setNewBranch({ ...newBranch, code: e.target.value.toUpperCase() })} placeholder="TRZ-E" /></Field>
              <Field label="Name"><Input value={newBranch.name} onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })} placeholder="Trichy East Depot" /></Field>
              <Field label="City"><Input value={newBranch.city} onChange={(e) => setNewBranch({ ...newBranch, city: e.target.value })} placeholder="Tiruchirappalli" /></Field>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                const res = addBranch({ ...newBranch, active: true });
                if (res.ok) setNewBranch({ code: '', name: '', city: '', zoneLabel: '', dispatchCutoff: '04:30' });
                else pushToast({ title: res.error ?? 'Error', variant: 'error' });
              }}
            >
              Add Branch
            </Button>
          </Card>
        </div>
      )}

      {tab === 'roles' && (
        <Card className="overflow-hidden">
          <div className="p-3 bg-amber-50 dark:bg-amber-950/35 border-b border-amber-200 dark:border-amber-800 text-xs flex items-center gap-2 text-amber-900 dark:text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <strong>Demo roles — not secure authentication.</strong> Switch roles from the header bar to preview UI guards.
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {DEMO_ROLE_LIST.map((role) => (
              <div key={role.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm">{role.label}</div>
                  <div className="text-xs text-[var(--text-secondary)]">{role.description}</div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {Object.entries(role.permissions)
                    .filter(([, acts]) => acts.length > 0)
                    .map(([mod]) => (
                      <Badge key={mod} tone="neutral">{mod}</Badge>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'policies' && (
        <Card className="p-5 max-w-2xl space-y-4">
          <h2 className="font-editorial text-base font-bold">Operational Policies & Reference Prefixes</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Expiry Warning (days)">
              <Input type="number" min={1} value={policyForm.expiryWarningDays} onChange={(e) => setPolicyForm({ ...policyForm, expiryWarningDays: Number(e.target.value) })} />
            </Field>
            <Field label="Default Commission (%)">
              <Input type="number" min={0} max={60} step={0.5} value={policyForm.defaultCommissionPercent} onChange={(e) => setPolicyForm({ ...policyForm, defaultCommissionPercent: Number(e.target.value) })} />
            </Field>
            <Field label="Edition Prefix">
              <Input value={policyForm.editionPrefix} onChange={(e) => setPolicyForm({ ...policyForm, editionPrefix: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="Subscriber Prefix">
              <Input value={policyForm.subscriberPrefix} onChange={(e) => setPolicyForm({ ...policyForm, subscriberPrefix: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="Agent Prefix">
              <Input value={policyForm.agentPrefix} onChange={(e) => setPolicyForm({ ...policyForm, agentPrefix: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="Allocation Prefix">
              <Input value={policyForm.allocationPrefix} onChange={(e) => setPolicyForm({ ...policyForm, allocationPrefix: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="Delivery Prefix">
              <Input value={policyForm.deliveryPrefix} onChange={(e) => setPolicyForm({ ...policyForm, deliveryPrefix: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="Invoice Prefix">
              <Input value={policyForm.invoicePrefix} onChange={(e) => setPolicyForm({ ...policyForm, invoicePrefix: e.target.value.toUpperCase() })} />
            </Field>
          </div>
          <Button variant="primary" size="sm" onClick={() => updateSettings(policyForm)}>
            <Save className="h-3.5 w-3.5" /> Save Policies
          </Button>
        </Card>
      )}

      {tab === 'audit' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] text-left text-[var(--text-secondary)]">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Timestamp</th>
                  <th className="px-3 py-2.5 font-semibold">Role</th>
                  <th className="px-3 py-2.5 font-semibold">Module</th>
                  <th className="px-3 py-2.5 font-semibold">Action</th>
                  <th className="px-3 py-2.5 font-semibold">Ref</th>
                  <th className="px-3 py-2.5 font-semibold">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {db.auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums text-[var(--text-muted)]">{formatDateTime(l.timestamp)}</td>
                    <td className="px-3 py-2 capitalize">{l.actorRole.replace(/_/g, ' ')}</td>
                    <td className="px-3 py-2 capitalize">{l.module}</td>
                    <td className="px-3 py-2"><Badge tone="neutral">{l.action}</Badge></td>
                    <td className="px-3 py-2 font-bold tabular-nums">{l.entityRef}</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">{l.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'backup' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="p-5 space-y-3">
            <h2 className="font-editorial text-base font-bold">JSON Backup & Restore</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Export your complete local workspace database as JSON. Restore validates schema and relationship integrity before replacing current records.
            </p>
            <div className="text-[11px] text-[var(--text-muted)]">
              Last saved: {formatDateTime(db.lastSavedAt)} · Schema v{db.schemaVersion}
            </div>
            {restoreError && (
              <div className="p-2.5 rounded bg-press-50 border border-press-200 text-xs text-press-700">
                {restoreError}
              </div>
            )}
            <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleRestoreFile} />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => downloadTextFile('leo-newscirculate-backup.json', exportBackupJson())}
              >
                <Download className="h-3.5 w-3.5" /> Export Backup JSON
              </Button>
              <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" /> Restore Backup JSON
              </Button>
            </div>
          </Card>

          <Card className="p-5 space-y-3 border-t-[3px] border-t-press-600">
            <h2 className="font-editorial text-base font-bold text-press-700 dark:text-red-400">
              Reset Demo Data
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Restores all editions, subscriptions, agents, allocations, delivery reconciliations, billing records and settings back to the initial synthetic dataset.
            </p>
            <Button variant="danger" size="sm" onClick={() => setResetOpen(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
            </Button>
          </Card>
        </div>
      )}

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Confirm Demo Data Reset"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                resetDemoData();
                setResetOpen(false);
              }}
            >
              Yes, Reset Everything
            </Button>
          </>
        }
      >
        <p className="text-xs text-[var(--text-secondary)]">
          This will overwrite any local edits you created in this browser session with the default fictional seed dataset.
        </p>
      </Modal>
    </div>
  );
}
