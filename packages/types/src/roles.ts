// ============================================================
// WMCH Pro — Role & Permission Definitions
// Single source of truth for RBAC across API + frontend
// ============================================================

import type { Role } from './models';

/**
 * All permissions in the system.
 * Format: "resource:action"
 */
export const PERMISSIONS = {
  // Leads
  'leads:read': 'View leads list and details',
  'leads:write': 'Create and update leads',
  'leads:delete': 'Delete leads',

  // Applications
  'applications:read': 'View all applications',
  'applications:write': 'Update application data',
  'applications:approve': 'Approve or reject applications',
  'applications:own': 'View/edit own application only',

  // Students
  'students:read': 'View student list and profiles',
  'students:write': 'Create and update students',
  'students:own': 'View own student profile only',

  // Faculty
  'faculty:read': 'View faculty list and profiles',
  'faculty:write': 'Create and update faculty',
  'faculty:own': 'View/edit own faculty profile only',

  // Attendance
  'attendance:read': 'View all attendance records',
  'attendance:write': 'Mark attendance for classes',
  'attendance:own': 'View own attendance only',

  // Exams & Results
  'exams:read': 'View all exams',
  'exams:write': 'Create and manage exams',
  'results:read': 'View all results',
  'results:write': 'Enter and update results',
  'results:own': 'View own results only',

  // Finance
  'fees:read': 'View all fee records',
  'fees:write': 'Manage fee structures',
  'fees:own': 'View own fee records and pay',
  'payments:read': 'View all payments',

  // Coupons
  'coupons:read': 'View coupons',
  'coupons:write': 'Create and manage coupons',

  // Content
  'news:read': 'View news',
  'news:write': 'Create and manage news',
  'notices:read': 'View notices',
  'notices:write': 'Create and manage notices',
  'notices:own': 'Create notices for own class',

  // Batches
  'batches:read': 'View batches',
  'batches:write': 'Create and manage batches',

  // Subjects
  'subjects:read': 'View subjects',
  'subjects:write': 'Create and manage subjects',

  // Timetable
  'timetable:read': 'View timetable',
  'timetable:write': 'Create and manage timetable',

  // Programs & Admission Cycles
  'programs:read': 'View programs and admission cycles',
  'programs:write': 'Create and manage programs and cycles',

  // Settings
  'settings:read': 'View app settings',
  'settings:write': 'Update app settings',

  // Users
  'users:read': 'View user accounts',
  'users:write': 'Create and manage user accounts',
} as const;

export type Permission = keyof typeof PERMISSIONS;

/**
 * Role → Permission mapping.
 * This is the single source of truth for what each role can do.
 */
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  ADMIN: Object.keys(PERMISSIONS) as Permission[], // Full access

  MODERATOR: [
    'leads:read', 'leads:write', 'leads:delete',
    'applications:read', 'applications:write', 'applications:approve',
    'students:read', // View only, for admission context
  ],

  TEACHER: [
    'students:read',
    'faculty:own',
    'attendance:read', 'attendance:write',
    'exams:read', 'exams:write',
    'results:read', 'results:write',
    'notices:read', 'notices:own',
    'batches:read', 'subjects:read', 'timetable:read',
  ],

  STUDENT: [
    'applications:own',
    'students:own',
    'attendance:own',
    'results:own',
    'fees:own',
    'notices:read',
    'news:read',
  ],
} as const;

/**
 * Check if a role has a specific permission.
 */
export function hasPermission(role: Role, permission: Permission, customPermissions?: string[]): boolean {
  if (role === 'ADMIN') return true; // Admin always has full access
  if (customPermissions && customPermissions.length > 0) {
    return customPermissions.includes(permission);
  }
  return ROLE_PERMISSIONS[role].includes(permission);
}

/**
 * Check if a role has ALL of the specified permissions.
 */
export function hasAllPermissions(role: Role, permissions: Permission[], customPermissions?: string[]): boolean {
  return permissions.every((p) => hasPermission(role, p, customPermissions));
}

/**
 * Check if a role has ANY of the specified permissions.
 */
export function hasAnyPermission(role: Role, permissions: Permission[], customPermissions?: string[]): boolean {
  return permissions.some((p) => hasPermission(role, p, customPermissions));
}

/**
 * Routes that each role is allowed to access in the portal.
 * Used by Next.js middleware for page-level RBAC.
 */
export const ROLE_ALLOWED_ROUTES: Record<Role, readonly string[]> = {
  ADMIN: ['/admin'],
  MODERATOR: ['/moderator', '/admin'],
  TEACHER: ['/teacher'],
  STUDENT: ['/student'],
} as const;

/**
 * The landing page after login for each role.
 */
export const ROLE_LANDING_PAGE: Record<Role, string> = {
  ADMIN: '/admin/dashboard',
  MODERATOR: '/admin/dashboard',
  TEACHER: '/teacher',
  STUDENT: '/student',
} as const;
