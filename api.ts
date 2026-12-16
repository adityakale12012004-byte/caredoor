import type {
  AdminOverviewResponse,
  CareService,
  CareUser,
  CareVisit,
  UserRole,
  VisitStatus,
  VisitUrgency,
  VisitVitals,
} from '../types/caredoor';

const TOKEN_STORAGE_KEY = 'caredoor_session_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Request failed');
  }
  return data as T;
}

export interface RequestOtpResponse {
  ok: boolean;
  phone: string;
  devOtp: string;
  isNewUser: boolean;
  userPreview: {
    name: string;
    role: UserRole;
  };
}

export interface VerifyOtpResponse {
  token: string;
  user: CareUser;
}

export interface NurseWithDistance extends CareUser {
  distanceKm: number | null;
  etaMinutes: number | null;
}

export const caredoorApi = {
  requestOtp(phone: string) {
    return apiFetch<RequestOtpResponse>('/api/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    });
  },
  verifyOtp(phone: string, otp: string, name?: string) {
    return apiFetch<VerifyOtpResponse>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, otp, name }),
    });
  },
  getMe() {
    return apiFetch<{ user: CareUser }>('/api/auth/me');
  },
  logout() {
    return apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },
  getServices() {
    return apiFetch<{ services: CareService[] }>('/api/services');
  },
  getNurses(lat?: number, lng?: number) {
    const query =
      lat !== undefined && lng !== undefined
        ? `?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
        : '';
    return apiFetch<{ nurses: NurseWithDistance[] }>(`/api/nurses${query}`);
  },
  updateMyNurseStatus(payload: { onDuty?: boolean; lat?: number; lng?: number; address?: string }) {
    return apiFetch<{ user: CareUser }>('/api/nurses/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  getVisits() {
    return apiFetch<{ visits: CareVisit[] }>('/api/visits');
  },
  createVisit(payload: {
    serviceId: string;
    address: string;
    landmark?: string;
    lat?: number;
    lng?: number;
    urgency: VisitUrgency;
    scheduledWindow?: string;
    notes?: string;
    preferredNursePhone?: string;
  }) {
    return apiFetch<{ visit: CareVisit }>('/api/visits', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateVisitStatus(
    id: string,
    payload: {
      status?: VisitStatus;
      nursePhone?: string;
      vitals?: VisitVitals;
      clinicalNotes?: string;
    }
  ) {
    return apiFetch<{ visit: CareVisit }>(`/api/visits/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  getAdminOverview() {
    return apiFetch<AdminOverviewResponse>('/api/admin/overview');
  },
  adminUpdateNurse(phone: string, payload: { onDuty?: boolean; verified?: boolean }) {
    return apiFetch<{ nurse: CareUser }>(`/api/admin/nurses/${encodeURIComponent(phone)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  adminReseed() {
    return apiFetch<{ ok: boolean }>('/api/admin/seed', { method: 'POST' });
  },
};

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatTimeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.round(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}
