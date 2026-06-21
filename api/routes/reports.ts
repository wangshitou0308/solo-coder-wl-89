import { Router, type Response } from 'express';
import db from '../db.js';
import { authenticate, type AuthRequest } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/borehole-chart/:boreholeId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const boreholeId = req.params.boreholeId;

    const borehole = db.prepare(`
      SELECT b.*, p.project_name, p.project_no
      FROM boreholes b
      JOIN projects p ON b.project_id = p.id
      WHERE b.id = ?
    `).get(boreholeId) as Record<string, unknown> | undefined;

    if (!borehole) {
      res.status(404).json({ success: false, error: '钻孔不存在' });
      return;
    }

    const strata = db.prepare(`
      SELECT * FROM strata WHERE borehole_id = ? ORDER BY layer_no ASC
    `).all(boreholeId) as Record<string, unknown>[];

    const inSituTests = db.prepare(`
      SELECT * FROM in_situ_tests WHERE borehole_id = ? ORDER BY test_depth ASC
    `).all(boreholeId) as Record<string, unknown>[];

    const samples = db.prepare(`
      SELECT * FROM soil_samples WHERE borehole_id = ? ORDER BY sample_depth_from ASC
    `).all(boreholeId) as Record<string, unknown>[];

    const sampleIds = samples.map((s) => s.id);

    let physicalTests: Record<string, unknown>[] = [];
    let mechanicalTests: Record<string, unknown>[] = [];

    if (sampleIds.length > 0) {
      const placeholders = sampleIds.map(() => '?').join(',');
      physicalTests = db.prepare(`
        SELECT pt.*, ss.sample_depth_from, ss.sample_depth_to
        FROM physical_tests pt
        JOIN soil_samples ss ON pt.sample_id = ss.id
        WHERE pt.sample_id IN (${placeholders})
        ORDER BY ss.sample_depth_from ASC
      `).all(...sampleIds) as Record<string, unknown>[];

      mechanicalTests = db.prepare(`
        SELECT mt.*, ss.sample_depth_from, ss.sample_depth_to
        FROM mechanical_tests mt
        JOIN soil_samples ss ON mt.sample_id = ss.id
        WHERE mt.sample_id IN (${placeholders})
        ORDER BY ss.sample_depth_from ASC
      `).all(...sampleIds) as Record<string, unknown>[];
    }

    const strataData = strata.map((s, idx) => {
      const topDepth = idx === 0 ? 0 : (strata[idx - 1].layer_bottom_depth as number);
      const bottomDepth = s.layer_bottom_depth as number;
      const thickness = Number((bottomDepth - topDepth).toFixed(2));
      const topElevation = Number(((borehole.hole_elevation as number) - topDepth).toFixed(2));
      const bottomElevation = Number(((borehole.hole_elevation as number) - bottomDepth).toFixed(2));

      return {
        id: s.id,
        layer_no: s.layer_no,
        soil_name: s.soil_name,
        soil_classification: s.soil_classification,
        top_depth: topDepth,
        bottom_depth: bottomDepth,
        thickness,
        top_elevation: topElevation,
        bottom_elevation: bottomElevation,
        color: s.color,
        humidity: s.humidity,
        density: s.density,
        consistency: s.consistency,
        inclusions: s.inclusions,
        description: s.description,
        is_abnormal: s.is_abnormal,
        abnormal_reason: s.abnormal_reason,
      };
    });

    const sptCurveData = inSituTests
      .filter((t) => t.test_type === 'spt')
      .map((t) => ({
        id: t.id,
        depth: t.test_depth,
        blow_count: t.blow_count,
        corrected_blow_count: t.corrected_blow_count,
        is_abnormal: t.is_abnormal,
        abnormal_reason: t.abnormal_reason,
      }));

    const dptCurveData = inSituTests
      .filter((t) => t.test_type === 'dpt')
      .map((t) => ({
        id: t.id,
        depth: t.test_depth,
        blow_count: t.blow_count,
        penetration_length: t.penetration_length,
        is_abnormal: t.is_abnormal,
        abnormal_reason: t.abnormal_reason,
      }));

    const physicalIndicators = physicalTests.map((pt) => ({
      id: pt.id,
      sample_id: pt.sample_id,
      depth_from: pt.sample_depth_from,
      depth_to: pt.sample_depth_to,
      depth_mid: pt.sample_depth_from !== undefined && pt.sample_depth_to !== undefined
        ? Number((((pt.sample_depth_from as number) + (pt.sample_depth_to as number)) / 2).toFixed(2))
        : null,
      moisture_content: pt.moisture_content,
      natural_density: pt.natural_density,
      dry_density: pt.dry_density,
      void_ratio: pt.void_ratio,
      porosity: pt.porosity,
      liquid_limit: pt.liquid_limit,
      plastic_limit: pt.plastic_limit,
      plasticity_index: pt.plasticity_index,
      liquid_index: pt.liquid_index,
      is_abnormal: pt.is_abnormal,
      abnormal_reason: pt.abnormal_reason,
    }));

    const mechanicalIndicators = mechanicalTests.map((mt) => ({
      id: mt.id,
      sample_id: mt.sample_id,
      test_type: mt.test_type,
      depth_from: mt.sample_depth_from,
      depth_to: mt.sample_depth_to,
      depth_mid: mt.sample_depth_from !== undefined && mt.sample_depth_to !== undefined
        ? Number((((mt.sample_depth_from as number) + (mt.sample_depth_to as number)) / 2).toFixed(2))
        : null,
      cohesion: mt.cohesion,
      friction_angle: mt.friction_angle,
      compression_modulus: mt.compression_modulus,
      deformation_modulus: mt.deformation_modulus,
      unconfined_strength: mt.unconfined_strength,
      is_abnormal: mt.is_abnormal,
      abnormal_reason: mt.abnormal_reason,
    }));

    const abnormalSummary = {
      strata_count: strata.filter((s) => s.is_abnormal === 1).length,
      in_situ_count: inSituTests.filter((t) => t.is_abnormal === 1).length,
      physical_count: physicalTests.filter((t) => t.is_abnormal === 1).length,
      mechanical_count: mechanicalTests.filter((t) => t.is_abnormal === 1).length,
    };

    res.json({
      success: true,
      data: {
        borehole: {
          id: borehole.id,
          project_id: borehole.project_id,
          project_no: borehole.project_no,
          project_name: borehole.project_name,
          hole_no: borehole.hole_no,
          coordinate_x: borehole.coordinate_x,
          coordinate_y: borehole.coordinate_y,
          coordinate_z: borehole.coordinate_z,
          hole_elevation: borehole.hole_elevation,
          final_depth: borehole.final_depth,
          drill_team: borehole.drill_team,
          drill_date: borehole.drill_date,
          status: borehole.status,
        },
        max_depth: borehole.final_depth,
        strata: strataData,
        spt_curve: sptCurveData,
        dpt_curve: dptCurveData,
        samples: samples.map((s) => ({
          id: s.id,
          sample_no: s.sample_no,
          depth_from: s.sample_depth_from,
          depth_to: s.sample_depth_to,
          sample_type: s.sample_type,
          quality: s.quality,
        })),
        physical_indicators: physicalIndicators,
        mechanical_indicators: mechanicalIndicators,
        abnormal_summary: abnormalSummary,
        generated_at: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: '生成柱状图数据失败' });
  }
});

router.get('/dashboard/stats', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const projectCount = db.prepare('SELECT COUNT(*) as count FROM projects').get() as { count: number };
    const boreholeCount = db.prepare('SELECT COUNT(*) as count FROM boreholes').get() as { count: number };
    const strataCount = db.prepare('SELECT COUNT(*) as count FROM strata').get() as { count: number };
    const sampleCount = db.prepare('SELECT COUNT(*) as count FROM soil_samples').get() as { count: number };
    const totalDepth = db.prepare('SELECT COALESCE(SUM(final_depth), 0) as total FROM boreholes').get() as { total: number };

    const byStatus = db.prepare(`
      SELECT status, COUNT(*) as count FROM boreholes GROUP BY status
    `).all() as { status: string; count: number }[];

    const byRole = db.prepare(`
      SELECT role, COUNT(*) as count FROM users GROUP BY role
    `).all() as { role: string; count: number }[];

    const abnormalCount = db.prepare(`
      SELECT 
        (SELECT COUNT(*) FROM strata WHERE is_abnormal = 1) as strata,
        (SELECT COUNT(*) FROM in_situ_tests WHERE is_abnormal = 1) as in_situ,
        (SELECT COUNT(*) FROM physical_tests WHERE is_abnormal = 1) as physical,
        (SELECT COUNT(*) FROM mechanical_tests WHERE is_abnormal = 1) as mechanical
    `).get() as { strata: number; in_situ: number; physical: number; mechanical: number };

    res.json({
      success: true,
      data: {
        project_count: projectCount.count,
        borehole_count: boreholeCount.count,
        strata_count: strataCount.count,
        sample_count: sampleCount.count,
        total_depth: Number(totalDepth.total.toFixed(2)),
        boreholes_by_status: byStatus,
        users_by_role: byRole,
        abnormal_count: abnormalCount,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取统计数据失败' });
  }
});

router.get('/abnormal/list', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const abnormalStrata = db.prepare(`
      SELECT 'stratum' as type, s.id, s.abnormal_reason, s.is_abnormal, b.hole_no, p.project_name,
             s.layer_no, s.layer_bottom_depth as depth, s.created_at
      FROM strata s
      JOIN boreholes b ON s.borehole_id = b.id
      JOIN projects p ON b.project_id = p.id
      WHERE s.is_abnormal = 1
    `).all();

    const abnormalInSitu = db.prepare(`
      SELECT 'in_situ' as type, t.id, t.abnormal_reason, t.is_abnormal, b.hole_no, p.project_name,
             t.test_type as extra_info, t.test_depth as depth, t.created_at
      FROM in_situ_tests t
      JOIN boreholes b ON t.borehole_id = b.id
      JOIN projects p ON b.project_id = p.id
      WHERE t.is_abnormal = 1
    `).all();

    const abnormalPhysical = db.prepare(`
      SELECT 'physical' as type, pt.id, pt.abnormal_reason, pt.is_abnormal, b.hole_no, p.project_name,
             ss.sample_no as extra_info, ss.sample_depth_from as depth, pt.created_at
      FROM physical_tests pt
      JOIN soil_samples ss ON pt.sample_id = ss.id
      JOIN boreholes b ON ss.borehole_id = b.id
      JOIN projects p ON b.project_id = p.id
      WHERE pt.is_abnormal = 1
    `).all();

    const abnormalMechanical = db.prepare(`
      SELECT 'mechanical' as type, mt.id, mt.abnormal_reason, mt.is_abnormal, b.hole_no, p.project_name,
             mt.test_type as extra_info, ss.sample_depth_from as depth, mt.created_at
      FROM mechanical_tests mt
      JOIN soil_samples ss ON mt.sample_id = ss.id
      JOIN boreholes b ON ss.borehole_id = b.id
      JOIN projects p ON b.project_id = p.id
      WHERE mt.is_abnormal = 1
    `).all();

    const allAbnormal = [...abnormalStrata, ...abnormalInSitu, ...abnormalPhysical, ...abnormalMechanical]
      .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    res.json({ success: true, data: allAbnormal });
  } catch (err) {
    res.status(500).json({ success: false, error: '获取异常数据失败' });
  }
});

export default router;
