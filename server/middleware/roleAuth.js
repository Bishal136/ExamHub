/**
 * roleAuth.js — Granular per-role permission middleware
 *
 * Provides individual named middleware functions for each admin tier
 * so routes can be guarded with a single, self-documenting import:
 *
 *   import { requireSuperAdmin, requireContentAdmin, requireModerator } from '../middleware/roleAuth.js';
 *
 * IMPORTANT: Each of these must be used AFTER `auth` or `adminAuth` so
 * that req.user is already populated by the time roleAuth runs.
 *
 * Role hierarchy (highest → lowest):
 *   super_admin > content_admin > moderator > student
 */

// ─── Helper ───────────────────────────────────────────────────────────────────

const denyAccess = (res, requiredRole) =>
  res.status(403).json({
    success: false,
    message: `অ্যাক্সেস নিষিদ্ধ: এই কাজটির জন্য "${requiredRole}" রোল প্রয়োজন। আপনার বর্তমান রোল অপর্যাপ্ত।`
  });

const notAuthenticated = (res) =>
  res.status(401).json({
    success: false,
    message: 'অ্যাক্সেস অস্বীকৃত: আপনি প্রমাণীকৃত নন। অনুগ্রহ করে প্রথমে লগইন করুন।'
  });

const suspended = (res) =>
  res.status(403).json({
    success: false,
    message: 'অ্যাক্সেস নিষিদ্ধ: আপনার অ্যাকাউন্ট স্থগিত করা হয়েছে। বিস্তারিত জানতে প্রশাসকের সাথে যোগাযোগ করুন।'
  });

// Pre-flight checks reused by all role guards
const preflight = (req, res) => {
  if (!req.user) { notAuthenticated(res); return false; }
  if (!req.user.isActive) { suspended(res); return false; }
  return true;
};

// ─── Individual role guards ────────────────────────────────────────────────────

/**
 * requireSuperAdmin
 * Only allows users with role === 'super_admin'.
 * Use for destructive/irreversible actions: delete questions, ban students, change global config.
 */
export const requireSuperAdmin = (req, res, next) => {
  if (!preflight(req, res)) return;
  if (req.user.role !== 'super_admin') return denyAccess(res, 'super_admin');
  next();
};

/**
 * requireContentAdmin
 * Allows super_admin OR content_admin.
 * Use for question CRUD, subject/chapter management, bulk uploads.
 */
export const requireContentAdmin = (req, res, next) => {
  if (!preflight(req, res)) return;
  const allowed = ['super_admin', 'content_admin'];
  if (!allowed.includes(req.user.role)) return denyAccess(res, 'content_admin');
  next();
};

/**
 * requireModerator
 * Allows super_admin, content_admin, OR moderator.
 * Use for session monitoring, student activity review, and flagged content.
 */
export const requireModerator = (req, res, next) => {
  if (!preflight(req, res)) return;
  const allowed = ['super_admin', 'content_admin', 'moderator'];
  if (!allowed.includes(req.user.role)) return denyAccess(res, 'moderator');
  next();
};

/**
 * requireAnyAdmin
 * Allows any non-student admin role: admin, super_admin, content_admin, moderator.
 * Use as a broad gate for the admin dashboard itself.
 */
export const requireAnyAdmin = (req, res, next) => {
  if (!preflight(req, res)) return;
  const allowed = ['admin', 'super_admin', 'content_admin', 'moderator'];
  if (!allowed.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: 'অ্যাক্সেস নিষিদ্ধ: এই পৃষ্ঠাটি শুধুমাত্র প্রশাসকদের জন্য সংরক্ষিত।'
    });
  }
  next();
};

// ─── Role capability map (useful for frontend permission checks) ───────────────

/**
 * ROLE_PERMISSIONS
 * A reference object that describes what each role is allowed to do.
 * Import this in any route file that needs programmatic permission checks.
 */
export const ROLE_PERMISSIONS = {
  super_admin: [
    'view_dashboard',
    'manage_questions',     // full CRUD
    'delete_questions',     // destructive delete
    'manage_students',      // suspend / activate
    'adjust_points',        // manual point changes
    'reset_passwords',
    'view_sessions',
    'force_close_sessions',
    'manage_settings',      // global config edits
    'view_analytics'
  ],
  content_admin: [
    'view_dashboard',
    'manage_questions',     // add / edit (no delete)
    'view_sessions',
    'view_analytics'
  ],
  moderator: [
    'view_dashboard',
    'view_sessions',
    'force_close_sessions',
    'view_students',        // read-only
    'suspend_students',
    'view_analytics'
  ],
  admin: [
    'view_dashboard',
    'manage_questions',
    'view_sessions',
    'view_students',
    'view_analytics'
  ],
  student: []
};

/**
 * canDo(user, action) — helper to check a specific permission
 * @param {Object} user - req.user object (must have .role)
 * @param {string} action - one of the ROLE_PERMISSIONS keys
 * @returns {boolean}
 */
export const canDo = (user, action) => {
  if (!user || !user.role) return false;
  return (ROLE_PERMISSIONS[user.role] || []).includes(action);
};

export default requireAnyAdmin;
