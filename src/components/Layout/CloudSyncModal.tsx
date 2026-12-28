import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Copy,
  Download,
  Loader2,
  LogOut,
  Upload,
  X,
} from 'lucide-react';
import {
  clearSupabaseLocalConfig,
  CloudConnectionStatus,
  getSupabaseConfig,
  normalizeWorkspaceCode,
  saveSupabaseLocalConfig,
  SUPABASE_SCHEMA_SQL,
  testSupabaseConnection,
} from '../../storage/supabaseSync';

interface CloudSyncModalProps {
  open: boolean;
  status: CloudConnectionStatus;
  lastSyncedAt?: string;
  onConfigChanged: () => void;
  onPullFromCloud: () => Promise<void>;
  onPushToCloud: () => Promise<void>;
  onClose: () => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  open,
  status,
  lastSyncedAt,
  onConfigChanged,
  onPullFromCloud,
  onPushToCloud,
  onClose,
}) => {
  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [workspaceCode, setWorkspaceCode] = useState('quan-mac-dinh');
  const [configSource, setConfigSource] = useState<'env' | 'local' | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [guideOpen, setGuideOpen] = useState(true);
  const [sqlCopied, setSqlCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const cfg = getSupabaseConfig();
    if (cfg) {
      setUrl(cfg.url);
      setAnonKey(cfg.anonKey);
      setWorkspaceCode(cfg.workspaceCode);
      setConfigSource(cfg.source);
      setGuideOpen(false);
    } else {
      setUrl('');
      setAnonKey('');
      setWorkspaceCode('quan-mac-dinh');
      setConfigSource(null);
      setGuideOpen(true);
    }
    setFeedback(null);
  }, [open]);

  if (!open) return null;

  const isConnected = Boolean(getSupabaseConfig());

  const handleTestAndConnect = async () => {
    setBusy(true);
    setFeedback(null);
    const normalizedWs = normalizeWorkspaceCode(workspaceCode);
    setWorkspaceCode(normalizedWs);

    const res = await testSupabaseConnection({
      url,
      anonKey,
      workspaceCode: normalizedWs,
    });
    if (!res.ok) {
      setFeedback({ ok: false, text: res.message });
      if (res.missingTables) setGuideOpen(true);
      setBusy(false);
      return;
    }

    saveSupabaseLocalConfig(url, anonKey, normalizedWs);
    setConfigSource('local');
    setFeedback({ ok: true, text: res.message });
    onConfigChanged();
    setBusy(false);
  };

  const handlePull = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await onPullFromCloud();
      setFeedback({ ok: true, text: 'Đã kéo dữ liệu mới nhất từ Supabase về máy này.' });
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Không kéo được dữ liệu từ Cloud.',
      });
    }
    setBusy(false);
  };

  const handlePush = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await onPushToCloud();
      setFeedback({ ok: true, text: 'Đã đẩy dữ liệu hiện tại lên Supabase thành công.' });
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Không đẩy được dữ liệu lên Cloud.',
      });
    }
    setBusy(false);
  };

  const handleDisconnect = () => {
    clearSupabaseLocalConfig();
    setConfigSource(null);
    setUrl('');
    setAnonKey('');
    setFeedback({
      ok: true,
      text: 'Đã ngắt kết nối khỏi máy này. Dữ liệu vẫn lưu an toàn trong trình duyệt (offline).',
    });
    onConfigChanged();
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setSqlCopied(true);
      setTimeout(() => setSqlCopied(false), 2000);
    } catch {
      setFeedback({ ok: false, text: 'Trình duyệt chặn copy tự động. Anh mở file supabase/schema.sql để chép tay nhé.' });
    }
  };

  const statusMeta =
    status === 'synced'
      ? { label: 'Đã đồng bộ Cloud', cls: 'bg-[#E6F4EE] text-[#1F7A5A] border-[#1F7A5A]/30' }
      : status === 'syncing' || status === 'connecting'
      ? { label: 'Đang đồng bộ...', cls: 'bg-[#FEF4DF] text-[#9A6008] border-[#D98A16]/30' }
      : status === 'error'
      ? { label: 'Lỗi kết nối Cloud', cls: 'bg-[#FDEAEA] text-[#C93B3B] border-[#C93B3B]/30' }
      : { label: 'Đang chạy Offline', cls: 'bg-[#EFECE6] text-[#665E55] border-[#D9D2C5]' };

  return (
    <div className="fixed inset-0 z-[75] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-[#1E1B18] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#1F7A5A] flex items-center justify-center">
              {isConnected ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-black text-[15.5px] leading-tight">Đồng bộ Cloud Supabase (0đ)</h3>
              <p className="text-[11px] text-[#C8C0B4]">
                Dùng chung dữ liệu thời gian thực &amp; nhận đơn QR từ 4G/5G
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Trạng thái */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[12px] font-bold ${statusMeta.cls}`}>
              {(status === 'syncing' || status === 'connecting') && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {status === 'synced' && <CheckCircle2 className="w-3.5 h-3.5" />}
              {status === 'error' && <AlertCircle className="w-3.5 h-3.5" />}
              {statusMeta.label}
            </span>
            {lastSyncedAt && (
              <span className="text-[11px] text-[#8C8276] tabular-nums">
                Cập nhật: {new Date(lastSyncedAt).toLocaleTimeString('vi-VN')}
              </span>
            )}
          </div>

          {configSource === 'env' && (
            <div className="rounded-xl bg-[#E6F4EE] border border-[#1F7A5A]/25 px-3 py-2 text-[11.5px] text-[#1F7A5A]">
              Đang dùng cấu hình Supabase mặc định gắn sẵn từ bản xuất bản GitHub Pages.
            </div>
          )}

          {/* Biểu mẫu kết nối */}
          <div className="space-y-3 bg-[#F7F5F0] rounded-2xl border border-[#E5E0D7] p-3.5">
            <div>
              <label className="block text-[11.5px] font-bold text-[#1E1B18] mb-1">
                Mã quán (Workspace Code)
              </label>
              <input
                type="text"
                value={workspaceCode}
                onChange={(e) => setWorkspaceCode(e.target.value)}
                placeholder="vd: quan-vien-chien-69k"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5E0D7] text-[13px] font-mono-num"
              />
              <p className="text-[10.5px] text-[#8C8276] mt-1">
                Các máy nhập chung mã quán sẽ thấy cùng thực đơn, kho, đơn hàng và đơn QR.
              </p>
            </div>

            <div>
              <label className="block text-[11.5px] font-bold text-[#1E1B18] mb-1">
                Supabase Project URL
              </label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://xxxxxxxxxxxx.supabase.co"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5E0D7] text-[12.5px] font-mono-num"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-bold text-[#1E1B18] mb-1">
                Supabase Anon / Publishable Key (được che ẩn)
              </label>
              <input
                type="password"
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIs..."
                autoComplete="off"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5E0D7] text-[12.5px] font-mono-num"
              />
              <p className="text-[10.5px] text-[#8C8276] mt-1">
                Chỉ dán <strong>anon / publishable key</strong> (KHÔNG dùng <code>service_role</code> key bí mật).
              </p>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleTestAndConnect()}
              className="w-full py-2.5 rounded-xl bg-[#1F7A5A] hover:bg-[#176147] disabled:opacity-60 text-white text-[13px] font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Cloud className="w-4 h-4" />}
              Kiểm tra &amp; Kết nối Cloud
            </button>

            {isConnected && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handlePull()}
                  className="py-2 px-2 rounded-xl bg-white border border-[#E5E0D7] hover:border-[#1E1B18] text-[11.5px] font-bold inline-flex items-center justify-center gap-1"
                >
                  <Download className="w-3.5 h-3.5 text-[#1F7A5A]" /> Kéo về
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handlePush()}
                  className="py-2 px-2 rounded-xl bg-white border border-[#E5E0D7] hover:border-[#1E1B18] text-[11.5px] font-bold inline-flex items-center justify-center gap-1"
                >
                  <Upload className="w-3.5 h-3.5 text-[#D95D39]" /> Đẩy lên
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDisconnect}
                  className="py-2 px-2 rounded-xl bg-[#FDEAEA] text-[#C93B3B] text-[11.5px] font-bold inline-flex items-center justify-center gap-1"
                >
                  <LogOut className="w-3.5 h-3.5" /> Ngắt
                </button>
              </div>
            )}
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-[12px] font-semibold flex items-start gap-2 ${
                feedback.ok
                  ? 'bg-[#E6F4EE] text-[#1F7A5A] border border-[#1F7A5A]/25'
                  : 'bg-[#FDEAEA] text-[#C93B3B] border border-[#C93B3B]/25'
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Hướng dẫn tạo Supabase 0đ (có thể thu gọn) */}
          <div className="rounded-2xl border border-[#E5E0D7] overflow-hidden">
            <button
              type="button"
              onClick={() => setGuideOpen((v) => !v)}
              className="w-full px-4 py-2.5 bg-[#FAF8F5] flex items-center justify-between text-[12.5px] font-bold text-[#1E1B18]"
            >
              <span>Hướng dẫn tạo Supabase miễn phí (3 bước • 2 phút)</span>
              {guideOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {guideOpen && (
              <div className="p-3.5 space-y-2.5 text-[12px] text-[#4A433C] bg-white">
                <ol className="list-decimal pl-5 space-y-1.5">
                  <li>
                    Vào <strong>supabase.com</strong> → tạo project miễn phí (chọn vùng <strong>Singapore</strong> cho nhanh).
                  </li>
                  <li>
                    Vào mục <strong>SQL Editor → New Query</strong>, bấm nút bên dưới để sao chép SQL, dán vào rồi bấm <strong>Run</strong>.
                  </li>
                  <li>
                    Vào <strong>Project Settings → API</strong>, chép <strong>Project URL</strong> và <strong>anon key</strong> dán vào ô phía trên → bấm <strong>Kiểm tra &amp; Kết nối Cloud</strong>.
                  </li>
                </ol>

                <button
                  type="button"
                  onClick={() => void handleCopySql()}
                  className="w-full py-2 rounded-xl bg-[#1E1B18] hover:bg-[#D95D39] text-white text-[12px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  {sqlCopied ? <Check className="w-3.5 h-3.5 text-[#6EE7B7]" /> : <Copy className="w-3.5 h-3.5" />}
                  {sqlCopied ? 'Đã copy SQL — dán vào SQL Editor!' : 'Copy SQL tạo bảng (supabase/schema.sql)'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
