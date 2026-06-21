import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Search, ChevronLeft, Layers, TrendingUp, FlaskConical, Gauge, AlertTriangle,
  FileDown, Info, MapPin, Calendar, Users,
} from 'lucide-react';
import { api, humidityLabels, densityLabels, consistencyLabels, statusLabels } from '@/lib/api';
import { useAppStore } from '@/store';
import StatusBadge from '@/components/StatusBadge';
import AbnormalBadge from '@/components/AbnormalBadge';

interface Stratum {
  id: number;
  layer_no: string;
  soil_name: string;
  soil_classification: string;
  top_depth: number;
  bottom_depth: number;
  thickness: number;
  top_elevation: number;
  bottom_elevation: number;
  color: string;
  humidity: string;
  density: string;
  consistency: string;
  inclusions: string;
  description: string;
  is_abnormal: number;
  abnormal_reason: string;
}

interface SptPoint {
  id: number;
  depth: number;
  blow_count: number;
  corrected_blow_count: number;
  is_abnormal: number;
  abnormal_reason: string;
}

interface DptPoint {
  id: number;
  depth: number;
  blow_count: number;
  penetration_length: number;
  is_abnormal: number;
  abnormal_reason: string;
}

interface PhysicalIndicator {
  id: number;
  depth_mid: number | null;
  moisture_content: number;
  plasticity_index: number;
  liquid_index: number;
  natural_density: number;
  is_abnormal: number;
  abnormal_reason: string;
}

interface MechanicalIndicator {
  id: number;
  test_type: string;
  depth_mid: number | null;
  cohesion: number;
  friction_angle: number;
  compression_modulus: number;
  is_abnormal: number;
  abnormal_reason: string;
}

interface ChartData {
  borehole: Record<string, unknown>;
  max_depth: number;
  strata: Stratum[];
  spt_curve: SptPoint[];
  dpt_curve: DptPoint[];
  physical_indicators: PhysicalIndicator[];
  mechanical_indicators: MechanicalIndicator[];
  abnormal_summary: Record<string, number>;
  generated_at: string;
}

const soilColors: Record<string, string> = {
  填土: 'bg-amber-200', 素填土: 'bg-amber-300', 杂填土: 'bg-amber-400',
  粉土: 'bg-yellow-200', 黄土: 'bg-yellow-400',
  粉质黏土: 'bg-orange-200', 黏土: 'bg-orange-300', 淤泥: 'bg-gray-400', 淤泥质土: 'bg-gray-300',
  砂土: 'bg-sand-200', 粉砂: 'bg-yellow-100', 细砂: 'bg-yellow-50', 中砂: 'bg-stone-200', 粗砂: 'bg-stone-300', 砾砂: 'bg-stone-400',
  圆砾: 'bg-cyan-200', 角砾: 'bg-cyan-300', 卵石: 'bg-cyan-400', 碎石: 'bg-teal-300', 块石: 'bg-teal-400',
  强风化岩: 'bg-rose-200', 中风化岩: 'bg-rose-300', 微风化岩: 'bg-rose-400', 岩石: 'bg-rose-500',
  花岗岩: 'bg-rose-300', 石灰岩: 'bg-slate-300', 砂岩: 'bg-orange-200', 泥岩: 'bg-purple-200',
};

const getSoilPattern = (name: string): string => {
  for (const key of Object.keys(soilColors)) {
    if (name && name.includes(key)) return soilColors[key];
  }
  return 'bg-slate-100';
};

const PIXELS_PER_METER = 40;
const MIN_ROW_HEIGHT = 28;

export default function BoreholeChart() {
  const { boreholeId } = useParams();
  const navigate = useNavigate();
  const setNotification = useAppStore((s) => s.setNotification);
  const [selectedBorehole, setSelectedBorehole] = useState<string>(boreholeId || '');
  const [boreholeOptions, setBoreholeOptions] = useState<{ id: number; hole_no: string; project_name: string }[]>([]);
  const [chartData, setChartData] = useState<ChartData | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'physical' | 'mechanical'>('physical');

  const loadBoreholeOptions = async () => {
    const res = await api.boreholes.list();
    if (res.success && res.data) {
      setBoreholeOptions((res.data as Record<string, unknown>[]).map((b) => ({
        id: b.id as number,
        hole_no: b.hole_no as string,
        project_name: (b as Record<string, unknown>).project_name as string || '',
      })));
    }
  };

  const loadChartData = async (id: string | number) => {
    if (!id) return;
    setLoading(true);
    const res = await api.reports.boreholeChart(id);
    setLoading(false);
    if (res.success && res.data) {
      setChartData(res.data as ChartData);
    } else {
      setNotification({ message: res.error || '加载柱状图数据失败', type: 'error' });
    }
  };

  useEffect(() => {
    loadBoreholeOptions();
  }, []);

  useEffect(() => {
    if (selectedBorehole) loadChartData(selectedBorehole);
    else setChartData(null);
  }, [selectedBorehole]);

  const maxDepth = chartData?.max_depth || 10;
  const totalHeight = Math.max(maxDepth * PIXELS_PER_METER, 400);
  const depthMarks: number[] = [];
  for (let d = 0; d <= maxDepth; d += (maxDepth > 50 ? 5 : maxDepth > 20 ? 2 : 1)) {
    depthMarks.push(Number(d.toFixed(2)));
  }
  if (!depthMarks.includes(Number(maxDepth.toFixed(2)))) depthMarks.push(Number(maxDepth.toFixed(2)));

  const getTopPx = (depth: number) => `${(depth / maxDepth) * totalHeight}px`;
  const getHeightPx = (thickness: number) => `${Math.max((thickness / maxDepth) * totalHeight, MIN_ROW_HEIGHT)}px`;

  const maxSptN = Math.max(50, ...(chartData?.spt_curve?.map((p) => p.blow_count || 0) || [0]));
  const sptColWidth = 160;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-xl hover:bg-white transition text-slate-600"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-slate-800">钻孔综合柱状图</h1>
          <p className="text-sm text-slate-500 mt-0.5">地层分层 · 原位测试曲线 · 土工试验指标一体化展示</p>
        </div>
        <div className="relative w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <select
            value={selectedBorehole}
            onChange={(e) => setSelectedBorehole(e.target.value)}
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">请选择钻孔...</option>
            {boreholeOptions.map((b) => (
              <option key={b.id} value={b.id}>
                {b.hole_no} {b.project_name ? `- ${b.project_name}` : ''}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={() => {
            if (chartData) {
              setNotification({ message: 'PDF导出功能开发中...', type: 'info' });
            }
          }}
          disabled={!chartData}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-500 text-white rounded-xl text-sm font-medium hover:shadow-lg hover:shadow-blue-500/20 transition disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <FileDown className="w-4 h-4" />
          导出报告
        </button>
      </div>

      {!chartData && !loading && (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-16 text-center">
          <Layers className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <div className="text-slate-500">请在右上角选择钻孔以查看综合柱状图</div>
        </div>
      )}

      {loading && (
        <div className="bg-white rounded-2xl p-16 text-center">
          <div className="animate-spin w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4" />
          <div className="text-slate-500">正在加载柱状图数据...</div>
        </div>
      )}

      {chartData && !loading && (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-bold text-slate-800">
                    钻孔 {chartData.borehole.hole_no as string}
                  </h2>
                  <StatusBadge status={chartData.borehole.status as string} />
                </div>
                <div className="text-sm text-slate-500">
                  <span className="font-medium text-slate-700">{chartData.borehole.project_no as string}</span>
                  {' · '}
                  {chartData.borehole.project_name as string}
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-2 text-sm">
                <div className="flex items-center gap-2 text-slate-600">
                  <MapPin className="w-4 h-4 text-blue-500" />
                  <span>
                    X:{Number(chartData.borehole.coordinate_x || 0).toFixed(2)},&nbsp;
                    Y:{Number(chartData.borehole.coordinate_y || 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Gauge className="w-4 h-4 text-emerald-500" />
                  <span>孔口高程: <b className="text-slate-800">{Number(chartData.borehole.hole_elevation || 0).toFixed(2)}m</b></span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <TrendingUp className="w-4 h-4 text-orange-500" />
                  <span>终孔深度: <b className="text-slate-800">{Number(chartData.borehole.final_depth || 0).toFixed(2)}m</b></span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Users className="w-4 h-4 text-purple-500" />
                  <span>班组: {chartData.borehole.drill_team as string || '-'}</span>
                </div>
              </div>
            </div>

            {chartData.abnormal_summary && (
              Object.values(chartData.abnormal_summary).reduce((a, b) => a + b, 0) > 0 && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-red-700 flex flex-wrap gap-4">
                    <span>本钻孔存在异常数据:</span>
                    {chartData.abnormal_summary.strata_count > 0 && (
                      <span>地层 <b>{chartData.abnormal_summary.strata_count}</b> 项</span>
                    )}
                    {chartData.abnormal_summary.in_situ_count > 0 && (
                      <span>原位测试 <b>{chartData.abnormal_summary.in_situ_count}</b> 项</span>
                    )}
                    {chartData.abnormal_summary.physical_count > 0 && (
                      <span>物理试验 <b>{chartData.abnormal_summary.physical_count}</b> 项</span>
                    )}
                    {chartData.abnormal_summary.mechanical_count > 0 && (
                      <span>力学试验 <b>{chartData.abnormal_summary.mechanical_count}</b> 项</span>
                    )}
                    <span className="text-red-400">请及时复核</span>
                  </div>
                </div>
              )
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <div className="min-w-[1400px]">
                <div className="flex border-b-2 border-slate-300 text-xs font-semibold text-slate-700 bg-slate-50">
                  <div className="w-16 py-3 text-center border-r border-slate-200">深度(m)</div>
                  <div className="w-20 py-3 text-center border-r border-slate-200">层号</div>
                  <div className="w-28 py-3 text-center border-r border-slate-200">层底深度(m)</div>
                  <div className="w-24 py-3 text-center border-r border-slate-200">层厚(m)</div>
                  <div className="w-32 py-3 text-center border-r border-slate-200">高程(m)</div>
                  <div className="w-44 py-3 text-center border-r border-slate-200">岩土名称</div>
                  <div className="w-28 py-3 text-center border-r border-slate-200">岩性花纹</div>
                  <div className="flex-1 py-3 text-center border-r border-slate-200 px-3">地层描述</div>
                  <div style={{ width: sptColWidth }} className="py-3 text-center border-r border-slate-200 flex-shrink-0">
                    <div>SPT标贯击数N</div>
                    <div className="text-[10px] font-normal text-slate-500 mt-0.5">最大值 {maxSptN}</div>
                  </div>
                  <div className="w-64 py-3 text-center flex-shrink-0">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      {activeTab === 'physical' ? <FlaskConical className="w-3.5 h-3.5 text-blue-500" /> : <Gauge className="w-3.5 h-3.5 text-orange-500" />}
                      试验指标
                    </div>
                    <div className="flex gap-1 justify-center">
                      <button
                        onClick={() => setActiveTab('physical')}
                        className={`px-2 py-0.5 rounded-md text-[10px] transition ${
                          activeTab === 'physical' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >物理</button>
                      <button
                        onClick={() => setActiveTab('mechanical')}
                        className={`px-2 py-0.5 rounded-md text-[10px] transition ${
                          activeTab === 'mechanical' ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >力学</button>
                    </div>
                  </div>
                </div>

                <div className="relative" style={{ height: `${totalHeight + 16}px` }}>
                  {depthMarks.map((d) => (
                    <div
                      key={`dm-${d}`}
                      className="absolute left-0 right-0 border-t border-dashed border-slate-100 pointer-events-none"
                      style={{ top: getTopPx(d), zIndex: 1 }}
                    >
                      <span className="absolute -left-0 -translate-y-1/2 w-16 text-center text-[11px] text-slate-500 bg-slate-50/80 py-0.5">
                        {d.toFixed(d % 1 === 0 ? 0 : 2)}
                      </span>
                    </div>
                  ))}

                  {chartData.strata.map((s) => {
                    const patternCls = getSoilPattern(s.soil_name);
                    const rowTop = (s.top_depth / maxDepth) * totalHeight;
                    const rowHeight = Math.max((s.thickness / maxDepth) * totalHeight, MIN_ROW_HEIGHT);

                    return (
                      <div
                        key={`row-${s.id}`}
                        className={`absolute left-0 right-0 flex text-xs ${s.is_abnormal ? 'bg-red-50/40' : ''}`}
                        style={{ top: `${rowTop}px`, height: `${rowHeight}px` }}
                      >
                        <div className="w-16 border-r border-slate-200" />
                        <div className="w-20 border-r border-slate-200 flex items-center justify-center font-medium text-slate-700">
                          {s.layer_no}
                        </div>
                        <div className="w-28 border-r border-slate-200 flex items-center justify-center text-slate-600">
                          {s.bottom_depth.toFixed(2)}
                        </div>
                        <div className="w-24 border-r border-slate-200 flex items-center justify-center text-slate-600">
                          {s.thickness.toFixed(2)}
                        </div>
                        <div className="w-32 border-r border-slate-200 flex flex-col justify-center text-center text-[11px]">
                          <div className="text-slate-500">{s.top_elevation.toFixed(2)}</div>
                          <div className="text-slate-300">~</div>
                          <div className="text-slate-700 font-medium">{s.bottom_elevation.toFixed(2)}</div>
                        </div>
                        <div className="w-44 border-r border-slate-200 flex items-center justify-center px-2 text-center font-medium text-slate-800 relative">
                          <span>{s.soil_name}</span>
                          {s.is_abnormal && (
                            <AbnormalBadge className="absolute top-1 right-1 !text-[9px] !py-0 !px-1" />
                          )}
                        </div>
                        <div className="w-28 border-r border-slate-200 p-0.5">
                          <div className={`w-full h-full rounded-md ${patternCls} border border-slate-300/50 relative overflow-hidden`}>
                            <div className="absolute inset-0 opacity-30"
                              style={{
                                backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(100,100,100,0.2) 4px, rgba(100,100,100,0.2) 8px)',
                              }}
                            />
                          </div>
                        </div>
                        <div className="flex-1 border-r border-slate-200 px-3 py-1.5 overflow-hidden text-[11px] leading-relaxed">
                          <div className="flex flex-wrap gap-x-2 gap-y-0.5 mb-0.5">
                            {s.color && <span className="text-slate-600"><b>色:</b>{s.color}</span>}
                            {s.humidity && <span className="text-slate-600"><b>湿:</b>{humidityLabels[s.humidity] || s.humidity}</span>}
                            {s.density && <span className="text-slate-600"><b>密:</b>{densityLabels[s.density] || s.density}</span>}
                            {s.consistency && <span className="text-slate-600"><b>状:</b>{consistencyLabels[s.consistency] || s.consistency}</span>}
                          </div>
                          {s.inclusions && <div className="text-slate-600 truncate"><b>含:</b>{s.inclusions}</div>}
                          {s.description && <div className="text-slate-500 line-clamp-2 mt-0.5">{s.description}</div>}
                          {s.is_abnormal && s.abnormal_reason && (
                            <div className="mt-1 text-red-600 bg-red-50 rounded px-1.5 py-0.5 text-[10px]">
                              ⚠ {s.abnormal_reason}
                            </div>
                          )}
                        </div>

                        <div style={{ width: sptColWidth }} className="border-r border-slate-200 relative flex-shrink-0">
                          <svg width={sptColWidth} height={rowHeight} className="absolute inset-0">
                            <line x1={sptColWidth * 0.3} y1={0} x2={sptColWidth * 0.3} y2={rowHeight} stroke="#e2e8f0" strokeWidth={1} />
                            <line x1={sptColWidth * 0.6} y1={0} x2={sptColWidth * 0.6} y2={rowHeight} stroke="#e2e8f0" strokeWidth={1} strokeDasharray="3 3" />
                          </svg>
                          {chartData.spt_curve
                            .filter((p) => p.depth >= s.top_depth && p.depth < s.bottom_depth)
                            .map((p) => {
                              const pRelTop = ((p.depth - s.top_depth) / s.thickness) * rowHeight;
                              const barWidth = Math.min((p.blow_count / maxSptN) * (sptColWidth - 24), sptColWidth - 24);
                              return (
                                <div key={`spt-${p.id}`} className="absolute left-1 flex items-center" style={{ top: `${pRelTop - 6}px` }}>
                                  <div className="w-10 text-[10px] text-slate-600 font-medium flex-shrink-0 text-right pr-1">
                                    {p.blow_count}
                                  </div>
                                  <div
                                    className={`h-3 rounded-sm shadow-sm ${p.is_abnormal ? 'bg-red-400' : 'bg-gradient-to-r from-blue-400 to-cyan-400'}`}
                                    style={{ width: `${barWidth}px` }}
                                    title={`深度${p.depth}m: N=${p.blow_count}${p.corrected_blow_count ? `, 修正N'=${p.corrected_blow_count}` : ''}`}
                                  />
                                  {p.is_abnormal && <span className="ml-1">⚠</span>}
                                </div>
                              );
                            })}
                        </div>

                        <div className="w-64 relative flex-shrink-0 p-1">
                          {activeTab === 'physical' ? (
                            <div className="space-y-0.5">
                              {chartData.physical_indicators
                                .filter((pi) => pi.depth_mid !== null && pi.depth_mid >= s.top_depth && pi.depth_mid < s.bottom_depth)
                                .map((pi) => {
                                  const pRelTop = ((pi.depth_mid! - s.top_depth) / s.thickness) * rowHeight;
                                  return (
                                    <div key={`phy-${pi.id}`}
                                      className={`absolute left-1 right-1 text-[10px] px-1.5 py-0.5 rounded ${
                                        pi.is_abnormal ? 'bg-red-100 text-red-700 border border-red-200' : 'bg-blue-50 text-blue-700 border border-blue-100'
                                      }`}
                                      style={{ top: `${Math.min(Math.max(pRelTop - 8, 0), rowHeight - 18)}px` }}
                                    >
                                      <div className="flex justify-between gap-2">
                                        <span>ω={pi.moisture_content?.toFixed?.(1) || '-'}</span>
                                        <span>Ip=<b className="text-violet-600">{pi.plasticity_index?.toFixed?.(1) || '-'}</b></span>
                                        <span>IL=<b className="text-indigo-600">{pi.liquid_index?.toFixed?.(2) || '-'}</b></span>
                                      </div>
                                      {pi.is_abnormal && pi.abnormal_reason && (
                                        <div className="text-[9px] text-red-500 mt-0.5">⚠{pi.abnormal_reason}</div>
                                      )}
                                    </div>
                                  );
                                })}
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              {chartData.mechanical_indicators
                                .filter((mi) => mi.depth_mid !== null && mi.depth_mid >= s.top_depth && mi.depth_mid < s.bottom_depth)
                                .map((mi) => {
                                  const pRelTop = ((mi.depth_mid! - s.top_depth) / s.thickness) * rowHeight;
                                  return (
                                    <div key={`mech-${mi.id}`}
                                      className={`absolute left-1 right-1 text-[10px] px-1.5 py-0.5 rounded ${
                                        mi.is_abnormal ? 'bg-red-100 text-red-700 border border-red-200' : 'bg-orange-50 text-orange-700 border border-orange-100'
                                      }`}
                                      style={{ top: `${Math.min(Math.max(pRelTop - 8, 0), rowHeight - 18)}px` }}
                                    >
                                      <div className="flex justify-between gap-1">
                                        <span>c={mi.cohesion?.toFixed?.(1) || '-'}</span>
                                        <span>φ={mi.friction_angle?.toFixed?.(1) || '-'}</span>
                                        <span>Es={mi.compression_modulus?.toFixed?.(1) || '-'}</span>
                                      </div>
                                      {mi.is_abnormal && mi.abnormal_reason && (
                                        <div className="text-[9px] text-red-500 mt-0.5">⚠{mi.abnormal_reason}</div>
                                      )}
                                    </div>
                                  );
                                })}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <div className="absolute left-16 top-0 bottom-0 w-px bg-slate-300" />
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border-t border-slate-200 p-4 flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <Info className="w-3.5 h-3.5 text-slate-400" />
                <span>生成时间: {new Date(chartData.generated_at).toLocaleString('zh-CN')}</span>
              </div>
              <div className="flex-1" />
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <div className="w-5 h-2 bg-gradient-to-r from-blue-400 to-cyan-400 rounded-sm" />
                  <span>SPT击数</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-5 h-3 bg-blue-50 border border-blue-100 rounded" />
                  <span>物理试验</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-5 h-3 bg-orange-50 border border-orange-100 rounded" />
                  <span>力学试验</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-5 h-3 bg-red-50 border border-red-200 rounded" />
                  <span>异常标记</span>
                </div>
              </div>
            </div>
          </div>

          {(chartData.dpt_curve?.length || 0) > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-purple-500" />
                动力触探(DPT)试验记录
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-600 bg-slate-50">
                      <th className="px-3 py-2 text-left rounded-l-lg">编号</th>
                      <th className="px-3 py-2 text-left">试验深度(m)</th>
                      <th className="px-3 py-2 text-left">贯入长度(cm)</th>
                      <th className="px-3 py-2 text-left">锤击数N</th>
                      <th className="px-3 py-2 text-left">击数/10cm</th>
                      <th className="px-3 py-2 text-left rounded-r-lg">状态</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {chartData.dpt_curve.map((d, i) => (
                      <tr key={d.id} className={d.is_abnormal ? 'bg-red-50' : 'hover:bg-slate-50'}>
                        <td className="px-3 py-2">{i + 1}</td>
                        <td className="px-3 py-2 font-medium">{d.depth.toFixed(2)}</td>
                        <td className="px-3 py-2">{d.penetration_length || '-'}</td>
                        <td className="px-3 py-2 font-bold text-purple-700">{d.blow_count}</td>
                        <td className="px-3 py-2">
                          {d.penetration_length
                            ? ((d.blow_count / (d.penetration_length as number)) * 10).toFixed(1)
                            : '-'}
                        </td>
                        <td className="px-3 py-2">
                          {d.is_abnormal ? <AbnormalBadge reason={d.abnormal_reason} /> : <span className="text-slate-400">-</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
