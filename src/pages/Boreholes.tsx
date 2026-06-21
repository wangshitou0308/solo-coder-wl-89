import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search, Edit2, Trash2, Send, Lock, Eye, Layers, FlaskConical, BarChart3, MapPin, Users, Calendar, Ruler } from 'lucide-react';
import { api } from '@/lib/api';
import { useAppStore } from '@/store';
import Modal from '@/components/Modal';
import DataTable from '@/components/DataTable';
import StatusBadge from '@/components/StatusBadge';

interface Borehole {
  id: number;
  project_id: number;
  hole_no: string;
  coordinate_x: number;
  coordinate_y: number;
  coordinate_z: number;
  hole_elevation: number;
  final_depth: number;
  drill_team: string;
  drill_date: string;
  status: string;
  recorder_name: string;
  locker_name: string;
  project_name: string;
  project_no: string;
  created_at: string;
}

export default function Boreholes() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projectIdFromUrl = searchParams.get('project_id');
  const user = useAppStore((s) => s.user);
  const setNotification = useAppStore((s) => s.setNotification);

  const [boreholes, setBoreholes] = useState<Borehole[]>([]);
  const [projects, setProjects] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState(projectIdFromUrl || '');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Borehole | null>(null);
  const [form, setForm] = useState({
    project_id: projectIdFromUrl || '',
    hole_no: '',
    coordinate_x: '',
    coordinate_y: '',
    coordinate_z: '',
    hole_elevation: '',
    final_depth: '',
    drill_team: '',
    drill_date: '',
  });
  const [saving, setSaving] = useState(false);

  const canEdit = user?.role === 'technician' || user?.role === 'auditor';

  const loadData = async () => {
    setLoading(true);
    const [bhRes, projRes] = await Promise.all([
      api.boreholes.list({
        project_id: projectFilter || undefined,
        status: statusFilter || undefined,
      }),
      api.projects.list(),
    ]);
    if (bhRes.success) setBoreholes(bhRes.data as Borehole[]);
    if (projRes.success) setProjects(projRes.data as Record<string, unknown>[]);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, projectFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      project_id: projectFilter || '',
      hole_no: '',
      coordinate_x: '',
      coordinate_y: '',
      coordinate_z: '',
      hole_elevation: '',
      final_depth: '',
      drill_team: '',
      drill_date: '',
    });
    setModalOpen(true);
  };

  const openEdit = (b: Borehole) => {
    if (b.status === 'locked') {
      setNotification({ type: 'error', message: '钻孔已锁定，无法修改' });
      return;
    }
    setEditing(b);
    setForm({
      project_id: String(b.project_id),
      hole_no: b.hole_no,
      coordinate_x: b.coordinate_x ? String(b.coordinate_x) : '',
      coordinate_y: b.coordinate_y ? String(b.coordinate_y) : '',
      coordinate_z: b.coordinate_z ? String(b.coordinate_z) : '',
      hole_elevation: String(b.hole_elevation),
      final_depth: String(b.final_depth),
      drill_team: b.drill_team || '',
      drill_date: b.drill_date ? String(b.drill_date).slice(0, 10) : '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.project_id || !form.hole_no || !form.hole_elevation || !form.final_depth) {
      setNotification({ type: 'error', message: '请填写必填字段' });
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      project_id: Number(form.project_id),
      hole_elevation: Number(form.hole_elevation),
      final_depth: Number(form.final_depth),
      coordinate_x: form.coordinate_x ? Number(form.coordinate_x) : null,
      coordinate_y: form.coordinate_y ? Number(form.coordinate_y) : null,
      coordinate_z: form.coordinate_z ? Number(form.coordinate_z) : null,
    };
    const res = editing
      ? await api.boreholes.update(editing.id, payload)
      : await api.boreholes.create(payload);
    setSaving(false);
    if (res.success) {
      setNotification({ type: 'success', message: editing ? '更新成功' : '创建成功' });
      setModalOpen(false);
      loadData();
    } else {
      setNotification({ type: 'error', message: res.error || '操作失败' });
    }
  };

  const handleDelete = async (b: Borehole) => {
    if (b.status === 'locked') {
      setNotification({ type: 'error', message: '钻孔已锁定，无法删除' });
      return;
    }
    if (!confirm(`确定删除钻孔"${b.hole_no}"吗？`)) return;
    const res = await api.boreholes.delete(b.id);
    if (res.success) {
      setNotification({ type: 'success', message: '删除成功' });
      loadData();
    } else {
      setNotification({ type: 'error', message: res.error || '删除失败' });
    }
  };

  const handleSubmit = async (b: Borehole) => {
    if (!confirm(`确认提交钻孔"${b.hole_no}"进入审核流程吗？`)) return;
    const res = await api.boreholes.submit(b.id);
    if (res.success) {
      setNotification({ type: 'success', message: '提交审核成功' });
      loadData();
    } else {
      setNotification({ type: 'error', message: res.error || '提交失败' });
    }
  };

  const handleLock = async (b: Borehole) => {
    if (!confirm(`确认锁定钻孔"${b.hole_no}"？锁定后无法修改数据。`)) return;
    const res = await api.boreholes.lock(b.id);
    if (res.success) {
      setNotification({ type: 'success', message: '锁定成功' });
      loadData();
    } else {
      setNotification({ type: 'error', message: res.error || '锁定失败' });
    }
  };

  const columns = [
    {
      key: 'hole_no',
      title: '钻孔编号',
      width: '110px',
      render: (r: Borehole) => (
        <span className="font-mono text-sm font-semibold text-blue-600">{r.hole_no}</span>
      ),
    },
    {
      key: 'project_name',
      title: '所属项目',
      render: (r: Borehole) => (
        <div>
          <div className="text-sm font-medium text-slate-800">{r.project_name}</div>
          <div className="text-xs text-slate-500 font-mono">{r.project_no}</div>
        </div>
      ),
    },
    {
      key: 'hole_elevation',
      title: '孔口高程',
      width: '100px',
      render: (r: Borehole) => <span className="text-sm text-slate-700">{r.hole_elevation}m</span>,
    },
    {
      key: 'final_depth',
      title: '终孔深度',
      width: '100px',
      render: (r: Borehole) => (
        <div className="flex items-center gap-1 text-sm">
          <Ruler className="w-3.5 h-3.5 text-emerald-500" />
          <span className="font-medium text-slate-700">{r.final_depth}m</span>
        </div>
      ),
    },
    {
      key: 'coordinate',
      title: '坐标',
      render: (r: Borehole) => (
        <div className="flex items-center gap-1 text-xs text-slate-500">
          <MapPin className="w-3.5 h-3.5 text-slate-400" />
          {r.coordinate_x && r.coordinate_y
            ? `X:${Number(r.coordinate_x).toFixed(2)} Y:${Number(r.coordinate_y).toFixed(2)}`
            : '-'}
        </div>
      ),
    },
    {
      key: 'drill_team',
      title: '钻机班组',
      width: '120px',
      render: (r: Borehole) => (
        <div className="flex items-center gap-1 text-sm text-slate-600">
          <Users className="w-3.5 h-3.5 text-slate-400" />
          {r.drill_team || '-'}
        </div>
      ),
    },
    {
      key: 'recorder_name',
      title: '编录员',
      width: '90px',
      render: (r: Borehole) => <span className="text-sm text-slate-600">{r.recorder_name || '-'}</span>,
    },
    {
      key: 'status',
      title: '状态',
      width: '90px',
      render: (r: Borehole) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      title: '操作',
      width: '240px',
      render: (r: Borehole) => (
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => navigate(`/strata/${r.id}`)}
            className="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg transition"
            title="地层编录"
          >
            <Layers className="w-4 h-4" />
          </button>
          <button
            onClick={() => navigate(`/laboratory/${r.id}`)}
            className="p-1.5 hover:bg-blue-50 text-blue-600 rounded-lg transition"
            title="土工试验"
          >
            <FlaskConical className="w-4 h-4" />
          </button>
          <button
            onClick={() => navigate(`/reports/${r.id}`)}
            className="p-1.5 hover:bg-violet-50 text-violet-600 rounded-lg transition"
            title="综合柱状图"
          >
            <BarChart3 className="w-4 h-4" />
          </button>
          <button
            onClick={() => openEdit(r)}
            disabled={r.status === 'locked'}
            className="p-1.5 hover:bg-amber-50 text-amber-600 rounded-lg transition disabled:opacity-40"
            title="编辑"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          {r.status === 'draft' && canEdit && (
            <button
              onClick={() => handleSubmit(r)}
              className="p-1.5 hover:bg-blue-50 text-blue-600 rounded-lg transition"
              title="提交审核"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
          {r.status === 'audited' && user?.role === 'auditor' && (
            <button
              onClick={() => handleLock(r)}
              className="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg transition"
              title="锁定"
            >
              <Lock className="w-4 h-4" />
            </button>
          )}
          {user?.role === 'auditor' && (
            <button
              onClick={() => handleDelete(r)}
              disabled={r.status === 'locked'}
              className="p-1.5 hover:bg-red-50 text-red-600 rounded-lg transition disabled:opacity-40"
              title="删除"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">钻孔管理</h1>
          <p className="text-sm text-slate-500 mt-1">共 {boreholes.length} 个钻孔，总进尺 {boreholes.reduce((s, b) => s + (b.final_depth || 0), 0).toFixed(1)}m</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索钻孔..."
              className="pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-56"
            />
          </div>
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">全部项目</option>
            {projects.map((p) => (
              <option key={p.id as number} value={p.id as number}>
                {(p.project_no as string) + ' - ' + (p.project_name as string)}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">全部状态</option>
            <option value="draft">草稿</option>
            <option value="submitted">已提交</option>
            <option value="audited">已审核</option>
            <option value="locked">已锁定</option>
          </select>
          {canEdit && (
            <button
              onClick={openCreate}
              className="px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-sm font-medium rounded-xl hover:shadow-lg transition flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              新建钻孔
            </button>
          )}
        </div>
      </div>

      <DataTable<Borehole>
        columns={columns}
        data={boreholes.filter((b) => !keyword || b.hole_no.toLowerCase().includes(keyword.toLowerCase()))}
        rowKey={(r) => r.id}
        emptyText={loading ? '加载中...' : '暂无钻孔数据'}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? '编辑钻孔' : '新建钻孔'}
        size="lg"
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition">取消</button>
            <button onClick={handleSave} disabled={saving} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition">
              {saving ? '保存中...' : '保存'}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">所属项目 *</label>
            <select
              value={form.project_id}
              onChange={(e) => setForm({ ...form, project_id: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">请选择项目</option>
              {projects.map((p) => (
                <option key={p.id as number} value={p.id as number}>
                  {(p.project_no as string) + ' - ' + (p.project_name as string)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">钻孔编号 *</label>
            <input
              type="text"
              value={form.hole_no}
              onChange={(e) => setForm({ ...form, hole_no: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="如：ZK1"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">孔口高程 (m) *</label>
            <input
              type="number"
              step="0.01"
              value={form.hole_elevation}
              onChange={(e) => setForm({ ...form, hole_elevation: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">终孔深度 (m) *</label>
            <input
              type="number"
              step="0.01"
              value={form.final_depth}
              onChange={(e) => setForm({ ...form, final_depth: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" /> 坐标 X
            </label>
            <input
              type="number"
              step="0.0001"
              value={form.coordinate_x}
              onChange={(e) => setForm({ ...form, coordinate_x: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" /> 坐标 Y
            </label>
            <input
              type="number"
              step="0.0001"
              value={form.coordinate_y}
              onChange={(e) => setForm({ ...form, coordinate_y: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" /> 坐标 Z
            </label>
            <input
              type="number"
              step="0.0001"
              value={form.coordinate_z}
              onChange={(e) => setForm({ ...form, coordinate_z: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> 钻机班组
            </label>
            <input
              type="text"
              value={form.drill_team}
              onChange={(e) => setForm({ ...form, drill_team: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="如：一班"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> 开钻日期
            </label>
            <input
              type="date"
              value={form.drill_date}
              onChange={(e) => setForm({ ...form, drill_date: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
