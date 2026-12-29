import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Sparkles } from 'lucide-react';
import { BusinessModelMeta, MenuItem, StoreState } from '../../types/fnb';
import {
  calcItemCostBreakdown,
  calcRecommendedDeliveryPrice,
  getEffectiveBuffetCostingMode,
  isBuffetServiceActive,
  usesBuffetPoolCosting,
} from '../../engine/calculations';
import { formatCompactVnd, formatPercent, formatVnd, normalizeVietnamese } from '../../utils/format';
import { RecipeEditorModal } from './RecipeEditorModal';
import { MenuItemThumb } from '../common/MenuItemThumb';

interface MenuViewProps {
  state: StoreState;
  model: BusinessModelMeta;
  isMobileLayout?: boolean;
  onSaveMenuItem: (item: MenuItem) => void;
  onToggleMenuActive: (itemId: string) => void;
  onOpenBuffetConfig: () => void;
}

export const MenuView: React.FC<MenuViewProps> = ({
  state,
  model,
  isMobileLayout = false,
  onSaveMenuItem,
  onToggleMenuActive,
  onOpenBuffetConfig,
}) => {
  const [search, setSearch] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const isBuffetActive = isBuffetServiceActive(state);
  const buffetCostingMode = getEffectiveBuffetCostingMode(state);
  const buffetPoolIngCount = state.ingredients.filter(
    (i) => i.buffetPool && i.buffetPool !== 'addon_direct'
  ).length;

  const ingMap = useMemo(() => new Map(state.ingredients.map((i) => [i.id, i])), [state.ingredients]);

  const filtered = useMemo(() => {
    const q = normalizeVietnamese(search);
    if (!q) return state.menuItems;
    return state.menuItems.filter(
      (m) => normalizeVietnamese(m.name).includes(q) || normalizeVietnamese(m.category).includes(q)
    );
  }, [state.menuItems, search]);

  return (
    <div className="space-y-2.5">
      <div className="bg-white rounded-2xl border border-[#E5E0D7] p-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-[15px] text-[#1E1B18]">Thực đơn &amp; Định mức giá vốn</h2>
          <p className="text-[11px] text-[#665E55]">
            Food Cost chuẩn <strong>{model.shortName}</strong>:{' '}
            <span className="font-semibold text-[#1F7A5A]">
              {model.benchmarkMin}%–{model.benchmarkMax}%
            </span>
          </p>
        </div>
        <div className={`flex items-center gap-2 ${isMobileLayout ? 'w-full' : 'w-full sm:w-auto'}`}>
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#8C8276] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm món..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] text-[13px]"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setEditorOpen(true);
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white text-[12.5px] font-medium shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" /> Thêm món
          </button>
        </div>
      </div>

      {/* Thanh cấu hình gói Combo Buffet thu gọn 1 dòng */}
      {isBuffetActive ? (
        <div className="rounded-xl bg-[#14110E] text-white border border-[#D4AF37]/40 px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 text-[11.5px]">
            <Sparkles className="w-3.5 h-3.5 text-[#F3CF6B] shrink-0" />
            <span className="font-semibold text-[#F3CF6B] shrink-0">Combo Buffet</span>
            <span className="text-[#C8C0B4] truncate">
              • {buffetCostingMode === 'tray_issue' ? 'Xuất bịch' : 'Chốt cân ca'} • {buffetPoolIngCount} NL
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenBuffetConfig}
            className="px-2.5 py-1 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#14110E] text-[11px] font-semibold shrink-0 transition-colors"
          >
            Cấu hình
          </button>
        </div>
      ) : (
        <div className="rounded-xl bg-[#FAF6EA] border border-[#D4AF37]/40 px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 text-[11.5px] text-[#4A433C]">
            <Sparkles className="w-3.5 h-3.5 text-[#B5891B] shrink-0" />
            <span className="truncate">
              <strong className="text-[#14110E]">Combo Buffet:</strong> Đang tắt
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenBuffetConfig}
            className="px-2.5 py-1 rounded-lg bg-[#14110E] text-[#F3CF6B] text-[11px] font-medium shrink-0"
          >
            Bật Combo Buffet
          </button>
        </div>
      )}

      {isMobileLayout ? (
        /* Danh sách gọn 1 hàng chính + 1 hàng phụ cho Mobile App */
        <div className="bg-white rounded-2xl border border-[#E5E0D7] divide-y divide-[#F2EFE9] overflow-hidden">
          {filtered.map((item) => {
            const dine = calcItemCostBreakdown(item, ingMap, { orderType: 'dine_in', effectivePrice: item.price });
            const fc = item.price > 0 ? (dine.totalCogs / item.price) * 100 : 0;
            const healthy = fc <= model.benchmarkMax;
            const warning = fc > model.benchmarkMax && fc <= model.benchmarkMax + 5;
            const textColor = healthy ? 'text-[#1F7A5A]' : warning ? 'text-[#9A6008]' : 'text-[#C93B3B]';
            const isPool = usesBuffetPoolCosting(item);

            return (
              <div key={item.id} className="px-3 py-2.5 flex items-center justify-between gap-2.5">
                <MenuItemThumb item={item} className="w-10 h-10 rounded-xl bg-[#F7F5F0] text-lg" />

                <div
                  className="flex-1 min-w-0 cursor-pointer"
                  onClick={() => {
                    setEditingItem(item);
                    setEditorOpen(true);
                  }}
                >
                  <div className="font-semibold text-[13.5px] text-[#1E1B18] leading-snug truncate">
                    {item.name}
                  </div>
                  <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 mt-0.5 text-[11px] tabular-nums">
                    <span className="font-semibold text-[#D95D39]">
                      {item.price === 0 ? '0đ' : formatCompactVnd(item.price)}
                    </span>
                    {isPool ? (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#FCF5DE] border border-[#D4AF37]/35 text-[#9E7318] text-[10px] font-medium">
                        Buffet • {buffetCostingMode === 'tray_issue' ? 'Xuất bịch' : 'Chốt cân'}
                      </span>
                    ) : item.price > 0 ? (
                      <>
                        <span className="text-[#665E55]">
                          Vốn {formatCompactVnd(dine.totalCogs)} • Lãi {formatCompactVnd(item.price - dine.totalCogs)}
                        </span>
                        <span className={`font-semibold ${textColor}`}>
                          FC {Math.round(fc)}%
                        </span>
                      </>
                    ) : (
                      <span className="text-[#8C8276]">{item.category}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingItem(item);
                      setEditorOpen(true);
                    }}
                    className="w-8 h-8 rounded-xl bg-[#FDEEE9] text-[#D95D39] flex items-center justify-center"
                    aria-label={`Sửa công thức ${item.name}`}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleMenuActive(item.id)}
                    className={`w-9 h-5 rounded-full transition-colors p-0.5 shrink-0 ${
                      item.active ? 'bg-[#1F7A5A]' : 'bg-[#C8C0B4]'
                    }`}
                    aria-label={item.active ? `Tạm ngưng ${item.name}` : `Mở bán ${item.name}`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                        item.active ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Giao diện bảng đầy đủ trên Máy tính */
        <div className="bg-white rounded-2xl border border-[#E5E0D7] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12.5px]">
              <thead className="bg-[#FAF8F5] text-[#665E55] text-[11px] uppercase tracking-wider border-b border-[#E5E0D7]">
                <tr>
                  <th className="py-3 px-3.5">Món ăn / Đồ uống</th>
                  <th className="py-3 px-2.5 text-right whitespace-nowrap">Giá quán</th>
                  <th className="py-3 px-2.5 text-right whitespace-nowrap">Vốn tại quán</th>
                  <th className="py-3 px-2.5 text-right whitespace-nowrap">Vốn mang về</th>
                  <th className="py-3 px-2.5 min-w-[148px]">Tỷ lệ Food Cost %</th>
                  <th className="py-3 px-2.5 text-right whitespace-nowrap">Giá App (-25%)</th>
                  <th className="py-3 px-2 text-center whitespace-nowrap">Bán</th>
                  <th className="py-3 px-3.5 text-right whitespace-nowrap">Công thức</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EFE9]">
                {filtered.map((item) => {
                  const dine = calcItemCostBreakdown(item, ingMap, { orderType: 'dine_in', effectivePrice: item.price });
                  const take = calcItemCostBreakdown(item, ingMap, { orderType: 'takeaway', effectivePrice: item.price });
                  const fc = item.price > 0 ? (dine.totalCogs / item.price) * 100 : 0;
                  const healthy = fc <= model.benchmarkMax;
                  const warning = fc > model.benchmarkMax && fc <= model.benchmarkMax + 5;
                  const barColor = healthy ? 'bg-[#1F7A5A]' : warning ? 'bg-[#D98A16]' : 'bg-[#C93B3B]';
                  const textColor = healthy ? 'text-[#1F7A5A]' : warning ? 'text-[#9A6008]' : 'text-[#C93B3B]';

                  return (
                    <tr key={item.id} className="hover:bg-[#FAF8F5] transition-colors">
                      <td className="py-3 px-3.5">
                        <div className="flex items-center gap-2.5">
                          <MenuItemThumb item={item} className="w-9 h-9 rounded-xl bg-[#F7F5F0] text-lg" />
                          <div className="min-w-0">
                            <div className="font-bold text-[#1E1B18] leading-snug">{item.name}</div>
                            <div className="text-[11px] text-[#8C8276]">
                              {item.category} • {item.recipe.length} NL chính
                              {item.overheadCostPercent ? ` • +${item.overheadCostPercent}% gia vị` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-2.5 text-right font-extrabold text-[#1E1B18] tabular-nums whitespace-nowrap">
                        {item.price === 0 ? '0đ' : formatVnd(item.price)}
                      </td>
                      <td className="py-3 px-2.5 text-right tabular-nums text-[#665E55] whitespace-nowrap">{formatVnd(dine.totalCogs)}</td>
                      <td className="py-3 px-2.5 text-right tabular-nums text-[#665E55] whitespace-nowrap">
                        {formatVnd(take.totalCogs)}
                        {take.packagingCogs > 0 && (
                          <div className="text-[10.5px] text-[#8C8276]">+{formatVnd(take.packagingCogs)} bao bì</div>
                        )}
                      </td>
                      <td className="py-3 px-2.5">
                        {usesBuffetPoolCosting(item) ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#FCF5DE] border border-[#D4AF37]/35 text-[#9E7318] text-[10.5px] font-bold whitespace-nowrap">
                            Combo Buffet • {buffetCostingMode === 'tray_issue' ? 'Xuất bịch' : 'Chốt cân ca'}
                          </span>
                        ) : item.price > 0 ? (
                          <div>
                            <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1 whitespace-nowrap">
                              <span className={textColor}>{formatPercent(fc)}</span>
                              <span className="text-[#8C8276] font-normal">
                                Lãi {formatVnd(item.price - dine.totalCogs)}
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-[#EFECE6] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{ width: `${Math.min(100, (fc / 60) * 100)}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#8C8276] whitespace-nowrap">Trong gói Buffet</span>
                        )}
                      </td>
                      <td className="py-3 px-2.5 text-right font-bold text-[#00875A] tabular-nums whitespace-nowrap">
                        {item.price > 0 ? formatVnd(calcRecommendedDeliveryPrice(item.price, 25)) : '—'}
                      </td>
                      <td className="py-3 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => onToggleMenuActive(item.id)}
                          className={`w-10 h-5 rounded-full transition-colors p-0.5 ${
                            item.active ? 'bg-[#1F7A5A]' : 'bg-[#C8C0B4]'
                          }`}
                          title={item.active ? 'Đang bán' : 'Tạm ngưng'}
                        >
                          <div
                            className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                              item.active ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(item);
                            setEditorOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FDEEE9] text-[#D95D39] text-[11.5px] font-bold hover:bg-[#fbdcd2] whitespace-nowrap"
                        >
                          <Edit2 className="w-3.5 h-3.5" /> Sửa BOM
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <RecipeEditorModal
        open={editorOpen}
        initial={editingItem}
        ingredients={state.ingredients}
        model={model}
        targetFoodCostPercent={state.settings.targetFoodCostPercent}
        onSave={onSaveMenuItem}
        onClose={() => setEditorOpen(false)}
      />
    </div>
  );
};
