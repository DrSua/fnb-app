import React from 'react';
import { Printer, X } from 'lucide-react';
import { Order, StoreSettings } from '../../types/fnb';
import { formatDateTime, formatVnd } from '../../utils/format';

interface ReceiptPrintModalProps {
  order: Order | null;
  settings: StoreSettings;
  onClose: () => void;
}

export const ReceiptPrintModal: React.FC<ReceiptPrintModalProps> = ({ order, settings, onClose }) => {
  if (!order) return null;

  const paymentLabel =
    order.paymentMethod === 'cash'
      ? 'Tiền mặt'
      : order.paymentMethod === 'vietqr'
      ? 'Chuyển khoản VietQR'
      : 'Thẻ / Ví / App';

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#F7F5F0] w-full max-w-sm rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto">
        <div className="px-4 py-3 bg-[#1E1B18] text-white flex items-center justify-between">
          <span className="font-bold text-[14px]">Hóa đơn nhiệt K80 — {order.orderCode}</span>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Vùng in nhiệt chuẩn 80mm */}
        <div className="p-4 overflow-y-auto max-h-[70vh]">
          <div
            id="thermal-receipt-print"
            className="bg-white rounded-xl border border-dashed border-[#C8C0B4] p-5 text-[#1E1B18] text-[12px] leading-relaxed shadow-sm"
          >
            <div className="text-center border-b border-dashed border-[#C8C0B4] pb-3 mb-3">
              <div className="font-extrabold text-[15px] uppercase tracking-wide">{settings.storeName}</div>
              <div className="text-[11px] text-[#665E55]">{settings.address}</div>
              <div className="text-[11px] text-[#665E55]">SĐT: {settings.phone}</div>
              <div className="mt-2 font-bold text-[13px]">HÓA ĐƠN THANH TOÁN</div>
              {order.queueNumber && (
                <div className="mt-1 inline-block px-3 py-0.5 border border-[#1E1B18] rounded font-extrabold text-[14px] tabular-nums">
                  SỐ CHỜ: #{String(order.queueNumber).padStart(3, '0')}
                </div>
              )}
            </div>

            <div className="space-y-0.5 text-[11.5px] mb-3 border-b border-dashed border-[#C8C0B4] pb-2.5">
              <div className="flex justify-between">
                <span>Mã đơn:</span>
                <span className="font-bold font-mono-num">{order.orderCode}</span>
              </div>
              <div className="flex justify-between">
                <span>Thời gian:</span>
                <span>{formatDateTime(order.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span>Hình thức:</span>
                <span className="font-semibold">
                  {order.tableName ? `${order.tableName} • ` : ''}
                  {order.channelName}
                </span>
              </div>
              {order.pax > 1 && (
                <div className="flex justify-between">
                  <span>Số khách:</span>
                  <span>{order.pax} khách</span>
                </div>
              )}
            </div>

            <div className="space-y-2 border-b border-dashed border-[#C8C0B4] pb-3 mb-3">
              <div className="flex justify-between font-bold text-[11px] uppercase text-[#665E55]">
                <span>Món</span>
                <span>Thành tiền</span>
              </div>
              {order.items.map((item) => (
                <div key={item.lineId} className="space-y-0.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold">
                      {item.quantity}× {item.name}
                      {item.sizeLabel ? ` (${item.sizeLabel})` : ''}
                    </span>
                    <span className="tabular-nums font-semibold shrink-0">
                      {formatVnd(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                  {(item.sugarLevel || item.iceLevel || item.selectedToppings.length > 0 || item.note) && (
                    <div className="text-[10.5px] text-[#665E55] pl-4">
                      {item.sugarLevel && `Đường ${item.sugarLevel}`}
                      {item.iceLevel && ` • Đá ${item.iceLevel}`}
                      {item.selectedToppings.length > 0 &&
                        ` • +${item.selectedToppings.map((t) => t.name).join(', ')}`}
                      {item.note && ` • (${item.note})`}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="space-y-1 text-[12px]">
              <div className="flex justify-between">
                <span>Tạm tính:</span>
                <span className="tabular-nums">{formatVnd(order.subtotal)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between">
                  <span>Giảm giá:</span>
                  <span className="tabular-nums">−{formatVnd(order.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between font-extrabold text-[15px] pt-1.5 border-t border-dashed border-[#C8C0B4]">
                <span>TỔNG CỘNG:</span>
                <span className="tabular-nums">{formatVnd(order.finalTotal)}</span>
              </div>
              <div className="flex justify-between text-[11.5px] pt-1">
                <span>Thanh toán:</span>
                <span className="font-semibold">{paymentLabel}</span>
              </div>
              {order.paymentMethod === 'cash' && order.cashReceived !== undefined && (
                <>
                  <div className="flex justify-between text-[11.5px]">
                    <span>Tiền khách đưa:</span>
                    <span className="tabular-nums">{formatVnd(order.cashReceived)}</span>
                  </div>
                  <div className="flex justify-between text-[11.5px]">
                    <span>Tiền thối lại:</span>
                    <span className="tabular-nums font-bold">{formatVnd(order.changeAmount || 0)}</span>
                  </div>
                </>
              )}
            </div>

            <div className="text-center mt-4 pt-3 border-t border-dashed border-[#C8C0B4] text-[11px] text-[#665E55]">
              <div>Cảm ơn quý khách &amp; hẹn gặp lại!</div>
              <div className="text-[10px] mt-0.5">In từ F&amp;B App (0đ)</div>
            </div>
          </div>
        </div>

        <div className="px-4 py-3 bg-white border-t border-[#E5E0D7] flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 py-2.5 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white font-bold text-[13px] flex items-center justify-center gap-2 transition-colors"
          >
            <Printer className="w-4 h-4" />
            In hóa đơn (K80)
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-[#E5E0D7] text-[#1E1B18] font-semibold text-[13px] hover:bg-[#F7F5F0]"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
