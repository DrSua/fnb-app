import React, { useMemo, useState } from 'react';
import { FinanceBarPoint, FinanceGranularity } from '../../engine/finance';
import { formatCompactVnd, formatVnd } from '../../utils/format';

interface FinanceBarChartCardProps {
  granularity: FinanceGranularity;
  onChangeGranularity: (g: FinanceGranularity) => void;
  points: FinanceBarPoint[];
  hideProfit?: boolean;
}

export const FinanceBarChartCard: React.FC<FinanceBarChartCardProps> = ({
  granularity,
  onChangeGranularity,
  points,
  hideProfit = false,
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number>(Math.max(0, points.length - 1));

  const safeIdx = Math.min(selectedIndex, Math.max(0, points.length - 1));
  const activePoint = points[safeIdx];

  const maxVal = useMemo(() => {
    const raw = Math.max(...points.flatMap((p) => [p.revenue, p.expense]), 0);
    if (raw <= 0) return 100000;
    return raw * 1.15;
  }, [points]);

  const W = 340;
  const H = 168;
  const padL = 44;
  const padR = 8;
  const padT = 12;
  const padB = 26;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const n = Math.max(1, points.length);
  const slotW = chartW / n;
  const barW = Math.max(8, Math.min(16, (slotW - 10) / 2));

  const yTicks = [0, 0.5, 1].map((ratio) => ({
    y: padT + chartH * (1 - ratio),
    val: maxVal * ratio,
  }));

  const hasAnyData = points.some((p) => p.revenue > 0 || p.expense > 0);

  return (
    <div className="bg-white rounded-2xl border border-[#E5E0D7] p-3.5 sm:p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-bold text-[14px] text-[#1E1B18] leading-tight">
            Doanh thu – Chi phí
          </h3>
          <p className="text-[11px] text-[#8C8276] mt-0.5">
            Chạm vào cột để xem chi tiết
          </p>
        </div>

        <div className="inline-flex bg-[#F7F5F0] p-0.5 rounded-xl border border-[#E5E0D7] shrink-0">
          {(
            [
              { id: 'day', label: 'Ngày' },
              { id: 'week', label: 'Tuần' },
              { id: 'month', label: 'Tháng' },
            ] as { id: FinanceGranularity; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onChangeGranularity(opt.id);
                setSelectedIndex(opt.id === 'day' ? 6 : 5);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                granularity === opt.id
                  ? 'bg-[#14110E] text-[#F3CF6B]'
                  : 'text-[#665E55] hover:text-[#1E1B18]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chú thích màu */}
      <div className="flex items-center gap-3 text-[11px] text-[#665E55]">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#D4AF37]" /> Doanh thu
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#D95D39]" /> Chi phí
        </span>
      </div>

      {!hasAnyData ? (
        <div className="h-[168px] rounded-xl bg-[#FAF8F5] border border-dashed border-[#E5E0D7] flex items-center justify-center text-[12px] text-[#8C8276] px-4 text-center">
          Chưa có dữ liệu thu chi trong khoảng này
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto select-none overflow-visible"
          role="img"
          aria-label="Biểu đồ cột Doanh thu và Chi phí"
        >
          {yTicks.map((t, i) => (
            <g key={i}>
              <line
                x1={padL}
                x2={W - padR}
                y1={t.y}
                y2={t.y}
                stroke="#EFECE6"
                strokeDasharray={i === 0 ? undefined : '3 3'}
                strokeWidth="1"
              />
              <text
                x={padL - 5}
                y={t.y + 3}
                textAnchor="end"
                fontSize="9"
                fill="#8C8276"
                fontWeight="500"
              >
                {t.val === 0 ? '0' : formatCompactVnd(t.val)}
              </text>
            </g>
          ))}

          {points.map((pt, idx) => {
            const centerX = padL + slotW * idx + slotW / 2;
            const revH = Math.max(pt.revenue > 0 ? 3 : 0, (pt.revenue / maxVal) * chartH);
            const expH = Math.max(pt.expense > 0 ? 3 : 0, (pt.expense / maxVal) * chartH);
            const isActive = idx === safeIdx;

            return (
              <g
                key={pt.key}
                onClick={() => setSelectedIndex(idx)}
                className="cursor-pointer"
              >
                <rect
                  x={padL + slotW * idx + 1}
                  y={padT - 2}
                  width={Math.max(10, slotW - 2)}
                  height={chartH + 22}
                  rx="6"
                  fill={isActive ? '#FCF5DE' : 'transparent'}
                  opacity={isActive ? 0.85 : 0}
                />
                {/* Cột doanh thu */}
                <rect
                  x={centerX - barW - 1.5}
                  y={padT + chartH - revH}
                  width={barW}
                  height={revH}
                  rx="3"
                  fill="#D4AF37"
                  opacity={isActive ? 1 : 0.72}
                />
                {/* Cột chi phí */}
                <rect
                  x={centerX + 1.5}
                  y={padT + chartH - expH}
                  width={barW}
                  height={expH}
                  rx="3"
                  fill="#D95D39"
                  opacity={isActive ? 1 : 0.72}
                />
                <text
                  x={centerX}
                  y={H - 8}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill={isActive ? '#14110E' : '#8C8276'}
                  fontWeight={isActive ? '700' : '500'}
                >
                  {pt.label}
                </text>
              </g>
            );
          })}
        </svg>
      )}

      {activePoint && (
        <div className="grid grid-cols-3 gap-1.5 bg-[#FAF8F5] rounded-xl px-2.5 py-2 border border-[#EFECE6] text-[11px] tabular-nums">
          <div className="col-span-3 text-[11px] font-bold text-[#1E1B18] pb-1 border-b border-[#EFECE6]">
            {activePoint.fullLabel}
          </div>
          <div>
            <div className="text-[10px] text-[#8C8276]">Doanh thu</div>
            <div className="font-bold text-[#9E7318]">{formatVnd(activePoint.revenue)}</div>
          </div>
          <div className="text-center border-x border-[#E5E0D7] px-1">
            <div className="text-[10px] text-[#8C8276]">Chi phí</div>
            <div className="font-bold text-[#D95D39]">{formatVnd(activePoint.expense)}</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-[#8C8276]">Lãi / Lỗ</div>
            <div
              className={`font-extrabold ${
                hideProfit
                  ? 'text-[#8C8276]'
                  : activePoint.net >= 0
                  ? 'text-[#1F7A5A]'
                  : 'text-[#C93B3B]'
              }`}
            >
              {hideProfit ? '••••' : formatVnd(activePoint.net)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
