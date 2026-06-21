const API_BASE = '/api';

interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

const getAuthHeaders = (): Record<string, string> => {
  const userId = localStorage.getItem('userId');
  return userId ? { 'X-User-Id': userId } : {};
};

const request = async <T>(
  url: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> => {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...getAuthHeaders(),
    ...(options.headers as Record<string, string> || {}),
  };

  try {
    const res = await fetch(`${API_BASE}${url}`, { ...options, headers });
    const data = await res.json().catch(() => ({ success: false, error: '解析响应失败' }));
    return data as ApiResponse<T>;
  } catch {
    return { success: false, error: '网络请求失败' };
  }
};

export const api = {
  auth: {
    login: (data: { username: string; password: string }) =>
      request('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
    logout: () => request('/auth/logout', { method: 'POST' }),
    me: () => request('/auth/me'),
    users: () => request('/auth/users'),
  },
  projects: {
    list: (params?: { status?: string; keyword?: string }) => {
      const q = new URLSearchParams();
      if (params?.status) q.set('status', params.status);
      if (params?.keyword) q.set('keyword', params.keyword);
      const qs = q.toString();
      return request(`/projects${qs ? `?${qs}` : ''}`);
    },
    get: (id: number | string) => request(`/projects/${id}`),
    create: (data: unknown) =>
      request('/projects', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number | string, data: unknown) =>
      request(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number | string) =>
      request(`/projects/${id}`, { method: 'DELETE' }),
    stats: (id: number | string) => request(`/projects/${id}/stats`),
  },
  boreholes: {
    list: (params?: { project_id?: string | number; status?: string }) => {
      const q = new URLSearchParams();
      if (params?.project_id) q.set('project_id', String(params.project_id));
      if (params?.status) q.set('status', params.status);
      const qs = q.toString();
      return request(`/boreholes${qs ? `?${qs}` : ''}`);
    },
    get: (id: number | string) => request(`/boreholes/${id}`),
    create: (data: unknown) =>
      request('/boreholes', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number | string, data: unknown) =>
      request(`/boreholes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number | string) =>
      request(`/boreholes/${id}`, { method: 'DELETE' }),
    submit: (id: number | string) =>
      request(`/boreholes/${id}/submit`, { method: 'POST' }),
    audit: (id: number | string, data: { result: string; comments?: string }) =>
      request(`/boreholes/${id}/audit`, { method: 'POST', body: JSON.stringify(data) }),
    lock: (id: number | string) =>
      request(`/boreholes/${id}/lock`, { method: 'POST' }),
    auditRecords: (id: number | string) => request(`/boreholes/${id}/audit-records`),
  },
  strata: {
    list: (boreholeId: number | string) => request(`/strata/borehole/${boreholeId}`),
    create: (data: unknown) =>
      request('/strata', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number | string, data: unknown) =>
      request(`/strata/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number | string) =>
      request(`/strata/${id}`, { method: 'DELETE' }),
  },
  inSitu: {
    list: (boreholeId: number | string) => request(`/strata/in-situ/borehole/${boreholeId}`),
    create: (data: unknown) =>
      request('/strata/in-situ', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number | string, data: unknown) =>
      request(`/strata/in-situ/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number | string) =>
      request(`/strata/in-situ/${id}`, { method: 'DELETE' }),
  },
  lab: {
    samples: {
      list: (boreholeId: number | string) => request(`/lab/samples/borehole/${boreholeId}`),
      create: (data: unknown) =>
        request('/lab/samples', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: number | string, data: unknown) =>
        request(`/lab/samples/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
      delete: (id: number | string) =>
        request(`/lab/samples/${id}`, { method: 'DELETE' }),
    },
    physicalTests: {
      list: (boreholeId: number | string) => request(`/lab/physical-tests/borehole/${boreholeId}`),
      bySample: (sampleId: number | string) => request(`/lab/physical-tests/sample/${sampleId}`),
      create: (data: unknown) =>
        request('/lab/physical-tests', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: number | string, data: unknown) =>
        request(`/lab/physical-tests/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
      delete: (id: number | string) =>
        request(`/lab/physical-tests/${id}`, { method: 'DELETE' }),
    },
    mechanicalTests: {
      list: (boreholeId: number | string) => request(`/lab/mechanical-tests/borehole/${boreholeId}`),
      bySample: (sampleId: number | string) => request(`/lab/mechanical-tests/sample/${sampleId}`),
      create: (data: unknown) =>
        request('/lab/mechanical-tests', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: number | string, data: unknown) =>
        request(`/lab/mechanical-tests/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
      delete: (id: number | string) =>
        request(`/lab/mechanical-tests/${id}`, { method: 'DELETE' }),
    },
  },
  reports: {
    boreholeChart: (boreholeId: number | string) => request(`/reports/borehole-chart/${boreholeId}`),
    dashboardStats: () => request('/reports/dashboard/stats'),
    abnormalList: () => request('/reports/abnormal/list'),
  },
};

export type UserRole = 'technician' | 'lab_technician' | 'auditor';

export interface User {
  id: number;
  username: string;
  real_name: string;
  role: UserRole;
  phone?: string;
}

export const roleLabels: Record<UserRole, string> = {
  technician: '勘察技术员',
  lab_technician: '实验室技术员',
  auditor: '审核员',
};

export const statusLabels: Record<string, string> = {
  draft: '草稿',
  submitted: '已提交',
  audited: '已审核',
  locked: '已锁定',
};

export const humidityLabels: Record<string, string> = {
  dry: '干燥',
  slightly_wet: '稍湿',
  wet: '潮湿',
  saturated: '饱和',
};

export const densityLabels: Record<string, string> = {
  loose: '松散',
  slightly_dense: '稍密',
  medium_dense: '中密',
  dense: '密实',
  very_dense: '极密',
};

export const consistencyLabels: Record<string, string> = {
  soft: '软',
  plastic: '可塑',
  hard: '硬',
};

export const sampleTypeLabels: Record<string, string> = {
  undisturbed: '原状样',
  disturbed: '扰动样',
};

export const qualityLabels: Record<string, string> = {
  good: '良好',
  fair: '一般',
  poor: '较差',
};

export const testTypeLabels: Record<string, string> = {
  spt: '标准贯入试验(SPT)',
  dpt: '动力触探试验(DPT)',
  direct_shear: '直剪试验',
  consolidation: '固结试验',
  triaxial: '三轴试验',
  unconfined: '无侧限抗压强度试验',
};
