import { type Request, type Response, type NextFunction } from 'express';
import db from '../db.js';

export interface AuthRequest extends Request {
  userId?: number;
  userRole?: string;
  user?: {
    id: number;
    username: string;
    real_name: string;
    role: string;
  };
}

export const authenticate = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const userId = req.headers['x-user-id'] as string;
  
  if (!userId) {
    res.status(401).json({ success: false, error: '未登录，请先登录' });
    return;
  }

  const user = db.prepare('SELECT id, username, real_name, role FROM users WHERE id = ?').get(userId) as 
    { id: number; username: string; real_name: string; role: string } | undefined;

  if (!user) {
    res.status(401).json({ success: false, error: '用户不存在' });
    return;
  }

  req.userId = user.id;
  req.userRole = user.role;
  req.user = user;
  next();
};

export const requireRoles = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.userRole || !roles.includes(req.userRole)) {
      res.status(403).json({ success: false, error: '权限不足' });
      return;
    }
    next();
  };
};

export const checkBoreholeNotLocked = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const boreholeId = req.params.id || req.body.borehole_id;
  if (!boreholeId) {
    next();
    return;
  }

  const borehole = db.prepare('SELECT status FROM boreholes WHERE id = ?').get(boreholeId) as 
    { status: string } | undefined;

  if (borehole && borehole.status === 'locked') {
    res.status(403).json({ success: false, error: '钻孔已锁定，无法修改' });
    return;
  }
  next();
};
