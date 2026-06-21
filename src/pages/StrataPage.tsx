import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2, ArrowLeft, Save, ChevronDown, ChevronUp } from 'lucide-react';
import {
  api,
  humidityLabels,
  densityLabels,
  consistencyLabels,
  testTypeLabels,
} from '@/lib/api';
import { useAppStore } from '@/store';
import Modal from '@/components/Modal';
import AbnormalBadge from '@/components/AbnormalBadge';
import StatusBadge from '@/components/StatusBadge';

interface Stratum {
  id: number;
  borehole_id: number;
  layer_no: number;
  soil_name: string;
  soil_classification: string;
  layer_bottom_depth: number;
  color: string;
  humidity: string;
  density: string;
  consistency: string;
  inclusions: string;
  description: string;
  is_abnormal: number;
  abnormal_reason: string;
}

interface InSituTest {
  id: number;
  borehole_id: number;
  test_type: string;
  test_depth: number;
  blow_count: number;
  corrected_blow_count: number;
  penetration_length: number;
  description: string;
  is_abnormal: number;
  abnormal_reason: string;
}

export default function StrataPage() {
  const { boreholeId } = useParams<{ boreholeId: string }>();
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const setNotification = useAppStore((s) => s.setNotification);

  const [borehole, setBorehole] = useState<Record<string, unknown> | null>(null);
  const [strata, setStrata] = useState<Stratum[]>([]);
  const [tests, setTests] = useState<InSituTest[]>([]);
  const [activeTab, setActiveTab] = useState<'strata' | 'spt' | 'dpt'>('strata');
  const [modalOpen, setModalOpen] = useState(false);
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [editingStratum, setEditingStratum] = useState<Stratum | null>(null);
  const [editingTest, setEditingTest] = useState<InSituTest | null>(null);

  const [stratumForm, setStratumForm] = useState({
    layer_no: '',
    soil_name: '',
    soil_classification: '',
    layer_bottom_depth: '',
    color: '',
    humidity: '',
    density: '',
    consistency: '',
    inclusions: '',
    description: '',
  });
  const [testForm, setTestForm] = useState({
    test_type: 'spt' as 'spt' | 'dpt',
    test_depth: '',
    blow_count: '',
    corrected_blow_count: '',
    penetration_length: '',
    description: '',
  });
  const [saving, setSaving] = useState(false);

  const locked = borehole?.status === 'locked';
  const canEdit = (user?.role === 'technician' || user?.role === 'auditor') && !locked;

  const loadData = async () => {
    if (!boreholeId) return;
    const [bhRes, strRes, testRes] = await Promise.all([
      api.boreholes.get(boreholeId),
      api.strata.list(boreholeId),
      api.inSitu.list(boreholeId),
    ]);
    if (bhRes.success) setBorehole(bhRes.data as Record<string, unknown>);
    if (strRes.success) setStrata(strRes.data as Stratum[]);
    if (testRes.success) setTests(testRes.data as InSituTest[]);
  };

  useEffect(() => {
    loadData();
  }, [boreholeId]);

  const openCreateStratum = () => {
    setEditingStratum(null);
    const nextNo = strata.length > 0 ? Math.max(...strata.map((s) => s.layer_no)) + 1 : 1;
    setStratumForm({
      layer_no: String(nextNo),
      soil_name: '',
      soil_classification: '',
      layer_bottom_depth: '',
      color: '',
      humidity: '',
      density: '',
      consistency: '',
      inclusions: '',
      description: '',
    });
    setModalOpen(true);
  };

  const openEditStratum = (s: Stratum) => {
    setEditingStratum(s);
    setStratumForm({
      layer_no: String(s.layer_no),
      soil_name: s.soil_name,
      soil_classification: s.soil_classification || '',
      layer_bottom_depth: String(s.layer_bottom_depth),
      color: s.color || '',
      humidity: s.humidity || '',
      density: s.density || '',
      consistency: s.consistency || '',
      inclusions: s.inclusions || '',
      description: s.description || '',
    });
    setModalOpen(true);
  };

  const saveStratum = async () => {
    if (!stratumForm.soil_name || !stratumForm.layer_bottom_depth || !stratumForm.layer_no) {
      setNotification({ type: 'error', message: '请填写必填字段' });
      return;
    }
    setSaving(true);
    const payload = {
      borehole_id: Number(boreholeId),
      layer_no: Number(stratumForm.layer_no),
      soil_name: stratumForm.soil_name,
      soil_classification: stratumForm.soil_classification || null,
      layer_bottom_depth: Number(stratumForm.layer_bottom_depth),
      color: stratumForm.color || null,
      humidity: stratumForm.humidity || null,
      density: stratumForm.density || null,
      consistency: stratumForm.consistency || null,
      inclusions: stratumForm.inclusions || null,
      description: stratumForm.description || null,
    };
    const res = editingStratum
      ? await api.strata.update(editingStratum.id, payload)
      : await api.strata.create(payload);
    setSaving(false);
    if (res.success) {
      setNotification({ type: 'success', message: editingStratum ? '更新成功' : '添加成功' });
      setModalOpen(false);
      loadData();
    } else {
      setNotification({ type: 'error', message: res.error || '操作失败' });
    }
  };

  const deleteStratum = async (s: Stratum) => {
    if (!confirm(`确认删除第 ${s.layer_no} 层吗？`)) return;
    const res = await api.strata.delete(s.id);
    if (res.success) {
      setNotification({ type: 'success', message: '删除成功' });
      loadData();
    } else {
      setNotification({ type: 'error', message: res.error || '删除失败' });
    }
  };

  const openCreateTest = (type: 'spt' | 'dpt') => {
    setEditingTest(null);
    setTestForm({
      test_type: type,
      test_depth: '',
      blow_count: '',
      corrected_blow_count: '',
      penetration_length: '',
      description: '',
    });
    setTestModalOpen(true);
  };

  const openEditTest = (t: InSituTest) => {
    setEditingTest(t);
    setTestForm({
      test_type: t.test_type as 'spt' | 'dpt',
      test_depth: String(t.test_depth),
      blow_count: t.blow_count ? String(t.blow_count) : '',
      corrected_blow_count: t.corrected_blow_count ? String(t.corrected_blow_count) : '',
      penetration_length: t.penetration_length ? String(t.penetration_length) : '',
      description: t.description || '',
    });
    setTestModalOpen(true);
  };

  const saveTest = async () => {
    if (!testForm.test_depth) {
      setNotification({ type: 'error', message: '请填写测试深度' });
      return;
    }
    setSaving(true);
    const payload = {
      borehole_id: Number(boreholeId),
      test_type: testForm.test_type,
      test_depth: Number(testForm.test_depth),
      blow_count: testForm.blow_count ? Number(testForm.blow_count) : null,
      corrected_blow_count: testForm.corrected_blow_count ? Number(testForm.corrected_blow_count) : null,
      penetration_length: testForm.penetration_length ? Number(testForm.penetration_length) : null,
      description: testForm.description || null,
    };
    const res = editingTest
      ? await api.inSitu.update(editingTest.id, payload)
      : await api.inSitu.create(payload);
    setSaving(false);
    if (res.success) {
      setNotification({ type: 'success', message: editingTest ? '更新成功' : '添加成功' });
      setTestModalOpen(false);
      loadData();
    } else {
      setNotification({ type: 'error', message: res.error || '操作失败' });
    }
  };

  const deleteTest = async (t: InSituTest) => {
    if (!confirm(`确认删除该${testTypeLabels[t.test_type]}记录吗？`)) return;
    const res = await api.inSitu.delete(t.id);
    if (res.success) {
      setNotification({ type: 'success', message: '删除成功' });
      loadData();
    } else {
      setNotification({ type: 'error', message: res.error || '删除失败' });
    }
  };

  const sptTests = tests.filter((t) => t.test_type === 'spt');
  const dptTests = tests.filter((t) => t.test_type === 'dpt');

  const getLayerTopDepth = (idx: number) => {
    if (idx === 0) return 0;
    return strata[idx - 1].layer_bottom_depth;
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 hover:bg-slate-100 rounded-xl transition"
          >
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-800">
                钻孔 {borehole?.hole_no as string | undefined || '-'}
              </h1>
              {borehole?.status && <StatusBadge status={borehole.status as string} />}
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              {borehole?.project_name as string | undefined || ''}
              {borehole?.hole_elevation !== undefined && ` · 孔口高程: ${borehole.hole_elevation}m`}
              {borehole?.final_depth !== undefined && ` · 终孔深度: ${borehole.final_depth}m`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {locked && (
            <span className="text-xs text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-lg font-medium">
              已锁定，数据不可修改
            </span>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="border-b border-slate-200 flex items-center">
          {([
            { key: 'strata', label: `地层分层 (${strata.length})`, icon: ChevronDown },
            { key: 'spt', label: `标贯试验 SPT (${sptTests.length})`, icon: ChevronDown },
            { key: 'dpt', label: `动探试验 DPT (${dptTests.length})`, icon: ChevronDown },
          ] as const).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-5 py-3.5 text-sm font-medium transition border-b-2 -mb-px ${
                activeTab === tab.key
                  ? 'border-blue-500 text-blue-600 bg-blue-50/30'
                  : 'border-transparent text-slate-600 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
          <div className="flex-1" />
          {activeTab === 'strata' && canEdit && (
            <button
              onClick={openCreateStratum}
              className="mr-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm rounded-lg transition flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> 添加地层
            </button>
          )}
          {activeTab === 'spt' && canEdit && (
            <button
              onClick={() => openCreateTest('spt')}
              className="mr-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg transition flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> 添加SPT
            </button>
          )}
          {activeTab === 'dpt' && canEdit && (
            <button
              onClick={() => openCreateTest('dpt')}
              className="mr-4 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-sm rounded-lg transition flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> 添加DPT
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          {activeTab === 'strata' && (
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-16">层号</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">深度范围 (m)</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-16">层厚</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">岩土名称</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">颜色</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-20">湿度</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-20">密实度</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-20">状态</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">包含物</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-20">异常</th>
                  {canEdit && <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-24">操作</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {strata.length === 0 ? (
                  <tr><td colSpan={canEdit ? 11 : 10} className="text-center py-16 text-slate-400 text-sm">暂无地层数据，点击"添加地层"开始编录</td></tr>
                ) : (
                  strata.map((s, idx) => {
                    const top = getLayerTopDepth(idx);
                    const bottom = s.layer_bottom_depth;
                    const thick = Number((bottom - top).toFixed(2));
                    return (
                      <tr key={s.id} className={s.is_abnormal ? 'bg-red-50/30' : 'hover:bg-slate-50'}>
                        <td className="px-3 py-3"><span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">{s.layer_no}</span></td>
                        <td className="px-3 py-3 text-sm font-mono text-slate-700">{top.toFixed(2)} ~ {bottom.toFixed(2)}</td>
                        <td className="px-3 py-3 text-sm font-medium text-slate-700">{thick}m</td>
                        <td className="px-3 py-3 text-sm font-medium text-slate-800">{s.soil_name}</td>
                        <td className="px-3 py-3 text-sm text-slate-600">{s.color || '-'}</td>
                        <td className="px-3 py-3 text-sm text-slate-600">{humidityLabels[s.humidity] || '-'}</td>
                        <td className="px-3 py-3 text-sm text-slate-600">{densityLabels[s.density] || '-'}</td>
                        <td className="px-3 py-3 text-sm text-slate-600">{consistencyLabels[s.consistency] || '-'}</td>
                        <td className="px-3 py-3 text-sm text-slate-600 max-w-[200px] truncate" title={s.inclusions}>{s.inclusions || '-'}</td>
                        <td className="px-3 py-3"><AbnormalBadge isAbnormal={s.is_abnormal} reason={s.abnormal_reason} /></td>
                        {canEdit && (
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-1">
                              <button onClick={() => openEditStratum(s)} className="p-1.5 hover:bg-amber-50 text-amber-600 rounded-lg"><Edit2 className="w-4 h-4" /></button>
                              <button onClick={() => deleteStratum(s)} className="p-1.5 hover:bg-red-50 text-red-600 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {(activeTab === 'spt' || activeTab === 'dpt') && (
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-24">测试深度</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-24">锤击数</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-24">修正击数</th>
                  {activeTab === 'dpt' && <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-28">贯入长度</th>}
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase">说明</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-20">异常</th>
                  {canEdit && <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase w-24">操作</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(activeTab === 'spt' ? sptTests : dptTests).length === 0 ? (
                  <tr><td colSpan={canEdit ? (activeTab === 'dpt' ? 7 : 6) : (activeTab === 'dpt' ? 6 : 5)} className="text-center py-16 text-slate-400 text-sm">暂无{testTypeLabels[activeTab]}数据</td></tr>
                ) : (
                  (activeTab === 'spt' ? sptTests : dptTests).map((t) => (
                    <tr key={t.id} className={t.is_abnormal ? 'bg-red-50/30' : 'hover:bg-slate-50'}>
                      <td className="px-3 py-3 text-sm font-mono text-slate-700">{t.test_depth}m</td>
                      <td className="px-3 py-3 text-sm font-medium text-slate-800">{t.blow_count ?? '-'}</td>
                      <td className="px-3 py-3 text-sm text-slate-600">{t.corrected_blow_count ?? '-'}</td>
                      {activeTab === 'dpt' && (
                        <td className="px-3 py-3 text-sm text-slate-600">{t.penetration_length ? `${t.penetration_length}cm` : '-'}</td>
                      )}
                      <td className="px-3 py-3 text-sm text-slate-600">{t.description || '-'}</td>
                      <td className="px-3 py-3"><AbnormalBadge isAbnormal={t.is_abnormal} reason={t.abnormal_reason} /></td>
                      {canEdit && (
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-1">
                            <button onClick={() => openEditTest(t)} className="p-1.5 hover:bg-amber-50 text-amber-600 rounded-lg"><Edit2 className="w-4 h-4" /></button>
                            <button onClick={() => deleteTest(t)} className="p-1.5 hover:bg-red-50 text-red-600 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStratum ? '编辑地层' : '添加地层'}
        size="lg"
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition">取消</button>
            <button onClick={saveStratum} disabled={saving} className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition flex items-center gap-1.5">
              <Save className="w-4 h-4" /> {saving ? '保存中...' : '保存'}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">层号 *</label>
            <input type="number" value={stratumForm.layer_no} onChange={(e) => setStratumForm({ ...stratumForm, layer_no: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">层底深度 (m) *</label>
            <input type="number" step="0.01" value={stratumForm.layer_bottom_depth} onChange={(e) => setStratumForm({ ...stratumForm, layer_bottom_depth: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">岩土名称 *</label>
            <input type="text" value={stratumForm.soil_name} onChange={(e) => setStratumForm({ ...stratumForm, soil_name: e.target.value })} placeholder="如：粉质黏土" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">分类编号</label>
            <input type="text" value={stratumForm.soil_classification} onChange={(e) => setStratumForm({ ...stratumForm, soil_classification: e.target.value })} placeholder="如：⑤-1" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">颜色</label>
            <input type="text" value={stratumForm.color} onChange={(e) => setStratumForm({ ...stratumForm, color: e.target.value })} placeholder="如：黄褐色" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">湿度</label>
            <select value={stratumForm.humidity} onChange={(e) => setStratumForm({ ...stratumForm, humidity: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
              <option value="">请选择</option>
              {Object.entries(humidityLabels).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">密实度</label>
            <select value={stratumForm.density} onChange={(e) => setStratumForm({ ...stratumForm, density: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
              <option value="">请选择</option>
              {Object.entries(densityLabels).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">稠度状态</label>
            <select value={stratumForm.consistency} onChange={(e) => setStratumForm({ ...stratumForm, consistency: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
              <option value="">请选择</option>
              {Object.entries(consistencyLabels).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
            </select>
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1.5">包含物</label>
            <input type="text" value={stratumForm.inclusions} onChange={(e) => setStratumForm({ ...stratumForm, inclusions: e.target.value })} placeholder="如：含少量钙质结核、铁锰氧化物" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1.5">详细描述</label>
            <textarea value={stratumForm.description} onChange={(e) => setStratumForm({ ...stratumForm, description: e.target.value })} rows={3} placeholder="详细描述土层特征..." className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none" />
          </div>
        </div>
      </Modal>

      <Modal
        open={testModalOpen}
        onClose={() => setTestModalOpen(false)}
        title={`${editingTest ? '编辑' : '添加'}${testTypeLabels[testForm.test_type]}`}
        size="md"
        footer={
          <>
            <button onClick={() => setTestModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition">取消</button>
            <button onClick={saveTest} disabled={saving} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition">
              {saving ? '保存中...' : '保存'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">测试深度 (m) *</label>
              <input type="number" step="0.1" value={testForm.test_depth} onChange={(e) => setTestForm({ ...testForm, test_depth: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">锤击数 N</label>
              <input type="number" value={testForm.blow_count} onChange={(e) => setTestForm({ ...testForm, blow_count: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">修正击数</label>
              <input type="number" step="0.1" value={testForm.corrected_blow_count} onChange={(e) => setTestForm({ ...testForm, corrected_blow_count: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">贯入长度 (cm)</label>
              <input type="number" step="0.1" value={testForm.penetration_length} onChange={(e) => setTestForm({ ...testForm, penetration_length: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">说明</label>
            <textarea value={testForm.description} onChange={(e) => setTestForm({ ...testForm, description: e.target.value })} rows={2} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
          </div>
        </div>
      </Modal>
    </div>
  );
}
