import type {
  AlertItem,
  AlertRuleConfig,
  AnalysisJob,
  MLResult,
  ModelRegistryItem,
  NDVIResult,
  Region,
  RegionHistoryResponse,
  ReportRecord,
  SatelliteImage,
  UserProfile,
  UserRole,
} from '../types/api';

const TOKEN_KEY = 'forestshield_token';

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || ''
).replace(/\/+$/, '');

export function resolveAssetUrl(assetPath: string): string {
  if (!assetPath) return assetPath;
  if (/^https?:\/\//i.test(assetPath)) return assetPath;
  return `${API_BASE_URL}${assetPath}`;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(init.headers as Record<string, string> | undefined),
  };

  const res = await fetch(`${API_BASE_URL}/api${path}`, { ...init, headers });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (Array.isArray(errBody?.message)) {
        message = errBody.message.join(', ');
      } else if (errBody?.message) {
        message = String(errBody.message);
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ access_token: string; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<UserProfile>('/auth/me'),

  listUsers: () => request<UserProfile[]>('/users'),
  createUser: (payload: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }) =>
    request<UserProfile>('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateUser: (
    userId: string,
    payload: { role?: UserRole; status?: 'ACTIVE' | 'DISABLED'; name?: string },
  ) =>
    request<UserProfile>(`/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listRegions: () => request<Region[]>('/regions'),
  createRegion: (payload: {
    name: string;
    description?: string;
    geometry?: Region['geometry'];
    bbox?: [number, number, number, number];
  }) =>
    request<Region>('/regions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteRegion: (regionId: string) =>
    request<{ deleted: boolean }>(`/regions/${regionId}`, { method: 'DELETE' }),

  startAnalysisJob: (payload: {
    region_id: string;
    start_date: string;
    end_date: string;
    max_cloud_cover?: number;
    delta_threshold?: number;
    allow_network?: boolean;
  }) =>
    request<AnalysisJob>('/analysis/jobs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listJobs: (regionId?: string) =>
    request<AnalysisJob[]>(
      regionId ? `/analysis/jobs?regionId=${encodeURIComponent(regionId)}` : '/analysis/jobs',
    ),
  getJobResults: (jobId: string) =>
    request<{
      job: AnalysisJob;
      scenes: SatelliteImage[];
      ndvi_results: NDVIResult[];
      ml_result: MLResult | null;
    }>(`/analysis/jobs/${jobId}/results`),
  getRegionHistory: (regionId: string) =>
    request<RegionHistoryResponse>(`/analysis/regions/${regionId}/history`),
  listModels: () => request<ModelRegistryItem[]>('/analysis/models'),

  listAlerts: (regionId?: string) =>
    request<AlertItem[]>(
      regionId ? `/alerts?regionId=${encodeURIComponent(regionId)}` : '/alerts',
    ),
  updateAlertStatus: (alertId: string, status: AlertItem['status']) =>
    request<AlertItem>(`/alerts/${alertId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  getAlertRules: () => request<AlertRuleConfig>('/alerts/rules'),
  updateAlertRules: (payload: Partial<AlertRuleConfig>) =>
    request<AlertRuleConfig>('/alerts/rules', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  listReports: (regionId?: string) =>
    request<ReportRecord[]>(
      regionId ? `/reports?regionId=${encodeURIComponent(regionId)}` : '/reports',
    ),
  generateReport: (payload: { job_id: string; email_to?: string }) =>
    request<ReportRecord>('/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  downloadReportBlob: async (reportId: string): Promise<Blob> => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE_URL}/api/reports/${reportId}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to download PDF report');
    return res.blob();
  },
};
