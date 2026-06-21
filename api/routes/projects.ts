import { Router, type Response } from 'express';
import db from '../db.js';
import { authenticate, type AuthRequest } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, keyword } = req.query;
    let sql = `
      SELECT p.*, u.real_name as creator_name, ul.real_name as leader_name
      FROM projects p
      LEFT JOIN users u ON p.created_by = u.id
      LEFT JOIN users ul ON p.project_leader = ul.id
      WHERE 1=1
    `;
    const params: (string | number)[] = [];

    if (status) {
      sql += ' AND p.status = ?';
      params.push(status as string);
    }
    if (keyword) {
      sql += ' AND (p.project_name LIKE ? OR p.project_no LIKE ? OR p.location LIKE ?)';
      const like = `%${keyword}%`;
      params.push(like, like, like);
    }
    sql += ' ORDER BY p.created_at DESC';

    const projects = db.prepare(sql).all(...params);
    res.json({ success: true, data: projects });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取项目列表失败' });
  }
});

router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const project = db.prepare(`
      SELECT p.*, u.real_name as creator_name, ul.real_name as leader_name
      FROM projects p
      LEFT JOIN users u ON p.created_by = u.id
      LEFT JOIN users ul ON p.project_leader = ul.id
      WHERE p.id = ?
    `).get(req.params.id) as Record<string, unknown> | undefined;

    if (!project) {
      res.status(404).json({ success: false, error: '项目不存在' });
      return;
    }

    res.json({ success: true, data: project });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取项目详情失败' });
  }
});

router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { project_no, project_name, location, client, start_date, end_date, project_leader, description } = req.body;

    if (!project_no || !project_name) {
      res.status(400).json({ success: false, error: '项目编号和名称必填' });
      return;
    }

    const existing = db.prepare('SELECT id FROM projects WHERE project_no = ?').get(project_no);
    if (existing) {
      res.status(400).json({ success: false, error: '项目编号已存在' });
      return;
    }

    const stmt = db.prepare(`
      INSERT INTO projects (project_no, project_name, location, client, start_date, end_date, project_leader, description, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      project_no, project_name, location || null, client || null,
      start_date || null, end_date || null, project_leader || null,
      description || null, req.userId!
    );

    res.status(201).json({ success: true, data: { id: result.lastInsertRowid } });
  } catch (err) {
    res.status(500).json({ success: false, error: '创建项目失败' });
  }
});

router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { project_no, project_name, location, client, start_date, end_date, project_leader, status, description } = req.body;

    const existing = db.prepare('SELECT id FROM projects WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ success: false, error: '项目不存在' });
      return;
    }

    const stmt = db.prepare(`
      UPDATE projects 
      SET project_no = ?, project_name = ?, location = ?, client = ?, 
          start_date = ?, end_date = ?, project_leader = ?, status = ?, 
          description = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    stmt.run(
      project_no, project_name, location || null, client || null,
      start_date || null, end_date || null, project_leader || null,
      status || 'active', description || null, req.params.id
    );

    res.json({ success: true, message: '更新成功' });
  } catch (err) {
    res.status(500).json({ success: false, error: '更新项目失败' });
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.userRole !== 'auditor') {
      res.status(403).json({ success: false, error: '只有审核员可以删除项目' });
      return;
    }

    const result = db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ success: false, error: '项目不存在' });
      return;
    }

    res.json({ success: true, message: '删除成功' });
  } catch (err) {
    res.status(500).json({ success: false, error: '删除项目失败' });
  }
});

router.get('/:id/stats', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const projectId = req.params.id;

    const boreholeCount = db.prepare('SELECT COUNT(*) as count FROM boreholes WHERE project_id = ?').get(projectId) as { count: number };
    const totalDepth = db.prepare('SELECT COALESCE(SUM(final_depth), 0) as total FROM boreholes WHERE project_id = ?').get(projectId) as { total: number };
    const strataCount = db.prepare(`
      SELECT COUNT(*) as count FROM strata s
      JOIN boreholes b ON s.borehole_id = b.id
      WHERE b.project_id = ?
    `).get(projectId) as { count: number };
    const sampleCount = db.prepare(`
      SELECT COUNT(*) as count FROM soil_samples s
      JOIN boreholes b ON s.borehole_id = b.id
      WHERE b.project_id = ?
    `).get(projectId) as { count: number };

    res.json({
      success: true,
      data: {
        borehole_count: boreholeCount.count,
        total_depth: totalDepth.total,
        strata_count: strataCount.count,
        sample_count: sampleCount.count,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取统计数据失败' });
  }
});

export default router;
