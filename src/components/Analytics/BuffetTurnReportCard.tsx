import React, { useMemo, useState } from 'react';
import { Ticket, Users } from 'lucide-react';
import { Order } from '../../types/fnb';
import { calcBuffetTurnReport } from '../../engine/calculations';
import { formatCompactVnd, formatTime, formatVnd } from '../../utils/format';

type TurnPeriod = 'today' | 'yesterday' | 'this_month' | 'all';

interface BuffetTurnReportCardProps {
  orders: Order[];
  isMobileLayout?: boolean;
}

const PERIOD_LABELS: { id: TurnPeriod; label: string }[] = [
  { id: 'today', label: 'Hôm nay' },
  { id: 'yesterday', label: 'Hôm qua' },
  { id: 'this_month', label: 'Tháng này' },
  { id: 'all', label: 'Tất cả' },
];

export const BuffetTurnReportCard: React.FC<BuffetTurnReportCardProps> = ({
  orders,
  isMobileLayout = false,
}) => {
  const [period, setPeriod] = useState<TurnPeriod>('today');

  const filteredOrders = useMemo(() => {
    if (period === 'all') return orders;
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endToday = startToday + 86400000 - 1;

    if (period === 'today') {
      return orders.filter((o) => {
        const ts = new Date(o.createdAt).getTime();
        return ts >= startToday && ts <= endToday;
      });
    }
    if (period === 'yesterday') {
      const s = startToday - 86400000;
      const e = startToday - 1;
      return orders.filter((o) => {
        const ts = new Date(o.createdAt).getTime();
        return ts >= s && ts <= e;
      });
    }
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    return orders.filter((o) => new Date(o.createdAt).getTime() >= startMonth);
  }, [orders, period]);

  const report = useMemo(() => calcBuffetTurnReport(filteredOrders), [filteredOrders]);

  return (
    <div className="bg-white rounded-2xl border border-[#E5E0D7] p-4 space-y-3.5 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#14110E] text-[#F3CF6B] flex items-center justify-center shrink-0">
            <Ticket className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-semibold text-[15px] text-[#1E1B18] leading-tight">
              Thống kê vé Buffet theo lượt
            </h3>
            <p className="text-[11px] text-[#8C8276]">
              Mỗi lần thu tiền vé = 1 lượt khách (VD: Lượt 1 gồm 2 vé 69K, 2 vé trẻ em 49K)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-[#F7F5F0] p-1 rounded-xl border border-[#E5E0D7] self-start sm:self-auto overflow-x-auto max-w-full">
          {PERIOD_LABELS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                period === p.id ? 'bg-[#14110E] text-[#F3CF6B]' : 'text-[#665E55]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 KPI tổng hợp theo lượt */}
      <div className={`grid grid-cols-2 ${isMobileLayout ? 'gap-2' : 'sm:grid-cols-4 gap-2.5'}`}>
        <div className="rounded-xl bg-[#FCF5DE] border border-[#D4AF37]/40 p-3">
          <div className="text-[11px] text-[#7D4D06]">Tổng số lượt</div>
          <div className="text-[22px] font-semibold text-[#14110E] tabular-nums leading-tight mt-0.5">
            {report.totalTurns}
          </div>
          <div className="text-[10.5px] text-[#7D4D06]/80">lượt khách</div>
        </div>
        <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E0D7] p-3">
          <div className="text-[11px] text-[#665E55]">Tổng số vé</div>
          <div className="text-[22px] font-semibold text-[#D95D39] tabular-nums leading-tight mt-0.5">
            {report.totalTickets}
          </div>
          <div className="text-[10.5px] text-[#8C8276]">vé đã bán</div>
        </div>
        <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E0D7] p-3">
          <div className="text-[11px] text-[#665E55]">TB vé / lượt</div>
          <div className="text-[22px] font-semibold text-[#1E1B18] tabular-nums leading-tight mt-0.5">
            {report.avgTicketsPerTurn}
          </div>
          <div className="text-[10.5px] text-[#8C8276]">khách / nhóm</div>
        </div>
        <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E0D7] p-3">
          <div className="text-[11px] text-[#665E55]">TB doanh thu / lượt</div>
          <div className="text-[20px] font-semibold text-[#1F7A5A] tabular-nums leading-tight mt-0.5">
            {formatCompactVnd(report.avgRevenuePerTurn)}
          </div>
          <div className="text-[10.5px] text-[#8C8276]">tổng {formatCompactVnd(report.totalRevenue)}</div>
        </div>
      </div>

      {/* Phân bổ theo từng loại vé */}
      {report.byTicketType.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[12px] font-semibold text-[#1E1B18]">Cơ cấu theo loại vé</div>
          <div className="flex flex-wrap gap-1.5">
            {report.byTicketType.map((t) => (
              <div
                key={t.name}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#E5E0D7] text-[11.5px]"
              >
                <span className="font-medium text-[#1E1B18]">{t.name}:</span>
                <span className="font-semibold text-[#D95D39] tabular-nums">{t.quantity} vé</span>
                <span className="text-[#8C8276] tabular-nums">({formatCompactVnd(t.revenue)})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Danh sách chi tiết từng lượt */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-semibold text-[#1E1B18]">Chi tiết từng lượt trong kỳ</span>
          <span className="text-[11px] text-[#8C8276] tabular-nums">
            {report.turns.length} lượt
          </span>
        </div>

        {report.turns.length === 0 ? (
          <div className="rounded-xl bg-[#FAF8F5] border border-dashed border-[#E5E0D7] py-6 px-3 text-center text-[12px] text-[#8C8276]">
            Chưa có lượt bán vé Buffet nào trong khoảng thời gian này.
          </div>
        ) : (
          <div className="divide-y divide-[#F2EFE9] rounded-xl border border-[#E5E0D7] overflow-hidden max-h-[360px] overflow-y-auto">
            {[...report.turns].reverse().map((turn) => (
              <div key={turn.orderId} className="px-3 py-2.5 bg-white space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded-lg bg-[#14110E] text-[#F3CF6B] text-[11px] font-semibold shrink-0 tabular-nums">
                      Lượt {turn.turnNumber}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1E1B18] tabular-nums">
                      <Users className="w-3.5 h-3.5 text-[#D95D39]" />
                      {turn.totalTickets} vé
                    </span>
                    <span className="text-[11px] text-[#8C8276] tabular-nums">
                      {formatTime(turn.createdAt)}
                    </span>
                  </div>
                  <span className="font-semibold text-[13px] text-[#1F7A5A] tabular-nums shrink-0">
                    {formatVnd(turn.revenue)}
                  </span>
                </div>
                <div className="text-[11.5px] text-[#665E55] leading-snug">
                  {turn.items.map((it) => `${it.quantity} ${it.name}`).join(' • ')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
