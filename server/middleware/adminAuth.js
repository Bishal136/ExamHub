import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * adminAuth middleware
 * Chains JWT verification + existence check + admin role guard in one step.
 * Use this instead of the generic `auth` middleware for any admin-only route.
 *
 * Roles considered "admin": admin, super_admin, content_admin, moderator
 * Error messages are in Bengali per project convention.
 */
const ADMIN_ROLES = ['admin', 'super_admin', 'content_admin', 'moderator'];

export const adminAuth = async (req, res, next) => {
  try {
    // 1. Token presence check
    const authHeader = req.header('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'অ্যাক্সেস অস্বীকৃত: কোনো প্রমাণীকরণ টোকেন পাওয়া যায়নি।'
      });
    }

    // 2. Token validity check
    const token = authHeader.replace('Bearer ', '');
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET || 'super_secret_examhub_token_key_123');
    } catch (jwtErr) {
      return res.status(401).json({
        success: false,
        message: 'অ্যাক্সেস অস্বীকৃত: টোকেন অবৈধ বা মেয়াদোত্তীর্ণ। পুনরায় লগইন করুন।'
      });
    }

    // 3. User existence check
    const user = await User.findById(decoded.userId).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'অ্যাক্সেস অস্বীকৃত: ব্যবহারকারী পাওয়া যায়নি। অ্যাকাউন্টটি মুছে ফেলা হয়েছে।'
      });
    }

    // 4. Account active check
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'অ্যাক্সেস নিষিদ্ধ: আপনার অ্যাকাউন্ট স্থগিত করা হয়েছে। প্রশাসকের সাথে যোগাযোগ করুন।'
      });
    }

    // 5. Admin role check (not a regular student)
    if (!ADMIN_ROLES.includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'অ্যাক্সেস নিষিদ্ধ: এই পৃষ্ঠাটি শুধুমাত্র প্রশাসকদের জন্য। আপনার প্রয়োজনীয় অনুমতি নেই।'
      });
    }

    // Attach user + token to request
    req.user = user;
    req.token = token;
    next();
  } catch (err) {
    console.error('adminAuth error:', err);
    res.status(500).json({
      success: false,
      message: 'সার্ভার ত্রুটি: প্রমাণীকরণ প্রক্রিয়া ব্যর্থ হয়েছে।'
    });
  }
};

/**
 * isAdmin — quick shortcut middleware (any admin role passes).
 * Requires adminAuth (or auth) to have run first so req.user is populated.
 */
export const isAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'অ্যাক্সেস অস্বীকৃত: ব্যবহারকারী প্রমাণীকৃত হননি।'
    });
  }

  if (!req.user.isActive) {
    return res.status(403).json({
      success: false,
      message: 'অ্যাক্সেস নিষিদ্ধ: আপনার অ্যাকাউন্ট স্থগিত করা হয়েছে।'
    });
  }

  if (!ADMIN_ROLES.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: 'অ্যাক্সেস নিষিদ্ধ: শুধুমাত্র প্রশাসকরা এই রিসোর্স অ্যাক্সেস করতে পারবেন।'
    });
  }

  next();
};

/**
 * authorizeRoles(...roles) — role-specific guard.
 * Usage: router.get('/route', auth, authorizeRoles('super_admin', 'content_admin'), handler)
 */
export const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'অ্যাক্সেস অস্বীকৃত: ব্যবহারকারী প্রমাণীকৃত হননি।'
      });
    }

    if (!req.user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'অ্যাক্সেস নিষিদ্ধ: আপনার অ্যাকাউন্ট স্থগিত করা হয়েছে।'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `অ্যাক্সেস নিষিদ্ধ: এই কাজটি সম্পন্ন করতে আপনার যথেষ্ট অনুমতি নেই। প্রয়োজনীয় রোল: ${roles.join(' অথবা ')}`
      });
    }

    next();
  };
};

export default adminAuth;
