import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2, ArrowLeft, FlaskConical, Layers, TrendingUp, AlertCircle } from 'lucide-react';
import {
  api,
  sampleTypeLabels,
  qualityLabels,
  testTypeLabels,
} from '@/lib/api';
import { useAppStore } from '@/store';
import Modal from '@/components/Modal';
import AbnormalBadge from '@/components/AbnormalBadge';
import StatusBadge from '@/components/StatusBadge';

interface Sample {
  id: number;
  borehole_id: number;
  sample_no: string;
  sample_depth_from: number;
  sample_depth_to: number;
  stratum_id: number;
  stratum_name: string;
  sample_type: string;
  quality: string;
  sampling_date: string;
  sampler: string;
  remarks: string;
}

interface PhysicalTest {
  id: number;
  sample_id: number;
  sample_no: string;
  sample_depth_from: number;
  sample_depth_to: number;
  moisture_content: number;
  natural_density: number;
  dry_density: number;
  specific_gravity: number;
  void_ratio: number;
  porosity: number;
  saturation: number;
  liquid_limit: number;
  plastic_limit: number;
  plasticity_index: number;
  liquid_index: number;
  is_abnormal: number;
  abnormal_reason: string;
}

interface MechanicalTest {
  id: number;
  sample_id: number;
  sample_no: string;
  sample_depth_from: number;
  sample_depth_to: number;
  test_type: string;
  cohesion: number;
  friction_angle: number;
  compression_modulus: number;
  deformation_modulus: number;
  unconfined_strength: number;
  consolidation_coefficient: number;
  is_abnormal: number;
  abnormal_reason: string;
}

export default function Laboratory() {
  const { boreholeId } = useParams<{ boreholeId: string }>();
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const setNotification = useAppStore((s) => s.setNotification);

  const [borehole, setBorehole] = useState<Record<string, unknown> | null>(null);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [physicalTests, setPhysicalTests] = useState<PhysicalTest[]>([]);
  const [mechanicalTests, setMechanicalTests] = useState<MechanicalTest[]>([]);
  const [strata, setStrata] = useState<Record<string, unknown>[]>([]);
  const [activeTab, setActiveTab] = useState<'samples' | 'physical' | 'mechanical'>('samples');
  const [sampleModalOpen, setSampleModalOpen] = useState(false);
  const [physicalModalOpen, setPhysicalModalOpen] = useState(false);
  const [mechanicalModalOpen, setMechanicalModalOpen] = useState(false);
  const [editingSample, setEditingSample] = useState<Sample | null>(null);
  const [editingPhysical, setEditingPhysical] = useState<PhysicalTest | null>(null);
  const [editingMechanical, setEditingMechanical] = useState<MechanicalTest | null>(null);
  const [saving, setSaving] = useState(false);

  const [sampleForm, setSampleForm] = useState({
    sample_no: '', sample_depth_from: '', sample_depth_to: '', stratum_id: '',
    sample_type: '', quality: '', sampling_date: '', sampler: '', remarks: '',
  });
  const [physicalForm, setPhysicalForm] = useState({
    sample_id: '', moisture_content: '', natural_density: '', dry_density: '',
    specific_gravity: '', void_ratio: '', porosity: '', saturation: '',
    liquid_limit: '', plastic_limit: '', grain_analysis: '',
  });
  const [mechanicalForm, setMechanicalForm] = useState({
    sample_id: '', test_type: 'direct_shear', cohesion: '', friction_angle: '',
    compression_modulus: '', deformation_modulus: '', unconfined_strength: '',
    consolidation_coefficient: '', results_data: '',
  });

  const locked = borehole?.status === 'locked';
  const canEdit = (user?.role === 'lab_technician' || user?.role === 'auditor') && !locked;

  const loadData = async () => {
    if (!boreholeId) return;
    const [bhRes, sRes, pRes, mRes, strRes] = await Promise.all([
      api.boreholes.get(boreholeId),
      api.lab.samples.list(boreholeId),
      api.lab.physicalTests.list(boreholeId),
      api.lab.mechanicalTests.list(boreholeId),
      api.strata.list(boreholeId),
    ]);
    if (bhRes.success) setBorehole(bhRes.data as Record<string, unknown>);
    if (sRes.success) setSamples(sRes.data as Sample[]);
    if (pRes.success) setPhysicalTests(pRes.data as PhysicalTest[]);
    if (mRes.success) setMechanicalTests(mRes.data as MechanicalTest[]);
    if (strRes.success) setStrata(strRes.data as Record<string, unknown>[]);
  };

  useEffect(() => { loadData(); }, [boreholeId]);

  const openSample = (s?: Sample) => {
    setEditingSample(s || null);
    setSampleForm(s ? {
      sample_no: s.sample_no, sample_depth_from: String(s.sample_depth_from),
      sample_depth_to: String(s.sample_depth_to), stratum_id: s.stratum_id ? String(s.stratum_id) : '',
      sample_type: s.sample_type || '', quality: s.quality || '',
      sampling_date: s.sampling_date ? String(s.sampling_date).slice(0, 10) : '',
      sampler: s.sampler || '', remarks: s.remarks || '',
    } : {
      sample_no: samples.length > 0 ? `S${String(Number(samples[samples.length - 1].sample_no.replace(/\D/g, '') || 0) + 1).padStart(2, '0')}` : 'S01',
      sample_depth_from: '', sample_depth_to: '', stratum_id: '',
      sample_type: '', quality: '', sampling_date: '', sampler: '', remarks: '',
    });
    setSampleModalOpen(true);
  };

  const saveSample = async () => {
    if (!sampleForm.sample_no || !sampleForm.sample_depth_from || !sampleForm.sample_depth_to) {
      setNotification({ type: 'error', message: '请填写必填字段' }); return;
    }
    setSaving(true);
    const payload = {
      borehole_id: Number(boreholeId),
      sample_no: sampleForm.sample_no,
      sample_depth_from: Number(sampleForm.sample_depth_from),
      sample_depth_to: Number(sampleForm.sample_depth_to),
      stratum_id: sampleForm.stratum_id ? Number(sampleForm.stratum_id) : null,
      sample_type: sampleForm.sample_type || null, quality: sampleForm.quality || null,
      sampling_date: sampleForm.sampling_date || null, sampler: sampleForm.sampler || null,
      remarks: sampleForm.remarks || null,
    };
    const res = editingSample ? await api.lab.samples.update(editingSample.id, payload) : await api.lab.samples.create(payload);
    setSaving(false);
    if (res.success) {
      setNotification({ type: 'success', message: editingSample ? '更新成功' : '创建成功' });
      setSampleModalOpen(false); loadData();
    } else setNotification({ type: 'error', message: res.error || '操作失败' });
  };

  const deleteSample = async (s: Sample) => {
    if (!confirm(`确认删除土样"${s.sample_no}"吗？`)) return;
    const res = await api.lab.samples.delete(s.id);
    if (res.success) { setNotification({ type: 'success', message: '删除成功' }); loadData(); }
    else setNotification({ type: 'error', message: res.error || '删除失败' });
  };

  const openPhysical = (p?: PhysicalTest) => {
    setEditingPhysical(p || null);
    setPhysicalForm(p ? {
      sample_id: String(p.sample_id), moisture_content: p.moisture_content ? String(p.moisture_content) : '',
      natural_density: p.natural_density ? String(p.natural_density) : '',
      dry_density: p.dry_density ? String(p.dry_density) : '',
      specific_gravity: p.specific_gravity ? String(p.specific_gravity) : '',
      void_ratio: p.void_ratio ? String(p.void_ratio) : '',
      porosity: p.porosity ? String(p.porosity) : '',
      saturation: p.saturation ? String(p.saturation) : '',
      liquid_limit: p.liquid_limit ? String(p.liquid_limit) : '',
      plastic_limit: p.plastic_limit ? String(p.plastic_limit) : '', grain_analysis: '',
    } : {
      sample_id: '', moisture_content: '', natural_density: '', dry_density: '',
      specific_gravity: '', void_ratio: '', porosity: '', saturation: '',
      liquid_limit: '', plastic_limit: '', grain_analysis: '',
    });
    setPhysicalModalOpen(true);
  };

  const savePhysical = async () => {
    if (!physicalForm.sample_id) { setNotification({ type: 'error', message: '请选择土样' }); return; }
    setSaving(true);
    const payload = {
      sample_id: Number(physicalForm.sample_id),
      moisture_content: physicalForm.moisture_content ? Number(physicalForm.moisture_content) : null,
      natural_density: physicalForm.natural_density ? Number(physicalForm.natural_density) : null,
      dry_density: physicalForm.dry_density ? Number(physicalForm.dry_density) : null,
      specific_gravity: physicalForm.specific_gravity ? Number(physicalForm.specific_gravity) : null,
      void_ratio: physicalForm.void_ratio ? Number(physicalForm.void_ratio) : null,
      porosity: physicalForm.porosity ? Number(physicalForm.porosity) : null,
      saturation: physicalForm.saturation ? Number(physicalForm.saturation) : null,
      liquid_limit: physicalForm.liquid_limit ? Number(physicalForm.liquid_limit) : null,
      plastic_limit: physicalForm.plastic_limit ? Number(physicalForm.plastic_limit) : null,
      grain_analysis: physicalForm.grain_analysis || null,
    };
    const res = editingPhysical ? await api.lab.physicalTests.update(editingPhysical.id, payload) : await api.lab.physicalTests.create(payload);
    setSaving(false);
    if (res.success) {
      const data = res.data as Record<string, unknown>;
      setNotification({
        type: data.is_abnormal ? 'info' : 'success',
        message: `${editingPhysical ? '更新' : '创建'}成功${data.plasticity_index !== undefined && data.plasticity_index !== null ? `，塑性指数=${data.plasticity_index}` : ''}${data.liquid_index !== undefined && data.liquid_index !== null ? `，液性指数=${data.liquid_index}` : ''}`,
      });
      setPhysicalModalOpen(false); loadData();
    } else setNotification({ type: 'error', message: res.error || '操作失败' });
  };

  const deletePhysical = async (p: PhysicalTest) => {
    if (!confirm('确认删除该物理试验记录吗？')) return;
    const res = await api.lab.physicalTests.delete(p.id);
    if (res.success) { setNotification({ type: 'success', message: '删除成功' }); loadData(); }
    else setNotification({ type: 'error', message: res.error || '删除失败' });
  };

  const openMechanical = (m?: MechanicalTest) => {
    setEditingMechanical(m || null);
    setMechanicalForm(m ? {
      sample_id: String(m.sample_id), test_type: m.test_type,
      cohesion: m.cohesion ? String(m.cohesion) : '',
      friction_angle: m.friction_angle ? String(m.friction_angle) : '',
      compression_modulus: m.compression_modulus ? String(m.compression_modulus) : '',
      deformation_modulus: m.deformation_modulus ? String(m.deformation_modulus) : '',
      unconfined_strength: m.unconfined_strength ? String(m.unconfined_strength) : '',
      consolidation_coefficient: m.consolidation_coefficient ? String(m.consolidation_coefficient) : '', results_data: '',
    } : {
      sample_id: '', test_type: 'direct_shear', cohesion: '', friction_angle: '',
      compression_modulus: '', deformation_modulus: '', unconfined_strength: '',
      consolidation_coefficient: '', results_data: '',
    });
    setMechanicalModalOpen(true);
  };

  const saveMechanical = async () => {
    if (!mechanicalForm.sample_id) { setNotification({ type: 'error', message: '请选择土样' }); return; }
    setSaving(true);
    const payload = {
      sample_id: Number(mechanicalForm.sample_id), test_type: mechanicalForm.test_type,
      cohesion: mechanicalForm.cohesion ? Number(mechanicalForm.cohesion) : null,
      friction_angle: mechanicalForm.friction_angle ? Number(mechanicalForm.friction_angle) : null,
      compression_modulus: mechanicalForm.compression_modulus ? Number(mechanicalForm.compression_modulus) : null,
      deformation_modulus: mechanicalForm.deformation_modulus ? Number(mechanicalForm.deformation_modulus) : null,
      unconfined_strength: mechanicalForm.unconfined_strength ? Number(mechanicalForm.unconfined_strength) : null,
      consolidation_coefficient: mechanicalForm.consolidation_coefficient ? Number(mechanicalForm.consolidation_coefficient) : null,
      results_data: mechanicalForm.results_data || null,
    };
    const res = editingMechanical ? await api.lab.mechanicalTests.update(editingMechanical.id, payload) : await api.lab.mechanicalTests.create(payload);
    setSaving(false);
    if (res.success) {
      setNotification({ type: 'success', message: editingMechanical ? '更新成功' : '创建成功' });
      setMechanicalModalOpen(false); loadData();
    } else setNotification({ type: 'error', message: res.error || '操作失败' });
  };

  const deleteMechanical = async (m: MechanicalTest) => {
    if (!confirm('确认删除该力学试验记录吗？')) return;
    const res = await api.lab.mechanicalTests.delete(m.id);
    if (res.success) { setNotification({ type: 'success', message: '删除成功' }); loadData(); }
    else setNotification({ type: 'error', message: res.error || '删除失败' });
  };

  if (!boreholeId) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
        <FlaskConical className="w-16 h-16 text-slate-300 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-slate-700 mb-2">土工试验管理</h3>
        <p className="text-slate-500 text-sm">请先在"钻孔管理"中选择一个钻孔</p>
        <button onClick={() => navigate('/boreholes')} className="mt-4 px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition">前往钻孔管理</button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-xl transition"><ArrowLeft className="w-5 h-5 text-slate-600" /></button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-800">土工试验 - 钻孔 {borehole?.hole_no as string | undefined || '-'}</h1>
              {borehole?.status && <StatusBadge status={borehole.status as string} />}
            </div>
            <p className="text-sm text-slate-500 mt-0.5">{borehole?.project_name as string | undefined || ''}</p>
          </div>
        </div>
        {locked && <span className="text-xs text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-lg font-medium">已锁定</span>}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="border-b border-slate-200 flex items-center">
          {([
            { key: 'samples', label: `土样 (${samples.length})`, icon: Layers },
            { key: 'physical', label: `物理试验 (${physicalTests.length})`, icon: FlaskConical },
            { key: 'mechanical', label: `力学试验 (${mechanicalTests.length})`, icon: TrendingUp },
          ] as const).map((tab) => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)} className={`px-5 py-3.5 text-sm font-medium transition border-b-2 -mb-px ${activeTab === tab.key ? 'border-blue-500 text-blue-600 bg-blue-50/30' : 'border-transparent text-slate-600 hover:text-slate-800 hover:bg-slate-50'}`}>
              <span className="flex items-center gap-2"><tab.icon className="w-4 h-4" />{tab.label}</span>
            </button>
          ))}
          <div className="flex-1" />
          {activeTab === 'samples' && canEdit && (
            <button onClick={() => openSample()} className="mr-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg transition flex items-center gap-1.5"><Plus className="w-4 h-4" /> 登记土样</button>
          )}
          {activeTab === 'physical' && canEdit && (
            <button onClick={() => openPhysical()} disabled={samples.length === 0} className="mr-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-sm rounded-lg transition flex items-center gap-1.5"><Plus className="w-4 h-4" /> 添加试验</button>
          )}
          {activeTab === 'mechanical' && canEdit && (
            <button onClick={() => openMechanical()} disabled={samples.length === 0} className="mr-4 px-4 py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-sm rounded-lg transition flex items-center gap-1.5"><Plus className="w-4 h-4" /> 添加试验</button>
          )}
        </div>

        <div className="overflow-x-auto">
          {activeTab === 'samples' && (
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">土样号</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">深度 (m)</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">所属地层</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">样别</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">质量</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">取样人</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">备注</th>
                  {canEdit && <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-24">操作</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {samples.length === 0 ? <tr><td colSpan={canEdit ? 8 : 7} className="text-center py-16 text-slate-400 text-sm">暂无土样数据</td></tr> : samples.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-3 py-3"><span className="font-mono font-medium text-blue-600 text-sm">{s.sample_no}</span></td>
                    <td className="px-3 py-3 text-sm font-mono text-slate-700">{s.sample_depth_from} ~ {s.sample_depth_to}</td>
                    <td className="px-3 py-3 text-sm text-slate-600">{s.stratum_name || '-'}</td>
                    <td className="px-3 py-3 text-sm text-slate-600">{sampleTypeLabels[s.sample_type] || '-'}</td>
                    <td className="px-3 py-3 text-sm text-slate-600">{qualityLabels[s.quality] || '-'}</td>
                    <td className="px-3 py-3 text-sm text-slate-600">{s.sampler || '-'}</td>
                    <td className="px-3 py-3 text-sm text-slate-600 max-w-[200px] truncate">{s.remarks || '-'}</td>
                    {canEdit && (
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1">
                          <button onClick={() => openSample(s)} className="p-1.5 hover:bg-amber-50 text-amber-600 rounded-lg"><Edit2 className="w-4 h-4" /></button>
                          {user?.role === 'auditor' && <button onClick={() => deleteSample(s)} className="p-1.5 hover:bg-red-50 text-red-600 rounded-lg"><Trash2 className="w-4 h-4" /></button>}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'physical' && (
            <table className="w-full min-w-[900px]">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-2.5 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">土样</th>
                  <th className="px-2.5 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-16">深度</th>
                  <th className="px-2.5 py-2.5 text-center text-xs font-semibold text-slate-600 uppercase w-16">ω(%)</th>
                  <th className="px-2.5 py-2.5 text-center text-xs font-semibold text-slate-600 uppercase w-16">ρ</th>
                  <th className="px-2.5 py-2.5 text-center text-xs font-semibold text-slate-600 uppercase w-16">ρd</th>
                  <th className="px-2.5 py-2.5 text-center text-xs font-semibold text-slate-600 uppercase w-16">e</th>
                  <th className="px-2.5 py-2.5 text-center text-xs font-semibold text-slate-600 uppercase w-16">wL</th>
                  <th className="px-2.5 py-2.5 text-center text-xs font-semibold text-slate-600 uppercase w-16">wp</th>
                  <th className="px-2.5 py-2.5 text-center text-xs font-semibold text-slate-600 uppercase w-16">Ip</th>
                  <th className="px-2.5 py-2.5 text-center text-xs font-semibold text-slate-600 uppercase w-16">IL</th>
                  <th className="px-2.5 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-20">状态</th>
                  {canEdit && <th className="px-2.5 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-20">操作</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {physicalTests.length === 0 ? <tr><td colSpan={canEdit ? 12 : 11} className="text-center py-16 text-slate-400 text-sm">暂无物理试验数据</td></tr> : physicalTests.map((p) => (
                  <tr key={p.id} className={p.is_abnormal ? 'bg-red-50/30' : 'hover:bg-slate-50'}>
                    <td className="px-2.5 py-2.5 text-sm font-mono font-medium text-blue-600">{p.sample_no}</td>
                    <td className="px-2.5 py-2.5 text-xs text-slate-500">{p.sample_depth_from}</td>
                    <td className="px-2.5 py-2.5 text-center text-sm">{p.moisture_content?.toFixed(1) || '-'}</td>
                    <td className="px-2.5 py-2.5 text-center text-sm">{p.natural_density?.toFixed(2) || '-'}</td>
                    <td className="px-2.5 py-2.5 text-center text-sm">{p.dry_density?.toFixed(2) || '-'}</td>
                    <td className="px-2.5 py-2.5 text-center text-sm">{p.void_ratio?.toFixed(2) || '-'}</td>
                    <td className="px-2.5 py-2.5 text-center text-sm">{p.liquid_limit?.toFixed(1) || '-'}</td>
                    <td className="px-2.5 py-2.5 text-center text-sm">{p.plastic_limit?.toFixed(1) || '-'}</td>
                    <td className="px-2.5 py-2.5 text-center text-sm font-semibold text-indigo-600">{p.plasticity_index?.toFixed(1) || '-'}</td>
                    <td className="px-2.5 py-2.5 text-center text-sm font-semibold text-violet-600">{p.liquid_index?.toFixed(2) || '-'}</td>
                    <td className="px-2.5 py-2.5"><AbnormalBadge isAbnormal={p.is_abnormal} reason={p.abnormal_reason} /></td>
                    {canEdit && (
                      <td className="px-2.5 py-2.5">
                        <div className="flex items-center gap-1">
                          <button onClick={() => openPhysical(p)} className="p-1.5 hover:bg-amber-50 text-amber-600 rounded-lg"><Edit2 className="w-4 h-4" /></button>
                          {user?.role === 'auditor' && <button onClick={() => deletePhysical(p)} className="p-1.5 hover:bg-red-50 text-red-600 rounded-lg"><Trash2 className="w-4 h-4" /></button>}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'mechanical' && (
            <table className="w-full min-w-[800px]">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">土样</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-16">深度</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">试验类型</th>
                  <th className="px-3 py-2.5 text-center text-xs font-semibold text-slate-600 uppercase">c(kPa)</th>
                  <th className="px-3 py-2.5 text-center text-xs font-semibold text-slate-600 uppercase">φ(°)</th>
                  <th className="px-3 py-2.5 text-center text-xs font-semibold text-slate-600 uppercase">Es(MPa)</th>
                  <th className="px-3 py-2.5 text-center text-xs font-semibold text-slate-600 uppercase">qu(kPa)</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">状态</th>
                  {canEdit && <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-20">操作</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mechanicalTests.length === 0 ? <tr><td colSpan={canEdit ? 9 : 8} className="text-center py-16 text-slate-400 text-sm">暂无力学试验数据</td></tr> : mechanicalTests.map((m) => (
                  <tr key={m.id} className={m.is_abnormal ? 'bg-red-50/30' : 'hover:bg-slate-50'}>
                    <td className="px-3 py-2.5 text-sm font-mono font-medium text-blue-600">{m.sample_no}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-500">{m.sample_depth_from}</td>
                    <td className="px-3 py-2.5 text-sm text-slate-700">{testTypeLabels[m.test_type] || m.test_type}</td>
                    <td className="px-3 py-2.5 text-center text-sm">{m.cohesion?.toFixed(1) || '-'}</td>
                    <td className="px-3 py-2.5 text-center text-sm">{m.friction_angle?.toFixed(1) || '-'}</td>
                    <td className="px-3 py-2.5 text-center text-sm">{m.compression_modulus?.toFixed(2) || '-'}</td>
                    <td className="px-3 py-2.5 text-center text-sm">{m.unconfined_strength?.toFixed(1) || '-'}</td>
                    <td className="px-3 py-2.5"><AbnormalBadge isAbnormal={m.is_abnormal} reason={m.abnormal_reason} /></td>
                    {canEdit && (
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1">
                          <button onClick={() => openMechanical(m)} className="p-1.5 hover:bg-amber-50 text-amber-600 rounded-lg"><Edit2 className="w-4 h-4" /></button>
                          {user?.role === 'auditor' && <button onClick={() => deleteMechanical(m)} className="p-1.5 hover:bg-red-50 text-red-600 rounded-lg"><Trash2 className="w-4 h-4" /></button>}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <Modal open={sampleModalOpen} onClose={() => setSampleModalOpen(false)} title={editingSample ? '编辑土样' : '登记土样'} size="md" footer={<>
        <button onClick={() => setSampleModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">取消</button>
        <button onClick={saveSample} disabled={saving} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg">{saving ? '保存中...' : '保存'}</button>
      </>}>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">土样编号 *</label><input type="text" value={sampleForm.sample_no} onChange={(e) => setSampleForm({ ...sampleForm, sample_no: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">取样深度范围 (m) *</label><div className="flex gap-2"><input type="number" step="0.1" value={sampleForm.sample_depth_from} onChange={(e) => setSampleForm({ ...sampleForm, sample_depth_from: e.target.value })} placeholder="起始" className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /><input type="number" step="0.1" value={sampleForm.sample_depth_to} onChange={(e) => setSampleForm({ ...sampleForm, sample_depth_to: e.target.value })} placeholder="终止" className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">所属地层</label><select value={sampleForm.stratum_id} onChange={(e) => setSampleForm({ ...sampleForm, stratum_id: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"><option value="">请选择</option>{strata.map((s) => <option key={s.id as number} value={s.id as number}>{`第${s.layer_no as number}层 - ${s.soil_name as string}`}</option>)}</select></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">样别</label><select value={sampleForm.sample_type} onChange={(e) => setSampleForm({ ...sampleForm, sample_type: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"><option value="">请选择</option>{Object.entries(sampleTypeLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">质量等级</label><select value={sampleForm.quality} onChange={(e) => setSampleForm({ ...sampleForm, quality: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"><option value="">请选择</option>{Object.entries(qualityLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">取样日期</label><input type="date" value={sampleForm.sampling_date} onChange={(e) => setSampleForm({ ...sampleForm, sampling_date: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">取样人</label><input type="text" value={sampleForm.sampler} onChange={(e) => setSampleForm({ ...sampleForm, sampler: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div>
          <div className="col-span-2"><label className="block text-sm font-medium text-slate-700 mb-1.5">备注</label><textarea value={sampleForm.remarks} onChange={(e) => setSampleForm({ ...sampleForm, remarks: e.target.value })} rows={2} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" /></div>
        </div>
      </Modal>

      <Modal open={physicalModalOpen} onClose={() => setPhysicalModalOpen(false)} title={editingPhysical ? '编辑物理试验' : '添加物理试验'} size="lg" footer={<>
        <button onClick={() => setPhysicalModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">取消</button>
        <button onClick={savePhysical} disabled={saving} className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center gap-1.5">{saving ? '保存中...' : '保存'}{!saving && <AlertCircle className="w-4 h-4" />}</button>
      </>}>
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4 text-xs text-amber-800">💡 液限+塑限 自动计算<strong>塑性指数 Ip</strong>；加入含水率后自动计算<strong>液性指数 IL</strong>和<strong>干密度 ρd</strong></div>
        <div className="grid grid-cols-3 gap-3">
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">土样 *</label><select value={physicalForm.sample_id} onChange={(e) => setPhysicalForm({ ...physicalForm, sample_id: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"><option value="">请选择土样</option>{samples.map((s) => <option key={s.id} value={s.id}>{`${s.sample_no} (${s.sample_depth_from}~${s.sample_depth_to}m)`}</option>)}</select></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">含水率 ω(%)</label><input type="number" step="0.01" value={physicalForm.moisture_content} onChange={(e) => setPhysicalForm({ ...physicalForm, moisture_content: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">天然密度 ρ</label><input type="number" step="0.01" value={physicalForm.natural_density} onChange={(e) => setPhysicalForm({ ...physicalForm, natural_density: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">干密度 ρd</label><input type="number" step="0.01" value={physicalForm.dry_density} onChange={(e) => setPhysicalForm({ ...physicalForm, dry_density: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">比重 Gs</label><input type="number" step="0.01" value={physicalForm.specific_gravity} onChange={(e) => setPhysicalForm({ ...physicalForm, specific_gravity: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">孔隙比 e</label><input type="number" step="0.001" value={physicalForm.void_ratio} onChange={(e) => setPhysicalForm({ ...physicalForm, void_ratio: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">孔隙度 n(%)</label><input type="number" step="0.01" value={physicalForm.porosity} onChange={(e) => setPhysicalForm({ ...physicalForm, porosity: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">饱和度 Sr(%)</label><input type="number" step="0.01" value={physicalForm.saturation} onChange={(e) => setPhysicalForm({ ...physicalForm, saturation: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" /></div>
          <div></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">液限 wL(%)</label><input type="number" step="0.01" value={physicalForm.liquid_limit} onChange={(e) => setPhysicalForm({ ...physicalForm, liquid_limit: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">塑限 wp(%)</label><input type="number" step="0.01" value={physicalForm.plastic_limit} onChange={(e) => setPhysicalForm({ ...physicalForm, plastic_limit: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">颗粒分析</label><input type="text" value={physicalForm.grain_analysis} onChange={(e) => setPhysicalForm({ ...physicalForm, grain_analysis: e.target.value })} placeholder="如：级配良好" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" /></div>
        </div>
      </Modal>

      <Modal open={mechanicalModalOpen} onClose={() => setMechanicalModalOpen(false)} title={editingMechanical ? '编辑力学试验' : '添加力学试验'} size="lg" footer={<>
        <button onClick={() => setMechanicalModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">取消</button>
        <button onClick={saveMechanical} disabled={saving} className="px-5 py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg">{saving ? '保存中...' : '保存'}</button>
      </>}>
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-1"><label className="block text-sm font-medium text-slate-700 mb-1.5">土样 *</label><select value={mechanicalForm.sample_id} onChange={(e) => setMechanicalForm({ ...mechanicalForm, sample_id: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"><option value="">请选择土样</option>{samples.map((s) => <option key={s.id} value={s.id}>{`${s.sample_no} (${s.sample_depth_from}~${s.sample_depth_to}m)`}</option>)}</select></div>
          <div className="col-span-2"><label className="block text-sm font-medium text-slate-700 mb-1.5">试验类型 *</label><select value={mechanicalForm.test_type} onChange={(e) => setMechanicalForm({ ...mechanicalForm, test_type: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500">{Object.entries(testTypeLabels).filter(([k]) => ['direct_shear', 'consolidation', 'triaxial', 'unconfined'].includes(k)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">黏聚力 c(kPa)</label><input type="number" step="0.01" value={mechanicalForm.cohesion} onChange={(e) => setMechanicalForm({ ...mechanicalForm, cohesion: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">内摩擦角 φ(°)</label><input type="number" step="0.01" value={mechanicalForm.friction_angle} onChange={(e) => setMechanicalForm({ ...mechanicalForm, friction_angle: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">压缩模量 Es(MPa)</label><input type="number" step="0.01" value={mechanicalForm.compression_modulus} onChange={(e) => setMechanicalForm({ ...mechanicalForm, compression_modulus: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">变形模量 E0(MPa)</label><input type="number" step="0.01" value={mechanicalForm.deformation_modulus} onChange={(e) => setMechanicalForm({ ...mechanicalForm, deformation_modulus: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">无侧限抗压强度 qu(kPa)</label><input type="number" step="0.01" value={mechanicalForm.unconfined_strength} onChange={(e) => setMechanicalForm({ ...mechanicalForm, unconfined_strength: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" /></div>
          <div><label className="block text-sm font-medium text-slate-700 mb-1.5">固结系数 cv(cm²/s)</label><input type="number" step="0.0001" value={mechanicalForm.consolidation_coefficient} onChange={(e) => setMechanicalForm({ ...mechanicalForm, consolidation_coefficient: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" /></div>
          <div className="col-span-3"><label className="block text-sm font-medium text-slate-700 mb-1.5">试验数据 (JSON/备注)</label><textarea value={mechanicalForm.results_data} onChange={(e) => setMechanicalForm({ ...mechanicalForm, results_data: e.target.value })} rows={2} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none" /></div>
        </div>
      </Modal>
    </div>
  );
}
