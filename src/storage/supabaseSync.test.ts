import { describe, expect, it, vi } from 'vitest';
import {
  clearSupabaseLocalConfig,
  fetchCloudQrRequests,
  getSupabaseClient,
  getSupabaseConfig,
  normalizeWorkspaceCode,
  pushCloudQrRequest,
} from './supabaseSync';

describe('Supabase Cloud Sync helpers', () => {
  it('chuẩn hóa mã quán (workspace code) tiếng Việt có dấu thành slug an toàn', () => {
    expect(normalizeWorkspaceCode('Quán Viên Chiên Minh 2026!')).toBe('quan-vien-chien-minh-2026');
    expect(normalizeWorkspaceCode('  ĐỒ ĂN VẶT --- 69K  ')).toBe('do-an-vat-69k');
    expect(normalizeWorkspaceCode('   ')).toBe('quan-mac-dinh');
    expect(normalizeWorkspaceCode(undefined)).toBe('quan-mac-dinh');
  });

  it('hoạt động an toàn offline khi chưa cấu hình Supabase', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    try {
      clearSupabaseLocalConfig();
      expect(getSupabaseConfig()).toBeNull();
      expect(getSupabaseClient()).toBeNull();
      expect(await fetchCloudQrRequests('buffet')).toBeNull();

      const pushRes = await pushCloudQrRequest({
        id: 'qr_test',
        createdAt: new Date().toISOString(),
        modelId: 'buffet',
        tableId: 't1',
        tableName: 'Bàn 1',
        items: [],
        status: 'pending',
      });
      expect(pushRes.ok).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
