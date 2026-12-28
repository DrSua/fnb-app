import React from 'react';
import { ArrowUpCircle, BellRing, Check, X, XCircle } from 'lucide-react';
import { BuffetTierConfig, QrOrderRequest } from '../../types/fnb';
import { formatTime, formatVnd } from '../../utils/format';

interface QrRequestsModalProps {
  open: boolean;
  requests: QrOrderRequest[];
  buffetTiers?: BuffetTierConfig[];
  onAccept: (request: QrOrderRequest) => void;
  onReject: (requestId: string) => void;
  onClose: () => void;
}

export const QrRequestsModal: React.FC<QrRequestsModalProps> = ({
  open,
  requests,
  buffetTiers,
  onAccept,
  onReject,
  onClose,
}) => {
  if (!open) return null;

  const pending = requests.filter((r) => r.status === 'pending');
  const resolved = requests.filter((r) => r.status !== 'pending').slice(0, 10);

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden max-h-[88vh] flex flex-col">
        <div className="px-6 py-4 bg-[#1E1B18] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <BellRing className="w-5 h-5 text-[#FF8A65]" />
            <div>
              <h3 className="font-bold text-lg">Đơn gọi món từ QR ({pending.length} chờ duyệt)</h3>
              <p className="text-[11.5px] text-[#C8C0B4]">
                Duyệt 1 chạm để thêm món trực tiếp vào bàn &amp; chuyển bếp
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {pending.length === 0 ? (
            <div className="py-10 text-center text-[#8C8276] text-[13px]">
              Hiện không có đơn QR nào chờ duyệt.
            </div>
          ) : (
            <div className="space-y-3">
              {pending.map((req) => {
                const reqTotal = req.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
                const tierObj = req.requestUpgradeTier
                  ? buffetTiers?.find((t) => t.id === req.requestUpgradeTier)
                  : undefined;

                return (
                  <div
                    key={req.id}
                    className="rounded-2xl border-2 border-[#D95D39]/40 bg-[#FDEEE9]/40 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-extrabold text-[15px] text-[#1E1B18]">{req.tableName}</span>
                        <span className="ml-2 text-[11.5px] text-[#665E55]">
                          {formatTime(req.createdAt)}
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#D95D39] text-white text-[10.5px] font-bold">
                        Chờ duyệt
                      </span>
                    </div>

                    {tierObj && (
                      <div className="px-3 py-2 rounded-xl bg-[#FEF4DF] border border-[#D98A16]/40 text-[#9A6008] text-[12px] font-bold flex items-center gap-1.5">
                        <ArrowUpCircle className="w-4 h-4 shrink-0" />
                        Khách yêu cầu nâng hạng bàn lên: {tierObj.name}
                      </div>
                    )}

                    <div className="space-y-1 text-[13px]">
                      {req.items.map((item) => (
                        <div key={item.lineId} className="flex justify-between gap-2">
                          <span className="font-semibold text-[#1E1B18]">
                            {item.quantity}× {item.name}
                            {item.sizeLabel ? ` (${item.sizeLabel})` : ''}
                          </span>
                          <span className="tabular-nums text-[#665E55]">
                            {item.unitPrice === 0 ? '0đ (vé)' : formatVnd(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {req.note && (
                      <div className="text-[12px] text-[#665E55] bg-white rounded-lg px-3 py-1.5 border border-[#E5E0D7]">
                        Ghi chú: <strong>{req.note}</strong>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-[#E5E0D7]">
                      <span className="font-bold text-[13px] text-[#1E1B18] tabular-nums">
                        Phát sinh: {formatVnd(reqTotal)}
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onReject(req.id)}
                          className="px-3 py-1.5 rounded-xl bg-[#FDEAEA] hover:bg-[#fbd5d5] text-[#C93B3B] text-[12px] font-bold inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Từ chối
                        </button>
                        <button
                          type="button"
                          onClick={() => onAccept(req)}
                          className="px-3.5 py-1.5 rounded-xl bg-[#1F7A5A] hover:bg-[#176147] text-white text-[12px] font-bold inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Duyệt &amp; Thêm vào bàn
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {resolved.length > 0 && (
            <div className="pt-3 border-t border-[#EFECE6] space-y-2">
              <div className="text-[11.5px] font-bold uppercase text-[#8C8276]">Đã xử lý gần đây</div>
              {resolved.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between text-[12px] px-3 py-2 rounded-xl bg-[#F7F5F0]"
                >
                  <span>
                    <strong>{req.tableName}</strong> • {formatTime(req.createdAt)} •{' '}
                    {req.items.reduce((s, i) => s + i.quantity, 0)} món
                  </span>
                  <span
                    className={`font-bold ${
                      req.status === 'accepted' ? 'text-[#1F7A5A]' : 'text-[#C93B3B]'
                    }`}
                  >
                    {req.status === 'accepted' ? 'Đã duyệt' : 'Từ chối'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
