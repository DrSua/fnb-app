import React from 'react';
import { Printer, RotateCcw, X } from 'lucide-react';
import { Order } from '../../types/fnb';
import { formatDateTime, formatPercent, formatVnd } from '../../utils/format';

interface OrderDetailModalProps {
  order: Order | null;
  onReprint: (order: Order) => void;
  onVoidOrder: (orderId: string) => void;
  onClose: () => void;
}

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({
  order,
  onReprint,
  onVoidOrder,
  onClose,
}) => {
  if (!order) return null;

  const fc = order.finalTotal > 0 ? (order.totalCogs / order.finalTotal) * 100 : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden">
        <div className="px-6 py-4 bg-[#1E1B18] text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg">Chi tiết hóa đơn {order.orderCode}</h3>
            <p className="text-[12px] text-[#C8C0B4]">
              {formatDateTime(order.createdAt)} • {order.channelName}
              {order.tableName ? ` • ${order.tableName}` : ''}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[72vh] overflow-y-auto">
          {order.status === 'voided' && (
            <div className="px-3.5 py-2 rounded-xl bg-[#FDEAEA] text-[#C93B3B] text-[12.5px] font-bold">
              Hóa đơn này đã bị hủy — nguyên liệu đã được hoàn trả lại kho.
            </div>
          )}

          <div className="space-y-2 border-b border-[#EFECE6] pb-3">
            {order.items.map((item) => (
              <div key={item.lineId} className="flex items-start justify-between gap-3 text-[13px]">
                <div>
                  <div className="font-bold text-[#1E1B18]">
                    {item.quantity}× {item.name}
                    {item.sizeLabel ? ` (${item.sizeLabel})` : ''}
                  </div>
                  <div className="text-[11px] text-[#8C8276]">
                    Giá vốn/phần: {formatVnd(item.unitCogs)}
                    {item.selectedToppings.length > 0 &&
                      ` • +${item.selectedToppings.map((t) => t.name).join(', ')}`}
                  </div>
                </div>
                <div className="font-bold tabular-nums">{formatVnd(item.unitPrice * item.quantity)}</div>
              </div>
            ))}
          </div>

          <div className="bg-[#F7F5F0] rounded-xl p-3.5 space-y-1.5 text-[12.5px]">
            <div className="flex justify-between">
              <span className="text-[#665E55]">Doanh thu thực thu</span>
              <span className="font-extrabold tabular-nums">{formatVnd(order.finalTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#665E55]">Giá vốn nguyên liệu (COGS)</span>
              <span className="font-semibold tabular-nums">
                {formatVnd(order.totalCogs)} ({formatPercent(fc)})
              </span>
            </div>
            {order.commissionAmount > 0 && (
              <div className="flex justify-between text-[#C93B3B]">
                <span>Phí sàn {order.channelName} ({order.commissionPercent}%)</span>
                <span className="font-semibold tabular-nums">−{formatVnd(order.commissionAmount)}</span>
              </div>
            )}
            <div className="flex justify-between pt-1.5 border-t border-[#E5E0D7]">
              <span className="font-bold text-[#1E1B18]">Lãi ròng đóng góp</span>
              <span className="font-extrabold text-[#1F7A5A] tabular-nums">
                {formatVnd(order.netContribution)}
              </span>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onReprint(order)}
              className="flex-1 py-2.5 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white font-bold text-[13px] flex items-center justify-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> In lại K80
            </button>
            {order.status === 'completed' && (
              <button
                type="button"
                onClick={() => {
                  onVoidOrder(order.id);
                  onClose();
                }}
                className="px-4 py-2.5 rounded-xl bg-[#FDEAEA] hover:bg-[#fbd5d5] text-[#C93B3B] font-bold text-[13px] flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" /> Hủy &amp; hoàn kho
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
