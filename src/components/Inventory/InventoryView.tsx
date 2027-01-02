import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ClipboardCheck,
  Download,
  Edit2,
  History,
  PackageMinus,
  PackagePlus,
  Plus,
  QrCode,
  ScanBarcode,
  Trash2,
} from 'lucide-react';
import { BusinessModelMeta, Ingredient, StoreState } from '../../types/fnb';
import {
  calcEffectiveUnitCost,
  calcStocktakeVariance,
  getEffectiveBuffetCostingMode,
  isBuffetServiceActive,
} from '../../engine/calculations';
import {
  daysUntil,
  formatCompactVnd,
  formatDateShort,
  formatDateTime,
  formatDualStock,
  formatNumber,
  formatPercent,
  formatVnd,
} from '../../utils/format';
import { exportInventoryToCsv } from '../../storage/repository';
import { StockInModal } from './StockInModal';
import { IngredientModal } from './IngredientModal';
import { BarcodeStockInModal, BatchStockInLine } from './BarcodeStockInModal';
import { BarcodeLabelModal } from './BarcodeLabelModal';

interface InventoryViewProps {
  state: StoreState;
  model: BusinessModelMeta;
  initialSubTab?: InvTab;
  isMobileLayout?: boolean;
  onStockIn: (payload: {
    ingredientId: string;
    purchaseQty: number;
    purchasePricePerUnit: number;
    expiryDate?: string;
    note?: string;
  }) => void;
  onBatchStockIn: (lines: BatchStockInLine[], note: string) => void;
  onOpenTrayOut: () => void;
  onRecordSpoilage: (ingredientId: string, qtyInUsage: number, note: string) => void;
  onSaveIngredient: (ingredient: Ingredient) => void;
  onCommitStocktake: (actualCounts: Record<string, number>, note: string) => void;
}

type InvTab = 'stock' | 'stock_in' | 'stocktake' | 'history';

const CATEGORY_LABELS: Record<Ingredient['category'], string> = {
  fresh: 'Tươi sống',
  beverage: 'Đồ uống',
  dry: 'Đồ khô',
  packaging: 'Bao bì',
  condiment: 'Sốt/Gia vị',
  ready_made: 'Chế biến sẵn',
};

export const InventoryView: React.FC<InventoryViewProps> = ({
  state,
  model: _model,
  initialSubTab,
  isMobileLayout = false,
  onStockIn,
  onBatchStockIn,
  onOpenTrayOut,
  onRecordSpoilage,
  onSaveIngredient,
  onCommitStocktake,
}) => {
  const [tab, setTab] = useState<InvTab>(initialSubTab ?? 'stock');
  React.useEffect(() => {
    if (initialSubTab) setTab(initialSubTab);
  }, [initialSubTab]);
  const isBuffet = isBuffetServiceActive(state);
  const isTrayIssueMode = isBuffet && getEffectiveBuffetCostingMode(state) === 'tray_issue';
  const [filterCat, setFilterCat] = useState<string>('all');
  const [stockInOpen, setStockInOpen] = useState(false);
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);
  const [labelIngredient, setLabelIngredient] = useState<Ingredient | null>(null);
  const [stockInTargetId, setStockInTargetId] = useState<string | null>(null);
  const [editIng, setEditIng] = useState<Ingredient | null>(null);
  const [ingModalOpen, setIngModalOpen] = useState(false);
  const [actualCounts, setActualCounts] = useState<Record<string, string>>({});
  const [stocktakeNote, setStocktakeNote] = useState('Kiểm kê chốt cuối ca');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  // Khi vào tab Kiểm kê hoặc đổi mô hình -> điền sẵn giá trị lý thuyết để dễ nhập chênh lệch
  React.useEffect(() => {
    const defaults: Record<string, string> = {};
    state.ingredients.forEach((ing) => {
      defaults[ing.id] = String(Math.round(ing.currentStock * 100) / 100);
    });
    setActualCounts(defaults);
  }, [state.modelId, state.ingredients.length]);

  const totalInventoryValue = useMemo(
    () => state.ingredients.reduce((sum, i) => sum + Math.max(0, i.currentStock) * i.unitCost, 0),
    [state.ingredients]
  );

  const lowStockItems = useMemo(
    () => state.ingredients.filter((i) => i.currentStock <= i.minStock),
    [state.ingredients]
  );

  const expiringSoonItems = useMemo(
    () =>
      state.ingredients.filter((i) => {
        const d = daysUntil(i.expiryDate);
        return d !== null && d <= 3;
      }),
    [state.ingredients]
  );

  const filteredIngredients = useMemo(() => {
    if (filterCat === 'all') return state.ingredients;
    if (filterCat === 'low') return lowStockItems;
    if (filterCat === 'expiring') return expiringSoonItems;
    return state.ingredients.filter((i) => i.category === filterCat);
  }, [state.ingredients, filterCat, lowStockItems, expiringSoonItems]);

  const numericCounts = useMemo(() => {
    const map: Record<string, number> = {};
    Object.entries(actualCounts).forEach(([id, str]) => {
      const parsed = Number(str);
      if (str !== '' && Number.isFinite(parsed)) map[id] = parsed;
    });
    return map;
  }, [actualCounts]);

  const stocktakePreview = useMemo(
    () => calcStocktakeVariance(state.ingredients, numericCounts),
    [state.ingredients, numericCounts]
  );

  const todayPax = useMemo(
    () => state.orders.filter((o) => o.status === 'completed').reduce((s, o) => s + o.pax, 0),
    [state.orders]
  );

  const stockInHistory = useMemo(
    () => state.stockMovements.filter((m) => m.type === 'stock_in'),
    [state.stockMovements]
  );

  const handleSpoilagePrompt = (ing: Ingredient) => {
    const input = window.prompt(
      `Nhập số lượng hủy/hao hụt của "${ing.name}" (đơn vị: ${ing.usageUnit}):`,
      '100'
    );
    if (!input) return;
    const qty = Number(input);
    if (!Number.isFinite(qty) || qty <= 0) return;
    onRecordSpoilage(ing.id, qty, 'Hủy / hao hụt phát sinh');
    showToast(`Đã ghi nhận hao hụt ${qty} ${ing.usageUnit} ${ing.name}`);
  };

  return (
    <div className="space-y-4">
      {/* KPI Tổng quan kho */}
      <div className={`grid ${isMobileLayout ? 'grid-cols-3 gap-2' : 'grid-cols-1 sm:grid-cols-3 gap-3.5'}`}>
        <div className={`bg-white rounded-2xl border border-[#E5E0D7] ${isMobileLayout ? 'p-2.5' : 'p-4'}`}>
          <div className={`${isMobileLayout ? 'text-[10.5px]' : 'text-[12px]'} font-semibold text-[#665E55]`}>
            {isMobileLayout ? 'Giá trị tồn' : 'Tổng giá trị tồn kho (theo MAC)'}
          </div>
          <div className={`${isMobileLayout ? 'text-[14px]' : 'text-2xl'} font-black text-[#1E1B18] mt-1 tabular-nums truncate`}>
            {isMobileLayout ? formatCompactVnd(totalInventoryValue) : formatVnd(totalInventoryValue)}
          </div>
          {!isMobileLayout && (
            <div className="text-[11px] text-[#8C8276] mt-0.5">{state.ingredients.length} mặt hàng nguyên liệu</div>
          )}
        </div>
        <div className={`bg-white rounded-2xl border border-[#E5E0D7] ${isMobileLayout ? 'p-2.5' : 'p-4'}`}>
          <div className={`${isMobileLayout ? 'text-[10.5px]' : 'text-[12px]'} font-semibold text-[#665E55]`}>
            {isMobileLayout ? 'Sắp hết' : 'Sắp hết / dưới mức tối thiểu'}
          </div>
          <div className={`${isMobileLayout ? 'text-[16px]' : 'text-2xl'} font-black mt-1 tabular-nums ${lowStockItems.length > 0 ? 'text-[#C93B3B]' : 'text-[#1F7A5A]'}`}>
            {lowStockItems.length} món
          </div>
          {!isMobileLayout && (
            <div className="text-[11px] text-[#8C8276] mt-0.5">
              {lowStockItems.length > 0 ? 'Nên tạo phiếu nhập bổ sung ngay' : 'Tồn kho đang an toàn'}
            </div>
          )}
        </div>
        <div className={`bg-white rounded-2xl border border-[#E5E0D7] ${isMobileLayout ? 'p-2.5' : 'p-4'}`}>
          <div className={`${isMobileLayout ? 'text-[10.5px]' : 'text-[12px]'} font-semibold text-[#665E55]`}>
            {isMobileLayout ? 'Cận hạn' : 'Cận hạn dùng ≤ 3 ngày (FIFO)'}
          </div>
          <div className={`${isMobileLayout ? 'text-[16px]' : 'text-2xl'} font-black mt-1 tabular-nums ${expiringSoonItems.length > 0 ? 'text-[#C87F0E]' : 'text-[#1F7A5A]'}`}>
            {expiringSoonItems.length} lô
          </div>
          {!isMobileLayout && (
            <div className="text-[11px] text-[#8C8276] mt-0.5">
              {expiringSoonItems.length > 0 ? 'Ưu tiên xuất dùng trước để tránh hư hỏng' : 'Không có hàng cận date'}
            </div>
          )}
        </div>
      </div>

      {/* Thanh điều hướng con + Nút thao tác nhanh */}
      <div className="bg-white rounded-2xl border border-[#E5E0D7] p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className={isMobileLayout ? 'flex gap-1.5 overflow-x-auto no-scrollbar w-full pb-0.5' : 'flex flex-wrap gap-1.5'}>
          {[
            { id: 'stock' as InvTab, label: isMobileLayout ? 'Tồn kho' : 'Tồn kho hiện tại' },
            { id: 'stock_in' as InvTab, label: isMobileLayout ? 'Lịch sử nhập' : 'Lịch sử nhập (MAC)' },
            { id: 'stocktake' as InvTab, label: isMobileLayout ? 'Kiểm kê' : 'Kiểm kê cuối ca', icon: ClipboardCheck },
            { id: 'history' as InvTab, label: isMobileLayout ? 'Xuất – Nhập' : 'Thẻ kho Xuất – Nhập', icon: History },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-2 rounded-xl text-[12px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-[#1E1B18] text-white'
                  : 'bg-[#F7F5F0] text-[#665E55] hover:bg-[#EFECE6] hover:text-[#1E1B18]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportInventoryToCsv(state.ingredients, state.modelId)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5E0D7] text-[12px] font-semibold text-[#1E1B18] hover:bg-[#F7F5F0]"
          >
            <Download className="w-4 h-4" />
            Xuất Excel
          </button>
          <button
            type="button"
            onClick={() => {
              setEditIng(null);
              setIngModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFECE6] hover:bg-[#e3ddd2] text-[#1E1B18] text-[12px] font-bold"
          >
            <Plus className="w-4 h-4" />
            Thêm nguyên liệu
          </button>
          {isBuffet && (
            <button
              type="button"
              onClick={onOpenTrayOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E1B18] hover:bg-[#38332E] text-white text-[12px] font-bold"
            >
              <PackageMinus className="w-4 h-4 text-[#FF8A65]" />
              Quét xuất quầy
            </button>
          )}
          <button
            type="button"
            onClick={() => setBarcodeModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white text-[12px] font-bold"
          >
            <ScanBarcode className="w-4 h-4" />
            Quét mã nhập hàng
          </button>
          <button
            type="button"
            onClick={() => {
              setStockInTargetId(null);
              setStockInOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F7A5A] hover:bg-[#176147] text-white text-[12px] font-bold"
          >
            <PackagePlus className="w-4 h-4" />
            Nhập tay
          </button>
        </div>
      </div>

      {/* Tab 1: Tồn kho hiện tại */}
      {tab === 'stock' && (
        <div className="bg-white rounded-2xl border border-[#E5E0D7] overflow-hidden">
          <div className="p-3.5 border-b border-[#EFECE6] flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `Tất cả (${state.ingredients.length})` },
              { id: 'low', label: `Sắp hết (${lowStockItems.length})` },
              { id: 'expiring', label: `Cận hạn (${expiringSoonItems.length})` },
              { id: 'fresh', label: 'Tươi sống' },
              { id: 'beverage', label: 'Đồ uống' },
              { id: 'packaging', label: 'Bao bì' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterCat(f.id)}
                className={`px-3 py-1 rounded-full text-[11.5px] font-bold border transition-colors ${
                  filterCat === f.id
                    ? 'bg-[#D95D39] text-white border-[#D95D39]'
                    : 'bg-white text-[#665E55] border-[#E5E0D7] hover:bg-[#F7F5F0]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Thẻ dọc gọn không cần kéo ngang trên điện thoại */}
          <div className={isMobileLayout ? 'divide-y divide-[#EFECE6]' : 'md:hidden divide-y divide-[#EFECE6]'}>
            {filteredIngredients.map((ing) => {
              const isLow = ing.currentStock <= ing.minStock;
              const days = daysUntil(ing.expiryDate);
              const isExpiring = days !== null && days <= 3;
              const effectiveUnit = calcEffectiveUnitCost(ing);

              return (
                <div key={ing.id} className="p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-[13.5px] text-[#1E1B18] leading-snug flex flex-wrap items-center gap-1.5">
                        <span>{ing.name}</span>
                        {isBuffet && ing.buffetPool && ing.buffetPool !== 'addon_direct' && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#FCF5DE] border border-[#D4AF37]/40 text-[#9E7318] text-[9.5px] font-bold">
                            {ing.buffetPool === 'pool_standard' ? 'Rổ 1' : ing.buffetPool === 'pool_premium' ? 'Rổ 2' : 'Rổ 3'}
                          </span>
                        )}
                      </div>
                      {(isLow || isExpiring) && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          {isLow && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#C93B3B] bg-[#FDEAEA] px-1.5 py-0.5 rounded-full">
                              <AlertTriangle className="w-2.5 h-2.5" /> Dưới {formatNumber(ing.minStock, 0)} {ing.usageUnit}
                            </span>
                          )}
                          {isExpiring && (
                            <span className="text-[10px] font-bold bg-[#FEF4DF] text-[#9A6008] px-1.5 py-0.5 rounded-full">
                              HSD {formatDateShort(ing.expiryDate)} ({days}n)
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-black text-[13px] tabular-nums text-[#1E1B18]">
                        {formatDualStock(ing.currentStock, ing.usageUnit, ing.purchaseUnit, ing.conversionRate)}
                      </div>
                      <div className="text-[10.5px] text-[#8C8276]">{CATEGORY_LABELS[ing.category]}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 bg-[#FAF8F5] rounded-xl px-2.5 py-1.5 text-[11px] border border-[#EFECE6]">
                    <div className="min-w-0">
                      <div className="text-[10px] text-[#8C8276]">Giá vốn MAC</div>
                      <div className="font-bold text-[#1E1B18] tabular-nums truncate">
                        {formatVnd(ing.unitCost * ing.conversionRate)}/{ing.purchaseUnit}
                      </div>
                    </div>
                    <div className="text-center border-x border-[#E5E0D7] px-1">
                      <div className="text-[10px] text-[#8C8276]">Yield</div>
                      <div className={`font-bold tabular-nums ${ing.yieldPercent < 95 ? 'text-[#9A6008]' : 'text-[#665E55]'}`}>
                        {ing.yieldPercent}%
                      </div>
                    </div>
                    <div className="text-right min-w-0">
                      <div className="text-[10px] text-[#8C8276]">Sau sơ chế</div>
                      <div className="font-bold text-[#1F7A5A] tabular-nums truncate">
                        {formatNumber(effectiveUnit, 1)}đ/{ing.usageUnit}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[10.5px] text-[#8C8276] min-w-0 truncate">
                      <span className="font-mono-num">{ing.sku}</span>
                      {ing.barcode && (
                        <>
                          {' • '}
                          <span className="font-mono-num text-[#1F7A5A]">{ing.barcode}</span>
                        </>
                      )}
                      {ing.expiryDate && !isExpiring && (
                        <>
                          {' • HSD '}
                          {formatDateShort(ing.expiryDate)}
                        </>
                      )}
                    </div>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setStockInTargetId(ing.id);
                          setStockInOpen(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#E6F4EE] text-[#1F7A5A] text-[11px] font-bold whitespace-nowrap"
                      >
                        + Nhập
                      </button>
                      <button
                        type="button"
                        onClick={() => setLabelIngredient(ing)}
                        className="p-1.5 rounded-lg bg-[#F7F5F0] text-[#665E55]"
                        title="Xem & in tem QR dán thùng"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSpoilagePrompt(ing)}
                        className="p-1.5 rounded-lg bg-[#F7F5F0] text-[#665E55]"
                        title="Ghi nhận hủy / hao hụt"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditIng(ing);
                          setIngModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg bg-[#F7F5F0] text-[#665E55]"
                        title="Chỉnh sửa"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className={isMobileLayout ? 'hidden' : 'hidden md:block overflow-x-auto'}>
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#FAF8F5] text-[#665E55] text-[11.5px] uppercase tracking-wider border-b border-[#E5E0D7]">
                <tr>
                  <th className="py-3 px-4">Nguyên liệu</th>
                  <th className="py-3 px-3">Tồn kho thô</th>
                  <th className="py-3 px-3 text-right">Giá vốn MAC</th>
                  <th className="py-3 px-3 text-center">Yield</th>
                  <th className="py-3 px-3 text-right">Giá thực tế sau sơ chế</th>
                  <th className="py-3 px-3">Hạn dùng</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EFE9]">
                {filteredIngredients.map((ing) => {
                  const isLow = ing.currentStock <= ing.minStock;
                  const days = daysUntil(ing.expiryDate);
                  const isExpiring = days !== null && days <= 3;
                  const effectiveUnit = calcEffectiveUnitCost(ing);

                  return (
                    <tr key={ing.id} className="hover:bg-[#FAF8F5] transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#1E1B18] flex flex-wrap items-center gap-1.5">
                          <span>{ing.name}</span>
                          {isBuffet && ing.buffetPool && ing.buffetPool !== 'addon_direct' && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#FCF5DE] border border-[#D4AF37]/40 text-[#9E7318] text-[9.5px] font-bold">
                              {ing.buffetPool === 'pool_standard' ? 'Rổ 1' : ing.buffetPool === 'pool_premium' ? 'Rổ 2' : 'Rổ 3'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#8C8276] flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="font-mono-num">{ing.sku}</span>
                          {ing.barcode && (
                            <>
                              <span>•</span>
                              <span className="font-mono-num text-[#1F7A5A]">{ing.barcode}</span>
                            </>
                          )}
                          <span>•</span>
                          <span>{CATEGORY_LABELS[ing.category]}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold tabular-nums text-[#1E1B18]">
                          {formatDualStock(ing.currentStock, ing.usageUnit, ing.purchaseUnit, ing.conversionRate)}
                        </div>
                        {isLow && (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#C93B3B] mt-0.5">
                            <AlertTriangle className="w-3 h-3" /> Dưới ngưỡng {formatNumber(ing.minStock, 0)} {ing.usageUnit}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        <div className="font-semibold">
                          {formatVnd(ing.unitCost * ing.conversionRate)}/{ing.purchaseUnit}
                        </div>
                        <div className="text-[11px] text-[#8C8276]">
                          {formatNumber(ing.unitCost, 1)}đ/{ing.usageUnit}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                            ing.yieldPercent < 95 ? 'bg-[#FEF4DF] text-[#9A6008]' : 'bg-[#EFECE6] text-[#665E55]'
                          }`}
                        >
                          {ing.yieldPercent}%
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-bold text-[#1F7A5A]">
                        {formatNumber(effectiveUnit, 1)}đ/{ing.usageUnit}
                      </td>
                      <td className="py-3 px-3 text-[12px]">
                        {ing.expiryDate ? (
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold ${
                              isExpiring ? 'bg-[#FEF4DF] text-[#9A6008]' : 'text-[#665E55]'
                            }`}
                          >
                            {formatDateShort(ing.expiryDate)}
                            {days !== null && days <= 3 ? ` (còn ${days}n)` : ''}
                          </span>
                        ) : (
                          <span className="text-[#B8AFA2]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setStockInTargetId(ing.id);
                              setStockInOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#E6F4EE] text-[#1F7A5A] text-[11.5px] font-bold hover:bg-[#d4ecdf] whitespace-nowrap"
                          >
                            + Nhập
                          </button>
                          <button
                            type="button"
                            onClick={() => setLabelIngredient(ing)}
                            className="p-1.5 rounded-lg text-[#665E55] hover:bg-[#EFECE6] hover:text-[#1E1B18]"
                            title="Xem & in tem QR dán thùng"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSpoilagePrompt(ing)}
                            className="p-1.5 rounded-lg text-[#665E55] hover:bg-[#FDEAEA] hover:text-[#C93B3B]"
                            title="Ghi nhận hủy / hao hụt"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditIng(ing);
                              setIngModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-[#665E55] hover:bg-[#EFECE6] hover:text-[#1E1B18]"
                            title="Chỉnh sửa"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Lịch sử nhập kho */}
      {tab === 'stock_in' && (
        <div className="bg-white rounded-2xl border border-[#E5E0D7] overflow-hidden">
          <div className="p-4 border-b border-[#EFECE6] flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-[15px] text-[#1E1B18]">Các phiếu nhập hàng gần đây (MAC)</h3>
              <p className="text-[12px] text-[#665E55]">
                Mỗi lần nhập, giá vốn bình quân được tính lại tự động để báo cáo lãi/lỗ không bị sai lệch khi giá thị trường biến động.
              </p>
            </div>
          </div>
          {stockInHistory.length === 0 ? (
            <div className="p-10 text-center text-[#8C8276] text-[13px]">
              Chưa có phiếu nhập mới trong phiên này. Bấm nút <strong>&ldquo;Nhập kho mới&rdquo;</strong> để thử nghiệm cập nhật giá vốn MAC trực tiếp.
            </div>
          ) : (
            <>
              <div className={isMobileLayout ? 'divide-y divide-[#EFECE6]' : 'md:hidden divide-y divide-[#EFECE6]'}>
                {stockInHistory.map((m) => (
                  <div key={m.id} className="p-3 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-[13px] text-[#1E1B18] min-w-0 flex-1">{m.ingredientName}</span>
                      <span className="font-extrabold text-[13px] text-[#1F7A5A] tabular-nums shrink-0">
                        +{formatNumber(m.qtyChange, 0)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11.5px]">
                      <span className="text-[#8C8276]">{formatDateTime(m.createdAt)}</span>
                      <span className="font-bold text-[#1E1B18] tabular-nums">{formatVnd(m.totalValue)}</span>
                    </div>
                    {m.note && <div className="text-[11px] text-[#665E55] leading-snug">{m.note}</div>}
                  </div>
                ))}
              </div>
              <div className={isMobileLayout ? 'hidden' : 'hidden md:block overflow-x-auto'}>
                <table className="w-full text-left text-[13px]">
                <thead className="bg-[#FAF8F5] text-[#665E55] text-[11.5px] uppercase border-b border-[#E5E0D7]">
                  <tr>
                    <th className="py-3 px-4">Thời gian</th>
                    <th className="py-3 px-3">Nguyên liệu</th>
                    <th className="py-3 px-3 text-right">Số lượng nhập</th>
                    <th className="py-3 px-3 text-right">Giá trị nhập</th>
                    <th className="py-3 px-4">Ghi chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2EFE9]">
                  {stockInHistory.map((m) => (
                    <tr key={m.id}>
                      <td className="py-3 px-4 text-[12px] text-[#665E55]">{formatDateTime(m.createdAt)}</td>
                      <td className="py-3 px-3 font-bold text-[#1E1B18]">{m.ingredientName}</td>
                      <td className="py-3 px-3 text-right font-bold text-[#1F7A5A] tabular-nums">
                        +{formatNumber(m.qtyChange, 0)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold tabular-nums">{formatVnd(m.totalValue)}</td>
                      <td className="py-3 px-4 text-[12px] text-[#665E55]">{m.note || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      )}

      {/* Tab 3: Kiểm kê & Chốt hao hụt cuối ca */}
      {tab === 'stocktake' && (
        <div className="bg-white rounded-2xl border border-[#E5E0D7] overflow-hidden">
          <div className="p-4 border-b border-[#EFECE6] bg-[#FAF8F5] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-[15px] text-[#1E1B18]">
                {isTrayIssueMode
                  ? 'Kiểm tồn kho nguyên bịch (Tủ mát / Tủ đông)'
                  : isBuffet
                  ? 'Kiểm kê & Chốt hao hụt thực tế (Chuẩn Buffet theo Pax)'
                  : 'Kiểm kê & Chốt hao hụt thực tế cuối ca'}
              </h3>
              <p className="text-[12px] text-[#665E55] mt-0.5">
                {isTrayIssueMode
                  ? 'Chỉ đếm hàng CÒN NGUYÊN BỊCH chưa xé trong tủ mát/tủ đông (không cần đếm/cân hàng lẻ dư trên khay quầy Buffet) để phát hiện bịch thất thoát hoặc quên quét xuất.'
                  : isBuffet
                  ? `Hôm nay đã phục vụ ${todayPax} lượt khách (Pax). Nhập số cân thực tế cuối ca để phát hiện vượt định mức.`
                  : 'Nhập số lượng thực tế đếm/cân được trong kho để máy tự tính tiền chênh lệch & cân bằng tồn.'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-[11px] font-semibold text-[#665E55]">Tổng chênh lệch</div>
                <div
                  className={`font-extrabold text-[16px] tabular-nums ${
                    stocktakePreview.totalVarianceValue < 0 ? 'text-[#C93B3B]' : 'text-[#1F7A5A]'
                  }`}
                >
                  {stocktakePreview.totalVarianceValue >= 0 ? '+' : ''}
                  {formatVnd(stocktakePreview.totalVarianceValue)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCommitStocktake(numericCounts, stocktakeNote);
                  showToast('Đã chốt kiểm kê & cân bằng lại tồn kho thực tế!');
                }}
                className="px-4 py-2.5 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white text-[12.5px] font-bold transition-colors"
              >
                Chốt kiểm kê
              </button>
            </div>
          </div>

          <div className="px-4 py-2.5 border-b border-[#F2EFE9] flex items-center gap-2">
            <span className="text-[12px] font-semibold text-[#665E55]">Ghi chú đợt kiểm kê:</span>
            <input
              type="text"
              value={stocktakeNote}
              onChange={(e) => setStocktakeNote(e.target.value)}
              className="flex-1 max-w-md px-3 py-1.5 rounded-lg border border-[#E5E0D7] bg-[#F7F5F0] text-[12.5px]"
            />
          </div>

          {/* Thẻ dọc kiểm kê trên điện thoại */}
          <div className={isMobileLayout ? 'divide-y divide-[#EFECE6]' : 'md:hidden divide-y divide-[#EFECE6]'}>
            {state.ingredients.map((ing) => {
              const res = stocktakePreview.items.find((r) => r.ingredientId === ing.id);
              const pct = res?.variancePercent ?? 0;
              const diffQty = res?.varianceQty ?? 0;
              return (
                <div key={ing.id} className="p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-[13px] text-[#1E1B18] flex flex-wrap items-center gap-1.5">
                        <span>{ing.name}</span>
                        {isBuffet && ing.buffetPool && ing.buffetPool !== 'addon_direct' && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#FCF5DE] border border-[#D4AF37]/40 text-[#9E7318] text-[9.5px] font-bold">
                            {ing.buffetPool === 'pool_standard' ? 'Rổ 1' : ing.buffetPool === 'pool_premium' ? 'Rổ 2' : 'Rổ 3'}
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px] text-[#8C8276]">
                        {formatNumber(ing.unitCost, 1)}đ/{ing.usageUnit}
                      </div>
                    </div>
                    <div className="shrink-0">
                      {diffQty === 0 ? (
                        <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#E6F4EE] text-[#1F7A5A]">
                          Khớp
                        </span>
                      ) : pct <= 5 ? (
                        <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#FEF4DF] text-[#9A6008]">
                          Lệch {formatPercent(pct)}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#FDEAEA] text-[#C93B3B]">
                          Cảnh báo {formatPercent(pct)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-[#FAF8F5] rounded-xl px-2.5 py-2 border border-[#EFECE6]">
                    <div className="text-[11.5px] text-[#665E55]">
                      Lý thuyết: <strong className="text-[#1E1B18] tabular-nums">{formatNumber(ing.currentStock, 0)} {ing.usageUnit}</strong>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-semibold text-[#665E55]">Thực tế:</span>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={actualCounts[ing.id] ?? ''}
                        onChange={(e) =>
                          setActualCounts((prev) => ({ ...prev, [ing.id]: e.target.value }))
                        }
                        className="w-20 px-2 py-1 rounded-lg border border-[#E5E0D7] bg-white text-right font-bold text-[12.5px] tabular-nums"
                      />
                      <span className="text-[10.5px] text-[#665E55]">{ing.usageUnit}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11.5px] tabular-nums">
                    <span className="text-[#665E55]">
                      Lệch SL:{' '}
                      <strong className={diffQty < 0 ? 'text-[#C93B3B]' : diffQty > 0 ? 'text-[#1F7A5A]' : 'text-[#8C8276]'}>
                        {diffQty > 0 ? '+' : ''}{formatNumber(diffQty, 0)} {ing.usageUnit}
                      </strong>
                    </span>
                    <span className="text-[#665E55]">
                      Tiền:{' '}
                      <strong className={(res?.varianceValue ?? 0) < 0 ? 'text-[#C93B3B]' : (res?.varianceValue ?? 0) > 0 ? 'text-[#1F7A5A]' : 'text-[#8C8276]'}>
                        {(res?.varianceValue ?? 0) > 0 ? '+' : ''}{formatVnd(res?.varianceValue ?? 0)}
                      </strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className={isMobileLayout ? 'hidden' : 'hidden md:block overflow-x-auto'}>
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#FAF8F5] text-[#665E55] text-[11.5px] uppercase border-b border-[#E5E0D7]">
                <tr>
                  <th className="py-3 px-4">Nguyên liệu</th>
                  <th className="py-3 px-3 text-right">Tồn lý thuyết</th>
                  <th className="py-3 px-3 text-right w-40">Thực tế đếm được</th>
                  <th className="py-3 px-3 text-right">Chênh lệch SL</th>
                  <th className="py-3 px-3 text-right">Chênh lệch (đ)</th>
                  <th className="py-3 px-4 text-center">Mức độ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EFE9]">
                {state.ingredients.map((ing) => {
                  const res = stocktakePreview.items.find((r) => r.ingredientId === ing.id);
                  const pct = res?.variancePercent ?? 0;
                  const diffQty = res?.varianceQty ?? 0;
                  return (
                    <tr key={ing.id}>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#1E1B18] flex flex-wrap items-center gap-1.5">
                          <span>{ing.name}</span>
                          {isBuffet && ing.buffetPool && ing.buffetPool !== 'addon_direct' && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#FCF5DE] border border-[#D4AF37]/40 text-[#9E7318] text-[9.5px] font-bold">
                              {ing.buffetPool === 'pool_standard' ? 'Rổ 1' : ing.buffetPool === 'pool_premium' ? 'Rổ 2' : 'Rổ 3'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#8C8276]">
                          {formatNumber(ing.unitCost, 1)}đ/{ing.usageUnit}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-[#665E55]">
                        {formatNumber(ing.currentStock, 0)} {ing.usageUnit}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={actualCounts[ing.id] ?? ''}
                          onChange={(e) =>
                            setActualCounts((prev) => ({ ...prev, [ing.id]: e.target.value }))
                          }
                          className="w-28 px-2.5 py-1.5 rounded-lg border border-[#E5E0D7] bg-[#F7F5F0] text-right font-bold tabular-nums"
                        />
                        <span className="ml-1.5 text-[11px] text-[#665E55]">{ing.usageUnit}</span>
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-bold tabular-nums ${
                          diffQty < 0 ? 'text-[#C93B3B]' : diffQty > 0 ? 'text-[#1F7A5A]' : 'text-[#8C8276]'
                        }`}
                      >
                        {diffQty > 0 ? '+' : ''}
                        {formatNumber(diffQty, 0)} {ing.usageUnit}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-bold tabular-nums ${
                          (res?.varianceValue ?? 0) < 0
                            ? 'text-[#C93B3B]'
                            : (res?.varianceValue ?? 0) > 0
                            ? 'text-[#1F7A5A]'
                            : 'text-[#8C8276]'
                        }`}
                      >
                        {(res?.varianceValue ?? 0) > 0 ? '+' : ''}
                        {formatVnd(res?.varianceValue ?? 0)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {diffQty === 0 ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#E6F4EE] text-[#1F7A5A]">
                            Khớp
                          </span>
                        ) : pct <= 5 ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF4DF] text-[#9A6008]">
                            Lệch {formatPercent(pct)}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FDEAEA] text-[#C93B3B]">
                            Cảnh báo {formatPercent(pct)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {state.stocktakes.length > 0 && (
            <div className="p-4 border-t border-[#E5E0D7] bg-[#FAF8F5]">
              <div className="text-[12px] font-bold text-[#1E1B18] mb-2">Các đợt kiểm kê đã chốt</div>
              <div className="space-y-1.5">
                {state.stocktakes.slice(0, 5).map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between text-[12px] bg-white px-3 py-2 rounded-xl border border-[#E5E0D7]"
                  >
                    <span>
                      <strong>{st.note}</strong> • {formatDateTime(st.createdAt)}
                    </span>
                    <span
                      className={`font-bold tabular-nums ${
                        st.totalVarianceValue < 0 ? 'text-[#C93B3B]' : 'text-[#1F7A5A]'
                      }`}
                    >
                      {st.totalVarianceValue >= 0 ? '+' : ''}
                      {formatVnd(st.totalVarianceValue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Lịch sử Xuất - Nhập */}
      {tab === 'history' && (
        <div className="bg-white rounded-2xl border border-[#E5E0D7] overflow-hidden">
          <div className={isMobileLayout ? 'divide-y divide-[#EFECE6]' : 'md:hidden divide-y divide-[#EFECE6]'}>
            {state.stockMovements.slice(0, 60).map((m) => {
              const badgeMap: Record<typeof m.type, { label: string; cls: string }> = {
                stock_in: { label: 'Nhập kho', cls: 'bg-[#E6F4EE] text-[#1F7A5A]' },
                tray_out: { label: 'Xuất quầy Buffet', cls: 'bg-[#FDEEE9] text-[#D95D39]' },
                sale_deduct: { label: 'Xuất bán', cls: 'bg-[#EFECE6] text-[#1E1B18]' },
                stocktake_adjust: { label: 'Cân bằng KK', cls: 'bg-[#FEF4DF] text-[#9A6008]' },
                spoilage: { label: 'Hủy / Hao hụt', cls: 'bg-[#FDEAEA] text-[#C93B3B]' },
                void_return: { label: 'Hoàn kho hủy đơn', cls: 'bg-[#E6F4EE] text-[#1F7A5A]' },
              };
              const badge = badgeMap[m.type];
              return (
                <div key={m.id} className="p-3 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 flex flex-wrap items-center gap-1.5">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <span className="font-bold text-[13px] text-[#1E1B18]">{m.ingredientName}</span>
                    </div>
                    <span className={`font-black text-[13px] tabular-nums shrink-0 ${m.qtyChange >= 0 ? 'text-[#1F7A5A]' : 'text-[#C93B3B]'}`}>
                      {m.qtyChange >= 0 ? '+' : ''}{formatNumber(m.qtyChange, 1)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#665E55]">
                    <span>{formatDateTime(m.createdAt)}</span>
                    <span className="font-bold text-[#1E1B18] tabular-nums">{formatVnd(m.totalValue)}</span>
                  </div>
                  {(m.referenceCode || m.note) && (
                    <div className="text-[11px] text-[#8C8276] leading-snug">
                      {m.referenceCode ? `${m.referenceCode} • ` : ''}
                      {m.note || '—'}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className={isMobileLayout ? 'hidden' : 'hidden md:block overflow-x-auto'}>
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#FAF8F5] text-[#665E55] text-[11.5px] uppercase border-b border-[#E5E0D7]">
                <tr>
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-3">Loại giao dịch</th>
                  <th className="py-3 px-3">Nguyên liệu</th>
                  <th className="py-3 px-3 text-right">Biến động</th>
                  <th className="py-3 px-3 text-right">Giá trị</th>
                  <th className="py-3 px-4">Tham chiếu / Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EFE9]">
                {state.stockMovements.slice(0, 60).map((m) => {
                  const badgeMap: Record<typeof m.type, { label: string; cls: string }> = {
                    stock_in: { label: 'Nhập kho', cls: 'bg-[#E6F4EE] text-[#1F7A5A]' },
                    tray_out: { label: 'Xuất quầy Buffet', cls: 'bg-[#FDEEE9] text-[#D95D39]' },
                    sale_deduct: { label: 'Xuất bán', cls: 'bg-[#EFECE6] text-[#1E1B18]' },
                    stocktake_adjust: { label: 'Cân bằng KK', cls: 'bg-[#FEF4DF] text-[#9A6008]' },
                    spoilage: { label: 'Hủy / Hao hụt', cls: 'bg-[#FDEAEA] text-[#C93B3B]' },
                    void_return: { label: 'Hoàn kho hủy đơn', cls: 'bg-[#E6F4EE] text-[#1F7A5A]' },
                  };
                  const badge = badgeMap[m.type];
                  return (
                    <tr key={m.id}>
                      <td className="py-2.5 px-4 text-[12px] text-[#665E55] whitespace-nowrap">
                        {formatDateTime(m.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[#1E1B18]">{m.ingredientName}</td>
                      <td
                        className={`py-2.5 px-3 text-right font-bold tabular-nums ${
                          m.qtyChange >= 0 ? 'text-[#1F7A5A]' : 'text-[#C93B3B]'
                        }`}
                      >
                        {m.qtyChange >= 0 ? '+' : ''}
                        {formatNumber(m.qtyChange, 1)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-[#665E55]">
                        {formatVnd(m.totalValue)}
                      </td>
                      <td className="py-2.5 px-4 text-[12px] text-[#665E55]">
                        {m.referenceCode ? `${m.referenceCode} • ` : ''}
                        {m.note || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#1E1B18] text-white px-5 py-2.5 rounded-full shadow-xl text-[13px] font-semibold">
          {toast}
        </div>
      )}

      <StockInModal
        open={stockInOpen}
        ingredients={state.ingredients}
        initialIngredientId={stockInTargetId}
        onConfirm={(payload) => {
          onStockIn(payload);
          showToast('Đã nhập kho & cập nhật lại giá vốn bình quân (MAC)!');
        }}
        onClose={() => setStockInOpen(false)}
      />

      <IngredientModal
        open={ingModalOpen}
        initial={editIng}
        onSave={(ing) => {
          onSaveIngredient(ing);
          showToast(editIng ? 'Đã cập nhật nguyên liệu' : 'Đã thêm nguyên liệu mới');
        }}
        onClose={() => setIngModalOpen(false)}
      />

      <BarcodeStockInModal
        open={barcodeModalOpen}
        ingredients={state.ingredients}
        onCommitBatch={(lines, note) => {
          onBatchStockIn(lines, note);
          showToast(`Đã nhập ${lines.length} mặt hàng bằng quét mã & cập nhật MAC!`);
        }}
        onQuickCreateIngredient={(ing) => {
          onSaveIngredient(ing);
        }}
        onClose={() => setBarcodeModalOpen(false)}
      />

      <BarcodeLabelModal
        ingredient={labelIngredient}
        storeName={state.settings.storeName}
        onClose={() => setLabelIngredient(null)}
      />
    </div>
  );
};
