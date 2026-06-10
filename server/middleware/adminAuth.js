export const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized: User not authenticated' });
    }
    
    // Check if user is suspended/disabled
    if (req.user.isActive === false) {
      return res.status(403).json({ success: false, message: 'Forbidden: Your account has been suspended' });
    }
    
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false, 
        message: `Forbidden: You do not have permission to access this resource. Required role: ${roles.join(' or ')}` 
      });
    }
    
    next();
  };
};

// Simple middleware shortcut for any admin role
export const isAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Unauthorized: User not authenticated' });
  }
  
  if (req.user.isActive === false) {
    return res.status(403).json({ success: false, message: 'Forbidden: Your account has been suspended' });
  }
  
  const adminRoles = ['super_admin', 'content_admin', 'moderator'];
  if (!adminRoles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Forbidden: Admin access only' });
  }
  
  next();
};
