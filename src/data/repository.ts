import { createSeedDatabase, CURRENT_SCHEMA_VERSION } from './seed';
import type { PersistedDatabase } from '../domain/types';

export const STORAGE_KEY = 'leo_newscirculate_db_v1';

export interface DataRepository {
  load(): PersistedDatabase;
  save(db: PersistedDatabase): void;
  reset(): PersistedDatabase;
  validateBackup(rawJson: string): {
    ok: boolean;
    data?: PersistedDatabase;
    errors: string[];
  };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function validateDatabaseIntegrity(data: unknown): {
  ok: boolean;
  data?: PersistedDatabase;
  errors: string[];
} {
  const errors: string[] = [];
  if (!isObject(data)) {
    return { ok: false, errors: ['Backup root must be a valid JSON object.'] };
  }

  const requiredArrays: (keyof PersistedDatabase)[] = [
    'branches',
    'editions',
    'subscriptions',
    'agents',
    'allocations',
    'deliveries',
    'billings',
    'auditLogs',
    'notifications',
    'communications',
  ];

  for (const key of requiredArrays) {
    if (!Array.isArray(data[key])) {
      errors.push(`Missing or invalid collection array: "${key}".`);
    }
  }

  if (!isObject(data.settings)) {
    errors.push('Missing or invalid "settings" object.');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const db = data as unknown as PersistedDatabase;

  // Relationship integrity checks
  const branchIds = new Set(db.branches.map((b) => b.id));
  const editionIds = new Set(db.editions.map((e) => e.id));
  const agentIds = new Set(db.agents.map((a) => a.id));
  const allocIds = new Set(db.allocations.map((a) => a.id));

  for (const e of db.editions) {
    if (!e.id || !e.ref) errors.push('Edition record missing id or ref.');
    if (!branchIds.has(e.branchId)) errors.push(`Edition ${e.ref} references unknown branch ${e.branchId}.`);
  }
  for (const a of db.agents) {
    if (!a.id || !a.ref) errors.push('Agent record missing id or ref.');
    if (!branchIds.has(a.branchId)) errors.push(`Agent ${a.ref} references unknown branch ${a.branchId}.`);
  }
  for (const s of db.subscriptions) {
    if (!s.id || !s.ref) errors.push('Subscription record missing id or ref.');
    if (!editionIds.has(s.editionId)) errors.push(`Subscription ${s.ref} references unknown edition ${s.editionId}.`);
    if (!agentIds.has(s.agentId)) errors.push(`Subscription ${s.ref} references unknown agent ${s.agentId}.`);
  }
  for (const al of db.allocations) {
    if (!editionIds.has(al.editionId)) errors.push(`Allocation ${al.ref} references unknown edition ${al.editionId}.`);
    if (!agentIds.has(al.agentId)) errors.push(`Allocation ${al.ref} references unknown agent ${al.agentId}.`);
  }
  for (const dlv of db.deliveries) {
    if (!allocIds.has(dlv.allocationId)) {
      errors.push(`Delivery ${dlv.ref} references unknown allocation ${dlv.allocationId}.`);
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors: errors.slice(0, 12) };
  }

  return {
    ok: true,
    data: {
      ...db,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    },
    errors: [],
  };
}

export class LocalStorageRepository implements DataRepository {
  load(): PersistedDatabase {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedDatabase();
        this.save(seed);
        return seed;
      }
      const parsed = JSON.parse(raw);
      const checked = validateDatabaseIntegrity(parsed);
      if (checked.ok && checked.data) {
        return checked.data;
      }
      // Safe fallback without silently overwriting if caller wants to inspect; on initial corrupt state, re-seed
      const seed = createSeedDatabase();
      this.save(seed);
      return seed;
    } catch {
      const seed = createSeedDatabase();
      this.save(seed);
      return seed;
    }
  }

  save(db: PersistedDatabase): void {
    try {
      const payload: PersistedDatabase = {
        ...db,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        lastSavedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      console.error('LocalStorage save failed:', err);
    }
  }

  reset(): PersistedDatabase {
    const seed = createSeedDatabase();
    this.save(seed);
    return seed;
  }

  validateBackup(rawJson: string) {
    try {
      const parsed = JSON.parse(rawJson);
      return validateDatabaseIntegrity(parsed);
    } catch (err) {
      return {
        ok: false,
        errors: [`Invalid JSON syntax: ${err instanceof Error ? err.message : 'Unable to parse file'}`],
      };
    }
  }
}

/**
 * Future integration seam: replace LocalStorageRepository with an authorized
 * REST/GraphQL backend adapter implementing DataRepository without redesigning UI pages.
 */
export const appRepository: DataRepository = new LocalStorageRepository();
