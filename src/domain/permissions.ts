import type { DemoRoleId, ModuleKey, PermissionAction } from './types';

export interface RoleDefinition {
  id: DemoRoleId;
  label: string;
  shortLabel: string;
  description: string;
  permissions: Record<ModuleKey, PermissionAction[]>;
}

const ALL_ACTIONS: PermissionAction[] = [
  'view',
  'create',
  'edit',
  'approve',
  'review',
  'archive',
  'export',
  'configure',
];

const VIEW_EXPORT: PermissionAction[] = ['view', 'export'];

export const DEMO_ROLES: Record<DemoRoleId, RoleDefinition> = {
  super_admin: {
    id: 'super_admin',
    label: 'Super Admin (Demo)',
    shortLabel: 'Super Admin',
    description: 'Full access across all branches, settings, backup/restore and approvals.',
    permissions: {
      dashboard: ['view', 'export'],
      editions: ALL_ACTIONS,
      subscribers: ALL_ACTIONS,
      agents: ALL_ACTIONS,
      allocations: ALL_ACTIONS,
      deliveries: ALL_ACTIONS,
      billing: ALL_ACTIONS,
      reports: ['view', 'export'],
      communications: ['view', 'create', 'edit', 'export'],
      assistant: ['view'],
      settings: ALL_ACTIONS,
    },
  },
  business_admin: {
    id: 'business_admin',
    label: 'Business Admin (Demo)',
    shortLabel: 'Business Admin',
    description: 'Operational & billing control for assigned branch with settings configuration.',
    permissions: {
      dashboard: ['view', 'export'],
      editions: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      subscribers: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      agents: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      allocations: ['view', 'create', 'edit', 'approve', 'review', 'export'],
      deliveries: ['view', 'create', 'edit', 'approve', 'review', 'export'],
      billing: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      reports: VIEW_EXPORT,
      communications: ['view', 'create', 'edit'],
      assistant: ['view'],
      settings: ['view', 'edit', 'configure'],
    },
  },
  circulation_manager: {
    id: 'circulation_manager',
    label: 'Circulation Manager',
    shortLabel: 'Circ. Manager',
    description: 'Owns edition print runs, daily copy allocation, shortage reconciliation & delivery audits.',
    permissions: {
      dashboard: ['view', 'export'],
      editions: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      subscribers: ['view', 'edit', 'export'],
      agents: ['view', 'create', 'edit', 'approve', 'export'],
      allocations: ['view', 'create', 'edit', 'approve', 'review', 'export'],
      deliveries: ['view', 'create', 'edit', 'approve', 'review', 'export'],
      billing: VIEW_EXPORT,
      reports: VIEW_EXPORT,
      communications: ['view', 'create', 'edit'],
      assistant: ['view'],
      settings: ['view'],
    },
  },
  subscription_clerk: {
    id: 'subscription_clerk',
    label: 'Subscription Clerk',
    shortLabel: 'Sub. Clerk',
    description: 'Manages subscriber plans, renewals, delivery pauses and local renewal reminders.',
    permissions: {
      dashboard: ['view'],
      editions: ['view'],
      subscribers: ['view', 'create', 'edit', 'archive', 'export'],
      agents: ['view'],
      allocations: ['view'],
      deliveries: ['view'],
      billing: ['view', 'create'],
      reports: ['view'],
      communications: ['view', 'create', 'edit'],
      assistant: ['view'],
      settings: [],
    },
  },
  area_coordinator: {
    id: 'area_coordinator',
    label: 'Area Coordinator',
    shortLabel: 'Area Coord.',
    description: 'Coordinates agent routes, pickup counts, daily delivery updates and exceptions.',
    permissions: {
      dashboard: ['view'],
      editions: ['view'],
      subscribers: ['view'],
      agents: ['view', 'edit'],
      allocations: ['view', 'create', 'edit', 'review'],
      deliveries: ['view', 'create', 'edit', 'review'],
      billing: ['view'],
      reports: ['view'],
      communications: ['view', 'create'],
      assistant: ['view'],
      settings: [],
    },
  },
  delivery_agent: {
    id: 'delivery_agent',
    label: 'Delivery Agent (Demo)',
    shortLabel: 'Delivery Agent',
    description: 'Limited route view to check copy allocation and submit delivery/return counts.',
    permissions: {
      dashboard: ['view'],
      editions: ['view'],
      subscribers: [],
      agents: ['view'],
      allocations: ['view'],
      deliveries: ['view', 'create'],
      billing: ['view'],
      reports: [],
      communications: [],
      assistant: ['view'],
      settings: [],
    },
  },
  accounts: {
    id: 'accounts',
    label: 'Accounts',
    shortLabel: 'Accounts',
    description: 'Manages subscription invoices, agent commission statements, receipts and financial reports.',
    permissions: {
      dashboard: ['view', 'export'],
      editions: ['view'],
      subscribers: ['view', 'export'],
      agents: ['view', 'export'],
      allocations: ['view'],
      deliveries: ['view', 'review'],
      billing: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      reports: VIEW_EXPORT,
      communications: ['view', 'create'],
      assistant: ['view'],
      settings: ['view'],
    },
  },
  employee: {
    id: 'employee',
    label: 'Employee (Demo)',
    shortLabel: 'Employee',
    description: 'Read-oriented operational access for day-to-day desk staff.',
    permissions: {
      dashboard: ['view'],
      editions: ['view'],
      subscribers: ['view'],
      agents: ['view'],
      allocations: ['view'],
      deliveries: ['view'],
      billing: [],
      reports: ['view'],
      communications: ['view'],
      assistant: ['view'],
      settings: [],
    },
  },
};

export const DEMO_ROLE_LIST: RoleDefinition[] = Object.values(DEMO_ROLES);

export function hasPermission(
  roleId: DemoRoleId,
  module: ModuleKey,
  action: PermissionAction
): boolean {
  const role = DEMO_ROLES[roleId];
  if (!role) return false;
  return role.permissions[module]?.includes(action) ?? false;
}

export function canAccessRoute(roleId: DemoRoleId, module: ModuleKey): boolean {
  return hasPermission(roleId, module, 'view');
}
