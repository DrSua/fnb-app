import React, { useState } from 'react';
import { X } from 'lucide-react';
import { formatCompactVnd, formatPercent, formatVnd } from '../../utils/format';

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
  subLabel?: string;
}

interface DonutChartCardProps {
  title: string;
  subtitle?: string;
  slices: DonutSlice[];
  formatValue?: (val: number) => string;
  formatDetailValue?: (val: number) => string;
  centerLabel?: string;
  headerRight?: React.ReactNode;
}

const DEFAULT_VALUE_FMT = (v: number) => formatCompactVnd(v);

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeDonutArc(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number
): string {
  const outerStart = polarToCartesian(cx, cy, rOuter, startDeg);
  const outerEnd = polarToCartesian(cx, cy, rOuter, endDeg);
  const innerEnd = polarToCartesian(cx, cy, rInner, endDeg);
  const innerStart = polarToCartesian(cx, cy, rInner, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const DonutChartCard: React.FC<DonutChartCardProps> = ({
  title,
  subtitle,
  slices,
  formatValue = DEFAULT_VALUE_FMT,
  formatDetailValue,
  centerLabel = 'Tổng',
  headerRight,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const cleanSlices = slices.filter((s) => s.value > 0);
  const total = cleanSlices.reduce((s, x) => s + x.value, 0);
  const activeSlice = cleanSlices.find((s) => s.id === selectedId) ?? null;
  const activePct = activeSlice && total > 0 ? (activeSlice.value / total) * 100 : 0;
  const detailFmt = formatDetailValue ?? formatValue;

  const cx = 76;
  const cy = 76;
  const rInner = 44;
  const rOuterBase = 66;
  let currentAngle = 0;

  return (
    <div className="bg-white rounded-2xl border border-[#E5E0D7] p-4 flex flex-col justify-between h-full shadow-sm">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="min-w-0">
          <h3 className="font-extrabold text-[14.5px] text-[#1E1B18] leading-snug truncate">{title}</h3>
          {subtitle && <p className="text-[11px] text-[#8C8276] mt-0.5 truncate">{subtitle}</p>}
        </div>
        {headerRight && <div className="shrink-0">{headerRight}</div>}
      </div>

      {total <= 0 ? (
        <div className="flex-1 min-h-[170px] flex items-center justify-center text-[12px] text-[#8C8276] bg-[#FAF8F5] rounded-xl">
          Chưa có dữ liệu trong khoảng ngày này
        </div>
      ) : (
        <div className="space-y-2.5 flex-1 flex flex-col justify-between">
          <div className="flex items-center gap-3.5">
            {/* Vòng tròn Donut SVG tương tác chuẩn theo từng lát (không bị nút giữa che) */}
            <div className="relative w-[138px] h-[138px] shrink-0 select-none">
              <svg viewBox="0 0 152 152" className="w-full h-full">
                <circle
                  cx={cx}
                  cy={cy}
                  r={(rInner + rOuterBase) / 2}
                  fill="none"
                  stroke="#F2EFE9"
                  strokeWidth={rOuterBase - rInner}
                />
                {cleanSlices.map((s) => {
                  const frac = s.value / total;
                  const sweep = frac * 360;
                  const startDeg = currentAngle;
                  const endDeg = currentAngle + sweep;
                  currentAngle = endDeg;
                  const isActive = activeSlice?.id === s.id;
                  const isDimmed = activeSlice !== null && !isActive;
                  const rOuter = isActive ? rOuterBase + 5 : rOuterBase;
                  const pctLabel = `${Math.round(frac * 100)}%`;

                  if (cleanSlices.length === 1 || sweep >= 359.9) {
                    const midR = (rInner + rOuter) / 2;
                    return (
                      <circle
                        key={s.id}
                        cx={cx}
                        cy={cy}
                        r={midR}
                        fill="none"
                        stroke={s.color}
                        strokeWidth={rOuter - rInner}
                        pointerEvents="stroke"
                        opacity={isDimmed ? 0.35 : 1}
                        role="button"
                        aria-label={`${s.label}: ${detailFmt(s.value)} (${pctLabel})`}
                        className="cursor-pointer transition-all duration-200"
                        onClick={() => setSelectedId((prev) => (prev === s.id ? null : s.id))}
                      />
                    );
                  }

                  return (
                    <path
                      key={s.id}
                      d={describeDonutArc(cx, cy, rInner, rOuter, startDeg, endDeg)}
                      fill={s.color}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                      opacity={isDimmed ? 0.35 : 1}
                      role="button"
                      aria-label={`${s.label}: ${detailFmt(s.value)} (${pctLabel})`}
                      className="cursor-pointer transition-all duration-200"
                      onClick={() => setSelectedId((prev) => (prev === s.id ? null : s.id))}
                    />
                  );
                })}
              </svg>
              <button
                type="button"
                onClick={() => activeSlice && setSelectedId(null)}
                className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[76px] h-[76px] rounded-full flex flex-col items-center justify-center text-center px-1 ${
                  activeSlice ? 'cursor-pointer' : 'cursor-default pointer-events-none'
                }`}
                title={activeSlice ? 'Bấm để xem tổng' : undefined}
              >
                {activeSlice ? (
                  <>
                    <span className="text-[9.5px] font-bold text-[#665E55] leading-tight line-clamp-1 max-w-[68px]">
                      {activeSlice.label}
                    </span>
                    <span className="font-black text-[13.5px] text-[#1E1B18] tabular-nums leading-tight mt-0.5">
                      {formatValue(activeSlice.value)}
                    </span>
                    <span className="text-[10px] font-extrabold text-[#B5891B] tabular-nums leading-tight">
                      {formatPercent(activePct, 1)}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[10px] font-semibold text-[#8C8276] leading-none">{centerLabel}</span>
                    <span className="font-black text-[14.5px] text-[#1E1B18] tabular-nums leading-tight mt-0.5">
                      {formatValue(total)}
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Chú thích bên phải (bấm để chọn từng phần) */}
            <div className="flex-1 min-w-0 space-y-1 max-h-[156px] overflow-y-auto pr-0.5">
              {cleanSlices.map((s) => {
                const pct = (s.value / total) * 100;
                const isActive = activeSlice?.id === s.id;
                const isDimmed = activeSlice !== null && !isActive;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedId((prev) => (prev === s.id ? null : s.id))}
                    className={`w-full text-left flex items-center justify-between gap-2 text-[11.5px] px-2 py-1 rounded-xl border transition-all ${
                      isActive
                        ? 'bg-[#FCF5DE] border-[#D4AF37]/60 shadow-xs'
                        : isDimmed
                        ? 'border-transparent opacity-60 hover:opacity-100 hover:bg-[#FAF8F5]'
                        : 'border-transparent hover:bg-[#FAF8F5]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: s.color }}
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-[#1E1B18] truncate leading-tight">{s.label}</div>
                        {s.subLabel && (
                          <div className="text-[10px] text-[#8C8276] truncate leading-tight">{s.subLabel}</div>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums leading-tight">
                      <div className="font-extrabold text-[#1E1B18]">{formatValue(s.value)}</div>
                      <div className="text-[10px] text-[#8C8276]">{formatPercent(pct, 0)}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dải hiển thị số liệu chi tiết khi bấm vào biểu đồ */}
          {activeSlice ? (
            <div className="rounded-xl bg-[#14110E] text-white px-3 py-2 flex items-center justify-between gap-2 text-[11.5px]">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/40"
                  style={{ backgroundColor: activeSlice.color }}
                />
                <div className="min-w-0">
                  <div className="font-bold truncate leading-tight">
                    {activeSlice.label}
                    {activeSlice.subLabel ? (
                      <span className="text-[#C8C0B4] font-medium"> • {activeSlice.subLabel}</span>
                    ) : null}
                  </div>
                  <div className="text-[11px] font-black text-[#F3CF6B] tabular-nums leading-tight mt-0.5">
                    {detailFmt(activeSlice.value)} ({formatPercent(activePct, 1)})
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-[#C8C0B4] shrink-0"
                aria-label="Đóng chi tiết"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="text-[10.5px] text-[#8C8276] text-center bg-[#FAF8F5] rounded-xl py-1.5 px-2">
              Bấm vào biểu đồ hoặc mục bên phải để xem chi tiết
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export interface HourlyPoint {
  hour: number;
  label: string;
  revenue: number;
  orders: number;
}

interface HourlyLineChartCardProps {
  points: HourlyPoint[];
}

export const HourlyLineChartCard: React.FC<HourlyLineChartCardProps> = ({ points }) => {
  const [metric, setMetric] = useState<'revenue' | 'orders'>('revenue');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const values = points.map((p) => (metric === 'revenue' ? p.revenue : p.orders));
  const maxVal = Math.max(...values, 1);
  const totalVal = values.reduce((s, v) => s + v, 0);

  let peakIdx = 0;
  for (let i = 1; i < values.length; i++) {
    if (values[i] > values[peakIdx]) peakIdx = i;
  }
  const peakPoint = points[peakIdx];
  const selectedPoint = selectedIdx !== null ? points[selectedIdx] ?? null : null;

  const chartW = 320;
  const chartH = 126;
  const padX = 16;
  const padTop = 18;
  const padBottom = 22;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padTop - padBottom;
  const stepW = points.length > 1 ? innerW / (points.length - 1) : innerW;

  const coords = points.map((p, idx) => {
    const val = metric === 'revenue' ? p.revenue : p.orders;
    const x = padX + (points.length > 1 ? (idx / (points.length - 1)) * innerW : innerW / 2);
    const y = padTop + innerH - (val / maxVal) * innerH;
    return { x, y, val, label: p.label };
  });

  const linePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPoints = [
    `${coords[0]?.x.toFixed(1) ?? padX},${(padTop + innerH).toFixed(1)}`,
    ...coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`),
    `${coords[coords.length - 1]?.x.toFixed(1) ?? chartW - padX},${(padTop + innerH).toFixed(1)}`,
  ].join(' ');

  return (
    <div className="bg-white rounded-2xl border border-[#E5E0D7] p-4 flex flex-col justify-between h-full shadow-sm">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="min-w-0">
          <h3 className="font-extrabold text-[14.5px] text-[#1E1B18] leading-snug truncate">
            {metric === 'revenue' ? 'Doanh thu theo giờ' : 'Số đơn theo giờ'}
          </h3>
          <p className="text-[11px] text-[#8C8276] mt-0.5 truncate">
            {totalVal > 0 && peakPoint
              ? `Giờ đông nhất: ${peakPoint.label} (${metric === 'revenue' ? formatCompactVnd(peakPoint.revenue) : `${peakPoint.orders} đơn`})`
              : 'Theo dõi khung giờ cao điểm'}
          </p>
        </div>
        <div className="inline-flex bg-[#F7F5F0] p-0.5 rounded-lg border border-[#E5E0D7] shrink-0">
          <button
            type="button"
            onClick={() => setMetric('revenue')}
            className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold ${
              metric === 'revenue' ? 'bg-[#14110E] text-[#F3CF6B]' : 'text-[#665E55]'
            }`}
          >
            DT
          </button>
          <button
            type="button"
            onClick={() => setMetric('orders')}
            className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold ${
              metric === 'orders' ? 'bg-[#14110E] text-[#F3CF6B]' : 'text-[#665E55]'
            }`}
          >
            Đơn
          </button>
        </div>
      </div>

      {totalVal <= 0 ? (
        <div className="flex-1 min-h-[150px] flex items-center justify-center text-[12px] text-[#8C8276] bg-[#FAF8F5] rounded-xl">
          Chưa có đơn hàng trong khoảng ngày này
        </div>
      ) : (
        <div className="space-y-2 flex-1 flex flex-col justify-between">
          <div className="w-full">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-[140px]">
              <defs>
                <linearGradient id="hourlyGoldFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0, 0.5, 1].map((f) => {
                const gy = padTop + innerH * f;
                return (
                  <line
                    key={f}
                    x1={padX}
                    x2={chartW - padX}
                    y1={gy}
                    y2={gy}
                    stroke="#EFECE6"
                    strokeDasharray="3 3"
                  />
                );
              })}
              <polygon points={areaPoints} fill="url(#hourlyGoldFill)" />
              <polyline
                points={linePoints}
                fill="none"
                stroke="#B5891B"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {coords.map((c, idx) => {
                const isPeak = idx === peakIdx && c.val > 0;
                const isSelected = selectedIdx === idx;
                return (
                  <g key={c.label}>
                    {isSelected && (
                      <line
                        x1={c.x}
                        x2={c.x}
                        y1={padTop}
                        y2={padTop + innerH}
                        stroke="#14110E"
                        strokeOpacity="0.45"
                        strokeDasharray="3 3"
                        strokeWidth="1.2"
                      />
                    )}
                    {(c.val > 0 || isSelected) && (
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r={isSelected ? 6 : isPeak ? 4.5 : 2.5}
                        fill={isSelected || isPeak ? '#D4AF37' : '#FFFFFF'}
                        stroke="#14110E"
                        strokeWidth={isSelected ? 2.5 : isPeak ? 2 : 1.5}
                      />
                    )}
                    {(idx % 2 === 0 || idx === coords.length - 1 || isSelected) && (
                      <text
                        x={c.x}
                        y={chartH - 5}
                        textAnchor="middle"
                        fontSize={isSelected ? '9.5' : '8.5'}
                        fill={isSelected ? '#14110E' : '#8C8276'}
                        fontWeight={isSelected ? '800' : '600'}
                      >
                        {c.label}
                      </text>
                    )}
                    <rect
                      x={c.x - stepW / 2}
                      y={padTop}
                      width={stepW}
                      height={innerH + padBottom}
                      fill="transparent"
                      className="cursor-pointer"
                      onClick={() => setSelectedIdx((prev) => (prev === idx ? null : idx))}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {selectedPoint ? (
            <div className="rounded-xl bg-[#14110E] text-white px-3 py-2 flex items-center justify-between gap-2 text-[11.5px]">
              <div className="min-w-0">
                <div className="font-bold text-[#C8C0B4] leading-tight">
                  Khung {selectedPoint.label}–{String(selectedPoint.hour + 1).padStart(2, '0')}h
                </div>
                <div className="font-black text-[#F3CF6B] tabular-nums leading-tight mt-0.5">
                  {formatVnd(selectedPoint.revenue)}{' '}
                  <span className="text-white font-bold">• {selectedPoint.orders} đơn</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedIdx(null)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-[#C8C0B4] shrink-0"
                aria-label="Đóng chi tiết giờ"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="text-[10.5px] text-[#8C8276] text-center bg-[#FAF8F5] rounded-xl py-1.5 px-2">
              Bấm vào mốc giờ trên biểu đồ để xem doanh thu &amp; số đơn
            </div>
          )}
        </div>
      )}
    </div>
  );
};
