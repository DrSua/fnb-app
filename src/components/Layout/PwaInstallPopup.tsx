import React, { useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Maximize2,
  MoreVertical,
  Share,
  WifiOff,
  X,
} from 'lucide-react';
import { PwaPlatform } from '../../pwa/installPrompt';

interface PwaInstallPopupProps {
  open: boolean;
  manualMode: boolean;
  platform: PwaPlatform;
  canNativeInstall: boolean;
  onInstallNative: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  onDismiss: () => void;
  onInstalledToast: (msg: string) => void;
}

export const PwaInstallPopup: React.FC<PwaInstallPopupProps> = ({
  open,
  manualMode,
  platform,
  canNativeInstall,
  onInstallNative,
  onDismiss,
  onInstalledToast,
}) => {
  const [copied, setCopied] = useState(false);
  const [installing, setInstalling] = useState(false);

  if (!open || platform === 'standalone') return null;

  const currentUrl = typeof window !== 'undefined' ? window.location.href : 'https://drsua.github.io/fnb-app/';

  const handleNativeClick = async () => {
    setInstalling(true);
    const outcome = await onInstallNative();
    setInstalling(false);
    if (outcome === 'accepted') {
      onInstalledToast('Đang cài đặt FnB App lên màn hình chính...');
      onDismiss();
    } else if (outcome === 'dismissed') {
      onDismiss();
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Bỏ qua nếu clipboard bị chặn trong WebView
    }
  };

  const card = (
    <div
      role="dialog"
      aria-label="Cài đặt FnB App"
      className="w-full max-w-[420px] bg-white rounded-3xl border border-[#E5E0D7] shadow-[0_18px_48px_rgba(30,27,24,0.28)] overflow-hidden"
    >
      {/* Thanh tiêu đề giống app-store bottom sheet trên Chrome */}
      <div className="px-4 pt-4 pb-3 flex items-start gap-3">
        <img
          src="./icon-192.png"
          alt="FnB App"
          className="w-12 h-12 rounded-2xl shadow-md shadow-[#D4AF37]/25 shrink-0 ring-1 ring-[#D4AF37]/50 object-cover"
        />
        <div className="flex-1 min-w-0">
          <div className="font-extrabold text-[15.5px] text-[#1E1B18] leading-tight">
            Cài đặt <span className="text-[#9E7318]">FnB</span> App
          </div>
          <div className="text-[11.5px] text-[#665E55] mt-0.5">
            App quản lý bán hàng • Mở toàn màn hình
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng"
          className="p-1.5 rounded-full bg-[#F7F5F0] hover:bg-[#EFECE6] text-[#665E55] shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 3 lợi ích ngắn gọn */}
      <div className="px-4 pb-3 flex flex-wrap gap-1.5">
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F0] text-[#4A433C] text-[10.5px] font-semibold">
          <Maximize2 className="w-3 h-3 text-[#D95D39]" /> Toàn màn hình
        </span>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F0] text-[#4A433C] text-[10.5px] font-semibold">
          <WifiOff className="w-3 h-3 text-[#1F7A5A]" /> Chạy khi mất mạng
        </span>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5F0] text-[#4A433C] text-[10.5px] font-semibold">
          <Cloud className="w-3 h-3 text-[#1F7A5A]" /> Đồng bộ Cloud
        </span>
      </div>

      {/* Nội dung thay đổi thông minh theo nền tảng */}
      <div className="px-4 pb-4 space-y-2.5">
        {canNativeInstall ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={installing}
              onClick={() => void handleNativeClick()}
              className="flex-1 py-2.5 px-4 rounded-2xl bg-[#14110E] hover:bg-[#2A2319] disabled:opacity-70 text-[#F3CF6B] border border-[#D4AF37]/40 text-[13.5px] font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Download className="w-4 h-4" />
              {installing ? 'Đang mở cài đặt...' : 'Cài đặt App ngay'}
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="py-2.5 px-3.5 rounded-2xl bg-[#F7F5F0] hover:bg-[#EFECE6] text-[#665E55] text-[12.5px] font-bold"
            >
              Để sau
            </button>
          </div>
        ) : platform === 'in_app_browser' ? (
          <div className="space-y-2.5">
            <div className="rounded-2xl bg-[#FEF4DF] border border-[#D98A16]/35 px-3.5 py-2.5 text-[12px] text-[#7D4D06] space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                Trình duyệt Zalo / Facebook chặn cài App
              </div>
              <p>
                Anh bấm nút <strong>⋮</strong> hoặc <strong>⋯</strong> ở góc trên → chọn{' '}
                <strong>“Mở bằng Chrome / Safari”</strong> để hiện popup cài App thật.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="flex-1 py-2.5 px-4 rounded-2xl bg-[#1E1B18] hover:bg-[#D95D39] text-white text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                {copied ? <Check className="w-4 h-4 text-[#6EE7B7]" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Đã copy link mở Chrome!' : 'Copy link mở Chrome'}
              </button>
              <button
                type="button"
                onClick={onDismiss}
                className="py-2.5 px-3.5 rounded-2xl bg-[#F7F5F0] text-[#665E55] text-[12.5px] font-bold"
              >
                Để sau
              </button>
            </div>
          </div>
        ) : platform === 'ios_safari' ? (
          <div className="space-y-2.5">
            <ol className="rounded-2xl bg-[#F7F5F0] border border-[#E5E0D7] px-3.5 py-2.5 space-y-1.5 text-[12px] text-[#1E1B18]">
              <li className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#D95D39] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Bấm nút <strong>Chia sẻ</strong>{' '}
                  <Share className="w-3.5 h-3.5 inline-block -mt-0.5 text-[#2563EB]" /> ở thanh dưới Safari.
                </span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#D95D39] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  Chọn <strong>“Thêm vào MH chính”</strong> → bấm <strong>Thêm</strong>.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={onDismiss}
              className="w-full py-2.5 rounded-2xl bg-[#1E1B18] text-white text-[12.5px] font-bold"
            >
              Đã hiểu
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="rounded-2xl bg-[#F7F5F0] border border-[#E5E0D7] px-3.5 py-2.5 text-[12px] text-[#4A433C] space-y-1">
              {platform === 'android_chrome' ? (
                <>
                  <div className="font-bold text-[#1E1B18] flex items-center gap-1">
                    Cài qua menu Chrome <MoreVertical className="w-3.5 h-3.5 inline" />
                  </div>
                  <p>
                    Bấm <strong>⋮</strong> (góc trên phải) → chọn <strong>“Cài đặt ứng dụng”</strong>{' '}
                    hoặc <strong>“Thêm vào màn hình chính”</strong>.
                  </p>
                </>
              ) : (
                <>
                  <div className="font-bold text-[#1E1B18]">Cài App trên Chrome / Edge máy tính</div>
                  <p>
                    Bấm biểu tượng <strong>cài đặt ứng dụng</strong> (hình màn hình có mũi tên ↓) ở cuối thanh địa chỉ, hoặc menu <strong>⋮ → Lưu và chia sẻ → Cài đặt FnB App</strong>.
                  </p>
                </>
              )}
              <p className="text-[11px] text-[#8C8276]">
                Nếu trước đó anh đã cài rồi, có thể mở thẳng từ biểu tượng <strong>FnB App</strong> trên màn hình chính.
              </p>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              className="w-full py-2.5 rounded-2xl bg-[#1E1B18] text-white text-[12.5px] font-bold"
            >
              Đã hiểu
            </button>
          </div>
        )}
      </div>
    </div>
  );

  if (manualMode) {
    return (
      <div
        className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-3 sm:p-4 pb-safe"
        onClick={(e) => {
          if (e.target === e.currentTarget) onDismiss();
        }}
      >
        {card}
      </div>
    );
  }

  return (
    <div className="fixed bottom-20 md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-[65] flex justify-center sm:justify-end pointer-events-none">
      <div className="pointer-events-auto w-full max-w-[420px]">{card}</div>
    </div>
  );
};
