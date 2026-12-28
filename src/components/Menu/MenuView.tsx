import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search } from 'lucide-react';
import { BusinessModelMeta, MenuItem, StoreState } from '../../types/fnb';
import {
  calcItemCostBreakdown,
  calcRecommendedDeliveryPrice,
} from '../../engine/calculations';
import { formatPercent, formatVnd, normalizeVietnamese } from '../../utils/format';
import { RecipeEditorModal } from './RecipeEditorModal';

interface MenuViewProps {
  state: StoreState;
  model: BusinessModelMeta;
  onSaveMenuItem: (item: MenuItem) => void;
  onToggleMenuActive: (itemId: string) => void;
}

export const MenuView: React.FC<MenuViewProps> = ({
  state,
  model,
  onSaveMenuItem,
  onToggleMenuActive,
}) => {
  const [search, setSearch] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  const ingMap = useMemo(() => new Map(state.ingredients.map((i) => [i.id, i])), [state.ingredients]);

  const filtered = useMemo(() => {
    const q = normalizeVietnamese(search);
    if (!q) return state.menuItems;
    return state.menuItems.filter(
      (m) => normalizeVietnamese(m.name).includes(q) || normalizeVietnamese(m.category).includes(q)
    );
  }, [state.menuItems, search]);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-[#E5E0D7] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-[17px] text-[#1E1B18]">Thực đơn &amp; Định mức giá vốn (BOM)</h2>
          <p className="text-[12.5px] text-[#665E55] mt-0.5">
            Ngưỡng Food Cost chuẩn cho <strong>{model.shortName}</strong>:{' '}
            <span className="font-bold text-[#1F7A5A]">
              {model.benchmarkMin}%–{model.benchmarkMax}%
            </span>{' '}
            • Đã tính cả hao hụt sơ chế (Yield %) &amp; bao bì mang đi.
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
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
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white text-[13px] font-bold shrink-0"
          >
            <Plus className="w-4 h-4" /> Thêm món
          </button>
        </div>
      </div>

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
                        <span className="w-9 h-9 rounded-xl bg-[#F7F5F0] flex items-center justify-center text-lg shrink-0">
                          {item.imageEmoji}
                        </span>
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
                      {item.price > 0 ? (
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
