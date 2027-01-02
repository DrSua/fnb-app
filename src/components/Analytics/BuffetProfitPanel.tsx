import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  PackageMinus,
  Save,
  Settings2,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { BuffetCostingMode, BuffetCostPool, StoreState } from '../../types/fnb';
import { calcBuffetShiftProfit, getEffectiveBuffetCostingMode } from '../../engine/calculations';
import { formatNumber, formatPercent, formatVnd } from '../../utils/format';
import { MoneyInput } from '../common/MoneyInput';

interface BuffetProfitPanelProps {
  state: StoreState;
  isMobileLayout?: boolean;
  onSaveClosing: (
    closingCounts: Record<string, number>,
    useQuickPoolB: boolean,
    allowancePerPax: number
  ) => void;
  onChangeCostingMode: (mode: BuffetCostingMode) => void;
  onOpenTrayOut: () => void;
  onOpenBuffetConfig: () => void;
  onGoToStocktake: () => void;
}

const POOL_META: { id: BuffetCostPool; title: string; subtitle: string; badgeCls: string }[] = [
  {
    id: 'pool_standard',
    title: 'Rổ 1 — Quầy chung (mọi hạng vé)',
    subtitle: 'Mọi khách mua vé đều được ăn — chia đều theo tổng khách quy đổi (eq)',
    badgeCls: 'bg-[#E6F4EE] text-[#1F7A5A]',
  },
  {
    id: 'pool_premium',
    title: 'Rổ 2 — Hạng nâng cấp (VD: Lẩu Viên +10K / Hải Sản 289K)',
    subtitle: 'Chỉ chia cho khách mua vé nâng cấp trở lên — không đổ oan sang vé thường',
    badgeCls: 'bg-[#FDEEE9] text-[#D95D39]',
  },
  {
    id: 'pool_vip',
    title: 'Rổ 3 — Chỉ dành cho Vé VIP',
    subtitle: 'Wagyu, Sashimi cá hồi, tôm càng xanh — tính 100% cho khách Vé VIP',
    badgeCls: 'bg-[#F4E6EE] text-[#7B3458]',
  },
];

export const BuffetProfitPanel: React.FC<BuffetProfitPanelProps> = ({
  state,
  isMobileLayout = false,
  onSaveClosing,
  onChangeCostingMode,
  onOpenTrayOut,
  onOpenBuffetConfig,
  onGoToStocktake,
}) => {
  const tiers = state.buffetTiers ?? [];
  const costingMode: BuffetCostingMode = getEffectiveBuffetCostingMode(state);

  const [closingDraft, setClosingDraft] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    state.ingredients.forEach((ing) => {
      if (!ing.buffetPool || ing.buffetPool === 'addon_direct') return;
      const val = state.buffetClosingCounts?.[ing.id] ?? ing.currentStock;
      init[ing.id] = String(Math.round(val));
    });
    return init;
  });
  const [useQuickMode, setUseQuickMode] = useState<boolean>(Boolean(state.buffetUseQuickPoolB));
  const [allowance, setAllowance] = useState<number>(state.buffetPoolBAllowancePerPax ?? 18000);
  const [savedToast, setSavedToast] = useState(false);

  const numericCounts = useMemo(() => {
    const map: Record<string, number> = {};
    Object.entries(closingDraft).forEach(([id, str]) => {
      const n = Number(str);
      if (str !== '' && Number.isFinite(n)) map[id] = Math.max(0, n);
    });
    return map;
  }, [closingDraft]);

  const purchasedByIng = useMemo(() => {
    const m = new Map<string, number>();
    for (const mv of state.stockMovements) {
      if (mv.type === 'stock_in' && mv.qtyChange > 0) {
        m.set(mv.ingredientId, (m.get(mv.ingredientId) ?? 0) + mv.qtyChange);
      }
    }
    return m;
  }, [state.stockMovements]);

  const trayOutByIng = useMemo(() => {
    const m = new Map<string, { qty: number; cost: number; count: number }>();
    for (const mv of state.stockMovements) {
      if (mv.type !== 'tray_out') continue;
      const prev = m.get(mv.ingredientId) ?? { qty: 0, cost: 0, count: 0 };
      prev.qty += Math.abs(mv.qtyChange);
      prev.cost += Math.abs(mv.totalValue);
      prev.count += 1;
      m.set(mv.ingredientId, prev);
    }
    return m;
  }, [state.stockMovements]);

  const profit = useMemo(
    () =>
      calcBuffetShiftProfit({
        orders: state.orders,
        ingredients: state.ingredients,
        stockMovements: state.stockMovements,
        tiers,
        closingCounts: numericCounts,
        dailyFixedCost: state.settings.dailyFixedCost,
        costingMode,
        useQuickPoolB: useQuickMode,
        poolBAllowancePerPax: allowance,
      }),
    [
      state.orders,
      state.ingredients,
      state.stockMovements,
      tiers,
      numericCounts,
      state.settings.dailyFixedCost,
      costingMode,
      useQuickMode,
      allowance,
    ]
  );

  const handleSave = () => {
    onSaveClosing(numericCounts, useQuickMode, allowance);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  if (tiers.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl border-2 border-[#D95D39]/30 overflow-hidden shadow-sm">
      {/* Header */}
      <div className="px-5 py-4 bg-[#1E1B18] text-white flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D4AF37]/25 text-[#F3CF6B] text-[11px] font-bold mb-1">
            <Sparkles className="w-3.5 h-3.5" /> {state.buffetService?.name || 'Combo Buffet Tự Chọn'} — Tính lãi riêng
          </div>
          <h3 className="font-black text-lg">
            {costingMode === 'tray_issue'
              ? 'Phương pháp: Quét xuất bịch tủ đông ra quầy = Tính chi phí ngày'
              : 'Phương pháp: Chốt cân cuối ca theo rổ hạng vé'}
          </h3>
          <p className="text-[12px] text-[#C8C0B4] mt-0.5">
            {costingMode === 'tray_issue'
              ? 'Phù hợp quán nhỏ nhiều món lẻ (viên chiên 69K–79K): Xé bịch nào quét mã bịch đó. Hàng dư trên khay cuối ngày chuyển sang mai bán tiếp!'
              : 'Công thức: Thực xuất = Tồn đầu ca + Nhập trong ca − Tồn cuối ca. Phù hợp Buffet thịt/hải sản cao cấp.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenBuffetConfig}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#F3CF6B] text-[12px] font-bold"
          >
            <Settings2 className="w-4 h-4" /> Cấu hình gói
          </button>
          {costingMode === 'tray_issue' ? (
            <>
              <button
                type="button"
                onClick={onGoToStocktake}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[12px] font-bold"
              >
                <ClipboardCheck className="w-4 h-4" /> Kiểm tồn nguyên bịch
              </button>
              <button
                type="button"
                onClick={onOpenTrayOut}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white text-[12.5px] font-bold"
              >
                <PackageMinus className="w-4 h-4" /> Quét xuất quầy
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white text-[12.5px] font-bold"
            >
              {savedToast ? <CheckCircle2 className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              {savedToast ? 'Đã lưu số cân!' : 'Lưu số cân chốt ca'}
            </button>
          )}
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Thanh chuyển đổi 2 phương pháp tính lãi Buffet */}
        <div
          className={`bg-[#F7F5F0] p-1.5 rounded-2xl border border-[#E5E0D7] grid ${
            isMobileLayout ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
          } gap-1.5`}
        >
          <button
            type="button"
            onClick={() => onChangeCostingMode('tray_issue')}
            className={`px-4 py-2.5 rounded-xl text-[12.5px] font-bold text-left transition-all ${
              costingMode === 'tray_issue'
                ? 'bg-[#1E1B18] text-white shadow-sm'
                : 'text-[#665E55] hover:bg-white'
            }`}
          >
            <div>Xuất bịch ra quầy = Tính vốn ngay (Quán nhỏ)</div>
            <div className={`text-[10.5px] font-normal mt-0.5 ${costingMode === 'tray_issue' ? 'text-[#C8C0B4]' : 'text-[#8C8276]'}`}>
              Không cân 100 khay lẻ cuối ngày • Tồn kho chỉ đếm bịch nguyên tủ đông
            </div>
          </button>
          <button
            type="button"
            onClick={() => onChangeCostingMode('periodic_weigh')}
            className={`px-4 py-2.5 rounded-xl text-[12.5px] font-bold text-left transition-all ${
              costingMode === 'periodic_weigh'
                ? 'bg-[#1E1B18] text-white shadow-sm'
                : 'text-[#665E55] hover:bg-white'
            }`}
          >
            <div>Chốt cân cuối ca (Đầu + Nhập − Cuối)</div>
            <div className={`text-[10.5px] font-normal mt-0.5 ${costingMode === 'periodic_weigh' ? 'text-[#C8C0B4]' : 'text-[#8C8276]'}`}>
              Chính xác tuyệt đối cho Buffet thịt/hải sản giá cao (199K–399K)
            </div>
          </button>
        </div>

        {/* Tóm tắt KPI theo lượt khách */}
        <div className={`grid grid-cols-2 ${isMobileLayout ? 'gap-2.5' : 'lg:grid-cols-4 gap-3'}`}>
          <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] p-3">
            <div className="text-[11px] font-semibold text-[#665E55]">Khách / Quy đổi</div>
            <div className={`${isMobileLayout ? 'text-[16px]' : 'text-xl'} font-black text-[#1E1B18] tabular-nums mt-0.5`}>
              {profit.totalPax} <span className="text-[11.5px] font-semibold text-[#665E55]">({profit.totalEquivalentPax} eq)</span>
            </div>
          </div>
          <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] p-3">
            <div className="text-[11px] font-semibold text-[#665E55]">
              {costingMode === 'tray_issue' ? 'Vốn xuất quầy / eq' : 'Vốn thực / eq'}
            </div>
            <div className={`${isMobileLayout ? 'text-[16px]' : 'text-xl'} font-black text-[#D95D39] tabular-nums mt-0.5`}>
              {formatVnd(profit.actualCostPerPax)}
            </div>
            {costingMode === 'tray_issue' && (
              <div className="text-[10px] text-[#8C8276] mt-0.5">
                {profit.trayOutPackCount} bịch/gói hôm nay
              </div>
            )}
          </div>
          <div className="rounded-xl bg-[#E6F4EE] border border-[#1F7A5A]/25 p-3">
            <div className="text-[11px] font-semibold text-[#1F7A5A]">Lãi gộp vé / eq</div>
            <div className={`${isMobileLayout ? 'text-[16px]' : 'text-xl'} font-black text-[#1F7A5A] tabular-nums mt-0.5`}>
              {formatVnd(profit.grossProfitPerPax)}
            </div>
          </div>
          <div className="rounded-xl bg-[#1E1B18] text-white p-3">
            <div className="text-[11px] font-semibold text-[#C8C0B4]">Lãi ròng (sau CP cố định)</div>
            <div
              className={`${isMobileLayout ? 'text-[16px]' : 'text-xl'} font-black tabular-nums mt-0.5 ${
                profit.netProfitAfterFixed >= 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
              }`}
            >
              {formatVnd(profit.netProfitAfterFixed)}
            </div>
          </div>
        </div>

        {/* Tách riêng doanh thu & lãi món thường (BOM) khi quán bán kết hợp */}
        {profit.totalAddonRevenue > 0 && (
          <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E0D7] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-bold text-[#1E1B18]">
              Món lẻ / Đồ uống ngoài vé Buffet (trừ kho BOM):
            </span>
            <div className="flex flex-wrap items-center gap-3 tabular-nums">
              <span>DT: <strong>{formatVnd(profit.totalAddonRevenue)}</strong></span>
              <span>Vốn: <strong className="text-[#D95D39]">{formatVnd(profit.addonDirectCost)}</strong></span>
              <span>Lãi gộp: <strong className="text-[#1F7A5A]">{formatVnd(profit.totalAddonRevenue - profit.addonDirectCost)}</strong></span>
            </div>
          </div>
        )}

        {/* Bảng Lãi/Lỗ Riêng Từng Hạng Vé */}
        <div>
          <h4 className="font-bold text-[14px] text-[#1E1B18] mb-2.5">
            1. Kết quả lãi/lỗ theo từng hạng vé
          </h4>
          {/* Thẻ dọc gọn trên điện thoại */}
          <div className={isMobileLayout ? 'space-y-2' : 'md:hidden space-y-2'}>
            {profit.tiers.map((row) => {
              const statusCls =
                row.status === 'healthy'
                  ? 'bg-[#E6F4EE] text-[#1F7A5A]'
                  : row.status === 'warning'
                  ? 'bg-[#FEF4DF] text-[#9A6008]'
                  : 'bg-[#FDEAEA] text-[#C93B3B]';
              return (
                <div key={row.tierId} className="rounded-2xl border border-[#E5E0D7] bg-white p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-[13.5px] text-[#1E1B18]">{row.tierName}</div>
                      <div className="text-[11px] text-[#665E55] tabular-nums">
                        <strong>{row.adultPax}</strong> NL / <strong>{row.childPax}</strong> TE ({row.equivalentPax} eq)
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold whitespace-nowrap shrink-0 ${statusCls}`}>
                      FC {formatPercent(row.foodCostPercent)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 bg-[#FAF8F5] rounded-xl px-2.5 py-1.5 text-[11px] border border-[#EFECE6] tabular-nums">
                    <div>
                      <div className="text-[10px] text-[#8C8276]">Doanh thu</div>
                      <div className="font-bold text-[#1E1B18]">{formatVnd(row.ticketRevenue)}</div>
                    </div>
                    <div className="text-center border-x border-[#E5E0D7] px-1">
                      <div className="text-[10px] text-[#8C8276]">Vốn / NL</div>
                      <div className="font-bold text-[#D95D39]">{formatVnd(row.costPerAdultPax)}</div>
                      <div className="text-[9.5px] text-[#8C8276]">Tổng {formatVnd(row.allocatedCost)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-[#8C8276]">Lãi gộp</div>
                      <div className="font-extrabold text-[#1F7A5A]">{formatVnd(row.grossProfit)}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className={isMobileLayout ? 'hidden' : 'hidden md:block overflow-x-auto rounded-2xl border border-[#E5E0D7]'}>
            <table className="w-full text-left text-[12.5px]">
              <thead className="bg-[#FAF8F5] text-[#665E55] text-[11px] uppercase border-b border-[#E5E0D7]">
                <tr>
                  <th className="py-2.5 px-3.5">Hạng vé</th>
                  <th className="py-2.5 px-3 text-center">Khách (NL / TE)</th>
                  <th className="py-2.5 px-3 text-right">Doanh thu vé</th>
                  <th className="py-2.5 px-3 text-right">Giá vốn phân bổ</th>
                  <th className="py-2.5 px-3 text-right">Vốn thực / khách NL</th>
                  <th className="py-2.5 px-3 text-right">Lãi gộp</th>
                  <th className="py-2.5 px-3.5 text-center">Food Cost %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EFE9]">
                {profit.tiers.map((row) => {
                  const statusCls =
                    row.status === 'healthy'
                      ? 'bg-[#E6F4EE] text-[#1F7A5A]'
                      : row.status === 'warning'
                      ? 'bg-[#FEF4DF] text-[#9A6008]'
                      : 'bg-[#FDEAEA] text-[#C93B3B]';
                  return (
                    <tr key={row.tierId}>
                      <td className="py-3 px-3.5 font-bold text-[#1E1B18] whitespace-nowrap">
                        {row.tierName}
                      </td>
                      <td className="py-3 px-3 text-center tabular-nums">
                        <strong>{row.adultPax}</strong> NL / <strong>{row.childPax}</strong> TE
                        <span className="text-[11px] text-[#8C8276] block">({row.equivalentPax} eq)</span>
                      </td>
                      <td className="py-3 px-3 text-right font-bold tabular-nums">{formatVnd(row.ticketRevenue)}</td>
                      <td className="py-3 px-3 text-right tabular-nums text-[#665E55]">{formatVnd(row.allocatedCost)}</td>
                      <td className="py-3 px-3 text-right font-bold tabular-nums text-[#D95D39]">
                        {formatVnd(row.costPerAdultPax)}
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold tabular-nums text-[#1F7A5A]">
                        {formatVnd(row.grossProfit)}
                      </td>
                      <td className="py-3 px-3.5 text-center whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusCls}`}>
                          {formatPercent(row.foodCostPercent)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Phân tích hiệu quả nâng hạng vé (VD: +10K thêm Lẩu Viên) */}
          {profit.upgradeDeltas.length > 0 && (
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {profit.upgradeDeltas.map((d) => (
                <div
                  key={`${d.fromTierId}_${d.toTierId}`}
                  className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${
                    d.isProfitable
                      ? 'bg-[#E6F4EE]/70 border-[#1F7A5A]/25'
                      : 'bg-[#FDEAEA]/80 border-[#C93B3B]/30'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[12px] font-bold text-[#1E1B18] flex items-center gap-1.5">
                      <TrendingUp className={`w-4 h-4 shrink-0 ${d.isProfitable ? 'text-[#1F7A5A]' : 'text-[#C93B3B]'}`} />
                      <span>
                        Hiệu quả nâng vé: {d.fromTierName} → {d.toTierName}
                      </span>
                    </div>
                    <div className="text-[11.5px] text-[#665E55] mt-0.5">
                      Thu thêm <strong>+{formatVnd(d.upgradePriceDelta)}</strong> • Vốn rổ nâng thêm{' '}
                      <strong>{formatVnd(d.extraCostPerAdultPax)}/khách</strong>
                    </div>
                  </div>
                  <div
                    className={`text-right shrink-0 ${
                      d.isProfitable ? 'text-[#1F7A5A]' : 'text-[#C93B3B]'
                    }`}
                  >
                    <div className="text-[10.5px] font-semibold">
                      {d.isProfitable ? 'Lãi thêm' : 'Bị lỗ'}
                    </div>
                    <div className="text-[15px] font-extrabold tabular-nums">
                      {d.extraProfitPerAdultPax >= 0 ? '+' : ''}
                      {formatVnd(d.extraProfitPerAdultPax)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {profit.unallocatedOverflowCost > 0 && (
            <div className="mt-2 px-3.5 py-2 rounded-xl bg-[#FDEAEA] text-[#C93B3B] text-[12px] font-bold">
              Cảnh báo thất thoát: Phát sinh {formatVnd(profit.unallocatedOverflowCost)} nguyên liệu rổ cao nhưng chưa bán được vé hạng tương ứng!
            </div>
          )}
        </div>

        {/* PHẦN 2: Tuỳ theo phương pháp đang chọn */}
        {costingMode === 'tray_issue' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-bold text-[14px] text-[#1E1B18]">
                2. Hàng nguyên bịch đã quét xuất từ tủ đông ra quầy hôm nay
              </h4>
              <button
                type="button"
                onClick={onOpenTrayOut}
                className="text-[12px] font-bold text-[#D95D39] hover:underline inline-flex items-center gap-1"
              >
                <PackageMinus className="w-3.5 h-3.5" /> + Quét xuất thêm bịch
              </button>
            </div>

            {POOL_META.map((pool) => {
              const poolItems = state.ingredients.filter((i) => i.buffetPool === pool.id);
              if (poolItems.length === 0) return null;
              const poolTotal = poolItems.reduce(
                (s, ing) => s + (trayOutByIng.get(ing.id)?.cost ?? 0),
                0
              );

              return (
                <div key={pool.id} className="rounded-2xl border border-[#E5E0D7] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#FAF8F5] border-b border-[#E5E0D7] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold mr-2 ${pool.badgeCls}`}>
                        {pool.title}
                      </span>
                      <span className="text-[11.5px] text-[#665E55]">{pool.subtitle}</span>
                    </div>
                    <span className="text-[12.5px] font-extrabold text-[#D95D39] tabular-nums">
                      Tổng rổ: {formatVnd(poolTotal)}
                    </span>
                  </div>
                  <div className={isMobileLayout ? 'divide-y divide-[#EFECE6]' : 'md:hidden divide-y divide-[#EFECE6]'}>
                    {poolItems.map((ing) => {
                      const issued = trayOutByIng.get(ing.id);
                      const isLow = ing.currentStock <= ing.minStock;
                      return (
                        <div key={ing.id} className="p-3 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-[12.5px] text-[#1E1B18]">{ing.name}</div>
                              {ing.barcode && (
                                <div className="text-[10px] font-mono-num text-[#8C8276]">{ing.barcode}</div>
                              )}
                            </div>
                            <div className={`text-right text-[11px] font-bold tabular-nums shrink-0 ${isLow ? 'text-[#C93B3B]' : 'text-[#1F7A5A]'}`}>
                              Tồn {formatNumber(ing.currentStock, 1)} {ing.usageUnit}
                              {isLow && <div className="text-[9.5px]">Sắp hết</div>}
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 bg-[#FAF8F5] rounded-xl px-2.5 py-1.5 text-[11px] border border-[#EFECE6] tabular-nums">
                            <div>
                              <div className="text-[9.5px] text-[#8C8276]">Đã xuất</div>
                              <div className="font-bold text-[#1E1B18]">
                                {issued ? `${formatNumber(issued.qty, 1)} ${ing.usageUnit}` : '—'}
                              </div>
                            </div>
                            <div className="text-center border-x border-[#E5E0D7] px-1">
                              <div className="text-[9.5px] text-[#8C8276]">Giá / đv</div>
                              <div className="font-semibold text-[#665E55]">{formatVnd(ing.unitCost)}</div>
                            </div>
                            <div className="text-right">
                              <div className="text-[9.5px] text-[#8C8276]">Chi phí</div>
                              <div className="font-bold text-[#D95D39]">{issued ? formatVnd(issued.cost) : '0đ'}</div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className={isMobileLayout ? 'hidden' : 'hidden md:block overflow-x-auto'}>
                    <table className="w-full text-left text-[12px]">
                      <thead className="text-[#8C8276] text-[10.5px] uppercase border-b border-[#F2EFE9]">
                        <tr>
                          <th className="py-2 px-3.5">Mặt hàng (mã vạch)</th>
                          <th className="py-2 px-2 text-right">Đã xuất quầy hôm nay</th>
                          <th className="py-2 px-2 text-right">Giá vốn / đv</th>
                          <th className="py-2 px-2 text-right">Chi phí tính hôm nay</th>
                          <th className="py-2 px-3.5 text-right">Tồn nguyên bịch tủ đông</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F2EFE9]">
                        {poolItems.map((ing) => {
                          const issued = trayOutByIng.get(ing.id);
                          const isLow = ing.currentStock <= ing.minStock;
                          return (
                            <tr key={ing.id}>
                              <td className="py-2 px-3.5 font-semibold text-[#1E1B18]">
                                {ing.name}
                                {ing.barcode && (
                                  <span className="ml-2 text-[10.5px] font-mono-num text-[#8C8276]">
                                    {ing.barcode}
                                  </span>
                                )}
                              </td>
                              <td className="py-2 px-2 text-right font-bold tabular-nums text-[#1E1B18]">
                                {issued ? `${formatNumber(issued.qty, 1)} ${ing.usageUnit}` : '—'}
                              </td>
                              <td className="py-2 px-2 text-right tabular-nums text-[#665E55]">
                                {formatVnd(ing.unitCost)}
                              </td>
                              <td className="py-2 px-2 text-right font-bold tabular-nums text-[#D95D39]">
                                {issued ? formatVnd(issued.cost) : '0đ'}
                              </td>
                              <td
                                className={`py-2 px-3.5 text-right font-bold tabular-nums ${
                                  isLow ? 'text-[#C93B3B]' : 'text-[#1F7A5A]'
                                }`}
                              >
                                {formatNumber(ing.currentStock, 1)} {ing.usageUnit}
                                {isLow ? ' (Sắp hết)' : ''}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}

            <div className="rounded-xl bg-[#FEF4DF]/60 border border-[#D98A16]/30 px-4 py-3 text-[12px] text-[#7A4B06] flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>Mẹo vận hành quán nhỏ:</strong> Hàng chiên/thả lẩu dư trên khay cuối ngày cứ để mai bán tiếp (không cần cân lẻ). Theo chu kỳ 3–7 ngày chi phí sẽ tự bù trừ cực chuẩn. Cuối tuần chỉ cần kiểm tồn <strong>bịch nguyên chưa xé trong tủ đông</strong>.
              </span>
              <button
                type="button"
                onClick={onGoToStocktake}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#D98A16]/40 text-[#9A6008] font-bold whitespace-nowrap hover:bg-[#FEF4DF]"
              >
                Kiểm tồn nguyên bịch →
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Chế độ chốt nhanh 5 phút */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FEF4DF]/60 border border-[#D98A16]/30 p-3.5">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useQuickMode}
                  onChange={(e) => setUseQuickMode(e.target.checked)}
                  className="w-4 h-4 accent-[#D95D39]"
                />
                <span className="text-[12.5px] font-bold text-[#1E1B18] inline-flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-[#C87F0E]" />
                  Chế độ chốt nhanh 5 phút (chỉ cân thịt &amp; hải sản đắt tiền)
                </span>
              </label>
              {useQuickMode && (
                <div className="flex items-center gap-2 text-[12px]">
                  <span className="text-[#665E55]">Khoán rau/lẩu/tráng miệng:</span>
                  <MoneyInput
                    min={0}
                    value={allowance}
                    onChange={setAllowance}
                    className="w-28 px-2 py-1 rounded-lg bg-white border border-[#E5E0D7] text-right font-bold tabular-nums"
                  />
                  <span className="text-[#665E55]">đ/khách quy đổi</span>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h4 className="font-bold text-[14px] text-[#1E1B18]">
                2. Chốt cân tồn cuối ca (thay đổi số cân để xem lãi từng hạng vé cập nhật ngay)
              </h4>
              {POOL_META.map((pool) => {
                const poolItems = state.ingredients.filter((i) => i.buffetPool === pool.id);
                if (poolItems.length === 0) return null;
                return (
                  <div key={pool.id} className="rounded-2xl border border-[#E5E0D7] overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#FAF8F5] border-b border-[#E5E0D7] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold mr-2 ${pool.badgeCls}`}>
                          {pool.title}
                        </span>
                        <span className="text-[11.5px] text-[#665E55]">{pool.subtitle}</span>
                      </div>
                    </div>
                    <div className={isMobileLayout ? 'divide-y divide-[#EFECE6]' : 'md:hidden divide-y divide-[#EFECE6]'}>
                      {poolItems.map((ing) => {
                        const skipped = useQuickMode && ing.costingRule === 'allocated_overhead';
                        const opening = ing.openingStock ?? ing.currentStock;
                        const purchased = purchasedByIng.get(ing.id) ?? 0;
                        const closing = numericCounts[ing.id] ?? ing.currentStock;
                        const used = Math.max(0, opening + purchased - closing);
                        const val = used * ing.unitCost;
                        return (
                          <div key={ing.id} className={`p-3 space-y-1.5 ${skipped ? 'opacity-55 bg-[#FAF8F5]' : ''}`}>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-bold text-[12.5px] text-[#1E1B18]">{ing.name}</div>
                                {skipped && <div className="text-[10px] font-bold text-[#9A6008]">Đang tính khoán nhanh</div>}
                              </div>
                              <div className="font-bold text-[12.5px] text-[#D95D39] tabular-nums shrink-0">
                                {skipped ? '—' : formatVnd(val)}
                              </div>
                            </div>
                            <div className="grid grid-cols-3 gap-1.5 bg-[#FAF8F5] rounded-xl px-2.5 py-1.5 text-[11px] border border-[#EFECE6] tabular-nums">
                              <div>
                                <div className="text-[9.5px] text-[#8C8276]">Đầu ca</div>
                                <div className="font-semibold text-[#665E55]">{formatNumber(opening, 0)} {ing.usageUnit}</div>
                              </div>
                              <div className="text-center border-x border-[#E5E0D7] px-1">
                                <div className="text-[9.5px] text-[#8C8276]">Nhập ca</div>
                                <div className="font-bold text-[#1F7A5A]">+{formatNumber(purchased, 0)}</div>
                              </div>
                              <div className="text-right">
                                <div className="text-[9.5px] text-[#8C8276]">Thực xuất</div>
                                <div className="font-bold text-[#1E1B18]">{skipped ? 'Khoán' : `${formatNumber(used, 0)} ${ing.usageUnit}`}</div>
                              </div>
                            </div>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-[#665E55] font-semibold">Cân cuối ca:</span>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  disabled={skipped}
                                  value={closingDraft[ing.id] ?? ''}
                                  onChange={(e) =>
                                    setClosingDraft((prev) => ({ ...prev, [ing.id]: e.target.value }))
                                  }
                                  className="w-20 px-2 py-1 rounded-lg border border-[#E5E0D7] bg-white text-right font-bold tabular-nums disabled:bg-[#EFECE6]"
                                />
                                <span className="text-[10.5px] text-[#665E55]">{ing.usageUnit}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className={isMobileLayout ? 'hidden' : 'hidden md:block overflow-x-auto'}>
                      <table className="w-full text-left text-[12px]">
                        <thead className="text-[#8C8276] text-[10.5px] uppercase border-b border-[#F2EFE9]">
                          <tr>
                            <th className="py-2 px-3.5">Nguyên liệu</th>
                            <th className="py-2 px-2 text-right">Đầu ca</th>
                            <th className="py-2 px-2 text-right">Nhập ca</th>
                            <th className="py-2 px-2 text-right w-40">Cân cuối ca</th>
                            <th className="py-2 px-2 text-right">Thực xuất</th>
                            <th className="py-2 px-3.5 text-right">Chi phí thực</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F2EFE9]">
                          {poolItems.map((ing) => {
                            const skipped = useQuickMode && ing.costingRule === 'allocated_overhead';
                            const opening = ing.openingStock ?? ing.currentStock;
                            const purchased = purchasedByIng.get(ing.id) ?? 0;
                            const closing = numericCounts[ing.id] ?? ing.currentStock;
                            const used = Math.max(0, opening + purchased - closing);
                            const val = used * ing.unitCost;

                            return (
                              <tr key={ing.id} className={skipped ? 'opacity-50 bg-[#FAF8F5]' : ''}>
                                <td className="py-2 px-3.5 font-semibold text-[#1E1B18]">
                                  {ing.name}
                                  {skipped && (
                                    <span className="ml-1.5 text-[10px] font-bold text-[#9A6008]">
                                      (Đang tính khoán nhanh)
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 px-2 text-right tabular-nums text-[#665E55]">
                                  {formatNumber(opening, 0)} {ing.usageUnit}
                                </td>
                                <td className="py-2 px-2 text-right tabular-nums text-[#1F7A5A]">
                                  +{formatNumber(purchased, 0)}
                                </td>
                                <td className="py-2 px-2 text-right whitespace-nowrap">
                                  <input
                                    type="number"
                                    min={0}
                                    step="any"
                                    disabled={skipped}
                                    value={closingDraft[ing.id] ?? ''}
                                    onChange={(e) =>
                                      setClosingDraft((prev) => ({ ...prev, [ing.id]: e.target.value }))
                                    }
                                    className="w-24 px-2 py-1 rounded-lg border border-[#E5E0D7] bg-[#F7F5F0] text-right font-bold tabular-nums disabled:bg-[#EFECE6]"
                                  />
                                  <span className="ml-1 text-[10.5px] text-[#665E55]">{ing.usageUnit}</span>
                                </td>
                                <td className="py-2 px-2 text-right font-bold tabular-nums">
                                  {skipped ? 'Khoán' : `${formatNumber(used, 0)} ${ing.usageUnit}`}
                                </td>
                                <td className="py-2 px-3.5 text-right font-bold tabular-nums text-[#D95D39]">
                                  {skipped ? '—' : formatVnd(val)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
