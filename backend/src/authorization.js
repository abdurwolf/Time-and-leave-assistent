
export function requireAuth(req, res, next) {
  if (!req.session?.user) {
    return res.status(401).json({
      message: 'Not authenticated'
    });
  }

  next();
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.session?.user) {
      return res.status(401).json({
        message: 'Not authenticated'
      });
    }

    const userRoles = req.session.user.roles ?? [];

    const hasPermission = allowedRoles.some(
      role => userRoles.includes(role)
    );

    if (!hasPermission) {
      return res.status(403).json({
        message: 'Access denied. Insufficient permissions.'
      });
    }

    next();
  };
}
