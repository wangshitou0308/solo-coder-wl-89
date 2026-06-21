import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Check, X, RotateCcw, Lock, Eye, Layers, FlaskConical, BarChart3, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api';
import { useAppStore } from '@/store';
import StatusBadge from '@/components/StatusBadge';
import Modal from '@/components/Modal';
import AbnormalBadge from '@/components/AbnormalBadge';

interface Borehole {
  id: number;
  project_id: number;
  project_name: string;
  project_no: string;
  hole_no: string;
  hole_elevation: number;
  final_depth: number;
  drill_team: string;
  recorder_name: string;
  status: string;
  locker_name: string;
  locked_at: string;
  created_at: string;
}

interface AuditRecord {
  id: number;
  borehole_id: number;
  auditor_id: number;
  auditor_name: string;
  audit_result: string;
  comments: string;
  audited_at: string;
}

export default function AuditCenter() {
  const navigate = useNavigate();
  const setNotification = useAppStore((s) => s.setNotification);

  const [boreholes, setBoreholes] = useState<Borehole[]>([]);
  const [statusFilter, setStatusFilter] = useState('submitted');
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [currentBorehole, setCurrentBorehole] = useState<Borehole | null>(null);
  const [auditResult, setAuditResult] = useState<'approved' | 'rejected' | 'needs_revision'>('approved');
  const [auditComments, setAuditComments] = useState('');
  const [records, setRecords] = useState<AuditRecord[]>([]);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    const res = await api.boreholes.list({ status: statusFilter || undefined });
    if (res.success) setBoreholes(res.data as Borehole[]);
  };

  useEffect(() => { loadData(); }, [statusFilter]);

  const openAudit = async (b: Borehole) => {
    setCurrentBorehole(b);
    setAuditResult('approved');
    setAuditComments('');
    const recRes = await api.boreholes.auditRecords(b.id);
    if (recRes.success) setRecords(recRes.data as AuditRecord[]);
    setAuditModalOpen(true);
  };

  const performAudit = async () => {
    if (!currentBorehole) return;
    setSaving(true);
    const res = await api.boreholes.audit(currentBorehole.id, { result: auditResult, comments: auditComments });
    setSaving(false);
    if (res.success) {
      setNotification({ type: 'success', message: '审核完成' });
      setAuditModalOpen(false);
      loadData();
    } else setNotification({ type: 'error', message: res.error || '审核失败' });
  };

  const performLock = async (b: Borehole) => {
    if (!confirm(`确认锁定钻孔"${b.hole_no}"？锁定后数据不可修改。`)) return;
    const res = await api.boreholes.lock(b.id);
    if (res.success) {
      setNotification({ type: 'success', message: '锁定成功' });
      loadData();
    } else setNotification({ type: 'error', message: res.error || '锁定失败' });
  };

  const resultLabels: Record<string, { label: string; color: string }> = {
    approved: { label: '审核通过', color: 'bg-emerald-100 text-emerald-700' },
    rejected: { label: '审核驳回', color: 'bg-red-100 text-red-700' },
    needs_revision: { label: '需修改', color: 'bg-amber-100 text-amber-700' },
  };

  const tabs = [
    { key: 'submitted', label: '待审核', count: statusFilter === 'submitted' ? boreholes.length : 0 },
    { key: 'audited', label: '已审核', count: statusFilter === 'audited' ? boreholes.length : 0 },
    { key: 'locked', label: '已锁定', count: statusFilter === 'locked' ? boreholes.length : 0 },
    { key: 'draft', label: '草稿', count: statusFilter === 'draft' ? boreholes.length : 0 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2"><Shield className="w-7 h-7 text-blue-600" />审核中心</h1>
          <p className="text-sm text-slate-500 mt-1">审核编录与试验数据，完成后锁定钻孔</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex border-b border-slate-200 bg-slate-50">
          {tabs.map((t) => (
            <button key={t.key} onClick={() => setStatusFilter(t.key)} className={`px-6 py-3.5 text-sm font-medium transition border-b-2 -mb-px ${statusFilter === t.key ? 'border-blue-500 text-blue-600 bg-white' : 'border-transparent text-slate-600 hover:text-slate-800 hover:bg-slate-100'}`}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="divide-y divide-slate-100">
          {boreholes.length === 0 ? (
            <div className="text-center py-16 text-slate-400 text-sm">暂无{tabs.find((t) => t.key === statusFilter)?.label}数据</div>
          ) : (
            boreholes.map((b) => (
              <div key={b.id} className="p-5 hover:bg-slate-50/70 transition">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center text-white font-bold shadow-md">
                    {b.hole_no.replace(/\D/g, '').slice(-2) || '钻'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-slate-800 text-lg">钻孔 {b.hole_no}</h3>
                      <StatusBadge status={b.status} />
                    </div>
                    <p className="text-sm text-slate-500 mb-3">{b.project_no} · {b.project_name}</p>
                    <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                      <span>孔口高程: <strong className="text-slate-800">{b.hole_elevation}m</strong></span>
                      <span>终孔深度: <strong className="text-slate-800">{b.final_depth}m</strong></span>
                      <span>钻机班组: <strong className="text-slate-800">{b.drill_team || '-'}</strong></span>
                      <span>编录员: <strong className="text-slate-800">{b.recorder_name || '-'}</strong></span>
                      {b.locked_at && <span>锁定时间: <strong className="text-slate-800">{String(b.locked_at).slice(0, 16)}</strong></span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap justify-end">
                    <button onClick={() => navigate(`/strata/${b.id}`)} className="px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition flex items-center gap-1.5"><Layers className="w-4 h-4" />地层</button>
                    <button onClick={() => navigate(`/laboratory/${b.id}`)} className="px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition flex items-center gap-1.5"><FlaskConical className="w-4 h-4" />试验</button>
                    <button onClick={() => navigate(`/reports/${b.id}`)} className="px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition flex items-center gap-1.5"><BarChart3 className="w-4 h-4" />柱状图</button>
                    {b.status === 'submitted' && (
                      <button onClick={() => openAudit(b)} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg transition flex items-center gap-1.5 shadow-sm"><Eye className="w-4 h-4" />审核</button>
                    )}
                    {b.status === 'audited' && (
                      <button onClick={() => performLock(b)} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm rounded-lg transition flex items-center gap-1.5 shadow-sm"><Lock className="w-4 h-4" />锁定</button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <Modal
        open={auditModalOpen}
        onClose={() => setAuditModalOpen(false)}
        title={`审核钻孔 - ${currentBorehole?.hole_no || ''}`}
        size="lg"
        footer={<>
          <button onClick={() => setAuditModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">取消</button>
          <button onClick={performAudit} disabled={saving} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center gap-1.5">{saving ? '处理中...' : '提交审核结果'}<ChevronRight className="w-4 h-4" /></button>
        </>}
      >
        {currentBorehole && (
          <div className="space-y-5">
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
              <div className="text-sm text-slate-700">
                <div className="font-semibold text-slate-800 mb-1">{currentBorehole.project_no} - {currentBorehole.project_name}</div>
                <div>钻孔编号: <strong>{currentBorehole.hole_no}</strong> · 终孔深度: <strong>{currentBorehole.final_depth}m</strong> · 孔口高程: <strong>{currentBorehole.hole_elevation}m</strong></div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">审核结果</label>
              <div className="grid grid-cols-3 gap-3">
                {([
                  { key: 'approved', label: '审核通过', icon: Check, color: 'emerald' },
                  { key: 'needs_revision', label: '需修改', icon: RotateCcw, color: 'amber' },
                  { key: 'rejected', label: '驳回', icon: X, color: 'red' },
                ] as const).map((opt) => (
                  <button key={opt.key} onClick={() => setAuditResult(opt.key)} className={`p-4 rounded-xl border-2 text-left transition ${auditResult === opt.key ? opt.color === 'emerald' ? 'border-emerald-500 bg-emerald-50' : opt.color === 'amber' ? 'border-amber-500 bg-amber-50' : 'border-red-500 bg-red-50' : 'border-slate-200 hover:border-slate-300'}`}>
                    <div className="flex items-center gap-2 mb-1">
                      <opt.icon className={`w-5 h-5 ${auditResult === opt.key ? opt.color === 'emerald' ? 'text-emerald-600' : opt.color === 'amber' ? 'text-amber-600' : 'text-red-600' : 'text-slate-400'}`} />
                      <span className={`font-medium ${auditResult === opt.key ? 'text-slate-800' : 'text-slate-600'}`}>{opt.label}</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {opt.key === 'approved' && '数据完整无误，标记为已审核'}
                      {opt.key === 'needs_revision' && '部分内容需要修改，退回草稿'}
                      {opt.key === 'rejected' && '数据质量不符合要求，退回草稿'}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">审核意见</label>
              <textarea value={auditComments} onChange={(e) => setAuditComments(e.target.value)} rows={4} placeholder="请输入详细的审核意见..." className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
            </div>

            {records.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">历史审核记录</label>
                <div className="space-y-2">
                  {records.map((r) => (
                    <div key={r.id} className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <div className="flex items-center justify-between mb-1">
                        <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${resultLabels[r.audit_result]?.color}`}>{resultLabels[r.audit_result]?.label}</span>
                        <span className="text-xs text-slate-500">{r.auditor_name} · {String(r.audited_at).slice(0, 16)}</span>
                      </div>
                      {r.comments && <p className="text-sm text-slate-600 mt-1">{r.comments}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
