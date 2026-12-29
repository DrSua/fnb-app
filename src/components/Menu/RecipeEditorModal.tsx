import React, { useMemo, useRef, useState } from 'react';
import { Calculator, Plus, Save, Trash2, X } from 'lucide-react';
import { BusinessModelMeta, Ingredient, MenuItem, RecipeLine } from '../../types/fnb';
import {
  calcItemCostBreakdown,
  calcRawQtyRequired,
  calcRecommendedDeliveryPrice,
  calcRecommendedPrice,
} from '../../engine/calculations';
import { formatNumber, formatPercent, formatVnd, generateId } from '../../utils/format';
import { MoneyInput } from '../common/MoneyInput';

function resizeDishImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được file ảnh.'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('File ảnh không hợp lệ.'));
      img.onload = () => {
        const size = 200;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Trình duyệt không hỗ trợ xử lý ảnh.'));
          return;
        }
        // Cắt giữa vuông (center-crop) để ảnh món luôn cân đối đẹp mắt
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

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
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [imageError, setImageError] = useState<string | null>(null);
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

  const handleDishImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeDishImageFile(file);
      setForm((prev) => ({ ...prev, imageUrl: dataUrl }));
      setImageError(null);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Không tải được ảnh món.');
    }
  };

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
    const hasCoreRecipe = form.recipe.length > 0;
    onSave({
      ...form,
      name: form.name.trim(),
      category: form.category.trim() || 'Chung',
      ...(hasCoreRecipe
        ? { isBuffetPackage: false, buffetTierId: undefined, isChildTicket: undefined }
        : {}),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-1.5 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[94vh] flex flex-col">
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#1E1B18] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="font-bold text-[16px] sm:text-lg leading-snug">{initial ? `Sửa công thức (BOM): ${initial.name}` : 'Thêm món mới & Lập công thức BOM'}</h3>
            <p className="text-[11.5px] text-[#C8C0B4] mt-0.5">Tự động tính lượng nguyên liệu thô bị trừ sau hao hụt sơ chế (Yield %)</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-3 sm:p-6 space-y-3.5 sm:space-y-5 overflow-y-auto flex-1">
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
              <MoneyInput
                min={0}
                value={form.price}
                onChange={(val) => setForm({ ...form, price: val })}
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
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">Biểu tượng / Hình ảnh</label>
              <div className="flex flex-wrap items-center gap-1.5">
                {DEFAULT_EMOJIS.slice(0, 6).map((em) => {
                  const selected = !form.imageUrl && form.imageEmoji === em;
                  return (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setForm({ ...form, imageEmoji: em, imageUrl: undefined })}
                      className={`w-8 h-8 rounded-lg border text-base transition-colors ${
                        selected ? 'border-[#D95D39] bg-[#FDEEE9]' : 'border-[#E5E0D7] bg-white'
                      }`}
                    >
                      {em}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  title="Thêm hình ảnh món"
                  aria-label="Thêm hình ảnh món"
                  className="w-8 h-8 rounded-lg border border-dashed border-[#D4AF37] bg-[#FAF6EA] hover:bg-[#FCF5DE] text-[#9E7318] flex items-center justify-center transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleDishImageChange}
                  className="hidden"
                />
                {form.imageUrl && (
                  <div className="relative w-9 h-9 rounded-lg overflow-hidden ring-2 ring-[#D95D39] shrink-0">
                    <img src={form.imageUrl} alt={form.name || 'Ảnh món'} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, imageUrl: undefined }))}
                      aria-label="Xóa ảnh món"
                      className="absolute top-0 right-0 w-4 h-4 bg-[#14110E]/80 text-white flex items-center justify-center rounded-bl-md"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                )}
              </div>
              {imageError && <div className="text-[11px] text-[#C93B3B] mt-1">{imageError}</div>}
            </div>
          </div>

          {/* Công thức chính (BOM) */}
          <div className="rounded-2xl border border-[#E5E0D7] p-3 sm:p-4 space-y-3">
            <div className="flex items-start sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-bold text-[14px] text-[#1E1B18]">Định lượng nguyên liệu chính (BOM)</h4>
                <p className="text-[11.5px] text-[#665E55]">Nhập lượng thành phẩm phục vụ khách — máy tự chia Yield % ra lượng thô trừ kho.</p>
              </div>
              <button
                type="button"
                onClick={() => addLine('recipe')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EFECE6] hover:bg-[#e3ddd2] text-[12px] font-bold shrink-0 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm dòng
              </button>
            </div>

            {form.isBuffetPackage && form.recipe.length > 0 && (
              <div className="rounded-xl bg-[#E6F4EE] border border-[#1F7A5A]/30 px-3 py-2 text-[12px] text-[#1F7A5A] font-medium">
                Món đã cài định lượng nguyên liệu chính → khi lưu sẽ tính giá vốn &amp; lợi nhuận theo công thức BOM bình thường (bỏ tính theo Combo Buffet xuất bịch tủ đông).
              </div>
            )}

            {form.recipe.length === 0 ? (
              <div className="text-[12px] text-[#8C8276] italic py-2">Chưa có nguyên liệu nào.</div>
            ) : (
              <div className="space-y-2.5">
                {form.recipe.map((line, idx) => {
                  const ing = ingMap.get(line.ingredientId);
                  const rawQty = ing ? calcRawQtyRequired(line.qty, ing.yieldPercent) : 0;
                  const lineCost = ing ? rawQty * ing.unitCost : 0;
                  return (
                    <div
                      key={idx}
                      className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D7]/80 p-2.5 space-y-2"
                    >
                      {/* Dòng 1: Chọn nguyên liệu rộng tối đa + nút xóa riêng */}
                      <div className="flex items-center gap-2">
                        <select
                          value={line.ingredientId}
                          onChange={(e) => updateLine('recipe', idx, { ingredientId: e.target.value })}
                          className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-[#E5E0D7] bg-white text-[13px]"
                        >
                          {ingredients.map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.name} ({i.usageUnit})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => removeLine('recipe', idx)}
                          className="w-8 h-8 rounded-lg hover:bg-[#FDEAEA] text-[#C93B3B] flex items-center justify-center shrink-0"
                          aria-label="Xóa dòng nguyên liệu"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Dòng 2: Số lượng + đơn vị | Trừ thô | Thành tiền đầy đủ */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={line.qty}
                            onChange={(e) => updateLine('recipe', idx, { qty: Math.max(0, Number(e.target.value) || 0) })}
                            className="w-20 px-2.5 py-1.5 rounded-lg border border-[#E5E0D7] bg-white text-right text-[13px] font-semibold tabular-nums"
                          />
                          <span className="text-[12px] text-[#665E55]">{ing?.usageUnit || ''}</span>
                        </div>
                        <div className="text-[11.5px] text-[#665E55] tabular-nums">
                          {ing ? `Trừ thô: ${formatNumber(rawQty, 1)} ${ing.usageUnit}` : '—'}
                        </div>
                        <div className="font-semibold text-[13px] text-[#1E1B18] tabular-nums ml-auto">
                          {formatVnd(lineCost)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bao bì mang đi / giao hàng */}
          <div className="rounded-2xl border border-[#E5E0D7] p-3 sm:p-4 space-y-3">
            <div className="flex items-start sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-bold text-[14px] text-[#1E1B18]">Bao bì khi bán Mang đi / App giao hàng</h4>
                <p className="text-[11.5px] text-[#665E55]">Chỉ trừ khi đơn chọn kênh Mang về hoặc App (GrabFood, ShopeeFood...).</p>
              </div>
              <button
                type="button"
                onClick={() => addLine('takeawayPackaging')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EFECE6] hover:bg-[#e3ddd2] text-[12px] font-bold shrink-0 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm bao bì
              </button>
            </div>
            {form.takeawayPackaging.map((line, idx) => {
              const ing = ingMap.get(line.ingredientId);
              const lineCost = ing ? line.qty * ing.unitCost : 0;
              return (
                <div
                  key={idx}
                  className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D7]/80 p-2.5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <select
                      value={line.ingredientId}
                      onChange={(e) => updateLine('takeawayPackaging', idx, { ingredientId: e.target.value })}
                      className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-[#E5E0D7] bg-white text-[13px]"
                    >
                      {ingredients.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} ({i.usageUnit})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => removeLine('takeawayPackaging', idx)}
                      className="w-8 h-8 rounded-lg hover:bg-[#FDEAEA] text-[#C93B3B] flex items-center justify-center shrink-0"
                      aria-label="Xóa bao bì"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={line.qty}
                        onChange={(e) =>
                          updateLine('takeawayPackaging', idx, { qty: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-[#E5E0D7] bg-white text-right text-[13px] font-semibold tabular-nums"
                      />
                      <span className="text-[12px] text-[#665E55]">{ing?.usageUnit || ''}</span>
                    </div>
                    <div className="font-semibold text-[13px] text-[#1E1B18] tabular-nums">{formatVnd(lineCost)}</div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Trợ lý định giá F&B */}
          <div className="rounded-2xl bg-[#E6F4EE] border border-[#1F7A5A]/30 p-3 sm:p-4 space-y-2.5">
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
