import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  Calendar,
  Eye,
  EyeOff,
  Link2,
  Lock,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { BusinessModelId, BusinessModelMeta, Order, StoreState } from '../../types/fnb';
import { isBuffetServiceActive } from '../../engine/calculations';
import { DEFAULT_BRANCHES } from '../../data/seedData';
import { formatCompactVnd, formatVnd } from '../../utils/format';
import { DonutChartCard, DonutSlice, HourlyLineChartCard, HourlyPoint } from './OverviewCharts';
import { PlaybookView } from '../Playbook/PlaybookView';

type DatePreset = 'today' | 'yesterday' | 'this_month' | 'last_month' | 'custom';

interface OverviewViewProps {
  state: StoreState;
  model: BusinessModelMeta;
  isMobileLayout?: boolean;
  canViewProfit?: boolean;
  allowedBranchIds?: string[] | null;
  onSwitchModel: (modelId: BusinessModelId) => void;
  onOpenDeliveryPartners: () => void;
}

const DISMISS_DELIVERY_GUIDE_KEY = 'fnb_dismiss_delivery_guide';
const PALETTE = ['#D4AF37', '#14110E', '#1F7A5A', '#D95D39', '#2563EB', '#7B3458', '#C87F0E'];

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function toDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function countBuffetTickets(orders: Order[]): number {
  let tickets = 0;
  for (const o of orders) {
    for (const item of o.items) {
      if (item.isBuffetPackage) tickets += item.quantity;
    }
  }
  return tickets;
}

function formatDayShort(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  state,
  model,
  isMobileLayout = false,
  canViewProfit = true,
  allowedBranchIds = null,
  onSwitchModel,
  onOpenDeliveryPartners,
}) => {
  const now = new Date();
  const [datePreset, setDatePreset] = useState<DatePreset>('today');
  const [customFrom, setCustomFrom] = useState<string>(() => toDateInput(now));
  const [customTo, setCustomTo] = useState<string>(() => toDateInput(now));
  const [branchId, setBranchId] = useState<string>('all');
  const [hideProfit, setHideProfit] = useState<boolean>(true);
  const [guideDismissed, setGuideDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_DELIVERY_GUIDE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const dismissGuide = () => {
    setGuideDismissed(true);
    try {
      localStorage.setItem(DISMISS_DELIVERY_GUIDE_KEY, '1');
    } catch {
      // Bỏ qua nếu bị chặn
    }
  };
  const [dailyMetric, setDailyMetric] = useState<'revenue' | 'orders' | 'tickets'>('revenue');
  const [activeSlide, setActiveSlide] = useState<number>(0);
  const carouselRef = useRef<HTMLDivElement>(null);

  const toggleHideProfit = () => {
    setHideProfit((prev) => !prev);
  };

  const allBranches = useMemo(() => {
    if (state.settings.branches && state.settings.branches.length > 0) {
      return state.settings.branches;
    }
    return DEFAULT_BRANCHES;
  }, [state.settings.branches]);

  const branches = useMemo(() => {
    if (allowedBranchIds === null) return allBranches;
    return allBranches.filter((b) => allowedBranchIds.includes(b.id));
  }, [allBranches, allowedBranchIds]);

  const effectiveHideProfit = !canViewProfit || hideProfit;
  const effectiveBranchId =
    allowedBranchIds !== null && branchId === 'all' && branches.length === 1
      ? branches[0].id
      : branchId;

  const branchNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of branches) map.set(b.id, b.name);
    return map;
  }, [branches]);

  const isBuffetActive = isBuffetServiceActive(state);

  // Tính khoảng thời gian đang xem & kỳ trước để so sánh % tăng/giảm
  const range = useMemo(() => {
    const today = startOfDay(new Date());
    if (datePreset === 'today') {
      const prevStart = new Date(today);
      prevStart.setDate(prevStart.getDate() - 1);
      return {
        start: today,
        end: endOfDay(today),
        prevStart,
        prevEnd: endOfDay(prevStart),
        compareLabel: 'so với hôm qua',
      };
    }
    if (datePreset === 'yesterday') {
      const s = new Date(today);
      s.setDate(s.getDate() - 1);
      const prevStart = new Date(s);
      prevStart.setDate(prevStart.getDate() - 1);
      return {
        start: s,
        end: endOfDay(s),
        prevStart,
        prevEnd: endOfDay(prevStart),
        compareLabel: 'so với hôm trước',
      };
    }
    if (datePreset === 'this_month') {
      const s = new Date(today.getFullYear(), today.getMonth(), 1);
      const prevS = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const prevE = endOfDay(new Date(today.getFullYear(), today.getMonth(), 0));
      return {
        start: s,
        end: endOfDay(today),
        prevStart: prevS,
        prevEnd: prevE,
        compareLabel: 'so với tháng trước',
      };
    }
    if (datePreset === 'last_month') {
      const s = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const e = endOfDay(new Date(today.getFullYear(), today.getMonth(), 0));
      const prevS = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      const prevE = endOfDay(new Date(today.getFullYear(), today.getMonth() - 1, 0));
      return {
        start: s,
        end: e,
        prevStart: prevS,
        prevEnd: prevE,
        compareLabel: 'so với tháng trước nữa',
      };
    }
    const parsedFrom = customFrom ? startOfDay(new Date(customFrom)) : today;
    const parsedTo = customTo ? endOfDay(new Date(customTo)) : endOfDay(today);
    const spanMs = Math.max(86400000, parsedTo.getTime() - parsedFrom.getTime());
    const prevStart = new Date(parsedFrom.getTime() - spanMs);
    const prevEnd = new Date(parsedFrom.getTime() - 1);
    return {
      start: parsedFrom,
      end: parsedTo,
      prevStart,
      prevEnd,
      compareLabel: 'so với kỳ trước',
    };
  }, [datePreset, customFrom, customTo]);

  const completedOrders = useMemo(
    () => state.orders.filter((o) => o.status === 'completed'),
    [state.orders]
  );

  const filterOrderByBranch = (o: Order) => {
    const bid = o.branchId || 'cn1';
    if (allowedBranchIds !== null && !allowedBranchIds.includes(bid)) return false;
    if (effectiveBranchId === 'all') return true;
    return bid === effectiveBranchId;
  };

  const currentOrders = useMemo(() => {
    const startMs = range.start.getTime();
    const endMs = range.end.getTime();
    return completedOrders.filter((o) => {
      const ts = new Date(o.createdAt).getTime();
      return ts >= startMs && ts <= endMs && filterOrderByBranch(o);
    });
  }, [completedOrders, range, effectiveBranchId, allowedBranchIds]);

  const prevOrders = useMemo(() => {
    const startMs = range.prevStart.getTime();
    const endMs = range.prevEnd.getTime();
    return completedOrders.filter((o) => {
      const ts = new Date(o.createdAt).getTime();
      return ts >= startMs && ts <= endMs && filterOrderByBranch(o);
    });
  }, [completedOrders, range, effectiveBranchId, allowedBranchIds]);

  const revenue = currentOrders.reduce((s, o) => s + o.finalTotal, 0);
  const profit = currentOrders.reduce((s, o) => s + o.netContribution, 0);
  const orderCount = currentOrders.length;
  const buffetTickets = countBuffetTickets(currentOrders);
  const profitMargin = revenue > 0 ? (profit / revenue) * 100 : 0;

  const prevRevenue = prevOrders.reduce((s, o) => s + o.finalTotal, 0);
  const deltaPct =
    prevRevenue > 0 ? ((revenue - prevRevenue) / prevRevenue) * 100 : revenue > 0 ? 100 : 0;
  const isUp = deltaPct >= 0;

  // 1. Biểu đồ tròn theo ngày (Doanh thu / Số đơn / Số vé)
  const dailySlices: DonutSlice[] = useMemo(() => {
    const bucket = new Map<string, { label: string; revenue: number; orders: number; tickets: number }>();
    for (const o of currentOrders) {
      const d = new Date(o.createdAt);
      const key = toDateInput(d);
      const prev = bucket.get(key) ?? { label: formatDayShort(d), revenue: 0, orders: 0, tickets: 0 };
      prev.revenue += o.finalTotal;
      prev.orders += 1;
      for (const item of o.items) {
        if (item.isBuffetPackage) prev.tickets += item.quantity;
      }
      bucket.set(key, prev);
    }
    return Array.from(bucket.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v], i) => ({
        id: k,
        label: v.label,
        value: dailyMetric === 'revenue' ? v.revenue : dailyMetric === 'orders' ? v.orders : v.tickets,
        subLabel:
          dailyMetric === 'revenue'
            ? `${v.orders} đơn${v.tickets > 0 ? ` • ${v.tickets} vé` : ''}`
            : dailyMetric === 'orders'
            ? formatCompactVnd(v.revenue)
            : `${v.orders} đơn`,
        color: PALETTE[i % PALETTE.length],
      }));
  }, [currentOrders, dailyMetric]);

  // 2. Biểu đồ tròn doanh thu theo chi nhánh
  const branchSlices: DonutSlice[] = useMemo(() => {
    const bucket = new Map<string, { label: string; revenue: number; orders: number }>();
    for (const o of currentOrders) {
      const bid = o.branchId || 'cn1';
      const label = o.branchName || branchNameMap.get(bid) || 'Chi nhánh chính';
      const prev = bucket.get(bid) ?? { label, revenue: 0, orders: 0 };
      prev.revenue += o.finalTotal;
      prev.orders += 1;
      bucket.set(bid, prev);
    }
    return Array.from(bucket.entries()).map(([id, v], i) => ({
      id,
      label: v.label,
      value: v.revenue,
      subLabel: `${v.orders} đơn`,
      color: PALETTE[i % PALETTE.length],
    }));
  }, [currentOrders, branchNameMap]);

  // 3. Biểu đồ đường doanh thu / số đơn theo giờ (08h -> 22h)
  const hourlyPoints: HourlyPoint[] = useMemo(() => {
    const pts: HourlyPoint[] = [];
    for (let h = 8; h <= 22; h++) {
      pts.push({ hour: h, label: `${String(h).padStart(2, '0')}h`, revenue: 0, orders: 0 });
    }
    for (const o of currentOrders) {
      const hr = new Date(o.createdAt).getHours();
      const clamped = Math.max(8, Math.min(22, hr));
      const p = pts[clamped - 8];
      if (p) {
        p.revenue += o.finalTotal;
        p.orders += 1;
      }
    }
    return pts;
  }, [currentOrders]);

  // 4. Báo cáo doanh thu theo nhân viên
  const staffSlices: DonutSlice[] = useMemo(() => {
    const bucket = new Map<string, { revenue: number; orders: number }>();
    for (const o of currentOrders) {
      const name = o.staffName || 'Thu ngân 1';
      const prev = bucket.get(name) ?? { revenue: 0, orders: 0 };
      prev.revenue += o.finalTotal;
      prev.orders += 1;
      bucket.set(name, prev);
    }
    return Array.from(bucket.entries())
      .sort((a, b) => b[1].revenue - a[1].revenue)
      .map(([name, v], i) => ({
        id: name,
        label: name,
        value: v.revenue,
        subLabel: `${v.orders} đơn`,
        color: PALETTE[i % PALETTE.length],
      }));
  }, [currentOrders]);

  // 5. Biểu đồ tròn doanh thu theo ngành hàng
  const categorySlices: DonutSlice[] = useMemo(() => {
    const menuCatMap = new Map<string, string>();
    for (const m of state.menuItems) menuCatMap.set(m.id, m.category);

    const bucket = new Map<string, { revenue: number; qty: number }>();
    for (const o of currentOrders) {
      for (const item of o.items) {
        const cat = menuCatMap.get(item.menuItemId) || (item.isBuffetPackage ? 'Combo Buffet' : 'Món khác');
        const prev = bucket.get(cat) ?? { revenue: 0, qty: 0 };
        prev.revenue += item.unitPrice * item.quantity;
        prev.qty += item.quantity;
        bucket.set(cat, prev);
      }
    }
    return Array.from(bucket.entries())
      .sort((a, b) => b[1].revenue - a[1].revenue)
      .map(([cat, v], i) => ({
        id: cat,
        label: cat,
        value: v.revenue,
        subLabel: `${v.qty} món/vé`,
        color: PALETTE[i % PALETTE.length],
      }));
  }, [currentOrders, state.menuItems]);

  // 6. Biểu đồ tròn hình thức thanh toán (Chuyển khoản, Tiền mặt, Cà thẻ)
  const paymentSlices: DonutSlice[] = useMemo(() => {
    const bucket = {
      vietqr: { rev: 0, orders: 0 },
      cash: { rev: 0, orders: 0 },
      card_ewallet: { rev: 0, orders: 0 },
    };
    for (const o of currentOrders) {
      bucket[o.paymentMethod].rev += o.finalTotal;
      bucket[o.paymentMethod].orders += 1;
    }
    return [
      { id: 'vietqr', label: 'Chuyển khoản', value: bucket.vietqr.rev, subLabel: `${bucket.vietqr.orders} đơn`, color: '#1F7A5A' },
      { id: 'cash', label: 'Tiền mặt', value: bucket.cash.rev, subLabel: `${bucket.cash.orders} đơn`, color: '#D4AF37' },
      { id: 'card_ewallet', label: 'Cà thẻ / Ví', value: bucket.card_ewallet.rev, subLabel: `${bucket.card_ewallet.orders} đơn`, color: '#14110E' },
    ];
  }, [currentOrders]);

  // 0. Biểu đồ tròn đầu tiên: Kênh bán (Bán tại quán / ShopeeFood / GrabFood)
  const channelSlices: DonutSlice[] = useMemo(() => {
    const bucket = {
      dine_in: { rev: 0, orders: 0 },
      shopee: { rev: 0, orders: 0 },
      grab: { rev: 0, orders: 0 },
      other: { rev: 0, orders: 0 },
    };
    for (const o of currentOrders) {
      const keyStr = `${o.channelId || ''} ${o.channelName || ''}`.toLowerCase();
      if (keyStr.includes('shopee')) {
        bucket.shopee.rev += o.finalTotal;
        bucket.shopee.orders += 1;
      } else if (keyStr.includes('grab')) {
        bucket.grab.rev += o.finalTotal;
        bucket.grab.orders += 1;
      } else if (o.orderType === 'delivery') {
        bucket.other.rev += o.finalTotal;
        bucket.other.orders += 1;
      } else {
        bucket.dine_in.rev += o.finalTotal;
        bucket.dine_in.orders += 1;
      }
    }
    const base: DonutSlice[] = [
      { id: 'dine_in', label: 'Bán tại quán', value: bucket.dine_in.rev, subLabel: `${bucket.dine_in.orders} đơn`, color: '#D4AF37' },
      { id: 'shopee', label: 'ShopeeFood', value: bucket.shopee.rev, subLabel: `${bucket.shopee.orders} đơn`, color: '#EE4D2D' },
      { id: 'grab', label: 'GrabFood', value: bucket.grab.rev, subLabel: `${bucket.grab.orders} đơn`, color: '#00B14F' },
    ];
    if (bucket.other.rev > 0) {
      base.push({ id: 'other', label: 'App khác', value: bucket.other.rev, subLabel: `${bucket.other.orders} đơn`, color: '#2563EB' });
    }
    return base;
  }, [currentOrders]);

  const showTicketsTab = isBuffetActive || buffetTickets > 0;
  const cardWidthClass = isMobileLayout
    ? 'w-[calc(100%-6px)] shrink-0 snap-center'
    : 'w-[calc(50%-6px)] xl:w-[calc(33.333%-8px)] shrink-0 snap-start';

  const handleScroll = () => {
    const el = carouselRef.current;
    if (!el || el.clientWidth <= 0) return;
    const idx = Math.round(el.scrollLeft / (el.clientWidth * 0.92));
    setActiveSlide(Math.max(0, Math.min(6, idx)));
  };

  const scrollToSlide = (idx: number) => {
    const el = carouselRef.current;
    if (!el) return;
    const child = el.children[idx] as HTMLElement | undefined;
    child?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    setActiveSlide(idx);
  };

  return (
    <div className="space-y-3.5">
      {/* 1. Hai ô lọc trên cùng: Ngày & Chi nhánh */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="relative bg-white rounded-2xl border border-[#E5E0D7] px-3 py-2 flex items-center gap-2 shadow-sm">
          <Calendar className="w-4 h-4 text-[#B5891B] shrink-0" />
          <select
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value as DatePreset)}
            className="w-full bg-transparent text-[12.5px] font-extrabold text-[#1E1B18] focus:outline-none truncate"
            aria-label="Chọn khoảng ngày"
          >
            <option value="today">Hôm nay</option>
            <option value="yesterday">Hôm qua</option>
            <option value="this_month">Tháng này</option>
            <option value="last_month">Tháng trước</option>
            <option value="custom">Tùy chọn ngày...</option>
          </select>
        </div>

        <div className="relative bg-white rounded-2xl border border-[#E5E0D7] px-3 py-2 flex items-center gap-2 shadow-sm">
          <Building2 className="w-4 h-4 text-[#1F7A5A] shrink-0" />
          <select
            value={effectiveBranchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="w-full bg-transparent text-[12.5px] font-extrabold text-[#1E1B18] focus:outline-none truncate"
            aria-label="Chọn chi nhánh"
          >
            {(allowedBranchIds === null || branches.length > 1) && (
              <option value="all">
                {allowedBranchIds === null ? 'Tất cả chi nhánh' : 'Chi nhánh được giao'}
              </option>
            )}
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {datePreset === 'custom' && (
        <div className="grid grid-cols-2 gap-2 bg-white rounded-2xl border border-[#E5E0D7] p-2.5">
          <label className="text-[11px] font-bold text-[#665E55] flex flex-col gap-1">
            Từ ngày
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] text-[12px] text-[#1E1B18]"
            />
          </label>
          <label className="text-[11px] font-bold text-[#665E55] flex flex-col gap-1">
            Đến ngày
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] text-[12px] text-[#1E1B18]"
            />
          </label>
        </div>
      )}

      {/* 2. Khối Gold hợp nhất: Trái (Doanh số bán) | Phải (Lợi nhuận có nút mắt ẩn/hiện) */}
      <div className="rounded-3xl bg-gradient-to-br from-[#F9E498] via-[#E5BE52] to-[#C69320] text-[#14110E] border border-[#F3D97C] p-4 sm:p-5 shadow-md shadow-[#B8861A]/25 relative overflow-hidden">
        <div className="pointer-events-none absolute -top-12 -left-10 w-44 h-44 rounded-full bg-white/30 blur-2xl" />
        <div className="relative grid grid-cols-2 divide-x divide-[#14110E]/15">
          {/* Cột trái: Doanh số bán */}
          <div className="pr-3 sm:pr-4 flex flex-col justify-between min-h-[126px]">
            <div className="text-[11.5px] font-medium text-[#14110E]/80 tabular-nums leading-snug">
              <span>{orderCount} đơn hàng</span>
              {showTicketsTab && (
                <>
                  <span className="mx-1 text-[#14110E]/45">|</span>
                  <span className="text-[#14110E] font-semibold">{buffetTickets} vé buffet</span>
                </>
              )}
            </div>
            <div className="my-1.5">
              <div className="text-[11px] uppercase tracking-wider text-[#14110E]/70 font-medium">
                Doanh số bán
              </div>
              <div className="text-[30px] sm:text-[36px] font-semibold text-[#14110E] tabular-nums leading-none mt-1 tracking-tight">
                {formatCompactVnd(revenue)}
              </div>
            </div>
            <div
              className={`inline-flex items-center gap-1 text-[10.5px] sm:text-[11px] font-medium tabular-nums bg-[#14110E]/10 px-2 py-1 rounded-xl w-fit max-w-full leading-snug ${
                isUp ? 'text-[#0F5132]' : 'text-[#991B1B]'
              }`}
            >
              {isUp ? <TrendingUp className="w-3.5 h-3.5 shrink-0" /> : <TrendingDown className="w-3.5 h-3.5 shrink-0" />}
              <span>
                {isUp ? '+' : ''}
                {Math.round(deltaPct)}% {range.compareLabel}
              </span>
            </div>
          </div>

          {/* Cột phải: Lợi nhuận (mặc định ẩn, bấm vào bất kỳ đâu trong ô để hiện/ẩn) */}
          <div
            onClick={canViewProfit ? toggleHideProfit : undefined}
            role={canViewProfit ? 'button' : undefined}
            tabIndex={canViewProfit ? 0 : undefined}
            onKeyDown={
              canViewProfit
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleHideProfit();
                    }
                  }
                : undefined
            }
            className={`pl-3 sm:pl-4 flex flex-col justify-between min-h-[126px] ${
              canViewProfit ? 'cursor-pointer select-none active:opacity-85 transition-opacity' : ''
            }`}
            aria-label={
              canViewProfit ? (hideProfit ? 'Bấm để hiện lợi nhuận' : 'Bấm để ẩn lợi nhuận') : undefined
            }
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-medium text-[#14110E]/75 uppercase tracking-wider">
                Lợi nhuận
              </span>
              {canViewProfit ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleHideProfit();
                  }}
                  className="p-1.5 rounded-xl bg-[#14110E]/10 hover:bg-[#14110E]/18 text-[#14110E] transition-colors"
                  title={hideProfit ? 'Hiện lợi nhuận' : 'Ẩn lợi nhuận'}
                  aria-label={hideProfit ? 'Hiện lợi nhuận' : 'Ẩn lợi nhuận'}
                >
                  {hideProfit ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              ) : (
                <span
                  className="p-1.5 rounded-xl bg-[#14110E]/10 text-[#14110E]/65"
                  title="Chỉ Quản Trị xem được lợi nhuận"
                >
                  <Lock className="w-3.5 h-3.5" />
                </span>
              )}
            </div>
            <div className="my-1.5">
              <div
                className={`text-[30px] sm:text-[36px] font-semibold tabular-nums leading-none tracking-tight ${
                  effectiveHideProfit ? 'text-[#14110E]/45' : profit >= 0 ? 'text-[#14110E]' : 'text-[#991B1B]'
                }`}
              >
                {effectiveHideProfit ? '••••••' : formatCompactVnd(profit)}
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 text-[10.5px] sm:text-[11px] font-medium tabular-nums bg-[#14110E]/10 px-2 py-1 rounded-xl w-fit max-w-full leading-snug">
              {!canViewProfit ? (
                <span className="text-[#14110E]/70">Chỉ Quản Trị xem</span>
              ) : effectiveHideProfit ? (
                <span className="text-[#14110E]/80">Tỷ suất: ••% • Bấm để hiện</span>
              ) : (
                <span className={profitMargin >= 0 ? 'text-[#0F5132]' : 'text-[#991B1B]'}>
                  Lợi nhuận: {Math.round(profitMargin)}%
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Hướng dẫn nhanh liên kết ShopeeFood & GrabFood khi mới vào app */}
      {!guideDismissed && (
        <div className="rounded-2xl bg-white border border-[#D4AF37]/45 px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#14110E] text-[#F3CF6B] flex items-center justify-center shrink-0">
              <Link2 className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[12.5px] font-semibold text-[#1E1B18] leading-snug">
                Liên kết ShopeeFood &amp; GrabFood
              </div>
              <div className="text-[11px] text-[#665E55] leading-snug">
                Cài phí sàn, mở nhanh app đối tác &amp; đối soát tiền thực nhận (0đ).
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenDeliveryPartners}
              className="px-2.5 py-1.5 rounded-xl bg-[#14110E] text-[#F3CF6B] text-[11px] font-medium whitespace-nowrap"
            >
              Hướng dẫn
            </button>
            <button
              type="button"
              onClick={dismissGuide}
              className="p-1 rounded-lg text-[#8C8276] hover:bg-[#F7F5F0]"
              aria-label="Ẩn gợi ý liên kết"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 3. Dải 7 biểu đồ vuốt ngang */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[14px] font-black text-[#1E1B18]">Báo cáo trực quan</h2>
          <span className="text-[11px] font-semibold text-[#8C8276]">Vuốt ngang để xem 7 biểu đồ →</span>
        </div>

        <div
          ref={carouselRef}
          onScroll={handleScroll}
          className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1"
        >
          {/* Biểu đồ 1 (Đầu tiên): Tròn theo kênh bán — Tại quán / ShopeeFood / GrabFood */}
          <div className={cardWidthClass}>
            <DonutChartCard
              title="Theo kênh bán"
              subtitle="Tại quán • ShopeeFood • GrabFood"
              slices={channelSlices}
              centerLabel="Kênh bán"
              formatDetailValue={formatVnd}
              headerRight={
                <button
                  type="button"
                  onClick={onOpenDeliveryPartners}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FCF5DE] border border-[#D4AF37]/45 text-[#7D4D06] text-[10.5px] font-medium hover:bg-[#F7E8B6]"
                >
                  <Link2 className="w-3 h-3" /> Liên kết
                </button>
              }
            />
          </div>

          {/* Biểu đồ 2: Tròn theo ngày (Doanh thu / Số đơn / Số vé) */}
          <div className={cardWidthClass}>
            <DonutChartCard
              title="Theo ngày"
              subtitle={
                dailyMetric === 'revenue'
                  ? 'Doanh thu từng ngày'
                  : dailyMetric === 'orders'
                  ? 'Số đơn hàng từng ngày'
                  : 'Số vé Buffet từng ngày'
              }
              slices={dailySlices}
              centerLabel={dailyMetric === 'revenue' ? 'Doanh thu' : dailyMetric === 'orders' ? 'Tổng đơn' : 'Tổng vé'}
              formatValue={
                dailyMetric === 'revenue'
                  ? (v) => formatCompactVnd(v)
                  : (v) => `${Math.round(v)}`
              }
              formatDetailValue={
                dailyMetric === 'revenue'
                  ? formatVnd
                  : dailyMetric === 'orders'
                  ? (v) => `${Math.round(v)} đơn`
                  : (v) => `${Math.round(v)} vé`
              }
              headerRight={
                <div className="inline-flex bg-[#F7F5F0] p-0.5 rounded-lg border border-[#E5E0D7]">
                  <button
                    type="button"
                    onClick={() => setDailyMetric('revenue')}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      dailyMetric === 'revenue' ? 'bg-[#14110E] text-[#F3CF6B]' : 'text-[#665E55]'
                    }`}
                  >
                    DT
                  </button>
                  <button
                    type="button"
                    onClick={() => setDailyMetric('orders')}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      dailyMetric === 'orders' ? 'bg-[#14110E] text-[#F3CF6B]' : 'text-[#665E55]'
                    }`}
                  >
                    Đơn
                  </button>
                  {showTicketsTab && (
                    <button
                      type="button"
                      onClick={() => setDailyMetric('tickets')}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        dailyMetric === 'tickets' ? 'bg-[#14110E] text-[#F3CF6B]' : 'text-[#665E55]'
                      }`}
                    >
                      Vé
                    </button>
                  )}
                </div>
              }
            />
          </div>

          {/* Biểu đồ 2: Doanh thu theo chi nhánh */}
          <div className={cardWidthClass}>
            <DonutChartCard
              title="Theo chi nhánh"
              subtitle="Tỷ trọng doanh thu từng cửa hàng"
              slices={branchSlices}
              centerLabel="Chi nhánh"
              formatDetailValue={formatVnd}
            />
          </div>

          {/* Biểu đồ 3: Đường doanh thu / số đơn theo giờ */}
          <div className={cardWidthClass}>
            <HourlyLineChartCard points={hourlyPoints} />
          </div>

          {/* Biểu đồ 4: Doanh thu theo nhân viên */}
          <div className={cardWidthClass}>
            <DonutChartCard
              title="Theo nhân viên"
              subtitle="Doanh số & số đơn từng bạn"
              slices={staffSlices}
              centerLabel="Nhân viên"
              formatDetailValue={formatVnd}
            />
          </div>

          {/* Biểu đồ 5: Doanh thu theo ngành hàng */}
          <div className={cardWidthClass}>
            <DonutChartCard
              title="Theo ngành hàng"
              subtitle="Nhóm món đóng góp doanh thu"
              slices={categorySlices}
              centerLabel="Ngành hàng"
              formatDetailValue={formatVnd}
            />
          </div>

          {/* Biểu đồ 6: Hình thức thanh toán */}
          <div className={cardWidthClass}>
            <DonutChartCard
              title="Hình thức thanh toán"
              subtitle="Chuyển khoản • Tiền mặt • Cà thẻ"
              slices={paymentSlices}
              centerLabel="Thanh toán"
              formatDetailValue={formatVnd}
            />
          </div>
        </div>

        {/* Chấm chỉ báo slide */}
        <div className="flex items-center justify-center gap-1.5 pt-1">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => scrollToSlide(i)}
              aria-label={`Xem biểu đồ ${i + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                activeSlide === i ? 'w-6 bg-[#D4AF37]' : 'w-1.5 bg-[#D5CEC3]'
              }`}
            />
          ))}
        </div>
      </div>

      {/* 4. Cẩm nang vận hành & Máy tính điểm hòa vốn (gộp từ tab Cẩm nang cũ) */}
      <div className="pt-3 mt-1 border-t border-[#E5E0D7] space-y-3">
        <div className="flex items-center gap-2 px-0.5">
          <span className="w-7 h-7 rounded-xl bg-[#14110E] text-[#F3CF6B] flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-[15px] font-black text-[#1E1B18] leading-tight">
              Cẩm nang vận hành &amp; Điểm hòa vốn
            </h2>
            <p className="text-[11px] text-[#8C8276]">
              Phương pháp tính giá vốn, mẹo chống thất thoát và dự phóng lợi nhuận
            </p>
          </div>
        </div>
        <PlaybookView
          activeModel={model}
          isMobileLayout={isMobileLayout}
          onSwitchModel={onSwitchModel}
        />
      </div>
    </div>
  );
};
