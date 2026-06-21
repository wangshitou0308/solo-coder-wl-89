import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FolderKanban, Drill, Layers, FlaskConical, Ruler,
  AlertTriangle, ArrowRight, TrendingUp,
} from 'lucide-react';
import { api, statusLabels } from '@/lib/api';
import StatusBadge from '@/components/StatusBadge';

interface Stats {
  project_count: number;
  borehole_count: number;
  strata_count: number;
  sample_count: number;
  total_depth: number;
  boreholes_by_status: { status: string; count: number }[];
  users_by_role: { role: string; count: number }[];
  abnormal_count: { strata: number; in_situ: number; physical: number; mechanical: number };
}

const statusColors: Record<string, string> = {
  draft: 'bg-slate-400',
  submitted: 'bg-amber-400',
  audited: 'bg-blue-500',
  locked: 'bg-emerald-500',
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [recentProjects, setRecentProjects] = useState<Record<string, unknown>[]>([]);

  useEffect(() => {
    const load = async () => {
      const [statsRes, projRes] = await Promise.all([
        api.reports.dashboardStats(),
        api.projects.list(),
      ]);
      if (statsRes.success) setStats(statsRes.data as Stats);
      if (projRes.success) setRecentProjects(((projRes.data as Record<string, unknown>[]) || []).slice(0, 5));
      setLoading(false);
    };
    load();
  }, []);

  const totalAbnormal = stats
    ? stats.abnormal_count.strata + stats.abnormal_count.in_situ + stats.abnormal_count.physical + stats.abnormal_count.mechanical
    : 0;

  const statCards = [
    {
      label: '勘察项目',
      value: stats?.project_count || 0,
      icon: FolderKanban,
      color: 'from-blue-500 to-cyan-500',
      path: '/projects',
    },
    {
      label: '钻孔总数',
      value: stats?.borehole_count || 0,
      icon: Drill,
      color: 'from-violet-500 to-purple-500',
      path: '/boreholes',
    },
    {
      label: '地层层数',
      value: stats?.strata_count || 0,
      icon: Layers,
      color: 'from-amber-500 to-orange-500',
    },
    {
      label: '累计进尺',
      value: `${stats?.total_depth?.toFixed(1) || 0}m`,
      icon: Ruler,
      color: 'from-emerald-500 to-teal-500',
    },
    {
      label: '土样数',
      value: stats?.sample_count || 0,
      icon: FlaskConical,
      color: 'from-pink-500 to-rose-500',
      path: '/laboratory',
    },
    {
      label: '异常数据',
      value: totalAbnormal,
      icon: AlertTriangle,
      color: totalAbnormal > 0 ? 'from-red-500 to-orange-500' : 'from-slate-400 to-slate-500',
      path: '/abnormal',
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">工作台</h1>
          <p className="text-sm text-slate-500 mt-1">岩土工程勘察数据总览</p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            onClick={() => card.path && navigate(card.path)}
            className={`bg-white rounded-xl p-4 border border-slate-200 ${card.path ? 'cursor-pointer hover:shadow-lg hover:border-slate-300 transition' : ''}`}
          >
            <div className="flex items-start justify-between">
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.color} flex items-center justify-center shadow-md`}>
                <card.icon className="w-5 h-5 text-white" />
              </div>
              {card.path && <ArrowRight className="w-4 h-4 text-slate-400" />}
            </div>
            <div className="mt-3">
              <div className="text-2xl font-bold text-slate-800">{card.value}</div>
              <div className="text-xs text-slate-500 mt-0.5">{card.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-blue-600" />
              钻孔状态分布
            </h2>
            <button
              onClick={() => navigate('/boreholes')}
              className="text-sm text-blue-600 hover:text-blue-700"
            >
              查看全部 →
            </button>
          </div>
          <div className="space-y-3">
            {stats?.boreholes_by_status.length ? (
              stats.boreholes_by_status.map((s) => {
                const total = stats.boreholes_by_status.reduce((sum, x) => sum + x.count, 0);
                const pct = total > 0 ? (s.count / total) * 100 : 0;
                return (
                  <div key={s.status}>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <StatusBadge status={s.status} />
                      <span className="text-slate-500">{s.count} 个 ({pct.toFixed(1)}%)</span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${statusColors[s.status] || 'bg-slate-400'} transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-8 text-slate-400 text-sm">暂无钻孔数据</div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            异常数据统计
          </h2>
          <div className="space-y-3">
            {[
              { label: '地层记录', value: stats?.abnormal_count.strata || 0, color: 'bg-amber-500' },
              { label: '原位测试', value: stats?.abnormal_count.in_situ || 0, color: 'bg-orange-500' },
              { label: '物理试验', value: stats?.abnormal_count.physical || 0, color: 'bg-red-500' },
              { label: '力学试验', value: stats?.abnormal_count.mechanical || 0, color: 'bg-rose-500' },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2">
                  <div className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
                  <span className="text-sm text-slate-600">{item.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-lg font-bold ${item.value > 0 ? 'text-red-600' : 'text-slate-400'}`}>
                    {item.value}
                  </span>
                  {item.value > 0 && (
                    <button
                      onClick={() => navigate('/abnormal')}
                      className="text-xs text-red-500 hover:text-red-600"
                    >
                      处理
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <FolderKanban className="w-5 h-5 text-blue-600" />
            最近项目
          </h2>
          <button
            onClick={() => navigate('/projects')}
            className="text-sm text-blue-600 hover:text-blue-700"
          >
            管理项目 →
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="text-left text-xs font-semibold text-slate-500 uppercase py-3 px-3">项目编号</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase py-3 px-3">项目名称</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase py-3 px-3">地点</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase py-3 px-3">状态</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase py-3 px-3">创建时间</th>
                <th className="py-3 px-3" />
              </tr>
            </thead>
            <tbody>
              {recentProjects.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-400 text-sm">暂无项目，点击"管理项目"创建</td>
                </tr>
              ) : (
                recentProjects.map((p) => (
                  <tr key={p.id as number} className="border-b border-slate-50 hover:bg-slate-50">
                    <td className="py-3 px-3 text-sm font-mono text-slate-700">{p.project_no as string}</td>
                    <td className="py-3 px-3 text-sm font-medium text-slate-800">{p.project_name as string}</td>
                    <td className="py-3 px-3 text-sm text-slate-600">{p.location as string || '-'}</td>
                    <td className="py-3 px-3"><StatusBadge status={p.status as string} /></td>
                    <td className="py-3 px-3 text-sm text-slate-500">{(p.created_at as string || '').slice(0, 10)}</td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => navigate(`/boreholes?project_id=${p.id}`)}
                        className="text-xs text-blue-600 hover:text-blue-700"
                      >
                        查看钻孔
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
