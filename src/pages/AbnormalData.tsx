import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, Layers, TrendingUp, FlaskConical, Gauge, Filter,
  RefreshCw, Eye, ArrowUpDown, Search, FileBarChart,
} from 'lucide-react';
import { api, testTypeLabels, sampleTypeLabels } from '@/lib/api';
import { useAppStore } from '@/store';
import AbnormalBadge from '@/components/AbnormalBadge';

type AbnormalType = 'all' | 'stratum' | 'in_situ' | 'physical' | 'mechanical';

interface AbnormalItem {
  type: AbnormalType;
  id: number;
  abnormal_reason: string;
  hole_no: string;
  project_name: string;
  layer_no?: string;
  depth?: number;
  extra_info?: string;
  created_at: string;
  borehole_id?: number;
}

const typeConfig: Record<Exclude<AbnormalType, 'all'>, {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: React.ComponentType<{ className?: string }>;
}> = {
  stratum: {
    label: '地层编录',
    color: 'text-rose-600',
    bgColor: 'bg-rose-50',
    borderColor: 'border-rose-200',
    icon: Layers,
  },
  in_situ: {
    label: '原位测试',
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200',
    icon: TrendingUp,
  },
  physical: {
    label: '物理试验',
    color: 'text-emerald-600',
    bgColor: 'bg-emerald-50',
    borderColor: 'border-emerald-200',
    icon: FlaskConical,
  },
  mechanical: {
    label: '力学试验',
    color: 'text-orange-600',
    bgColor: 'bg-orange-50',
    borderColor: 'border-orange-200',
    icon: Gauge,
  },
};

export default function AbnormalData() {
  const navigate = useNavigate();
  const setNotification = useAppStore((s) => s.setNotification);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AbnormalItem[]>([]);
  const [filterType, setFilterType] = useState<AbnormalType>('all');
  const [keyword, setKeyword] = useState('');
  const [sortBy, setSortBy] = useState<'time' | 'depth'>('time');
  const [sortAsc, setSortAsc] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const res = await api.reports.abnormalList();
    setLoading(false);
    if (res.success && res.data) {
      setData(res.data as AbnormalItem[]);
    } else {
      setNotification({ message: res.error || '加载异常数据失败', type: 'error' });
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredData = data
    .filter((item) => filterType === 'all' || item.type === filterType)
    .filter((item) => {
      if (!keyword.trim()) return true;
      const kw = keyword.trim().toLowerCase();
      return (
        item.hole_no.toLowerCase().includes(kw) ||
        item.project_name.toLowerCase().includes(kw) ||
        item.abnormal_reason.toLowerCase().includes(kw) ||
        (item.extra_info || '').toLowerCase().includes(kw)
      );
    })
    .sort((a, b) => {
      if (sortBy === 'time') {
        const diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return sortAsc ? diff : -diff;
      }
      const diff = (a.depth || 0) - (b.depth || 0);
      return sortAsc ? diff : -diff;
    });

  const stats = {
    all: data.length,
    stratum: data.filter((d) => d.type === 'stratum').length,
    in_situ: data.filter((d) => d.type === 'in_situ').length,
    physical: data.filter((d) => d.type === 'physical').length,
    mechanical: data.filter((d) => d.type === 'mechanical').length,
  };

  const typeFilterTabs: AbnormalType[] = ['all', 'stratum', 'in_situ', 'physical', 'mechanical'];

  const navigateToDetail = (item: AbnormalItem) => {
    if (item.type === 'stratum' || item.type === 'in_situ') {
      navigate('/strata');
    } else {
      navigate('/laboratory');
    }
    setNotification({ message: `已定位到钻孔 ${item.hole_no}，请在顶部选择对应钻孔查看详情`, type: 'info' });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-red-500" />
            异常数据中心
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">自动检测并聚合全系统四类异常数据，支持追溯复核</p>
        </div>
        <button
          onClick={loadData}
          className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-700 hover:bg-slate-50 transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          刷新数据
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {typeFilterTabs.map((t) => {
          const cfg = t === 'all' ? null : typeConfig[t];
          const IconCmp = cfg?.icon || AlertTriangle;
          const active = filterType === t;
          const count = stats[t];
          return (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              className={`relative p-4 rounded-2xl text-left transition border-2 ${
                active
                  ? 'bg-white border-blue-500 shadow-lg shadow-blue-500/10'
                  : 'bg-white border-transparent hover:border-slate-200 shadow-sm'
              }`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-2 ${
                t === 'all'
                  ? 'bg-gradient-to-br from-slate-500 to-slate-700'
                  : `${cfg?.bgColor} ${cfg?.borderColor} border`
              }`}>
                <IconCmp className={`w-4.5 h-4.5 ${t === 'all' ? 'text-white' : cfg?.color}`} />
              </div>
              <div className="text-xs text-slate-500 mb-0.5">
                {t === 'all' ? '全部异常' : `${cfg?.label}异常`}
              </div>
              <div className="text-2xl font-bold text-slate-800">{count}</div>
              {active && count > 0 && (
                <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              )}
            </button>
          );
        })}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Filter className="w-4 h-4" />
            <span>共 <b className="text-slate-800">{filteredData.length}</b> 条待复核</span>
          </div>
          <div className="flex-1" />
          <div className="relative w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索钻孔/项目/原因..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div className="flex items-center gap-1 border border-slate-200 rounded-xl p-1">
            <button
              onClick={() => { setSortBy('time'); setSortAsc(!sortAsc); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition ${
                sortBy === 'time' ? 'bg-blue-500 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              按时间
              {sortBy === 'time' && <ArrowUpDown className="w-3 h-3" />}
            </button>
            <button
              onClick={() => { setSortBy('depth'); setSortAsc(!sortAsc); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition ${
                sortBy === 'depth' ? 'bg-blue-500 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              按深度
              {sortBy === 'depth' && <ArrowUpDown className="w-3 h-3" />}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-16 text-center">
              <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-3" />
              <div className="text-slate-500 text-sm">加载中...</div>
            </div>
          ) : filteredData.length === 0 ? (
            <div className="p-16 text-center">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div className="text-slate-700 font-medium mb-1">数据状态良好</div>
              <div className="text-slate-400 text-sm">暂无异常数据，继续保持！</div>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-600 bg-slate-50 text-xs">
                  <th className="px-4 py-3 text-left font-semibold">类型</th>
                  <th className="px-4 py-3 text-left font-semibold">项目/钻孔</th>
                  <th className="px-4 py-3 text-left font-semibold">位置信息</th>
                  <th className="px-4 py-3 text-left font-semibold">异常说明</th>
                  <th className="px-4 py-3 text-left font-semibold">记录时间</th>
                  <th className="px-4 py-3 text-right font-semibold">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredData.map((item, idx) => {
                  const cfg = item.type !== 'all' ? typeConfig[item.type] : null;
                  const IconCmp = cfg?.icon || Layers;
                  return (
                    <tr key={`${item.type}-${item.id}-${idx}`} className={`hover:bg-slate-50 ${cfg?.bgColor || ''} bg-opacity-30`}>
                      <td className="px-4 py-3.5">
                        <div className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border ${cfg?.borderColor || ''} ${cfg?.bgColor || ''}`}>
                          <IconCmp className={`w-3.5 h-3.5 ${cfg?.color || ''}`} />
                          <span className={`text-xs font-medium ${cfg?.color || ''}`}>{cfg?.label || '-'}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-800">钻孔 {item.hole_no}</div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate max-w-[200px]">{item.project_name}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        {item.layer_no && (
                          <div className="text-xs text-slate-600">
                            <span className="text-slate-400">层号:</span> <b>{item.layer_no}</b>
                          </div>
                        )}
                        {item.depth !== undefined && item.depth !== null && (
                          <div className="text-xs text-slate-600 mt-0.5">
                            <span className="text-slate-400">深度:</span> <b>{Number(item.depth).toFixed(2)}m</b>
                          </div>
                        )}
                        {item.extra_info && (
                          <div className="text-xs text-slate-500 mt-0.5 truncate max-w-[180px]">
                            {item.extra_info.includes('_')
                              ? (testTypeLabels as Record<string, string>)[item.extra_info] || item.extra_info
                              : item.extra_info}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 max-w-[320px]">
                        <div className="flex items-start gap-2">
                          <AbnormalBadge reason={item.abnormal_reason} className="mt-0.5 flex-shrink-0" />
                          <div className="flex-1 text-xs text-slate-600 leading-relaxed">
                            {item.abnormal_reason || <span className="text-slate-400">未说明</span>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(item.created_at).toLocaleString('zh-CN', {
                          month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
                        })}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          onClick={() => navigateToDetail(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          复核
                        </button>
                        <button
                          onClick={() => navigate('/reports')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 rounded-lg transition ml-1.5"
                          title="查看综合柱状图"
                        >
                          <FileBarChart className="w-3.5 h-3.5" />
                          柱状图
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {!loading && filteredData.length > 0 && (
          <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 text-xs text-slate-500 flex items-center justify-between">
            <span>提示：异常数据由系统自动检测生成，请现场技术人员或实验室人员核实后修正数据，重新保存即可清除异常标记</span>
            <span className="text-slate-400">{filteredData.length} / {data.length} 条</span>
          </div>
        )}
      </div>
    </div>
  );
}
