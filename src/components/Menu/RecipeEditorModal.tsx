import React, { useMemo, useState } from 'react';
import { Calculator, Plus, Save, Trash2, X } from 'lucide-react';
import { BusinessModelMeta, Ingredient, MenuItem, RecipeLine } from '../../types/fnb';
import {
  calcItemCostBreakdown,
  calcRawQtyRequired,
  calcRecommendedDeliveryPrice,
  calcRecommendedPrice,
} from '../../engine/calculations';
import { formatNumber, formatPercent, formatVnd, generateId } from '../../utils/format';

interface RecipeEditorModalProps {
  open: boolean;
  initial: MenuItem | null;
  ingredients: Ingredient[];
  model: BusinessModelMeta;
  targetFoodCostPercent: number;
  onSave: (item: MenuItem) => void;
  onClose: () => void;
}

const DEFAULT_EMOJIS = ['🍜', '🍲', '🥩', '🦞', '🧋', '☕', '🍢', '🍗', '🍱', '🥗', '🍰', '🥤'];

export const RecipeEditorModal: React.FC<RecipeEditorModalProps> = ({
  open,
  initial,
  ingredients,
  model,
  targetFoodCostPercent,
  onSave,
  onClose,
}) => {
  const [form, setForm] = useState<MenuItem>({
    id: '',
    name: '',
    category: 'Món chính',
    price: 45000,
    imageEmoji: '🍽️',
    description: '',
    active: true,
    overheadCostPercent: model.id === 'snacks' ? 5 : 0,
    recipe: [],
    takeawayPackaging: [],
  });

  React.useEffect(() => {
    if (open) {
      if (initial) {
        setForm({
          ...initial,
          recipe: initial.recipe.map((r) => ({ ...r })),
          takeawayPackaging: initial.takeawayPackaging.map((r) => ({ ...r })),
        });
      } else {
        setForm({
          id: generateId('menu'),
          name: '',
          category: 'Món mới',
          price: 45000,
          imageEmoji: '🍽️',
          description: '',
          active: true,
          overheadCostPercent: model.id === 'snacks' ? 5 : 0,
          recipe: ingredients[0] ? [{ ingredientId: ingredients[0].id, qty: 100 }] : [],
          takeawayPackaging: [],
        });
      }
    }
  }, [open, initial, model.id]);

  const ingMap = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);

  const dineInBreakdown = useMemo(
    () => calcItemCostBreakdown(form, ingMap, { orderType: 'dine_in', effectivePrice: form.price }),
    [form, ingMap]
  );
  const takeawayBreakdown = useMemo(
    () => calcItemCostBreakdown(form, ingMap, { orderType: 'takeaway', effectivePrice: form.price }),
    [form, ingMap]
  );

  if (!open) return null;

  const fcDineIn = form.price > 0 ? (dineInBreakdown.totalCogs / form.price) * 100 : 0;
  const fcTakeaway = form.price > 0 ? (takeawayBreakdown.totalCogs / form.price) * 100 : 0;
  const suggestedStorePrice = calcRecommendedPrice(takeawayBreakdown.totalCogs || dineInBreakdown.totalCogs, targetFoodCostPercent);
  const suggestedGrabPrice = calcRecommendedDeliveryPrice(suggestedStorePrice, 25);

  const updateLine = (listKey: 'recipe' | 'takeawayPackaging', idx: number, patch: Partial<RecipeLine>) => {
    setForm((prev) => {
      const next = [...prev[listKey]];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, [listKey]: next };
    });
  };

  const addLine = (listKey: 'recipe' | 'takeawayPackaging') => {
    const defaultIng =
      listKey === 'takeawayPackaging'
        ? ingredients.find((i) => i.category === 'packaging') ?? ingredients[0]
        : ingredients[0];
    if (!defaultIng) return;
    setForm((prev) => ({
      ...prev,
      [listKey]: [...prev[listKey], { ingredientId: defaultIng.id, qty: defaultIng.usageUnit === 'cái' ? 1 : 50 }],
    }));
  };

  const removeLine = (listKey: 'recipe' | 'takeawayPackaging', idx: number) => {
    setForm((prev) => ({
      ...prev,
      [listKey]: prev[listKey].filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave({ ...form, name: form.name.trim(), category: form.category.trim() || 'Chung' });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 bg-[#1E1B18] text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-bold text-lg">{initial ? `Sửa công thức (BOM): ${initial.name}` : 'Thêm món mới & Lập công thức BOM'}</h3>
            <p className="text-[12px] text-[#C8C0B4]">Tự động tính lượng nguyên liệu thô bị trừ sau hao hụt sơ chế (Yield %)</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Thông tin cơ bản */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-6">
              <label className="block text-[12px] font-bold text-[#1E1B18] mb-1">Tên món ăn / đồ uống</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13.5px] font-medium"
                required
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[12px] font-bold text-[#1E1B18] mb-1">Danh mục</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px]"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[12px] font-bold text-[#1E1B18] mb-1">Giá bán (đ)</label>
              <input
                type="number"
                min={0}
                step={1000}
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[14px] font-extrabold text-[#D95D39] tabular-nums"
              />
            </div>

            <div className="sm:col-span-6">
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">Mô tả ngắn</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px]"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">Phụ phí dầu/gia vị (%)</label>
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={form.overheadCostPercent || 0}
                onChange={(e) => setForm({ ...form, overheadCostPercent: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px] tabular-nums"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">Biểu tượng</label>
              <div className="flex flex-wrap gap-1">
                {DEFAULT_EMOJIS.slice(0, 6).map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setForm({ ...form, imageEmoji: em })}
                    className={`w-8 h-8 rounded-lg border text-base ${
                      form.imageEmoji === em ? 'border-[#D95D39] bg-[#FDEEE9]' : 'border-[#E5E0D7] bg-white'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Công thức chính (BOM) */}
          <div className="rounded-2xl border border-[#E5E0D7] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-bold text-[14px] text-[#1E1B18]">Định lượng nguyên liệu chính (BOM)</h4>
                <p className="text-[11.5px] text-[#665E55]">Nhập lượng thành phẩm phục vụ khách — máy tự chia Yield % ra lượng thô trừ kho.</p>
              </div>
              <button
                type="button"
                onClick={() => addLine('recipe')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EFECE6] hover:bg-[#e3ddd2] text-[12px] font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm dòng
              </button>
            </div>

            {form.recipe.length === 0 ? (
              <div className="text-[12px] text-[#8C8276] italic py-2">Chưa có nguyên liệu nào.</div>
            ) : (
              <div className="space-y-2">
                {form.recipe.map((line, idx) => {
                  const ing = ingMap.get(line.ingredientId);
                  const rawQty = ing ? calcRawQtyRequired(line.qty, ing.yieldPercent) : 0;
                  const lineCost = ing ? rawQty * ing.unitCost : 0;
                  return (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-[#F7F5F0] p-2 rounded-xl">
                      <div className="col-span-5">
                        <select
                          value={line.ingredientId}
                          onChange={(e) => updateLine('recipe', idx, { ingredientId: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E0D7] bg-white text-[12.5px]"
                        >
                          {ingredients.map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.name} ({i.usageUnit})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={line.qty}
                          onChange={(e) => updateLine('recipe', idx, { qty: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full px-2 py-1.5 rounded-lg border border-[#E5E0D7] bg-white text-right text-[12.5px] font-bold tabular-nums"
                        />
                      </div>
                      <div className="col-span-2 text-[11px] text-[#665E55] tabular-nums leading-tight">
                        {ing ? `Trừ thô: ${formatNumber(rawQty, 1)} ${ing.usageUnit}` : '—'}
                      </div>
                      <div className="col-span-2 text-right font-bold text-[12.5px] text-[#1E1B18] tabular-nums">
                        {formatVnd(lineCost)}
                      </div>
                      <div className="col-span-1 text-right">
                        <button
                          type="button"
                          onClick={() => removeLine('recipe', idx)}
                          className="p-1 rounded-lg hover:bg-[#FDEAEA] text-[#C93B3B]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bao bì mang đi / giao hàng */}
          <div className="rounded-2xl border border-[#E5E0D7] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-bold text-[14px] text-[#1E1B18]">Bao bì khi bán Mang đi / App giao hàng</h4>
                <p className="text-[11.5px] text-[#665E55]">Chỉ trừ khi đơn chọn kênh Mang về hoặc App (GrabFood, ShopeeFood...).</p>
              </div>
              <button
                type="button"
                onClick={() => addLine('takeawayPackaging')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EFECE6] hover:bg-[#e3ddd2] text-[12px] font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm bao bì
              </button>
            </div>
            {form.takeawayPackaging.map((line, idx) => {
              const ing = ingMap.get(line.ingredientId);
              const lineCost = ing ? line.qty * ing.unitCost : 0;
              return (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-[#F7F5F0] p-2 rounded-xl">
                  <div className="col-span-7">
                    <select
                      value={line.ingredientId}
                      onChange={(e) => updateLine('takeawayPackaging', idx, { ingredientId: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E0D7] bg-white text-[12.5px]"
                    >
                      {ingredients.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} ({i.usageUnit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={line.qty}
                      onChange={(e) =>
                        updateLine('takeawayPackaging', idx, { qty: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-full px-2 py-1.5 rounded-lg border border-[#E5E0D7] bg-white text-right text-[12.5px] font-bold tabular-nums"
                    />
                  </div>
                  <div className="col-span-2 text-right font-bold text-[12.5px] tabular-nums">{formatVnd(lineCost)}</div>
                  <div className="col-span-1 text-right">
                    <button
                      type="button"
                      onClick={() => removeLine('takeawayPackaging', idx)}
                      className="p-1 rounded-lg hover:bg-[#FDEAEA] text-[#C93B3B]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Trợ lý định giá F&B */}
          <div className="rounded-2xl bg-[#E6F4EE] border border-[#1F7A5A]/30 p-4 space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-[#1F7A5A] text-[13.5px]">
              <Calculator className="w-4 h-4" />
              Trợ lý định giá chuẩn F&amp;B (mục tiêu Food Cost {targetFoodCostPercent}%)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[12px]">
              <div className="bg-white rounded-xl p-2.5 border border-[#1F7A5A]/15">
                <div className="text-[#665E55]">Giá vốn tại quán</div>
                <div className="font-extrabold text-[14px] text-[#1E1B18] tabular-nums mt-0.5">
                  {formatVnd(dineInBreakdown.totalCogs)}
                </div>
                <div className="text-[11px] font-bold text-[#1F7A5A]">FC {formatPercent(fcDineIn)}</div>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-[#1F7A5A]/15">
                <div className="text-[#665E55]">Giá vốn mang về</div>
                <div className="font-extrabold text-[14px] text-[#1E1B18] tabular-nums mt-0.5">
                  {formatVnd(takeawayBreakdown.totalCogs)}
                </div>
                <div className="text-[11px] font-bold text-[#1F7A5A]">FC {formatPercent(fcTakeaway)}</div>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-[#1F7A5A]/15">
                <div className="text-[#665E55]">Gợi ý giá tại quán</div>
                <div className="font-extrabold text-[14px] text-[#D95D39] tabular-nums mt-0.5">
                  {formatVnd(suggestedStorePrice)}
                </div>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, price: suggestedStorePrice }))}
                  className="text-[10.5px] font-bold text-[#1F7A5A] underline mt-0.5"
                >
                  Áp dụng ngay
                </button>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-[#1F7A5A]/15">
                <div className="text-[#665E55]">Gợi ý giá App (-25%)</div>
                <div className="font-extrabold text-[14px] text-[#00875A] tabular-nums mt-0.5">
                  {formatVnd(suggestedGrabPrice)}
                </div>
                <div className="text-[10.5px] text-[#665E55]">Không lỗ phí sàn</div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#EFECE6]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E5E0D7] text-[13px] font-semibold text-[#665E55]"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white text-[13px] font-bold"
            >
              <Save className="w-4 h-4" />
              Lưu món &amp; công thức
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
