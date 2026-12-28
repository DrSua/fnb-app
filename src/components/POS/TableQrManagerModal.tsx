import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Printer, QrCode, Smartphone, X } from 'lucide-react';
import { BusinessModelId, TableEntity } from '../../types/fnb';
import { buildTableQrUrl, generateQrDataUrl } from '../../utils/qrCode';

interface TableQrManagerModalProps {
  open: boolean;
  storeName: string;
  modelId: BusinessModelId;
  tables: TableEntity[];
  onPreviewCustomer: (tableId: string) => void;
  onClose: () => void;
}

export const TableQrManagerModal: React.FC<TableQrManagerModalProps> = ({
  open,
  storeName,
  modelId,
  tables,
  onPreviewCustomer,
  onClose,
}) => {
  const [baseUrl, setBaseUrl] = useState<string>(() => {
    if (typeof window === 'undefined') return 'http://127.0.0.1:5173';
    const host = window.location.hostname;
    const port = window.location.port || '5173';
    if ((host === 'localhost' || host === '127.0.0.1') && typeof __LAN_IP__ !== 'undefined' && __LAN_IP__) {
      return `${window.location.protocol}//${__LAN_IP__}:${port}`;
    }
    return window.location.origin;
  });
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const stations =
    tables.length > 0
      ? tables
      : [
          {
            id: 'counter',
            name: 'Quầy tự phục vụ',
            zone: 'Tại quầy',
            seats: 0,
            status: 'available' as const,
            cart: [],
          },
        ];

  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.all(
      stations.map(async (st) => {
        const url = buildTableQrUrl(baseUrl, modelId, st.id);
        const dataUrl = await generateQrDataUrl(url, 200);
        return [st.id, dataUrl] as const;
      })
    ).then((entries) => {
      if (!active) return;
      setQrMap(Object.fromEntries(entries));
    });
    return () => {
      active = false;
    };
  }, [open, baseUrl, modelId, tables.length]);

  if (!open) return null;

  const handleCopy = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Bỏ qua nếu trình duyệt chặn clipboard
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-[#F7F5F0] w-full max-w-5xl rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#1E1B18] text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D95D39] flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg leading-tight">Mã QR gọi món tại bàn (Miễn phí 0đ)</h2>
              <p className="text-[12px] text-[#C8C0B4]">
                Khách quét mã đặt món ngay trên điện thoại — đơn bay thẳng về quầy thu ngân để duyệt.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white text-[12.5px] font-bold"
            >
              <Printer className="w-4 h-4" /> In tất cả QR
            </button>
            <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Cấu hình URL */}
        <div className="px-6 py-3 bg-white border-b border-[#E5E0D7] flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
          <label className="text-[12px] font-bold text-[#1E1B18] whitespace-nowrap">
            Địa chỉ Web (Base URL):
          </label>
          <input
            type="text"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            className="flex-1 px-3 py-1.5 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] text-[12.5px] font-mono-num"
          />
          <span className="text-[11px] text-[#665E55]">
            Mẹo: Để điện thoại thật quét trong cùng Wi-Fi, đổi thành IP máy tính (VD: <code>http://192.168.1.10:5173</code>).
          </span>
        </div>

        {/* Lưới thẻ QR */}
        <div
          id="qr-cards-print"
          className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {stations.map((st) => {
            const url = buildTableQrUrl(baseUrl, modelId, st.id);
            const imgSrc = qrMap[st.id];
            return (
              <div
                key={st.id}
                className="bg-white rounded-2xl border border-[#E5E0D7] p-4 flex flex-col items-center text-center shadow-sm break-inside-avoid"
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#D95D39]">
                  {storeName}
                </div>
                <div className="font-extrabold text-[17px] text-[#1E1B18] mt-0.5">{st.name}</div>
                <div className="text-[11px] text-[#8C8276] mb-3">{st.zone}</div>

                <div className="w-40 h-40 rounded-xl bg-white border border-[#E5E0D7] p-2 flex items-center justify-center">
                  {imgSrc ? (
                    <img src={imgSrc} alt={`QR ${st.name}`} className="w-full h-full object-contain" />
                  ) : (
                    <QrCode className="w-10 h-10 text-[#C8C0B4] animate-pulse" />
                  )}
                </div>

                <div className="text-[11px] font-semibold text-[#1F7A5A] mt-2">
                  Quét camera điện thoại để gọi món
                </div>

                <div className="w-full mt-3 pt-3 border-t border-[#F2EFE9] space-y-1.5 print:hidden">
                  <button
                    type="button"
                    onClick={() => onPreviewCustomer(st.id)}
                    className="w-full py-1.5 px-2.5 rounded-xl bg-[#1E1B18] hover:bg-[#D95D39] text-white text-[11.5px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Smartphone className="w-3.5 h-3.5" /> Xem thử ngay
                  </button>
                  <div className="flex gap-1.5">
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 py-1.5 px-2 rounded-lg bg-[#F7F5F0] hover:bg-[#EFECE6] text-[#1E1B18] text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" /> Tab mới
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopy(st.id, url)}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-[#F7F5F0] hover:bg-[#EFECE6] text-[#1E1B18] text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                    >
                      {copiedId === st.id ? (
                        <>
                          <Check className="w-3 h-3 text-[#1F7A5A]" /> Đã copy
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copy link
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
