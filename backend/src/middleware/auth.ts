import { AuthUserPayload } from '../models/types.js';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { db, UserRole } from '../config/database.js';
import { appConfig } from '../config/appConfig.js';

const JWT_SECRET = appConfig.jwtSecret;

// AuthUserPayload imported from shared auth definition

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: AuthUserPayload;
    }
  }
}

/**
 * Verifies Bearer JSON Web Token in Authorization Header & validates against live DB user record
 */
export const authenticateJWT = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    res.status(401).json({
      success: false,
      message: 'Access Denied: Authorization header with Bearer token is missing.',
    });
    return;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
    res.status(401).json({
      success: false,
      message: 'Access Denied: Invalid Authorization token format. Must be: Bearer <token>',
    });
    return;
  }

  const token = parts[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthUserPayload;
    
    // Look up fresh user record from DB to verify active status and immediate permission updates
    const liveUser = db.getUserById(decoded.id);
    if (!liveUser) {
      res.status(401).json({
        success: false,
        message: 'Unauthorized: User account no longer exists.',
      });
      return;
    }

    if (liveUser.is_active !== 1) {
      res.status(403).json({
        success: false,
        message: 'Forbidden: Your account has been deactivated by the Principal administrator.',
      });
      return;
    }

    // Invalidate sessions if token version does not match (e.g. after password reset or deactivation)
    const dbTokenVersion = liveUser.token_version || 1;
    const jwtTokenVersion = decoded.token_version || 1;
    if (jwtTokenVersion < dbTokenVersion) {
      res.status(401).json({
        success: false,
        message: 'Your session has expired due to a recent password reset or security update. Please sign in again.',
      });
      return;
    }

    // Attach fresh user details from DB to request object
    // This immediately enforces newly assigned branch permissions on subsequent operations!
    req.user = {
      id: liveUser.id,
      name: liveUser.name,
      email: liveUser.email,
      role: liveUser.role,
      branch_id: liveUser.branch_id,
      token_version: dbTokenVersion,
    };

    next();
  } catch (error: any) {
    res.status(403).json({
      success: false,
      message: 'Forbidden: Invalid or expired session token.',
      error: error.message,
    });
  }
};

/**
 * Optional JWT middleware - extracts user if token provided, continues without error if absent
 */
export const optionalJWT = (req: Request, _res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return next();
  }

  const parts = authHeader.split(' ');
  if (parts.length === 2 && parts[0].toLowerCase() === 'bearer') {
    try {
      const decoded = jwt.verify(parts[1], JWT_SECRET) as AuthUserPayload;
      const liveUser = db.getUserById(decoded.id);
      if (liveUser && liveUser.is_active === 1) {
        req.user = {
          id: liveUser.id,
          name: liveUser.name,
          email: liveUser.email,
          role: liveUser.role,
          branch_id: liveUser.branch_id,
          token_version: liveUser.token_version || 1,
        };
      }
    } catch {
      // Ignore invalid token on optional paths
    }
  }
  next();
};

/**
 * Guard: Principal Only (Super Administrator)
 */
export const requirePrincipal = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      message: 'Unauthorized: User authentication required.',
    });
    return;
  }

  if (req.user.role !== 'PRINCIPAL') {
    res.status(403).json({
      success: false,
      message: 'Forbidden: Principal (Super Admin) privileges required.',
    });
    return;
  }

  next();
};

/**
 * Guard: Any Administrator (Principal or HOD)
 */
export const requireAdminRole = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      message: 'Unauthorized: User authentication required.',
    });
    return;
  }

  if (req.user.role !== 'PRINCIPAL' && req.user.role !== 'HOD') {
    res.status(403).json({
      success: false,
      message: 'Forbidden: Administrative privileges required.',
    });
    return;
  }

  next();
};

/**
 * Sign a new JWT for an authenticated user
 */
export const signUserToken = (user: {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  branch_id: number | null;
  token_version?: number;
}): string => {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      branch_id: user.branch_id,
      token_version: user.token_version || 1,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};
