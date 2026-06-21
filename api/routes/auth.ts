import { Router, type Request, type Response } from 'express';
import db from '../db.js';
import { authenticate, type AuthRequest } from '../middleware/auth.js';

const router = Router();

router.post('/register', async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, password, real_name, role, phone } = req.body;

    if (!username || !password || !real_name || !role) {
      res.status(400).json({ success: false, error: '请填写必填字段' });
      return;
    }

    const validRoles = ['technician', 'lab_technician', 'auditor'];
    if (!validRoles.includes(role)) {
      res.status(400).json({ success: false, error: '无效的角色' });
      return;
    }

    const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existingUser) {
      res.status(400).json({ success: false, error: '用户名已存在' });
      return;
    }

    const stmt = db.prepare(`
      INSERT INTO users (username, password, real_name, role, phone)
      VALUES (?, ?, ?, ?, ?)
    `);
    const result = stmt.run(username, password, real_name, role, phone || null);

    res.status(201).json({
      success: true,
      data: {
        id: result.lastInsertRowid,
        username,
        real_name,
        role,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: '注册失败' });
  }
});

router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      res.status(400).json({ success: false, error: '请填写用户名和密码' });
      return;
    }

    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as 
      { id: number; username: string; password: string; real_name: string; role: string; phone: string } | undefined;

    if (!user || user.password !== password) {
      res.status(401).json({ success: false, error: '用户名或密码错误' });
      return;
    }

    res.json({
      success: true,
      data: {
        id: user.id,
        username: user.username,
        real_name: user.real_name,
        role: user.role,
        phone: user.phone,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: '登录失败' });
  }
});

router.post('/logout', async (req: Request, res: Response): Promise<void> => {
  res.json({ success: true, message: '退出成功' });
});

router.get('/me', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  res.json({
    success: true,
    data: req.user,
  });
});

router.get('/users', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const users = db.prepare('SELECT id, username, real_name, role, phone, created_at FROM users ORDER BY created_at DESC').all();
    res.json({ success: true, data: users });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取用户列表失败' });
  }
});

export default router;
