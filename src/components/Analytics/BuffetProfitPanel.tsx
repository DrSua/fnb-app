import React, { useMemo, useState } from 'react';
import { CheckCircle2, Save, Sparkles, Zap } from 'lucide-react';
import { BuffetCostPool, StoreState } from '../../types/fnb';
import { calcBuffetShiftProfit } from '../../engine/calculations';
import { formatNumber, formatPercent, formatVnd } from '../../utils/format';

interface BuffetProfitPanelProps {
  state: StoreState;
  onSaveClosing: (
    closingCounts: Record<string, number>,
    useQuickPoolB: boolean,
    allowancePerPax: number
  ) => void;
}

const POOL_META: { id: BuffetCostPool; title: string; subtitle: string; badgeCls: string }[] = [
  {
    id: 'pool_standard',
    title: 'Rổ 1 — Chung cho 3 hạng vé (199K + 289K + 399K)',
    subtitle: 'Heo, gà, viên thả lẩu, rau nấm, cốt lẩu & tráng miệng',
    badgeCls: 'bg-[#E6F4EE] text-[#1F7A5A]',
  },
  {
    id: 'pool_premium',
    title: 'Rổ 2 — Riêng vé Hải Sản (289K) & VIP (399K)',
    subtitle: 'Ba chỉ bò Mỹ, tôm sú, mực ống & hàu nướng phô mai',
    badgeCls: 'bg-[#FDEEE9] text-[#D95D39]',
  },
  {
    id: 'pool_vip',
    title: 'Rổ 3 — Chỉ dành cho vé VIP (399K)',
    subtitle: 'Bò Wagyu Nhật, Sashimi cá hồi Nauy & tôm càng xanh',
    badgeCls: 'bg-[#F4E6EE] text-[#7B3458]',
  },
];

export const BuffetProfitPanel: React.FC<BuffetProfitPanelProps> = ({ state, onSaveClosing }) => {
  const tiers = state.buffetTiers ?? [];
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

  const profit = useMemo(
    () =>
      calcBuffetShiftProfit({
        orders: state.orders,
        ingredients: state.ingredients,
        stockMovements: state.stockMovements,
        tiers,
        closingCounts: numericCounts,
        dailyFixedCost: state.settings.dailyFixedCost,
        useQuickPoolB: useQuickMode,
        poolBAllowancePerPax: allowance,
      }),
    [state.orders, state.ingredients, state.stockMovements, tiers, numericCounts, state.settings.dailyFixedCost, useQuickMode, allowance]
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
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D95D39]/30 text-[#FFB49A] text-[11px] font-bold mb-1">
            <Sparkles className="w-3.5 h-3.5" /> Phương pháp chuẩn cho Buffet Tự Chọn bán theo vé
          </div>
          <h3 className="font-extrabold text-lg">
            Tính lợi nhuận thực tế theo 3 rổ hạng vé (Chốt ca 5 phút)
          </h3>
          <p className="text-[12px] text-[#C8C0B4] mt-0.5">
            Công thức: <strong>Thực xuất = Tồn đầu ca + Nhập trong ca − Tồn cuối ca</strong>. Không cần cân từng đĩa khách gọi!
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white text-[12.5px] font-bold"
        >
          {savedToast ? <CheckCircle2 className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          {savedToast ? 'Đã lưu số cân!' : 'Lưu số cân chốt ca'}
        </button>
      </div>

      <div className="p-5 space-y-5">
        {/* Tóm tắt KPI theo lượt khách */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] p-3.5">
            <div className="text-[11px] font-semibold text-[#665E55]">Tổng khách / Quy đổi NL</div>
            <div className="text-xl font-extrabold text-[#1E1B18] tabular-nums mt-0.5">
              {profit.totalPax} khách <span className="text-[13px] font-semibold text-[#665E55]">({profit.totalEquivalentPax} eq)</span>
            </div>
          </div>
          <div className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] p-3.5">
            <div className="text-[11px] font-semibold text-[#665E55]">Giá vốn thực / khách quy đổi</div>
            <div className="text-xl font-extrabold text-[#D95D39] tabular-nums mt-0.5">
              {formatVnd(profit.actualCostPerPax)}
            </div>
          </div>
          <div className="rounded-xl bg-[#E6F4EE] border border-[#1F7A5A]/25 p-3.5">
            <div className="text-[11px] font-semibold text-[#1F7A5A]">Lãi gộp vé / khách quy đổi</div>
            <div className="text-xl font-extrabold text-[#1F7A5A] tabular-nums mt-0.5">
              {formatVnd(profit.grossProfitPerPax)}
            </div>
          </div>
          <div className="rounded-xl bg-[#1E1B18] text-white p-3.5">
            <div className="text-[11px] font-semibold text-[#C8C0B4]">Lãi ròng thực (sau CP cố định)</div>
            <div
              className={`text-xl font-extrabold tabular-nums mt-0.5 ${
                profit.netProfitAfterFixed >= 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
              }`}
            >
              {formatVnd(profit.netProfitAfterFixed)}
            </div>
          </div>
        </div>

        {/* Bảng Lãi/Lỗ Riêng Từng Hạng Vé */}
        <div>
          <h4 className="font-bold text-[14px] text-[#1E1B18] mb-2.5">
            1. Kết quả lãi/lỗ thực tế của từng hạng vé
          </h4>
          <div className="overflow-x-auto rounded-2xl border border-[#E5E0D7]">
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
          {profit.unallocatedOverflowCost > 0 && (
            <div className="mt-2 px-3.5 py-2 rounded-xl bg-[#FDEAEA] text-[#C93B3B] text-[12px] font-bold">
              Cảnh báo thất thoát: Phát sinh {formatVnd(profit.unallocatedOverflowCost)} nguyên liệu rổ cao nhưng chưa bán được vé hạng tương ứng!
            </div>
          )}
        </div>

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
              <input
                type="number"
                min={0}
                step={1000}
                value={allowance}
                onChange={(e) => setAllowance(Math.max(0, Number(e.target.value) || 0))}
                className="w-24 px-2 py-1 rounded-lg bg-white border border-[#E5E0D7] text-right font-bold tabular-nums"
              />
              <span className="text-[#665E55]">đ/khách quy đổi</span>
            </div>
          )}
        </div>

        {/* Bảng nhập số cân cuối ca theo 3 rổ */}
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
                <div className="overflow-x-auto">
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
      </div>
    </div>
  );
};
