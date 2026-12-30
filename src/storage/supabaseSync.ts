import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { BusinessModelId, QrOrderRequest, StoreState } from '../types/fnb';

// Mã SQL tạo bảng + RLS chạy thử + Realtime trên Supabase (sao chép 1 chạm trong CloudSyncModal)
export const SUPABASE_SCHEMA_SQL = `-- =====================================================================
-- FnB App — Schema Supabase miễn phí (Free Tier) để đồng bộ thời gian thực
-- Chạy 1 lần duy nhất trong Supabase Dashboard -> SQL Editor -> New Query
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.fnb_store_states (
  workspace_code TEXT NOT NULL,
  model_id TEXT NOT NULL,
  state_json JSONB NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_code, model_id)
);

CREATE TABLE IF NOT EXISTS public.fnb_qr_requests (
  id TEXT PRIMARY KEY,
  workspace_code TEXT NOT NULL,
  model_id TEXT NOT NULL,
  table_id TEXT NOT NULL,
  table_name TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fnb_qr_requests_ws_model_created
  ON public.fnb_qr_requests (workspace_code, model_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fnb_store_states TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fnb_qr_requests TO anon, authenticated;

-- LƯU Ý BẢO MẬT: Policy bên dưới phục vụ giai đoạn chạy thử (trial).
-- Trước khi thương mại hóa SaaS nhiều quán, cần bật Supabase Auth và siết policy theo auth.uid().
ALTER TABLE public.fnb_store_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fnb_qr_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'fnb_store_states' AND policyname = 'trial_fnb_store_states_all'
  ) THEN
    CREATE POLICY "trial_fnb_store_states_all"
      ON public.fnb_store_states
      FOR ALL
      TO anon, authenticated
      USING (TRUE)
      WITH CHECK (TRUE);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'fnb_qr_requests' AND policyname = 'trial_fnb_qr_requests_all'
  ) THEN
    CREATE POLICY "trial_fnb_qr_requests_all"
      ON public.fnb_qr_requests
      FOR ALL
      TO anon, authenticated
      USING (TRUE)
      WITH CHECK (TRUE);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'fnb_store_states'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.fnb_store_states;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'fnb_qr_requests'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.fnb_qr_requests;
  END IF;
END $$;`;

const LS_URL_KEY = 'fnb_supabase_url';
const LS_ANON_KEY = 'fnb_supabase_anon_key';
const LS_WORKSPACE_KEY = 'fnb_supabase_workspace';
const DEFAULT_WORKSPACE = 'quan-mac-dinh';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  workspaceCode: string;
  source: 'env' | 'local';
}

export type CloudConnectionStatus = 'offline' | 'connecting' | 'synced' | 'syncing' | 'error';

// Định danh duy nhất cho mỗi tab trình duyệt để tránh tự nghe lại thay đổi do chính tab này vừa đẩy lên
export const CLIENT_INSTANCE_ID = `cli_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

let cachedClient: SupabaseClient | null = null;
let cachedClientKey = '';
const pushTimers = new Map<BusinessModelId, ReturnType<typeof setTimeout>>();

function safeReadLocal(key: string): string {
  try {
    if (typeof localStorage === 'undefined') return '';
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function safeWriteLocal(key: string, value: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, value);
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

function safeRemoveLocal(key: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(key);
  } catch {
    // Bỏ qua
  }
}

function readEnvValue(name: 'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY' | 'VITE_FNB_WORKSPACE'): string {
  // Trong môi trường test Vitest (Node), ưu tiên giá trị stub trong process.env nếu có
  if (typeof process !== 'undefined' && process.env && Object.prototype.hasOwnProperty.call(process.env, name)) {
    return (process.env[name] || '').trim();
  }
  // Phải truy cập trực tiếp từng khóa tĩnh để Vite thay thế đúng khi build production
  if (name === 'VITE_SUPABASE_URL') return (import.meta.env.VITE_SUPABASE_URL || '').trim();
  if (name === 'VITE_SUPABASE_ANON_KEY') return (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  return (import.meta.env.VITE_FNB_WORKSPACE || '').trim();
}

/**
 * Chuẩn hóa mã quán (workspace code) thành chuỗi an toàn URL (chỉ gồm chữ thường, số, dấu gạch ngang).
 */
export function normalizeWorkspaceCode(raw?: string): string {
  const cleaned = (raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || DEFAULT_WORKSPACE;
}

/**
 * Lấy cấu hình Supabase hiện tại (ưu tiên cấu hình người dùng nhập trong máy, sau đó tới biến môi trường khi build).
 * Không bao giờ in hoặc ghi log anonKey.
 */
export function getSupabaseConfig(overrideWorkspace?: string): SupabaseConfig | null {
  const localUrl = safeReadLocal(LS_URL_KEY).trim().replace(/\/+$/, '');
  const localAnonKey = safeReadLocal(LS_ANON_KEY).trim();
  const localWorkspace = safeReadLocal(LS_WORKSPACE_KEY).trim();

  const envUrl = readEnvValue('VITE_SUPABASE_URL').replace(/\/+$/, '');
  const envAnonKey = readEnvValue('VITE_SUPABASE_ANON_KEY');
  const envWorkspace = readEnvValue('VITE_FNB_WORKSPACE');

  if (localUrl && localAnonKey) {
    return {
      url: localUrl,
      anonKey: localAnonKey,
      workspaceCode: normalizeWorkspaceCode(overrideWorkspace || localWorkspace || envWorkspace),
      source: 'local',
    };
  }

  if (envUrl && envAnonKey) {
    return {
      url: envUrl,
      anonKey: envAnonKey,
      workspaceCode: normalizeWorkspaceCode(overrideWorkspace || envWorkspace || localWorkspace),
      source: 'env',
    };
  }

  return null;
}

export function saveSupabaseLocalConfig(url: string, anonKey: string, workspaceCode: string): SupabaseConfig {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = anonKey.trim();
  const cleanWorkspace = normalizeWorkspaceCode(workspaceCode);

  safeWriteLocal(LS_URL_KEY, cleanUrl);
  safeWriteLocal(LS_ANON_KEY, cleanKey);
  safeWriteLocal(LS_WORKSPACE_KEY, cleanWorkspace);

  cachedClient = null;
  cachedClientKey = '';

  return {
    url: cleanUrl,
    anonKey: cleanKey,
    workspaceCode: cleanWorkspace,
    source: 'local',
  };
}

export function clearSupabaseLocalConfig(): void {
  safeRemoveLocal(LS_URL_KEY);
  safeRemoveLocal(LS_ANON_KEY);
  safeRemoveLocal(LS_WORKSPACE_KEY);
  cachedClient = null;
  cachedClientKey = '';
}

export function getSupabaseClient(configOverride?: SupabaseConfig | null): SupabaseClient | null {
  const cfg = configOverride === undefined ? getSupabaseConfig() : configOverride;
  if (!cfg || !cfg.url || !cfg.anonKey) return null;

  const clientKey = `${cfg.url}::${cfg.anonKey}`;
  if (cachedClient && cachedClientKey === clientKey) {
    return cachedClient;
  }

  const hasBrowserStorage = typeof window !== 'undefined';
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: hasBrowserStorage,
      autoRefreshToken: hasBrowserStorage,
      detectSessionInUrl: hasBrowserStorage,
    },
  });
  cachedClientKey = clientKey;
  return cachedClient;
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /does not exist|Could not find the table/i.test(error.message || '')
  );
}

/**
 * Kiểm tra kết nối URL + Anon Key + sự tồn tại của bảng dữ liệu trên Supabase.
 */
export async function testSupabaseConnection(candidate?: {
  url: string;
  anonKey: string;
  workspaceCode: string;
}): Promise<{ ok: boolean; message: string; missingTables?: boolean }> {
  const url = (candidate?.url ?? '').trim().replace(/\/+$/, '');
  const anonKey = (candidate?.anonKey ?? '').trim();
  const cfg = candidate
    ? url && anonKey
      ? {
          url,
          anonKey,
          workspaceCode: normalizeWorkspaceCode(candidate.workspaceCode),
          source: 'local' as const,
        }
      : null
    : getSupabaseConfig();

  if (!cfg) {
    return { ok: false, message: 'Chưa nhập đủ Project URL và Anon Key.' };
  }
  if (!/^https:\/\/.+\.supabase\.(co|in|red)/i.test(cfg.url) && !/^https?:\/\//i.test(cfg.url)) {
    return { ok: false, message: 'Project URL không hợp lệ (cần bắt đầu bằng https://).' };
  }

  try {
    const testClient = createClient(cfg.url, cfg.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error: stateErr } = await testClient.from('fnb_store_states').select('model_id').limit(1);
    if (stateErr) {
      if (isMissingTableError(stateErr)) {
        return {
          ok: false,
          missingTables: true,
          message: 'Đã kết nối Supabase nhưng chưa tạo bảng! Hãy Copy SQL bên dưới và chạy trong SQL Editor.',
        };
      }
      return { ok: false, message: `Lỗi Supabase: ${stateErr.message}` };
    }

    const { error: qrErr } = await testClient.from('fnb_qr_requests').select('id').limit(1);
    if (qrErr) {
      if (isMissingTableError(qrErr)) {
        return {
          ok: false,
          missingTables: true,
          message: 'Thiếu bảng fnb_qr_requests! Hãy chạy lại đoạn SQL tạo bảng trong SQL Editor.',
        };
      }
      return { ok: false, message: `Lỗi kiểm tra bảng QR: ${qrErr.message}` };
    }

    return { ok: true, message: `Kết nối thành công tới quán "${cfg.workspaceCode}"!` };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Không thể kết nối tới Supabase.',
    };
  }
}

export async function fetchCloudModelState(
  modelId: BusinessModelId,
  workspaceOverride?: string
): Promise<{ state: StoreState | null; updatedAt?: string; error?: string }> {
  const cfg = getSupabaseConfig(workspaceOverride);
  const client = getSupabaseClient(cfg);
  if (!cfg || !client) return { state: null };

  try {
    const { data, error } = await client
      .from('fnb_store_states')
      .select('state_json, updated_at')
      .eq('workspace_code', cfg.workspaceCode)
      .eq('model_id', modelId)
      .maybeSingle();

    if (error) {
      return { state: null, error: error.message };
    }
    if (!data || !data.state_json) {
      return { state: null };
    }
    const candidate = data.state_json as StoreState;
    if (candidate.modelId === modelId && Array.isArray(candidate.ingredients)) {
      return { state: candidate, updatedAt: data.updated_at as string | undefined };
    }
    return { state: null };
  } catch (err) {
    return { state: null, error: err instanceof Error ? err.message : 'Lỗi tải dữ liệu Cloud.' };
  }
}

export async function pushCloudModelState(
  state: StoreState,
  workspaceOverride?: string
): Promise<{ ok: boolean; updatedAt?: string; error?: string }> {
  const cfg = getSupabaseConfig(workspaceOverride);
  const client = getSupabaseClient(cfg);
  if (!cfg || !client) return { ok: false, error: 'Chưa kết nối Supabase.' };

  try {
    const nowIso = new Date().toISOString();
    const { error } = await client.from('fnb_store_states').upsert(
      {
        workspace_code: cfg.workspaceCode,
        model_id: state.modelId,
        state_json: state,
        updated_by: CLIENT_INSTANCE_ID,
        updated_at: nowIso,
      },
      { onConflict: 'workspace_code,model_id' }
    );
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, updatedAt: nowIso };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi đẩy dữ liệu lên Cloud.' };
  }
}

/**
 * Đẩy dữ liệu lên Supabase có chống dội (debounce 350ms) để thao tác bấm bán hàng luôn mượt.
 */
export function schedulePushCloudModelState(
  state: StoreState,
  onResult?: (res: { ok: boolean; updatedAt?: string; error?: string }) => void
): void {
  const cfg = getSupabaseConfig();
  if (!cfg) return;

  const existing = pushTimers.get(state.modelId);
  if (existing) clearTimeout(existing);

  const timer = setTimeout(() => {
    pushTimers.delete(state.modelId);
    void pushCloudModelState(state).then((res) => {
      onResult?.(res);
    });
  }, 350);

  pushTimers.set(state.modelId, timer);
}

export async function fetchCloudQrRequests(
  modelId: BusinessModelId,
  workspaceOverride?: string
): Promise<QrOrderRequest[] | null> {
  const cfg = getSupabaseConfig(workspaceOverride);
  const client = getSupabaseClient(cfg);
  if (!cfg || !client) return null;

  try {
    const { data, error } = await client
      .from('fnb_qr_requests')
      .select('id, payload_json, status, created_at')
      .eq('workspace_code', cfg.workspaceCode)
      .eq('model_id', modelId)
      .order('created_at', { ascending: false })
      .limit(80);

    if (error || !Array.isArray(data)) return null;

    return data.map((row) => {
      const payload = (row.payload_json || {}) as QrOrderRequest;
      return {
        ...payload,
        id: row.id as string,
        status: (row.status as QrOrderRequest['status']) || payload.status || 'pending',
        createdAt: payload.createdAt || (row.created_at as string),
      };
    });
  } catch {
    return null;
  }
}

export async function pushCloudQrRequest(
  req: QrOrderRequest,
  workspaceOverride?: string
): Promise<{ ok: boolean; error?: string }> {
  const cfg = getSupabaseConfig(workspaceOverride);
  const client = getSupabaseClient(cfg);
  if (!cfg || !client) return { ok: false };

  try {
    const nowIso = new Date().toISOString();
    const { error } = await client.from('fnb_qr_requests').upsert(
      {
        id: req.id,
        workspace_code: cfg.workspaceCode,
        model_id: req.modelId,
        table_id: req.tableId,
        table_name: req.tableName,
        payload_json: req,
        status: req.status,
        created_at: req.createdAt || nowIso,
        updated_at: nowIso,
      },
      { onConflict: 'id' }
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi gửi đơn QR lên Cloud.' };
  }
}

export async function updateCloudQrRequestStatus(
  requestId: string,
  status: 'accepted' | 'rejected',
  workspaceOverride?: string
): Promise<{ ok: boolean; error?: string }> {
  const cfg = getSupabaseConfig(workspaceOverride);
  const client = getSupabaseClient(cfg);
  if (!cfg || !client) return { ok: false };

  try {
    const { error } = await client
      .from('fnb_qr_requests')
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', requestId)
      .eq('workspace_code', cfg.workspaceCode);

    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái đơn QR.' };
  }
}

/**
 * Lắng nghe thay đổi thời gian thực (Realtime) từ Supabase cho cả dữ liệu quán lẫn đơn gọi món QR.
 */
export function subscribeCloudRealtime(
  modelId: BusinessModelId,
  callbacks: {
    onStoreState?: (state: StoreState, updatedAt?: string) => void;
    onQrRequestsChanged?: () => void;
  },
  workspaceOverride?: string
): () => void {
  const cfg = getSupabaseConfig(workspaceOverride);
  const client = getSupabaseClient(cfg);
  if (!cfg || !client) return () => {};

  const channelName = `fnb_rt_${cfg.workspaceCode}_${modelId}_${Math.random().toString(36).slice(2, 6)}`;
  const channel: RealtimeChannel = client
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'fnb_store_states',
        filter: `workspace_code=eq.${cfg.workspaceCode}`,
      },
      (payload) => {
        const nextRow = payload.new as
          | { model_id?: string; state_json?: StoreState; updated_by?: string; updated_at?: string }
          | undefined;
        if (!nextRow || nextRow.model_id !== modelId) return;
        if (nextRow.updated_by === CLIENT_INSTANCE_ID) return;
        if (nextRow.state_json && nextRow.state_json.modelId === modelId) {
          callbacks.onStoreState?.(nextRow.state_json, nextRow.updated_at);
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'fnb_qr_requests',
        filter: `workspace_code=eq.${cfg.workspaceCode}`,
      },
      (payload) => {
        const nextRow = payload.new as { model_id?: string } | undefined;
        const oldRow = payload.old as { model_id?: string } | undefined;
        if (nextRow?.model_id && nextRow.model_id !== modelId) return;
        if (!nextRow?.model_id && oldRow?.model_id && oldRow.model_id !== modelId) return;
        callbacks.onQrRequestsChanged?.();
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
