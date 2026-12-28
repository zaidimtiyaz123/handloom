import { User, LoginLog, SearchLog, CommissionDeal, AdminCommissionSummary, MarketplaceProduct } from '../types';

// Keep auth token strictly in memory (never in localStorage)
let sessionToken: string | null = null;

export function setAuthToken(token: string | null) {
  sessionToken = token;
}

export function getAuthToken(): string | null {
  return sessionToken;
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  if (sessionToken) {
    headers['Authorization'] = `Bearer ${sessionToken}`;
  }
  return headers;
}

export interface GenerationUsage {
  day: string;
  count: number;
  cap: number;
  remaining: number;
  capConfigured?: boolean;
}

export interface ConfigStatus {
  configured: boolean;
  aiGenerationReady: boolean;
  capConfigured: boolean;
  adminReady: boolean;
  sessionPersistent: boolean;
  missing: string[];
  message: string | null;
}

export interface HealthResponse {
  status: string;
  aiGenerationAvailable: boolean;
  usage: GenerationUsage;
  configStatus?: ConfigStatus;
  serverTime: string;
}

export interface GenerateImageResponse {
  success: boolean;
  imageUrl?: string;
  provider?: string;
  error?: string;
  refCodes?: string[];
  limitReached?: boolean;
  usage?: GenerationUsage;
  durationMs?: number;
  colorName?: string;
  colorHex?: string;
  fabric?: string;
  motifs?: string[];
}

export interface EnhancePromptResponse {
  success: boolean;
  enhancedPrompt?: string;
  error?: string;
}

export interface AnalyseReferenceResponse {
  success: boolean;
  error?: string;
  detectedFabric?: string;
  detectedColours?: string[];
  detectedMotifs?: string[];
  detectedBorder?: string;
  summary?: string;
}

export interface VerifyCodeResponse {
  found: boolean;
  code?: string;
  message?: string;
  product?: Omit<MarketplaceProduct, 'imageUrl' | 'qrVerified'> & { registryStatus: string };
}

export const ApiService = {
  async checkHealth(): Promise<HealthResponse> {
    try {
      const res = await fetch('/api/health');
      if (!res.ok) throw new Error('Health check failed');
      return await res.json();
    } catch {
      return {
        status: 'offline',
        aiGenerationAvailable: false,
        usage: { day: new Date().toISOString().slice(0, 10), count: 0, cap: 0, remaining: 0, capConfigured: false },
        serverTime: new Date().toISOString(),
      };
    }
  },

  async fetchGenerationUsage(): Promise<GenerationUsage | null> {
    try {
      const res = await fetch('/api/ai/usage');
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  // Real server-side QR / registration code lookup
  async verifyProductCode(code: string): Promise<VerifyCodeResponse> {
    try {
      const clean = encodeURIComponent(code.trim().toUpperCase());
      const res = await fetch(`/api/verify/${clean}`);
      const data = await res.json();
      if (!res.ok) {
        return {
          found: false,
          code: code.trim().toUpperCase(),
          message: data?.message || 'Not found — could not verify',
        };
      }
      return data;
    } catch {
      return {
        found: false,
        code: code.trim().toUpperCase(),
        message: 'Could not reach the verification registry. Please try again.',
      };
    }
  },

  // Auth API (real scrypt + signed Bearer token)
  async getBootstrapStatus(): Promise<{ adminExists: boolean }> {
    try {
      const res = await fetch('/api/auth/bootstrap-status');
      if (!res.ok) return { adminExists: true };
      return await res.json();
    } catch {
      return { adminExists: true };
    }
  },

  async bootstrapAdmin(payload: {
    name: string;
    email: string;
    password: string;
    passcode?: string;
  }): Promise<{ success: boolean; token?: string; user?: User; error?: string }> {
    try {
      const res = await fetch('/api/auth/bootstrap-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data?.error || 'Admin setup failed.' };
      if (data.token) setAuthToken(data.token);
      return { success: true, token: data.token, user: data.user };
    } catch {
      return { success: false, error: 'Network error during administrator setup.' };
    }
  },

  async login(email: string, password: string): Promise<{ success: boolean; user?: User; token?: string; error?: string }> {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data?.error || 'Invalid email or password.' };
      if (data.token) setAuthToken(data.token);
      return { success: true, user: data.user, token: data.token };
    } catch {
      return { success: false, error: 'Could not contact authentication service.' };
    }
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
    role: Exclude<User['role'], 'Admin'>;
    region?: string;
  }): Promise<{ success: boolean; user?: User; token?: string; error?: string }> {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data?.error || 'Registration failed.' };
      if (data.token) setAuthToken(data.token);
      return { success: true, user: data.user, token: data.token };
    } catch {
      return { success: false, error: 'Could not contact registration service.' };
    }
  },

  async logout(): Promise<void> {
    try {
      if (sessionToken) {
        await fetch('/api/auth/logout', { method: 'POST', headers: authHeaders() });
      }
    } finally {
      setAuthToken(null);
    }
  },

  // AI Endpoints — strictly propagate clean honest errors + safe refCodes (no fake success, no raw Failed to fetch)
  async generateSareeImage(
    prompt: string,
    options?: { aspectRatio?: string; traditionalFusionRatio?: number; negativePrompt?: string }
  ): Promise<GenerateImageResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 120000);
    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ prompt, ...options }),
        signal: controller.signal,
      });
      let data: GenerateImageResponse | null = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      if (!res.ok) {
        return {
          success: false,
          limitReached: Boolean(data?.limitReached),
          usage: data?.usage,
          refCodes: Array.isArray(data?.refCodes)
            ? data.refCodes.filter((c): c is string => typeof c === 'string')
            : undefined,
          error: data?.error || 'Generation is unavailable right now. Please retry in a moment.',
        };
      }
      if (!data) {
        return {
          success: false,
          refCodes: ['client:EMPTY_RESPONSE'],
          error: 'Generation is unavailable right now. Please retry in a moment.',
        };
      }
      return data;
    } catch (err: unknown) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      return {
        success: false,
        refCodes: [isAbort ? 'client:TIMEOUT' : 'client:NETWORK'],
        error: 'Generation is unavailable right now. Please retry in a moment.',
      };
    } finally {
      clearTimeout(timer);
    }
  },

  async enhancePrompt(prompt: string, context?: Record<string, unknown>): Promise<EnhancePromptResponse> {
    try {
      const res = await fetch('/api/ai/enhance-prompt', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ prompt, context }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data?.error || 'Prompt enhancement unavailable.' };
      }
      return data;
    } catch {
      return { success: false, error: 'Could not reach prompt enhancement service.' };
    }
  },

  async analyseReference(base64Data: string, mimeType = 'image/jpeg'): Promise<AnalyseReferenceResponse> {
    try {
      const res = await fetch('/api/ai/analyse-reference', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ image: base64Data, mimeType }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data?.error || 'Image analysis failed.' };
      }
      return data;
    } catch {
      return { success: false, error: 'Could not reach image analysis service.' };
    }
  },

  async explainDesign(designData: Record<string, unknown>): Promise<{ explanation?: string; error?: string }> {
    try {
      const res = await fetch('/api/ai/explain-design', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(designData),
      });
      const data = await res.json();
      if (!res.ok) return { error: data?.error || 'Heritage analysis unavailable.' };
      return data;
    } catch {
      return { error: 'Could not contact heritage analysis service.' };
    }
  },

  async recordSearch(query: string): Promise<void> {
    try {
      await fetch('/api/search/log', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ query }),
      });
    } catch {
      // ignore non-critical search telemetry failure
    }
  },

  // Admin-only endpoints (require Admin Bearer token)
  async fetchLoginHistory(): Promise<LoginLog[]> {
    const res = await fetch('/api/admin/login-history', { headers: authHeaders() });
    if (!res.ok) return [];
    return await res.json();
  },

  async fetchSearchHistory(): Promise<SearchLog[]> {
    const res = await fetch('/api/admin/search-history', { headers: authHeaders() });
    if (!res.ok) return [];
    return await res.json();
  },

  async fetchPublicCommissionRate(): Promise<{ ratePercent: number; split: { platformPercent: number; artisanPercent: number; welfarePercent: number } }> {
    try {
      const res = await fetch('/api/commission-rate');
      if (res.ok) return await res.json();
    } catch {
      // ignore
    }
    return { ratePercent: 10, split: { platformPercent: 10, artisanPercent: 85, welfarePercent: 5 } };
  },

  async fetchCommissionRate(): Promise<{ ratePercent: number; split: { platformPercent: number; artisanPercent: number; welfarePercent: number } }> {
    const res = await fetch('/api/admin/commission-rate', { headers: authHeaders() });
    if (!res.ok) return await this.fetchPublicCommissionRate();
    return await res.json();
  },

  async updateCommissionRate(ratePercent: number): Promise<{ success: boolean; ratePercent: number; error?: string }> {
    try {
      const res = await fetch('/api/admin/commission-rate', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ ratePercent }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, ratePercent, error: data?.error };
      return data;
    } catch {
      return { success: false, ratePercent, error: 'Could not update rate.' };
    }
  },

  async fetchCommissionDeals(): Promise<CommissionDeal[]> {
    if (!sessionToken) return [];
    try {
      const res = await fetch('/api/deals', { headers: authHeaders() });
      if (!res.ok) return [];
      return await res.json();
    } catch {
      return [];
    }
  },

  async fetchCommissionSummary(): Promise<AdminCommissionSummary> {
    const res = await fetch('/api/admin/commission-summary', { headers: authHeaders() });
    if (!res.ok) {
      return {
        totalGmvInr: 0,
        totalPlatformCommissionInr: 0,
        totalArtisanPayoutsInr: 0,
        totalWelfareFundInr: 0,
        totalDealsCount: 0,
        settledDealsCount: 0,
        activeCommissionRatePercent: 10,
      };
    }
    return await res.json();
  },

  async fetchAdminGenerationUsage(): Promise<(GenerationUsage & { geminiConfigured: boolean }) | null> {
    const res = await fetch('/api/admin/generation-usage', { headers: authHeaders() });
    if (!res.ok) return null;
    return await res.json();
  },

  async createCommissionDeal(dealData: Partial<CommissionDeal>): Promise<{ success: boolean; deal?: CommissionDeal; error?: string }> {
    try {
      const res = await fetch('/api/deals/create', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(dealData),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data?.error || 'Could not submit commission deal.' };
      return data;
    } catch {
      return { success: false, error: 'Network error while creating deal.' };
    }
  },

  async approveDealAndCommission(dealId: string): Promise<{ success: boolean; deal?: CommissionDeal; commissionCollected?: number; message?: string; error?: string }> {
    const res = await fetch('/api/deals/approve-and-commission', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ dealId }),
    });
    const data = await res.json();
    if (!res.ok) return { success: false, error: data?.error || 'Failed to approve deal.' };
    return data;
  },

  async settleArtisanPayout(dealId: string, payoutRef?: string): Promise<{ success: boolean; deal?: CommissionDeal; payoutDisbursed?: number; payoutRef?: string; message?: string; error?: string }> {
    const res = await fetch('/api/deals/settle-payout', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ dealId, payoutRef }),
    });
    const data = await res.json();
    if (!res.ok) return { success: false, error: data?.error || 'Failed to settle payout.' };
    return data;
  },
};
