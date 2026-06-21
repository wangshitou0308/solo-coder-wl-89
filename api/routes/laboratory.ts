import { Router, type Response } from 'express';
import db from '../db.js';
import { authenticate, requireRoles, checkBoreholeNotLocked, type AuthRequest } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

const calculateDerivedValues = (data: Record<string, unknown>) => {
  const liquidLimit = data.liquid_limit as number | undefined;
  const plasticLimit = data.plastic_limit as number | undefined;
  const moistureContent = data.moisture_content as number | undefined;

  let plasticityIndex: number | undefined;
  let liquidIndex: number | undefined;
  const reasons: string[] = [];

  if (liquidLimit !== undefined && plasticLimit !== undefined) {
    plasticityIndex = Number((liquidLimit - plasticLimit).toFixed(2));
    if (plasticityIndex < 0) {
      reasons.push('塑性指数为负，液限塑限可能录入错误');
    }
  }

  if (plasticityIndex !== undefined && moistureContent !== undefined && plasticLimit !== undefined && plasticityIndex > 0) {
    liquidIndex = Number(((moistureContent - plasticLimit) / plasticityIndex).toFixed(2));
    if (liquidIndex > 2) {
      reasons.push('液性指数过大，数据可能异常');
    }
  }

  if (moistureContent !== undefined && (moistureContent < 0 || moistureContent > 200)) {
    reasons.push('含水率超出正常范围');
  }

  let naturalDensity = data.natural_density as number | undefined;
  if (naturalDensity !== undefined && (naturalDensity < 0.5 || naturalDensity > 3.5)) {
    reasons.push('天然密度超出正常范围');
  }

  let dryDensity = data.dry_density as number | undefined;
  if (!dryDensity && naturalDensity !== undefined && moistureContent !== undefined) {
    dryDensity = Number((naturalDensity / (1 + moistureContent / 100)).toFixed(2));
  }

  if (liquidLimit !== undefined && liquidLimit > 150) {
    reasons.push('液限超出正常范围');
  }

  return {
    plasticity_index: plasticityIndex,
    liquid_index: liquidIndex,
    dry_density: dryDensity,
    abnormal: reasons.length > 0,
    reason: reasons.join('; '),
  };
};

router.get('/samples/borehole/:boreholeId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const samples = db.prepare(`
      SELECT s.*, st.soil_name as stratum_name
      FROM soil_samples s
      LEFT JOIN strata st ON s.stratum_id = st.id
      WHERE s.borehole_id = ?
      ORDER BY s.sample_depth_from ASC
    `).all(req.params.boreholeId);

    res.json({ success: true, data: samples });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取土样列表失败' });
  }
});

router.post('/samples', requireRoles('technician', 'lab_technician', 'auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { borehole_id, sample_no, sample_depth_from, sample_depth_to, stratum_id, sample_type, quality, sampling_date, sampler, remarks } = req.body;

    if (!borehole_id || !sample_no || sample_depth_from === undefined || sample_depth_to === undefined) {
      res.status(400).json({ success: false, error: '请填写必填字段' });
      return;
    }

    const stmt = db.prepare(`
      INSERT INTO soil_samples (borehole_id, sample_no, sample_depth_from, sample_depth_to, stratum_id, sample_type, quality, sampling_date, sampler, remarks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      borehole_id, sample_no, sample_depth_from, sample_depth_to, stratum_id || null,
      sample_type || null, quality || null, sampling_date || null, sampler || null, remarks || null
    );

    res.status(201).json({ success: true, data: { id: result.lastInsertRowid } });
  } catch (err) {
    res.status(500).json({ success: false, error: '创建土样失败' });
  }
});

router.put('/samples/:id', requireRoles('technician', 'lab_technician', 'auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { sample_no, sample_depth_from, sample_depth_to, stratum_id, sample_type, quality, sampling_date, sampler, remarks } = req.body;

    const existing = db.prepare('SELECT id FROM soil_samples WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ success: false, error: '土样不存在' });
      return;
    }

    const stmt = db.prepare(`
      UPDATE soil_samples 
      SET sample_no = ?, sample_depth_from = ?, sample_depth_to = ?, stratum_id = ?, 
          sample_type = ?, quality = ?, sampling_date = ?, sampler = ?, remarks = ?
      WHERE id = ?
    `);
    stmt.run(
      sample_no, sample_depth_from, sample_depth_to, stratum_id || null,
      sample_type || null, quality || null, sampling_date || null, sampler || null, remarks || null, req.params.id
    );

    res.json({ success: true, message: '更新成功' });
  } catch (err) {
    res.status(500).json({ success: false, error: '更新土样失败' });
  }
});

router.delete('/samples/:id', requireRoles('auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = db.prepare('DELETE FROM soil_samples WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ success: false, error: '土样不存在' });
      return;
    }

    res.json({ success: true, message: '删除成功' });
  } catch (err) {
    res.status(500).json({ success: false, error: '删除土样失败' });
  }
});

router.get('/physical-tests/sample/:sampleId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tests = db.prepare(`
      SELECT pt.*, u.real_name as tester_name, ss.sample_no, ss.sample_depth_from, ss.sample_depth_to, ss.borehole_id
      FROM physical_tests pt
      JOIN soil_samples ss ON pt.sample_id = ss.id
      LEFT JOIN users u ON pt.tested_by = u.id
      WHERE pt.sample_id = ?
    `).all(req.params.sampleId);

    res.json({ success: true, data: tests });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取物理试验失败' });
  }
});

router.get('/physical-tests/borehole/:boreholeId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tests = db.prepare(`
      SELECT pt.*, u.real_name as tester_name, ss.sample_no, ss.sample_depth_from, ss.sample_depth_to
      FROM physical_tests pt
      JOIN soil_samples ss ON pt.sample_id = ss.id
      LEFT JOIN users u ON pt.tested_by = u.id
      WHERE ss.borehole_id = ?
      ORDER BY ss.sample_depth_from ASC
    `).all(req.params.boreholeId);

    res.json({ success: true, data: tests });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取物理试验列表失败' });
  }
});

router.post('/physical-tests', requireRoles('lab_technician', 'auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { sample_id, moisture_content, natural_density, dry_density, specific_gravity, void_ratio, porosity, saturation, liquid_limit, plastic_limit, grain_analysis } = req.body;

    if (!sample_id) {
      res.status(400).json({ success: false, error: '请选择土样' });
      return;
    }

    const derived = calculateDerivedValues({
      moisture_content, natural_density, dry_density, liquid_limit, plastic_limit,
    });

    const stmt = db.prepare(`
      INSERT INTO physical_tests (sample_id, moisture_content, natural_density, dry_density, specific_gravity, void_ratio, porosity, saturation, liquid_limit, plastic_limit, plasticity_index, liquid_index, grain_analysis, is_abnormal, abnormal_reason, tested_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      sample_id, moisture_content ?? null, natural_density ?? null,
      derived.dry_density ?? dry_density ?? null, specific_gravity ?? null, void_ratio ?? null,
      porosity ?? null, saturation ?? null, liquid_limit ?? null, plastic_limit ?? null,
      derived.plasticity_index ?? null, derived.liquid_index ?? null,
      grain_analysis ?? null, derived.abnormal ? 1 : 0, derived.reason || null, req.userId!
    );

    res.status(201).json({
      success: true,
      data: {
        id: result.lastInsertRowid,
        plasticity_index: derived.plasticity_index,
        liquid_index: derived.liquid_index,
        dry_density: derived.dry_density,
        is_abnormal: derived.abnormal,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: '创建物理试验失败' });
  }
});

router.put('/physical-tests/:id', requireRoles('lab_technician', 'auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { moisture_content, natural_density, dry_density, specific_gravity, void_ratio, porosity, saturation, liquid_limit, plastic_limit, grain_analysis } = req.body;

    const existing = db.prepare('SELECT id FROM physical_tests WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ success: false, error: '物理试验记录不存在' });
      return;
    }

    const derived = calculateDerivedValues({
      moisture_content, natural_density, dry_density, liquid_limit, plastic_limit,
    });

    const stmt = db.prepare(`
      UPDATE physical_tests 
      SET moisture_content = ?, natural_density = ?, dry_density = ?, specific_gravity = ?, 
          void_ratio = ?, porosity = ?, saturation = ?, liquid_limit = ?, plastic_limit = ?,
          plasticity_index = ?, liquid_index = ?, grain_analysis = ?,
          is_abnormal = ?, abnormal_reason = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    stmt.run(
      moisture_content ?? null, natural_density ?? null,
      derived.dry_density ?? dry_density ?? null, specific_gravity ?? null, void_ratio ?? null,
      porosity ?? null, saturation ?? null, liquid_limit ?? null, plastic_limit ?? null,
      derived.plasticity_index ?? null, derived.liquid_index ?? null,
      grain_analysis ?? null, derived.abnormal ? 1 : 0, derived.reason || null, req.params.id
    );

    res.json({
      success: true,
      message: '更新成功',
      data: {
        plasticity_index: derived.plasticity_index,
        liquid_index: derived.liquid_index,
        dry_density: derived.dry_density,
        is_abnormal: derived.abnormal,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: '更新物理试验失败' });
  }
});

router.delete('/physical-tests/:id', requireRoles('auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = db.prepare('DELETE FROM physical_tests WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ success: false, error: '物理试验记录不存在' });
      return;
    }

    res.json({ success: true, message: '删除成功' });
  } catch (err) {
    res.status(500).json({ success: false, error: '删除物理试验失败' });
  }
});

router.get('/mechanical-tests/sample/:sampleId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tests = db.prepare(`
      SELECT mt.*, u.real_name as tester_name, ss.sample_no, ss.sample_depth_from, ss.sample_depth_to, ss.borehole_id
      FROM mechanical_tests mt
      JOIN soil_samples ss ON mt.sample_id = ss.id
      LEFT JOIN users u ON mt.tested_by = u.id
      WHERE mt.sample_id = ?
    `).all(req.params.sampleId);

    res.json({ success: true, data: tests });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取力学试验失败' });
  }
});

router.get('/mechanical-tests/borehole/:boreholeId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tests = db.prepare(`
      SELECT mt.*, u.real_name as tester_name, ss.sample_no, ss.sample_depth_from, ss.sample_depth_to
      FROM mechanical_tests mt
      JOIN soil_samples ss ON mt.sample_id = ss.id
      LEFT JOIN users u ON mt.tested_by = u.id
      WHERE ss.borehole_id = ?
      ORDER BY ss.sample_depth_from ASC
    `).all(req.params.boreholeId);

    res.json({ success: true, data: tests });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取力学试验列表失败' });
  }
});

router.post('/mechanical-tests', requireRoles('lab_technician', 'auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { sample_id, test_type, cohesion, friction_angle, compression_modulus, deformation_modulus, unconfined_strength, consolidation_coefficient, results_data } = req.body;

    if (!sample_id || !test_type) {
      res.status(400).json({ success: false, error: '请填写必填字段' });
      return;
    }

    const validTypes = ['direct_shear', 'consolidation', 'triaxial', 'unconfined'];
    if (!validTypes.includes(test_type)) {
      res.status(400).json({ success: false, error: '无效的试验类型' });
      return;
    }

    const reasons: string[] = [];
    if (friction_angle !== undefined && (friction_angle < 0 || friction_angle > 60)) {
      reasons.push('内摩擦角超出正常范围');
    }
    if (cohesion !== undefined && cohesion < 0) {
      reasons.push('黏聚力不能为负');
    }

    const stmt = db.prepare(`
      INSERT INTO mechanical_tests (sample_id, test_type, cohesion, friction_angle, compression_modulus, deformation_modulus, unconfined_strength, consolidation_coefficient, results_data, is_abnormal, abnormal_reason, tested_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      sample_id, test_type, cohesion ?? null, friction_angle ?? null,
      compression_modulus ?? null, deformation_modulus ?? null, unconfined_strength ?? null,
      consolidation_coefficient ?? null, results_data ?? null,
      reasons.length > 0 ? 1 : 0, reasons.join('; ') || null, req.userId!
    );

    res.status(201).json({ success: true, data: { id: result.lastInsertRowid, is_abnormal: reasons.length > 0 } });
  } catch (err) {
    res.status(500).json({ success: false, error: '创建力学试验失败' });
  }
});

router.put('/mechanical-tests/:id', requireRoles('lab_technician', 'auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { test_type, cohesion, friction_angle, compression_modulus, deformation_modulus, unconfined_strength, consolidation_coefficient, results_data } = req.body;

    const existing = db.prepare('SELECT id FROM mechanical_tests WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ success: false, error: '力学试验记录不存在' });
      return;
    }

    const reasons: string[] = [];
    if (friction_angle !== undefined && (friction_angle < 0 || friction_angle > 60)) {
      reasons.push('内摩擦角超出正常范围');
    }
    if (cohesion !== undefined && cohesion < 0) {
      reasons.push('黏聚力不能为负');
    }

    const stmt = db.prepare(`
      UPDATE mechanical_tests 
      SET test_type = ?, cohesion = ?, friction_angle = ?, compression_modulus = ?, 
          deformation_modulus = ?, unconfined_strength = ?, consolidation_coefficient = ?, 
          results_data = ?, is_abnormal = ?, abnormal_reason = ?
      WHERE id = ?
    `);
    stmt.run(
      test_type, cohesion ?? null, friction_angle ?? null, compression_modulus ?? null,
      deformation_modulus ?? null, unconfined_strength ?? null, consolidation_coefficient ?? null,
      results_data ?? null, reasons.length > 0 ? 1 : 0, reasons.join('; ') || null, req.params.id
    );

    res.json({ success: true, message: '更新成功', data: { is_abnormal: reasons.length > 0 } });
  } catch (err) {
    res.status(500).json({ success: false, error: '更新力学试验失败' });
  }
});

router.delete('/mechanical-tests/:id', requireRoles('auditor'), checkBoreholeNotLocked, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = db.prepare('DELETE FROM mechanical_tests WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ success: false, error: '力学试验记录不存在' });
      return;
    }

    res.json({ success: true, message: '删除成功' });
  } catch (err) {
    res.status(500).json({ success: false, error: '删除力学试验失败' });
  }
});

export default router;
