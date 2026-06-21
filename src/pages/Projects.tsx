import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Edit2, Trash2, MoreHorizontal, MapPin, Building, Calendar } from 'lucide-react';
import { api, roleLabels } from '@/lib/api';
import { useAppStore } from '@/store';
import Modal from '@/components/Modal';
import DataTable from '@/components/DataTable';
import StatusBadge from '@/components/StatusBadge';

interface Project {
  id: number;
  project_no: string;
  project_name: string;
  location: string;
  client: string;
  start_date: string;
  end_date: string;
  status: string;
  description: string;
  creator_name: string;
  leader_name: string;
  created_at: string;
}

export default function Projects() {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const setNotification = useAppStore((s) => s.setNotification);

  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [form, setForm] = useState({
    project_no: '',
    project_name: '',
    location: '',
    client: '',
    start_date: '',
    end_date: '',
    project_leader: '',
    status: 'active',
    description: '',
  });
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const [projRes, userRes] = await Promise.all([
      api.projects.list({ status: statusFilter || undefined, keyword: keyword || undefined }),
      api.auth.users(),
    ]);
    if (projRes.success) setProjects(projRes.data as Project[]);
    if (userRes.success) setUsers(userRes.data as Record<string, unknown>[]);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      project_no: '',
      project_name: '',
      location: '',
      client: '',
      start_date: '',
      end_date: '',
      project_leader: '',
      status: 'active',
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditing(p);
    setForm({
      project_no: p.project_no,
      project_name: p.project_name,
      location: p.location || '',
      client: p.client || '',
      start_date: p.start_date ? String(p.start_date).slice(0, 10) : '',
      end_date: p.end_date ? String(p.end_date).slice(0, 10) : '',
      project_leader: '',
      status: p.status,
      description: p.description || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.project_no || !form.project_name) {
      setNotification({ type: 'error', message: '项目编号和名称必填' });
      return;
    }
    setSaving(true);
    const payload = { ...form, project_leader: form.project_leader ? Number(form.project_leader) : null };
    const res = editing
      ? await api.projects.update(editing.id, payload)
      : await api.projects.create(payload);

    setSaving(false);
    if (res.success) {
      setNotification({ type: 'success', message: editing ? '更新成功' : '创建成功' });
      setModalOpen(false);
      loadData();
    } else {
      setNotification({ type: 'error', message: res.error || '操作失败' });
    }
  };

  const handleDelete = async (p: Project) => {
    if (!confirm(`确定删除项目"${p.project_name}"吗？`)) return;
    const res = await api.projects.delete(p.id);
    if (res.success) {
      setNotification({ type: 'success', message: '删除成功' });
      loadData();
    } else {
      setNotification({ type: 'error', message: res.error || '删除失败' });
    }
  };

  const columns = [
    {
      key: 'project_no',
      title: '项目编号',
      width: '140px',
      render: (r: Project) => <span className="font-mono text-sm text-blue-600">{r.project_no}</span>,
    },
    {
      key: 'project_name',
      title: '项目名称',
      render: (r: Project) => <span className="font-medium text-slate-800">{r.project_name}</span>,
    },
    {
      key: 'location',
      title: '地点',
      render: (r: Project) => (
        <div className="flex items-center gap-1 text-sm text-slate-600">
          <MapPin className="w-3.5 h-3.5 text-slate-400" />
          {r.location || '-'}
        </div>
      ),
    },
    {
      key: 'client',
      title: '委托单位',
      render: (r: Project) => (
        <div className="flex items-center gap-1 text-sm text-slate-600">
          <Building className="w-3.5 h-3.5 text-slate-400" />
          {r.client || '-'}
        </div>
      ),
    },
    {
      key: 'leader_name',
      title: '项目负责人',
      render: (r: Project) => r.leader_name || (
        <span className="text-slate-400">-</span>
      ),
    },
    {
      key: 'status',
      title: '状态',
      width: '110px',
      render: (r: Project) => (
        <StatusBadge status={r.status} customLabels={{ active: '进行中', completed: '已完成', archived: '已归档' }} />
      ),
    },
    {
      key: 'created_at',
      title: '创建时间',
      width: '120px',
      render: (r: Project) => <span className="text-slate-500 text-xs">{String(r.created_at).slice(0, 10)}</span>,
    },
    {
      key: 'actions',
      title: '操作',
      width: '160px',
      render: (r: Project) => (
        <div className="flex items-center gap-1">
          <button
            onClick={() => navigate(`/boreholes?project_id=${r.id}`)}
            className="p-1.5 hover:bg-blue-50 text-blue-600 rounded-lg transition"
            title="查看钻孔"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          <button
            onClick={() => openEdit(r)}
            className="p-1.5 hover:bg-amber-50 text-amber-600 rounded-lg transition"
            title="编辑"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          {user?.role === 'auditor' && (
            <button
              onClick={() => handleDelete(r)}
              className="p-1.5 hover:bg-red-50 text-red-600 rounded-lg transition"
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
          <h1 className="text-2xl font-bold text-slate-800">项目管理</h1>
          <p className="text-sm text-slate-500 mt-1">共 {projects.length} 个勘察项目</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadData()}
              placeholder="搜索项目..."
              className="pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent w-64"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">全部状态</option>
            <option value="active">进行中</option>
            <option value="completed">已完成</option>
            <option value="archived">已归档</option>
          </select>
          <button
            onClick={openCreate}
            className="px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-sm font-medium rounded-xl hover:shadow-lg transition flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            新建项目
          </button>
        </div>
      </div>

      <DataTable<Project>
        columns={columns}
        data={projects}
        loading={loading ? undefined : undefined}
        rowKey={(r) => r.id}
        emptyText={loading ? '加载中...' : '暂无项目，点击"新建项目"创建第一个项目'}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? '编辑项目' : '新建项目'}
        size="lg"
        footer={
          <>
            <button
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition"
            >
              取消
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition"
            >
              {saving ? '保存中...' : '保存'}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">项目编号 *</label>
            <input
              type="text"
              value={form.project_no}
              onChange={(e) => setForm({ ...form, project_no: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="如：KC2026-001"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">项目名称 *</label>
            <input
              type="text"
              value={form.project_name}
              onChange={(e) => setForm({ ...form, project_name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="项目名称"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" /> 地点
            </label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="项目地点"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
              <Building className="w-3.5 h-3.5" /> 委托单位
            </label>
            <input
              type="text"
              value={form.client}
              onChange={(e) => setForm({ ...form, client: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="委托方"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> 开始日期
            </label>
            <input
              type="date"
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> 结束日期
            </label>
            <input
              type="date"
              value={form.end_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">项目负责人</label>
            <select
              value={form.project_leader}
              onChange={(e) => setForm({ ...form, project_leader: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">未分配</option>
              {users.map((u) => (
                <option key={u.id as number} value={u.id as number}>
                  {u.real_name as string} ({roleLabels[u.role as 'technician'] || u.role})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">状态</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="active">进行中</option>
              <option value="completed">已完成</option>
              <option value="archived">已归档</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1.5">项目描述</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              placeholder="项目说明..."
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
