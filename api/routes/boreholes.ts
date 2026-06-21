import { Router, type Response } from 'express';
import db from '../db.js';
import { authenticate, requireRoles, checkBoreholeNotLocked, type AuthRequest } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { project_id, status } = req.query;
    let sql = `
      SELECT b.*, u.real_name as recorder_name
      FROM boreholes b
      LEFT JOIN users u ON b.recorder = u.id
      WHERE 1=1
    `;
    const params: (string | number)[] = [];

    if (project_id) {
      sql += ' AND b.project_id = ?';
      params.push(project_id as string);
    }
    if (status) {
      sql += ' AND b.status = ?';
      params.push(status as string);
    }
    sql += ' ORDER BY b.created_at DESC';

    const boreholes = db.prepare(sql).all(...params);
    res.json({ success: true, data: boreholes });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取钻孔列表失败' });
  }
});

router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const borehole = db.prepare(`
      SELECT b.*, p.project_name, p.project_no, u.real_name as recorder_name, ul.real_name as locker_name
      FROM boreholes b
      JOIN projects p ON b.project_id = p.id
      LEFT JOIN users u ON b.recorder = u.id
      LEFT JOIN users ul ON b.locked_by = ul.id
      WHERE b.id = ?
    `).get(req.params.id) as Record<string, unknown> | undefined;

    if (!borehole) {
      res.status(404).json({ success: false, error: '钻孔不存在' });
      return;
    }

    res.json({ success: true, data: borehole });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取钻孔详情失败' });
  }
});

router.post('/', requireRoles('technician', 'auditor'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { project_id, hole_no, coordinate_x, coordinate_y, coordinate_z, hole_elevation, final_depth, drill_team, drill_date } = req.body;

    if (!project_id || !hole_no || hole_elevation === undefined || final_depth === undefined) {
      res.status(400).json({ success: false, error: '请填写必填字段' });
      return;
    }

    const existing = db.prepare('SELECT id FROM boreholes WHERE project_id = ? AND hole_no = ?').get(project_id, hole_no);
    if (existing) {
      res.status(400).json({ success: false, error: '该项目下钻孔编号已存在' });
      return;
    }

    const stmt = db.prepare(`
      INSERT INTO boreholes (project_id, hole_no, coordinate_x, coordinate_y, coordinate_z, hole_elevation, final_depth, drill_team, drill_date, recorder)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      project_id, hole_no, coordinate_x || null, coordinate_y || null, coordinate_z || null,
      hole_elevation, final_depth, drill_team || null, drill_date || null, req.userId!
    );

    res.status(201).json({ success: true, data: { id: result.lastInsertRowid } });
  } catch (err) {
    res.status(500).json({ success: false, error: '创建钻孔失败' });
  }
});

router.put('/:id', requireRoles('technician', 'auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { hole_no, coordinate_x, coordinate_y, coordinate_z, hole_elevation, final_depth, drill_team, drill_date, status } = req.body;

    const existing = db.prepare('SELECT id FROM boreholes WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ success: false, error: '钻孔不存在' });
      return;
    }

    const stmt = db.prepare(`
      UPDATE boreholes 
      SET hole_no = ?, coordinate_x = ?, coordinate_y = ?, coordinate_z = ?, 
          hole_elevation = ?, final_depth = ?, drill_team = ?, drill_date = ?, 
          status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    stmt.run(
      hole_no, coordinate_x || null, coordinate_y || null, coordinate_z || null,
      hole_elevation, final_depth, drill_team || null, drill_date || null,
      status || 'draft', req.params.id
    );

    res.json({ success: true, message: '更新成功' });
  } catch (err) {
    res.status(500).json({ success: false, error: '更新钻孔失败' });
  }
});

router.delete('/:id', requireRoles('auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = db.prepare('DELETE FROM boreholes WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ success: false, error: '钻孔不存在' });
      return;
    }

    res.json({ success: true, message: '删除成功' });
  } catch (err) {
    res.status(500).json({ success: false, error: '删除钻孔失败' });
  }
});

router.post('/:id/submit', requireRoles('technician', 'auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const borehole = db.prepare('SELECT id, status FROM boreholes WHERE id = ?').get(req.params.id) as { id: number; status: string } | undefined;
    if (!borehole) {
      res.status(404).json({ success: false, error: '钻孔不存在' });
      return;
    }
    if (borehole.status !== 'draft') {
      res.status(400).json({ success: false, error: '只能提交草稿状态的钻孔' });
      return;
    }

    db.prepare("UPDATE boreholes SET status = 'submitted', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(req.params.id);
    res.json({ success: true, message: '提交审核成功' });
  } catch (err) {
    res.status(500).json({ success: false, error: '提交失败' });
  }
});

router.post('/:id/audit', requireRoles('auditor'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { result, comments } = req.body;
    const boreholeId = req.params.id;

    const borehole = db.prepare('SELECT id, status FROM boreholes WHERE id = ?').get(boreholeId) as { id: number; status: string } | undefined;
    if (!borehole) {
      res.status(404).json({ success: false, error: '钻孔不存在' });
      return;
    }
    if (borehole.status !== 'submitted') {
      res.status(400).json({ success: false, error: '只能审核已提交的钻孔' });
      return;
    }

    const validResults = ['approved', 'rejected', 'needs_revision'];
    if (!validResults.includes(result)) {
      res.status(400).json({ success: false, error: '无效的审核结果' });
      return;
    }

    const tx = db.transaction(() => {
      db.prepare(`
        INSERT INTO audit_records (borehole_id, auditor_id, audit_result, comments)
        VALUES (?, ?, ?, ?)
      `).run(boreholeId, req.userId!, result, comments || null);

      let newStatus = 'audited';
      if (result === 'needs_revision') newStatus = 'draft';
      if (result === 'rejected') newStatus = 'draft';

      db.prepare(`UPDATE boreholes SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(newStatus, boreholeId);
    });

    tx();
    res.json({ success: true, message: '审核完成' });
  } catch (err) {
    res.status(500).json({ success: false, error: '审核失败' });
  }
});

router.post('/:id/lock', requireRoles('auditor'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const borehole = db.prepare('SELECT id, status FROM boreholes WHERE id = ?').get(req.params.id) as { id: number; status: string } | undefined;
    if (!borehole) {
      res.status(404).json({ success: false, error: '钻孔不存在' });
      return;
    }
    if (borehole.status !== 'audited') {
      res.status(400).json({ success: false, error: '只能锁定已审核的钻孔' });
      return;
    }

    db.prepare(`
      UPDATE boreholes SET status = 'locked', locked_by = ?, locked_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(req.userId!, req.params.id);

    res.json({ success: true, message: '锁定成功' });
  } catch (err) {
    res.status(500).json({ success: false, error: '锁定失败' });
  }
});

router.get('/:id/audit-records', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const records = db.prepare(`
      SELECT ar.*, u.real_name as auditor_name
      FROM audit_records ar
      JOIN users u ON ar.auditor_id = u.id
      WHERE ar.borehole_id = ?
      ORDER BY ar.audited_at DESC
    `).all(req.params.id);

    res.json({ success: true, data: records });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取审核记录失败' });
  }
});

export default router;
