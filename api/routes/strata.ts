import { Router, type Response } from 'express';
import db from '../db.js';
import { authenticate, requireRoles, checkBoreholeNotLocked, type AuthRequest } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

const detectAbnormalStratum = (data: Record<string, unknown>): { abnormal: boolean; reason: string } => {
  const reasons: string[] = [];
  const layerBottomDepth = data.layer_bottom_depth as number;
  if (layerBottomDepth !== undefined && (layerBottomDepth <= 0 || layerBottomDepth > 200)) {
    reasons.push('层底深度异常');
  }
  const density = data.density as string;
  const soilName = (data.soil_name || '') as string;
  if (soilName.includes('卵石') && density && density === 'loose') {
    reasons.push('卵石层标为松散可能异常');
  }
  return { abnormal: reasons.length > 0, reason: reasons.join('; ') };
};

const detectAbnormalTest = (data: Record<string, unknown>): { abnormal: boolean; reason: string } => {
  const reasons: string[] = [];
  const blowCount = data.blow_count as number;
  if (blowCount !== undefined && (blowCount < 0 || blowCount > 150)) {
    reasons.push('锤击数超出正常范围');
  }
  const testDepth = data.test_depth as number;
  if (testDepth !== undefined && testDepth < 0) {
    reasons.push('测试深度异常');
  }
  return { abnormal: reasons.length > 0, reason: reasons.join('; ') };
};

router.get('/borehole/:boreholeId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const strata = db.prepare(`
      SELECT s.*, u.real_name as creator_name
      FROM strata s
      LEFT JOIN users u ON s.created_by = u.id
      WHERE s.borehole_id = ?
      ORDER BY s.layer_no ASC
    `).all(req.params.boreholeId);

    res.json({ success: true, data: strata });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取地层列表失败' });
  }
});

router.post('/', requireRoles('technician', 'auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { borehole_id, layer_no, soil_name, soil_classification, layer_bottom_depth, color, humidity, density, consistency, inclusions, description } = req.body;

    if (!borehole_id || !layer_no || !soil_name || layer_bottom_depth === undefined) {
      res.status(400).json({ success: false, error: '请填写必填字段' });
      return;
    }

    const { abnormal, reason } = detectAbnormalStratum(req.body);

    const stmt = db.prepare(`
      INSERT INTO strata (borehole_id, layer_no, soil_name, soil_classification, layer_bottom_depth, color, humidity, density, consistency, inclusions, description, is_abnormal, abnormal_reason, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      borehole_id, layer_no, soil_name, soil_classification || null, layer_bottom_depth,
      color || null, humidity || null, density || null, consistency || null,
      inclusions || null, description || null, abnormal ? 1 : 0, reason || null, req.userId!
    );

    res.status(201).json({ success: true, data: { id: result.lastInsertRowid, is_abnormal: abnormal } });
  } catch (err) {
    res.status(500).json({ success: false, error: '添加地层失败' });
  }
});

router.put('/:id', requireRoles('technician', 'auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { soil_name, soil_classification, layer_bottom_depth, color, humidity, density, consistency, inclusions, description } = req.body;

    const existing = db.prepare('SELECT id FROM strata WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ success: false, error: '地层不存在' });
      return;
    }

    const current = db.prepare('SELECT borehole_id, layer_no FROM strata WHERE id = ?').get(req.params.id) as { borehole_id: number; layer_no: number };
    const { abnormal, reason } = detectAbnormalStratum({ layer_bottom_depth, density, soil_name, ...current });

    const stmt = db.prepare(`
      UPDATE strata 
      SET soil_name = ?, soil_classification = ?, layer_bottom_depth = ?, color = ?, 
          humidity = ?, density = ?, consistency = ?, inclusions = ?, description = ?,
          is_abnormal = ?, abnormal_reason = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    stmt.run(
      soil_name, soil_classification || null, layer_bottom_depth, color || null,
      humidity || null, density || null, consistency || null,
      inclusions || null, description || null, abnormal ? 1 : 0, reason || null, req.params.id
    );

    res.json({ success: true, message: '更新成功', data: { is_abnormal: abnormal } });
  } catch (err) {
    res.status(500).json({ success: false, error: '更新地层失败' });
  }
});

router.delete('/:id', requireRoles('technician', 'auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = db.prepare('DELETE FROM strata WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ success: false, error: '地层不存在' });
      return;
    }

    res.json({ success: true, message: '删除成功' });
  } catch (err) {
    res.status(500).json({ success: false, error: '删除地层失败' });
  }
});

router.get('/in-situ/borehole/:boreholeId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tests = db.prepare(`
      SELECT t.*, u.real_name as creator_name
      FROM in_situ_tests t
      LEFT JOIN users u ON t.created_by = u.id
      WHERE t.borehole_id = ?
      ORDER BY t.test_depth ASC
    `).all(req.params.boreholeId);

    res.json({ success: true, data: tests });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取原位测试列表失败' });
  }
});

router.post('/in-situ', requireRoles('technician', 'auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { borehole_id, test_type, test_depth, blow_count, corrected_blow_count, penetration_length, description } = req.body;

    if (!borehole_id || !test_type || test_depth === undefined) {
      res.status(400).json({ success: false, error: '请填写必填字段' });
      return;
    }

    if (!['spt', 'dpt'].includes(test_type)) {
      res.status(400).json({ success: false, error: '无效的测试类型' });
      return;
    }

    const { abnormal, reason } = detectAbnormalTest(req.body);

    const stmt = db.prepare(`
      INSERT INTO in_situ_tests (borehole_id, test_type, test_depth, blow_count, corrected_blow_count, penetration_length, description, is_abnormal, abnormal_reason, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      borehole_id, test_type, test_depth, blow_count || null, corrected_blow_count || null,
      penetration_length || null, description || null, abnormal ? 1 : 0, reason || null, req.userId!
    );

    res.status(201).json({ success: true, data: { id: result.lastInsertRowid, is_abnormal: abnormal } });
  } catch (err) {
    res.status(500).json({ success: false, error: '添加原位测试失败' });
  }
});

router.put('/in-situ/:id', requireRoles('technician', 'auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { test_type, test_depth, blow_count, corrected_blow_count, penetration_length, description } = req.body;

    const existing = db.prepare('SELECT id FROM in_situ_tests WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ success: false, error: '测试记录不存在' });
      return;
    }

    const { abnormal, reason } = detectAbnormalTest(req.body);

    const stmt = db.prepare(`
      UPDATE in_situ_tests 
      SET test_type = ?, test_depth = ?, blow_count = ?, corrected_blow_count = ?, 
          penetration_length = ?, description = ?, is_abnormal = ?, abnormal_reason = ?
      WHERE id = ?
    `);
    stmt.run(
      test_type, test_depth, blow_count || null, corrected_blow_count || null,
      penetration_length || null, description || null, abnormal ? 1 : 0, reason || null, req.params.id
    );

    res.json({ success: true, message: '更新成功', data: { is_abnormal: abnormal } });
  } catch (err) {
    res.status(500).json({ success: false, error: '更新原位测试失败' });
  }
});

router.delete('/in-situ/:id', requireRoles('technician', 'auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = db.prepare('DELETE FROM in_situ_tests WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ success: false, error: '测试记录不存在' });
      return;
    }

    res.json({ success: true, message: '删除成功' });
  } catch (err) {
    res.status(500).json({ success: false, error: '删除原位测试失败' });
  }
});

export default router;
