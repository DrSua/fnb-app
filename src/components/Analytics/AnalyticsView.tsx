import React, { useMemo, useState } from 'react';
import { Download, Eye, Link2, Search, Sparkles, TrendingUp } from 'lucide-react';
import { BuffetCostingMode, BusinessModelMeta, FinanceEntry, Order, StoreState } from '../../types/fnb';
import { calcMenuEngineering, isBuffetServiceActive, MenuQuadrant } from '../../engine/calculations';
import {
  formatCompactVnd,
  formatPercent,
  formatTime,
  formatVnd,
  normalizeVietnamese,
} from '../../utils/format';
import { exportOrdersToCsv } from '../../storage/repository';
import { OrderDetailModal } from './OrderDetailModal';
import { BuffetProfitPanel } from './BuffetProfitPanel';
import { BuffetTurnReportCard } from './BuffetTurnReportCard';
import { FinanceReportPanel } from './FinanceReportPanel';

export type AnalyticsSubTab = 'finance' | 'sales' | 'orders';

interface AnalyticsViewProps {
  state: StoreState;
  model: BusinessModelMeta;
  initialSubTab?: AnalyticsSubTab;
  isMobileLayout?: boolean;
  canViewProfit?: boolean;
  canVoidOrder?: boolean;
  allowedBranchIds?: string[] | null;
  onReprintOrder: (order: Order) => void;
  onVoidOrder: (orderId: string) => void;
  onAddFinanceEntry: (entry: Omit<FinanceEntry, 'id' | 'createdAt'>) => void;
  onDeleteFinanceEntry: (id: string) => void;
  onSaveBuffetClosing: (
    closingCounts: Record<string, number>,
    useQuickPoolB: boolean,
    allowancePerPax: number
  ) => void;
  onChangeBuffetCostingMode: (mode: BuffetCostingMode) => void;
  onOpenTrayOut: () => void;
  onOpenBuffetConfig: () => void;
  onOpenDeliveryPartners: () => void;
  onGoToStocktake: () => void;
}

const QUADRANT_META: Record<MenuQuadrant, { label: string; desc: string; cls: string }> = {
  star: { label: 'Ngôi sao (Star)', desc: 'Bán chạy & lãi cao', cls: 'bg-[#E6F4EE] text-[#1F7A5A] border-[#1F7A5A]/25' },
  plowhorse: { label: 'Cày cuốc (Plowhorse)', desc: 'Bán chạy nhưng lãi mỏng', cls: 'bg-[#FEF4DF] text-[#9A6008] border-[#D98A16]/25' },
  puzzle: { label: 'Bí ẩn (Puzzle)', desc: 'Lãi cao nhưng ít bán', cls: 'bg-[#EBF2FF] text-[#1E5AA8] border-[#1E5AA8]/25' },
  dog: { label: 'Cần tối ưu (Dog)', desc: 'Ít bán & lãi thấp', cls: 'bg-[#FDEAEA] text-[#C93B3B] border-[#C93B3B]/25' },
};

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  state,
  model,
  initialSubTab,
  isMobileLayout = false,
  canViewProfit = true,
  canVoidOrder = true,
  allowedBranchIds = null,
  onReprintOrder,
  onVoidOrder,
  onAddFinanceEntry,
  onDeleteFinanceEntry,
  onSaveBuffetClosing,
  onChangeBuffetCostingMode,
  onOpenTrayOut,
  onOpenBuffetConfig,
  onOpenDeliveryPartners,
  onGoToStocktake,
}) => {
  const [subTab, setSubTab] = useState<AnalyticsSubTab>(initialSubTab ?? 'finance');
  React.useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const ingMap = useMemo(() => new Map(state.ingredients.map((i) => [i.id, i])), [state.ingredients]);

  const scopedOrders = useMemo(() => {
    if (allowedBranchIds === null) return state.orders;
    return state.orders.filter((o) => allowedBranchIds.includes(o.branchId || 'cn1'));
  }, [state.orders, allowedBranchIds]);

  const completedOrders = useMemo(
    () => scopedOrders.filter((o) => o.status === 'completed'),
    [scopedOrders]
  );

  const kpi = useMemo(() => {
    const revenue = completedOrders.reduce((s, o) => s + o.finalTotal, 0);
    const totalCogs = completedOrders.reduce((s, o) => s + o.totalCogs, 0);
    const commission = completedOrders.reduce((s, o) => s + o.commissionAmount, 0);
    const grossProfit = revenue - totalCogs;
    const netContribution = revenue - commission - totalCogs;
    const estNetProfitAfterFixed = netContribution - state.settings.dailyFixedCost;
    const pax = completedOrders.reduce((s, o) => s + o.pax, 0);
    const foodCostPercent = revenue > 0 ? (totalCogs / revenue) * 100 : 0;
    return {
      revenue,
      totalCogs,
      commission,
      grossProfit,
      netContribution,
      estNetProfitAfterFixed,
      pax,
      foodCostPercent,
      orderCount: completedOrders.length,
    };
  }, [completedOrders, state.settings.dailyFixedCost]);

  const channelBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; color: string; revenue: number; commission: number; net: number; orders: number }>();
    for (const ch of state.channels) {
      map.set(ch.id, { name: ch.name, color: ch.color, revenue: 0, commission: 0, net: 0, orders: 0 });
    }
    for (const o of completedOrders) {
      const existing = map.get(o.channelId) ?? {
        name: o.channelName,
        color: '#D95D39',
        revenue: 0,
        commission: 0,
        net: 0,
        orders: 0,
      };
      existing.revenue += o.finalTotal;
      existing.commission += o.commissionAmount;
      existing.net += o.netContribution;
      existing.orders += 1;
      map.set(o.channelId, existing);
    }
    return Array.from(map.values()).filter((c) => c.orders > 0);
  }, [completedOrders, state.channels]);

  const matrix = useMemo(
    () => calcMenuEngineering(scopedOrders, state.menuItems, ingMap),
    [scopedOrders, state.menuItems, ingMap]
  );

  const topItems = useMemo(() => matrix.slice(0, 6), [matrix]);
  const maxRevenue = useMemo(
    () => Math.max(...topItems.map((i) => i.revenue), 1),
    [topItems]
  );

  const filteredOrders = useMemo(() => {
    const q = normalizeVietnamese(orderSearch);
    if (!q) return scopedOrders;
    return scopedOrders.filter(
      (o) =>
        normalizeVietnamese(o.orderCode).includes(q) ||
        normalizeVietnamese(o.channelName).includes(q) ||
        normalizeVietnamese(o.tableName || '').includes(q)
    );
  }, [scopedOrders, orderSearch]);

  const fcHealthy = kpi.foodCostPercent <= model.benchmarkMax;
  const fcMeterPos = Math.min(100, Math.max(0, (kpi.foodCostPercent / 60) * 100));
  const benchMinPos = (model.benchmarkMin / 60) * 100;
  const benchMaxPos = (model.benchmarkMax / 60) * 100;

  return (
    <div className="space-y-3.5">
      {/* Thanh chuyển 3 ngăn Báo Cáo gọn gàng (hết cuộn dài) */}
      <div className="bg-white rounded-2xl border border-[#E5E0D7] p-1.5 grid grid-cols-3 gap-1 shadow-sm">
        {(
          [
            { id: 'finance', label: 'Tài Chính' },
            { id: 'sales', label: 'Bán Hàng' },
            { id: 'orders', label: `Hóa Đơn (${scopedOrders.length})` },
          ] as { id: AnalyticsSubTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`py-2 px-1.5 rounded-xl text-[12.5px] font-bold transition-colors whitespace-nowrap truncate ${
              subTab === t.id
                ? 'bg-[#14110E] text-[#F3CF6B]'
                : 'text-[#665E55] hover:text-[#1E1B18]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Ngăn 1: Bộ Báo Cáo Tài Chính Chuẩn (mặc định) */}
      {subTab === 'finance' && (
        <FinanceReportPanel
          state={state}
          canViewProfit={canViewProfit}
          allowedBranchIds={allowedBranchIds}
          onAddEntry={onAddFinanceEntry}
          onDeleteEntry={onDeleteFinanceEntry}
        />
      )}

      {/* Ngăn 2: Bán Hàng, Lượt Buffet & Đối soát sàn */}
      {subTab === 'sales' && (
        <>
          {/* Bảng tính lợi nhuận riêng cho Combo Buffet (hiện ở MỌI mô hình khi bật Combo Buffet) */}
      {isBuffetServiceActive(state) ? (
        <>
          <BuffetTurnReportCard orders={scopedOrders} isMobileLayout={isMobileLayout} />
          <BuffetProfitPanel
            state={state}
            isMobileLayout={isMobileLayout}
            onSaveClosing={onSaveBuffetClosing}
            onChangeCostingMode={onChangeBuffetCostingMode}
            onOpenTrayOut={onOpenTrayOut}
            onOpenBuffetConfig={onOpenBuffetConfig}
            onGoToStocktake={onGoToStocktake}
          />
        </>
      ) : (
        <div className="rounded-2xl bg-[#FAF6EA] border border-[#D4AF37]/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[12px] text-[#4A433C]">
            <strong className="text-[#14110E]">Có bán kèm Combo Buffet?</strong> Bật để xem bảng lãi/lỗ riêng theo từng hạng vé &amp; cách tính vốn xuất bịch tủ đông / chốt cân ca.
          </div>
          <button
            type="button"
            onClick={onOpenBuffetConfig}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14110E] hover:bg-[#2A2319] text-[#F3CF6B] text-[11.5px] font-extrabold shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" /> Bật Combo Buffet
          </button>
        </div>
      )}

      {/* 5 thẻ KPI chính */}
      <div className={`grid grid-cols-2 ${isMobileLayout ? 'gap-2.5' : 'lg:grid-cols-5 gap-3'}`}>
        <div className="bg-white rounded-2xl border border-[#E5E0D7] p-4">
          <div className="text-[11.5px] font-semibold text-[#665E55]">Doanh thu thuần</div>
          <div className="text-xl font-black text-[#1E1B18] mt-1 tabular-nums">{formatCompactVnd(kpi.revenue)}</div>
          <div className="text-[11px] text-[#8C8276] mt-0.5 tabular-nums">
            {kpi.orderCount} đơn • {kpi.pax} khách
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E5E0D7] p-4">
          <div className="text-[11.5px] font-semibold text-[#665E55]">Giá vốn thực tế (COGS)</div>
          <div className="text-xl font-black text-[#1E1B18] mt-1 tabular-nums">{formatCompactVnd(kpi.totalCogs)}</div>
          <div className={`text-[11px] font-bold mt-0.5 ${fcHealthy ? 'text-[#1F7A5A]' : 'text-[#C93B3B]'}`}>
            Food Cost: {formatPercent(kpi.foodCostPercent)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E5E0D7] p-4">
          <div className="text-[11.5px] font-semibold text-[#665E55]">Phí sàn giao hàng</div>
          <div className="text-xl font-black text-[#C93B3B] mt-1 tabular-nums">{formatCompactVnd(kpi.commission)}</div>
          <div className="text-[11px] text-[#8C8276] mt-0.5">
            {kpi.revenue > 0 ? formatPercent((kpi.commission / kpi.revenue) * 100) : '0%'} doanh thu
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E5E0D7] p-4">
          <div className="text-[11.5px] font-semibold text-[#665E55]">Lãi đóng góp (sau sàn)</div>
          <div className="text-xl font-black text-[#1F7A5A] mt-1 tabular-nums">
            {formatVnd(kpi.netContribution)}
          </div>
          <div className="text-[11px] text-[#8C8276] mt-0.5">
            Biên lãi: {kpi.revenue > 0 ? formatPercent((kpi.netContribution / kpi.revenue) * 100) : '0%'}
          </div>
        </div>
        <div className="col-span-2 lg:col-span-1 bg-[#1E1B18] text-white rounded-2xl p-4">
          <div className="text-[11.5px] font-semibold text-[#C8C0B4]">Lãi ròng ước tính/ngày</div>
          <div
            className={`text-xl font-black mt-1 tabular-nums ${
              kpi.estNetProfitAfterFixed >= 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
            }`}
          >
            {formatVnd(kpi.estNetProfitAfterFixed)}
          </div>
          <div className="text-[10.5px] text-[#B8AFA2] mt-0.5">
            Trừ ĐP cố định {formatCompactVnd(state.settings.dailyFixedCost)}/ngày
          </div>
        </div>
      </div>

      {/* Đối soát ShopeeFood & GrabFood */}
      {(() => {
        const spOrders = completedOrders.filter((o) =>
          `${o.channelId} ${o.channelName}`.toLowerCase().includes('shopee')
        );
        const grOrders = completedOrders.filter((o) =>
          `${o.channelId} ${o.channelName}`.toLowerCase().includes('grab')
        );
        const rows = [
          {
            label: 'ShopeeFood',
            color: '#EE4D2D',
            count: spOrders.length,
            rev: spOrders.reduce((s, o) => s + o.finalTotal, 0),
            fee: spOrders.reduce((s, o) => s + o.commissionAmount, 0),
            net: spOrders.reduce((s, o) => s + o.netContribution, 0),
          },
          {
            label: 'GrabFood',
            color: '#00B14F',
            count: grOrders.length,
            rev: grOrders.reduce((s, o) => s + o.finalTotal, 0),
            fee: grOrders.reduce((s, o) => s + o.commissionAmount, 0),
            net: grOrders.reduce((s, o) => s + o.netContribution, 0),
          },
        ];
        return (
          <div className="bg-white rounded-2xl border border-[#E5E0D7] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-semibold text-[14.5px] text-[#1E1B18]">
                  Đối soát ShopeeFood &amp; GrabFood
                </h3>
                <p className="text-[11px] text-[#8C8276]">
                  So khớp doanh thu niêm yết, phí sàn bị trừ và tiền thực nhận về ngân hàng
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenDeliveryPartners}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#14110E] text-[#F3CF6B] text-[11px] font-medium shrink-0"
              >
                <Link2 className="w-3.5 h-3.5" /> Cài phí sàn
              </button>
            </div>
            <div className={`grid grid-cols-1 ${isMobileLayout ? 'gap-2.5' : 'sm:grid-cols-2 gap-3'}`}>
              {rows.map((r) => (
                <div key={r.label} className="rounded-xl border border-[#E5E0D7] bg-[#FAF8F5] p-3 space-y-1.5 text-[12px]">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E1B18]">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: r.color }} />
                      {r.label}
                    </span>
                    <span className="text-[11px] text-[#665E55] tabular-nums">{r.count} đơn</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#665E55]">Doanh thu sàn:</span>
                    <span className="font-semibold tabular-nums">{formatVnd(r.rev)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#665E55]">Phí sàn bị trừ:</span>
                    <span className="font-medium text-[#C93B3B] tabular-nums">−{formatVnd(r.fee)}</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-[#E5E0D7]">
                    <span className="text-[#1E1B18] font-medium">Thực nhận về ví:</span>
                    <span className="font-semibold text-[#1F7A5A] tabular-nums">{formatVnd(Math.max(0, r.rev - r.fee))}</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#8C8276]">Lãi ròng sau giá vốn:</span>
                    <span className={`font-semibold tabular-nums ${r.net >= 0 ? 'text-[#1F7A5A]' : 'text-[#C93B3B]'}`}>
                      {formatVnd(r.net)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Thước đo sức khỏe Food Cost % */}
      <div className="bg-white rounded-2xl border border-[#E5E0D7] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="font-extrabold text-[15px] text-[#1E1B18]">
              Thước đo sức khỏe Food Cost — {model.shortName}
            </h3>
            <p className="text-[12px] text-[#665E55]">
              Vùng xanh là ngưỡng chuẩn ngành F&amp;B ({model.benchmarkMin}%–{model.benchmarkMax}%).
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-[12px] font-bold ${
              fcHealthy ? 'bg-[#E6F4EE] text-[#1F7A5A]' : 'bg-[#FDEAEA] text-[#C93B3B]'
            }`}
          >
            Hiện tại: {formatPercent(kpi.foodCostPercent)}
          </span>
        </div>
        <div className="relative h-5 rounded-full bg-[#EFECE6] overflow-hidden">
          <div
            className="absolute top-0 bottom-0 bg-[#1F7A5A]/25 border-x border-[#1F7A5A]"
            style={{ left: `${benchMinPos}%`, width: `${Math.max(4, benchMaxPos - benchMinPos)}%` }}
          />
          <div
            className={`absolute top-0 bottom-0 w-1.5 rounded-full ${fcHealthy ? 'bg-[#1F7A5A]' : 'bg-[#C93B3B]'}`}
            style={{ left: `calc(${fcMeterPos}% - 3px)` }}
          />
        </div>
        <div className="flex justify-between text-[10.5px] text-[#8C8276] mt-1.5 tabular-nums">
          <span>0%</span>
          <span>15%</span>
          <span className="font-bold text-[#1F7A5A]">
            Chuẩn: {model.benchmarkMin}%–{model.benchmarkMax}%
          </span>
          <span>45%</span>
          <span>60%+</span>
        </div>
      </div>

      {/* Biểu đồ Doanh thu theo món & Theo kênh bán */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E5E0D7] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-extrabold text-[15px] text-[#1E1B18] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#D95D39]" /> Top món mang lại doanh thu &amp; lợi nhuận
            </h3>
            <div className="flex items-center gap-3 text-[11px] text-[#665E55]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#D95D39]" /> Doanh thu
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#1F7A5A]" /> Lãi gộp
              </span>
            </div>
          </div>
          <div className="space-y-3">
            {topItems.map((item) => (
              <div key={item.menuItemId} className="space-y-1">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-semibold text-[#1E1B18] truncate pr-2">
                    {item.name} <span className="text-[#8C8276] font-normal">({item.qtySold} phần)</span>
                  </span>
                  <span className="font-bold tabular-nums shrink-0">
                    {formatCompactVnd(item.revenue)} /{' '}
                    <span className="text-[#1F7A5A]">{formatCompactVnd(item.totalProfit)}</span>
                  </span>
                </div>
                <div className="h-3 rounded-full bg-[#F2EFE9] overflow-hidden relative">
                  <div
                    className="h-full bg-[#D95D39]/85 rounded-full"
                    style={{ width: `${(item.revenue / maxRevenue) * 100}%` }}
                  />
                  <div
                    className="absolute left-0 top-0 bottom-0 bg-[#1F7A5A] rounded-full"
                    style={{ width: `${(Math.max(0, item.totalProfit) / maxRevenue) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E5E0D7] p-5">
          <h3 className="font-extrabold text-[15px] text-[#1E1B18] mb-4">Hiệu quả từng kênh bán hàng</h3>
          {channelBreakdown.length === 0 ? (
            <div className="text-[13px] text-[#8C8276] py-8 text-center">Chưa có đơn hoàn thành.</div>
          ) : (
            <div className="space-y-3">
              {channelBreakdown.map((ch) => {
                const share = kpi.revenue > 0 ? (ch.revenue / kpi.revenue) * 100 : 0;
                return (
                  <div key={ch.name} className="p-3 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[13px] flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: ch.color }} />
                        {ch.name}
                      </span>
                      <span className="text-[11.5px] font-semibold text-[#665E55]">
                        {ch.orders} đơn ({formatPercent(share, 0)})
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11.5px] pt-1">
                      <div>
                        <div className="text-[#8C8276]">Doanh thu</div>
                        <div className="font-bold tabular-nums">{formatCompactVnd(ch.revenue)}</div>
                      </div>
                      <div>
                        <div className="text-[#8C8276]">Phí sàn</div>
                        <div className="font-bold text-[#C93B3B] tabular-nums">{formatCompactVnd(ch.commission)}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[#8C8276]">Lãi đóng góp</div>
                        <div className="font-bold text-[#1F7A5A] tabular-nums">{formatCompactVnd(ch.net)}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Ma trận Thực đơn (Menu Engineering) */}
      <div className="bg-white rounded-2xl border border-[#E5E0D7] p-5 space-y-4">
        <div>
          <h3 className="font-extrabold text-[15.5px] text-[#1E1B18]">
            Ma trận Thực đơn (Menu Engineering) — Biết ngay món nào nên đẩy, món nào nên bỏ
          </h3>
          <p className="text-[12px] text-[#665E55] mt-0.5">
            Phân loại tự động dựa trên độ phổ biến (số lượng bán) và lãi gộp trên mỗi phần.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(['star', 'plowhorse', 'puzzle', 'dog'] as MenuQuadrant[]).map((q) => {
            const qItems = matrix.filter((m) => m.quadrant === q);
            const meta = QUADRANT_META[q];
            return (
              <div key={q} className={`rounded-2xl border p-3.5 ${meta.cls}`}>
                <div className="font-extrabold text-[13.5px]">{meta.label}</div>
                <div className="text-[11px] opacity-80 mb-2.5">{meta.desc}</div>
                <div className="space-y-1.5">
                  {qItems.length === 0 ? (
                    <div className="text-[11.5px] opacity-70 italic">Không có món</div>
                  ) : (
                    qItems.map((it) => (
                      <div key={it.menuItemId} className="bg-white/80 rounded-xl px-2.5 py-1.5 text-[#1E1B18] text-[12px]">
                        <div className="font-bold truncate">{it.name}</div>
                        <div className="text-[10.5px] text-[#665E55] tabular-nums">
                          {it.qtySold} phần • Lãi {formatVnd(it.unitContribution)}/phần
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
        </>
      )}

      {/* Ngăn 3: Danh sách hóa đơn */}
      {subTab === 'orders' && (
      <div className="bg-white rounded-2xl border border-[#E5E0D7] overflow-hidden">
        <div className="p-4 border-b border-[#EFECE6] flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-extrabold text-[15px] text-[#1E1B18]">Danh sách hóa đơn ({state.orders.length})</h3>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 min-w-0 sm:w-56">
              <Search className="w-4 h-4 text-[#8C8276] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Tìm mã đơn, bàn, kênh..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] text-[12.5px]"
              />
            </div>
            <button
              type="button"
              onClick={() => exportOrdersToCsv(state.orders, state.modelId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E6F4EE] text-[#1F7A5A] text-[12px] font-bold hover:bg-[#d4ecdf] whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" /> Xuất Excel
            </button>
          </div>
        </div>
        {/* Danh sách thẻ dọc gọn trên điện thoại */}
        <div className={isMobileLayout ? 'divide-y divide-[#EFECE6]' : 'md:hidden divide-y divide-[#EFECE6]'}>
          {filteredOrders.map((o) => (
            <div key={o.id} className={`p-3 space-y-2 ${o.status === 'voided' ? 'opacity-60 bg-[#FAF8F5]' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center flex-wrap gap-1.5">
                  <span className="font-bold font-mono-num text-[13px] text-[#1E1B18]">{o.orderCode}</span>
                  <span className="text-[11px] text-[#8C8276]">{formatTime(o.createdAt)}</span>
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                      o.status === 'completed'
                        ? 'bg-[#E6F4EE] text-[#1F7A5A]'
                        : 'bg-[#FDEAEA] text-[#C93B3B]'
                    }`}
                  >
                    {o.status === 'completed' ? 'Xong' : 'Đã hủy'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(o)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFECE6] text-[11px] font-bold whitespace-nowrap shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" /> Chi tiết
                </button>
              </div>
              <div className="text-[11.5px] text-[#665E55]">
                <span className="font-semibold text-[#1E1B18]">{o.channelName}</span>
                {o.tableName && <span> • {o.tableName}</span>}
              </div>
              <div className="grid grid-cols-3 gap-1.5 bg-[#FAF8F5] rounded-xl px-2.5 py-1.5 text-[11px] border border-[#EFECE6] tabular-nums">
                <div>
                  <div className="text-[10px] text-[#8C8276]">Thực thu</div>
                  <div className="font-bold text-[#1E1B18]">{formatVnd(o.finalTotal)}</div>
                </div>
                <div className="text-center border-x border-[#E5E0D7] px-1">
                  <div className="text-[10px] text-[#8C8276]">Giá vốn</div>
                  <div className="font-semibold text-[#665E55]">{formatVnd(o.totalCogs)}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-[#8C8276]">Lãi gộp</div>
                  <div className="font-bold text-[#1F7A5A]">{formatVnd(o.netContribution)}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className={isMobileLayout ? 'hidden' : 'hidden md:block overflow-x-auto'}>
          <table className="w-full text-left text-[13px]">
            <thead className="bg-[#FAF8F5] text-[#665E55] text-[11.5px] uppercase border-b border-[#E5E0D7]">
              <tr>
                <th className="py-3 px-4">Mã đơn</th>
                <th className="py-3 px-3">Giờ</th>
                <th className="py-3 px-3">Kênh / Bàn</th>
                <th className="py-3 px-3 text-right">Thực thu</th>
                <th className="py-3 px-3 text-right">Giá vốn</th>
                <th className="py-3 px-3 text-right">Lãi đóng góp</th>
                <th className="py-3 px-3 text-center">Trạng thái</th>
                <th className="py-3 px-4 text-right">Xem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EFE9]">
              {filteredOrders.map((o) => (
                <tr key={o.id} className={o.status === 'voided' ? 'opacity-55 bg-[#FAF8F5]' : 'hover:bg-[#FAF8F5]'}>
                  <td className="py-3 px-4 font-bold font-mono-num text-[#1E1B18]">{o.orderCode}</td>
                  <td className="py-3 px-3 text-[12px] text-[#665E55]">{formatTime(o.createdAt)}</td>
                  <td className="py-3 px-3 text-[12.5px]">
                    <span className="font-semibold">{o.channelName}</span>
                    {o.tableName && <span className="text-[#8C8276]"> • {o.tableName}</span>}
                  </td>
                  <td className="py-3 px-3 text-right font-bold tabular-nums">{formatVnd(o.finalTotal)}</td>
                  <td className="py-3 px-3 text-right tabular-nums text-[#665E55]">{formatVnd(o.totalCogs)}</td>
                  <td className="py-3 px-3 text-right font-bold text-[#1F7A5A] tabular-nums">
                    {formatVnd(o.netContribution)}
                  </td>
                  <td className="py-3 px-3 text-center whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${
                        o.status === 'completed'
                          ? 'bg-[#E6F4EE] text-[#1F7A5A]'
                          : 'bg-[#FDEAEA] text-[#C93B3B]'
                      }`}
                    >
                      {o.status === 'completed' ? 'Hoàn thành' : 'Đã hủy'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(o)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFECE6] hover:bg-[#e3ddd2] text-[11.5px] font-bold whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" /> Chi tiết
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      )}

      <OrderDetailModal
        order={selectedOrder}
        onReprint={(ord) => {
          setSelectedOrder(null);
          onReprintOrder(ord);
        }}
        onVoidOrder={canVoidOrder ? onVoidOrder : () => {}}
        onClose={() => setSelectedOrder(null)}
      />
    </div>
  );
};
