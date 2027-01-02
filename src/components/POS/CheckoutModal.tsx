import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, CreditCard, QrCode, X } from 'lucide-react';
import { DeliveryChannel, PaymentMethod, StoreSettings } from '../../types/fnb';
import { OrderFinancials } from '../../engine/calculations';
import { formatVnd } from '../../utils/format';
import { buildVietQrUrl } from '../../utils/vietqr';
import { MoneyInput } from '../common/MoneyInput';

interface CheckoutModalProps {
  open: boolean;
  financials: OrderFinancials;
  channel: DeliveryChannel;
  tableName?: string;
  settings: StoreSettings;
  previewOrderCode: string;
  onConfirm: (payload: {
    paymentMethod: PaymentMethod;
    cashReceived?: number;
    changeAmount?: number;
    externalOrderCode?: string;
    note?: string;
  }) => void;
  onClose: () => void;
}

const QUICK_AMOUNTS = [50000, 100000, 200000, 500000, 1000000];

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  open,
  financials,
  channel,
  tableName,
  settings,
  previewOrderCode,
  onConfirm,
  onClose,
}) => {
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [cashInput, setCashInput] = useState<number>(financials.finalTotal);
  const [externalOrderCode, setExternalOrderCode] = useState('');
  const [note, setNote] = useState('');
  const [qrFailed, setQrFailed] = useState(false);

  React.useEffect(() => {
    if (open) {
      setMethod(channel.orderType === 'delivery' ? 'card_ewallet' : 'cash');
      setCashInput(financials.finalTotal);
      setExternalOrderCode('');
      setNote('');
      setQrFailed(false);
    }
  }, [open, financials.finalTotal, channel.orderType]);

  const qrUrl = useMemo(() => {
    return buildVietQrUrl(settings, financials.finalTotal, `TT ${previewOrderCode}`, 'qr_only');
  }, [settings, financials.finalTotal, previewOrderCode]);

  if (!open) return null;

  const changeAmount = Math.max(0, cashInput - financials.finalTotal);
  const cashInsufficient = method === 'cash' && cashInput < financials.finalTotal;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-1.5 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[94vh] flex flex-col">
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#1E1B18] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="font-black text-[16px] sm:text-lg">Thanh toán đơn {previewOrderCode}</h3>
            <p className="text-[12px] text-[#C8C0B4]">
              {tableName ? `${tableName} • ` : ''}
              {channel.name}
              {channel.commissionPercent > 0 ? ` (Phí sàn ${channel.commissionPercent}%)` : ''}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto flex-1">
          {/* Số tiền cần thu */}
          <div className="rounded-2xl bg-[#FDEEE9] border border-[#D95D39]/25 p-4 flex items-center justify-between">
            <div>
              <div className="text-[12px] font-semibold text-[#BF4A27]">Khách cần thanh toán</div>
              {financials.discountAmount > 0 && (
                <div className="text-[11px] text-[#665E55] mt-0.5">
                  Tạm tính {formatVnd(financials.subtotal)} − Giảm {formatVnd(financials.discountAmount)}
                </div>
              )}
            </div>
            <div className="text-3xl font-black text-[#D95D39] tabular-nums">
              {formatVnd(financials.finalTotal)}
            </div>
          </div>

          {/* Mã đơn sàn & Tiền thực nhận khi bán qua ShopeeFood / GrabFood */}
          {channel.orderType === 'delivery' && (
            <div className="rounded-2xl border border-[#D4AF37]/45 bg-[#FCF5DE]/70 p-3 space-y-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-[#665E55]">Phí sàn {channel.name} ({financials.commissionPercent}%)</span>
                <span className="font-semibold text-[#C93B3B] tabular-nums">
                  −{formatVnd(financials.commissionAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[13px] pt-1 border-t border-[#D4AF37]/30">
                <span className="font-semibold text-[#1E1B18]">Thực nhận về ví ngân hàng</span>
                <span className="font-semibold text-[#1F7A5A] tabular-nums">
                  {formatVnd(Math.max(0, financials.finalTotal - financials.commissionAmount))}
                </span>
              </div>
              <input
                type="text"
                value={externalOrderCode}
                onChange={(e) => setExternalOrderCode(e.target.value)}
                placeholder={`Mã đơn ${channel.name} (VD: GF-4821, SPF-9012)...`}
                className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-white text-[12.5px] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
              />
            </div>
          )}

          {/* Chọn phương thức thanh toán */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'cash' as PaymentMethod, label: 'Tiền mặt', icon: Banknote },
              { id: 'vietqr' as PaymentMethod, label: 'VietQR 0đ', icon: QrCode },
              { id: 'card_ewallet' as PaymentMethod, label: 'Thẻ / Ví / App', icon: CreditCard },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = method === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMethod(opt.id)}
                  className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border text-[12.5px] font-bold transition-all ${
                    active
                      ? 'border-[#D95D39] bg-[#FDEEE9] text-[#D95D39]'
                      : 'border-[#E5E0D7] bg-white text-[#665E55] hover:bg-[#F7F5F0]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Chi tiết theo phương thức */}
          {method === 'cash' && (
            <div className="space-y-3">
              <div>
                <label className="block text-[12px] font-semibold text-[#1E1B18] mb-1">Tiền khách đưa (VNĐ)</label>
                <MoneyInput
                  min={0}
                  value={cashInput}
                  onChange={setCashInput}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-lg font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#D95D39]/30"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCashInput(financials.finalTotal)}
                  className="px-3 py-1.5 rounded-lg bg-[#1E1B18] text-white text-[12px] font-semibold"
                >
                  Đủ tiền
                </button>
                {QUICK_AMOUNTS.filter((a) => a >= financials.finalTotal || a >= 100000).map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCashInput(amt)}
                    className="px-3 py-1.5 rounded-lg bg-[#EFECE6] hover:bg-[#e3ddd2] text-[#1E1B18] text-[12px] font-semibold tabular-nums"
                  >
                    {formatVnd(amt)}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#E6F4EE] text-[#1F7A5A]">
                <span className="text-[13px] font-semibold">Tiền thối lại khách</span>
                <span className="text-lg font-extrabold tabular-nums">
                  {cashInsufficient ? `Thiếu ${formatVnd(financials.finalTotal - cashInput)}` : formatVnd(changeAmount)}
                </span>
              </div>
            </div>
          )}

          {method === 'vietqr' && (
            <div className="flex flex-col items-center rounded-2xl border border-[#E5E0D7] bg-[#F7F5F0] p-2.5 sm:p-3.5">
              {qrUrl && !qrFailed ? (
                <div className="w-full max-w-[330px] aspect-square rounded-xl bg-white p-2 border border-[#E5E0D7] shadow-sm flex items-center justify-center overflow-hidden">
                  <img
                    src={qrUrl}
                    alt="Mã VietQR thanh toán"
                    onError={() => setQrFailed(true)}
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : (
                <div className="w-full max-w-[300px] h-44 rounded-xl bg-white border border-dashed border-[#C8C0B4] flex flex-col items-center justify-center p-4 text-center">
                  <QrCode className="w-12 h-12 text-[#1E1B18] mb-2" />
                  <div className="text-[12px] font-bold text-[#1E1B18]">Chế độ Offline VietQR</div>
                  <div className="text-[11px] text-[#665E55] mt-1">
                    Chuyển khoản đúng số tiền tới thông tin bên dưới
                  </div>
                </div>
              )}
              <div className="mt-2.5 text-center text-[12px] space-y-0.5">
                <div className="font-bold text-[#1E1B18]">{settings.bankName}</div>
                <div className="font-mono-num text-[14px] text-[#D95D39] font-bold">{settings.bankAccountNo}</div>
                <div className="text-[#665E55]">{settings.bankAccountName} • ND: TT {previewOrderCode}</div>
              </div>
            </div>
          )}

          {method === 'card_ewallet' && (
            <div className="p-4 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] text-[13px] text-[#665E55]">
              Ghi nhận thanh toán qua máy POS quẹt thẻ, ví MoMo/ZaloPay, hoặc đối soát doanh thu qua sàn giao hàng ({channel.name}).
            </div>
          )}

          <div>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú đơn hàng (tùy chọn)..."
              className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#D95D39]/30"
            />
          </div>

          <button
            type="button"
            disabled={cashInsufficient}
            onClick={() =>
              onConfirm({
                paymentMethod: method,
                cashReceived: method === 'cash' ? cashInput : undefined,
                changeAmount: method === 'cash' ? changeAmount : undefined,
                externalOrderCode: externalOrderCode.trim() || undefined,
                note: note.trim() || undefined,
              })
            }
            className="w-full py-3.5 rounded-xl bg-[#1F7A5A] hover:bg-[#176147] disabled:bg-[#C8C0B4] disabled:cursor-not-allowed text-white font-bold text-[15px] flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#1F7A5A]/20"
          >
            <CheckCircle2 className="w-5 h-5" />
            Hoàn tất &amp; Tự động trừ kho
          </button>
        </div>
      </div>
    </div>
  );
};
