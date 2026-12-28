import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, QrCode, Wifi, X } from 'lucide-react';
import { generateQrDataUrl, getAppBaseUrl } from '../../utils/qrCode';

interface MobileConnectModalProps {
  open: boolean;
  canNativeInstall?: boolean;
  onTriggerInstall?: () => void;
  onClose: () => void;
}

export const MobileConnectModal: React.FC<MobileConnectModalProps> = ({
  open,
  canNativeInstall = false,
  onTriggerInstall,
  onClose,
}) => {
  const [url, setUrl] = useState<string>(getAppBaseUrl);
  const [qrImg, setQrImg] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setUrl(getAppBaseUrl());
  }, [open]);

  useEffect(() => {
    if (!open || !url.trim()) return;
    let active = true;
    generateQrDataUrl(url.trim(), 260)
      .then((src) => {
        if (active) setQrImg(src);
      })
      .catch(() => {
        if (active) setQrImg('');
      });
    return () => {
      active = false;
    };
  }, [open, url]);

  if (!open) return null;

  const isLocalhostUrl = url.includes('127.0.0.1') || url.includes('localhost');
  const isHttpsUrl = url.trim().toLowerCase().startsWith('https://');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Bỏ qua nếu clipboard bị chặn
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 bg-[#1E1B18] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <img
              src="./icon-192.png"
              alt="FnB App"
              className="w-9 h-9 rounded-xl ring-1 ring-[#D4AF37]/45 shadow-sm shrink-0 object-cover"
            />
            <div>
              <h3 className="font-black text-[16px] leading-tight">Mở <span className="text-[#F3CF6B]">FnB</span> App trên điện thoại</h3>
              <p className="text-[11px] text-[#C8C0B4]">Quét mã QR để test &amp; cài thành App thật (PWA)</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="flex flex-col items-center bg-[#F7F5F0] rounded-2xl border border-[#E5E0D7] p-4">
            <div className="w-48 h-48 rounded-xl bg-white border border-[#E5E0D7] p-2.5 flex items-center justify-center shadow-sm">
              {qrImg ? (
                <img src={qrImg} alt="QR mở app trên điện thoại" className="w-full h-full object-contain" />
              ) : (
                <QrCode className="w-12 h-12 text-[#C8C0B4]" />
              )}
            </div>
            <div className="mt-3 w-full flex gap-2">
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-[#E5E0D7] text-[12.5px] font-mono-num"
              />
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="px-3 py-1.5 rounded-xl bg-[#1E1B18] text-white text-[12px] font-bold inline-flex items-center gap-1 shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#6EE7B7]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Đã copy' : 'Copy'}
              </button>
            </div>
            {isLocalhostUrl && (
              <div className="mt-2.5 text-[11.5px] text-[#9A6008] bg-[#FEF4DF] border border-[#D98A16]/30 rounded-xl px-3 py-2 w-full">
                Đang hiện địa chỉ nội bộ máy tính (`127.0.0.1`). Hãy gõ lệnh <code className="font-bold">ipconfig</code> trong PowerShell để lấy địa chỉ IPv4 Wi-Fi rồi sửa ô trên (VD: <code>http://192.168.1.15:5173</code>).
              </div>
            )}
          </div>

          {canNativeInstall && onTriggerInstall && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onTriggerInstall();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white text-[13px] font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Download className="w-4 h-4" /> Cài App ngay trên máy này
            </button>
          )}

          <div className="space-y-2.5 text-[12.5px]">
            <div className="font-bold text-[#1E1B18] flex items-center gap-1.5">
              <Wifi className="w-4 h-4 text-[#1F7A5A]" />
              {isHttpsUrl ? 'Mở bằng 4G/5G hoặc Wi-Fi (HTTPS)' : 'Cách mở trên điện thoại thật (3 bước)'}
            </div>
            <ol className="space-y-1.5 list-decimal pl-5 text-[#4A433C]">
              <li>
                {isHttpsUrl ? (
                  <>
                    App đã chạy qua <strong>HTTPS</strong>: điện thoại nào cũng mở được bằng <strong>4G/5G hoặc Wi-Fi</strong>, bật camera quét mã trực tiếp!
                  </>
                ) : (
                  <>
                    Kết nối điện thoại và máy tính vào <strong>cùng 1 mạng Wi-Fi</strong>.
                  </>
                )}
              </li>
              <li>
                Mở <strong>Camera</strong> trên điện thoại quét mã QR phía trên để vào app.
              </li>
              <li>
                Để chạy toàn màn hình như App thật:
                <ul className="list-disc pl-4 mt-1 text-[11.5px] text-[#665E55] space-y-0.5">
                  <li><strong>iPhone (Safari):</strong> Nút Chia sẻ → <em>Thêm vào MH chính</em>.</li>
                  <li><strong>Android (Chrome):</strong> Menu ⋮ → <em>Thêm vào màn hình chính / Cài đặt ứng dụng</em>.</li>
                </ul>
              </li>
            </ol>
          </div>

          {!isHttpsUrl && (
            <div className="rounded-xl bg-[#EFECE6] px-3.5 py-2.5 text-[11.5px] text-[#4A433C] space-y-1">
              <div>
                <strong>Lưu ý 1:</strong> Nếu điện thoại báo lỗi không kết nối được qua Wi-Fi, anh nên dùng bản <strong>HTTPS GitHub Pages</strong> để chạy mọi lúc mọi nơi.
              </div>
              <div>
                <strong>Lưu ý 2:</strong> Trình duyệt điện thoại chỉ bật Camera quét mã trực tiếp qua <code>HTTPS</code> hoặc <code>localhost</code>.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
