import React, { useState } from 'react';
import { Save, Sparkles, X } from 'lucide-react';
import { BuffetCostPool, CostingRule, Ingredient, IngredientCategory } from '../../types/fnb';
import { generateId } from '../../utils/format';
import { generateInternalBarcode } from '../../utils/qrCode';
import { MoneyInput } from '../common/MoneyInput';

interface IngredientModalProps {
  open: boolean;
  initial: Ingredient | null;
  onSave: (ingredient: Ingredient) => void;
  onClose: () => void;
}

const DEFAULT_ING: Ingredient = {
  id: '',
  sku: 'NL-MOI',
  barcode: '',
  name: '',
  category: 'fresh',
  usageUnit: 'g',
  purchaseUnit: 'kg',
  conversionRate: 1000,
  currentStock: 0,
  minStock: 1000,
  unitCost: 100,
  yieldPercent: 100,
  expiryDate: '',
  costingRule: 'bom_exact',
};

export const IngredientModal: React.FC<IngredientModalProps> = ({
  open,
  initial,
  onSave,
  onClose,
}) => {
  const [form, setForm] = useState<Ingredient>(DEFAULT_ING);

  React.useEffect(() => {
    if (open) {
      setForm(initial ? { ...initial } : { ...DEFAULT_ING, id: generateId('ing') });
    }
  }, [open, initial]);

  if (!open) return null;

  const purchasePriceDisplay = Math.round(form.unitCost * form.conversionRate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave({
      ...form,
      name: form.name.trim(),
      sku: form.sku.trim() || 'NL',
      conversionRate: Math.max(1, form.conversionRate || 1),
      yieldPercent: Math.min(100, Math.max(10, form.yieldPercent || 100)),
      expiryDate: form.expiryDate || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-1.5 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[94vh] flex flex-col">
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#1E1B18] text-white flex items-center justify-between gap-2 shrink-0">
          <h3 className="font-bold text-[16px] sm:text-lg">{initial ? 'Sửa nguyên liệu' : 'Thêm nguyên liệu mới'}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-3.5 sm:p-6 space-y-4 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-bold text-[#1E1B18] mb-1">Tên nguyên liệu</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="VD: Ba chỉ bò Mỹ, Sữa tươi..."
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13.5px]"
                required
              />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-[#1E1B18] mb-1">Mã SKU</label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px] font-mono-num"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[12px] font-bold text-[#1E1B18] mb-1">
                Mã vạch / Barcode (dùng quét nhập kho)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.barcode || ''}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value.trim() })}
                  placeholder="VD: 8934822212339 hoặc bấm Tự sinh"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px] font-mono-num"
                />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, barcode: generateInternalBarcode() })}
                  className="px-3 py-2 rounded-xl bg-[#EFECE6] hover:bg-[#e2ddd4] text-[12px] font-bold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Tự sinh mã
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">Nhóm hàng</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as IngredientCategory })}
                className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px]"
              >
                <option value="fresh">Tươi sống</option>
                <option value="beverage">Đồ uống</option>
                <option value="dry">Đồ khô</option>
                <option value="condiment">Sốt / Gia vị</option>
                <option value="ready_made">Chế biến sẵn</option>
                <option value="packaging">Bao bì / Ly hộp</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">ĐV sử dụng (trừ kho)</label>
              <select
                value={form.usageUnit}
                onChange={(e) => setForm({ ...form, usageUnit: e.target.value as Ingredient['usageUnit'] })}
                className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px]"
              >
                <option value="g">g (gram)</option>
                <option value="ml">ml</option>
                <option value="bịch">bịch (nguyên gói tủ đông)</option>
                <option value="gói">gói</option>
                <option value="chai">chai / can</option>
                <option value="cái">cái</option>
                <option value="lon">lon</option>
                <option value="phần">phần</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">ĐV mua vào</label>
              <select
                value={form.purchaseUnit}
                onChange={(e) => setForm({ ...form, purchaseUnit: e.target.value as Ingredient['purchaseUnit'] })}
                className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px]"
              >
                <option value="kg">kg</option>
                <option value="lít">lít</option>
                <option value="thùng">thùng</option>
                <option value="hộp">hộp</option>
                <option value="bịch">bịch</option>
                <option value="cái">cái</option>
                <option value="lon">lon</option>
                <option value="gói">gói</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">
                1 {form.purchaseUnit} = ? {form.usageUnit}
              </label>
              <input
                type="number"
                min={1}
                value={form.conversionRate}
                onChange={(e) => setForm({ ...form, conversionRate: Math.max(1, Number(e.target.value) || 1) })}
                className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">
                Giá nhập (đ / {form.purchaseUnit})
              </label>
              <MoneyInput
                min={0}
                value={purchasePriceDisplay}
                onChange={(val) =>
                  setForm({
                    ...form,
                    unitCost: val / Math.max(1, form.conversionRate),
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">
                Thu hồi sơ chế Yield (%)
              </label>
              <input
                type="number"
                min={10}
                max={100}
                value={form.yieldPercent}
                onChange={(e) =>
                  setForm({ ...form, yieldPercent: Math.min(100, Math.max(10, Number(e.target.value) || 100)) })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px] tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">
                Tồn hiện tại ({form.usageUnit})
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={form.currentStock}
                onChange={(e) => setForm({ ...form, currentStock: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">
                Ngưỡng cảnh báo ({form.usageUnit})
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={form.minStock}
                onChange={(e) => setForm({ ...form, minStock: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">Hạn dùng (FIFO)</label>
              <input
                type="date"
                value={form.expiryDate || ''}
                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">Cách tính giá vốn</label>
              <select
                value={form.costingRule}
                onChange={(e) => setForm({ ...form, costingRule: e.target.value as CostingRule })}
                className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px]"
              >
                <option value="bom_exact">Trừ định lượng theo công thức (BOM + Yield)</option>
                <option value="periodic_count">Kiểm kê định kỳ cuối ca (khuyên dùng cho Buffet)</option>
                <option value="unit_direct">Trừ trực tiếp theo cái/lon/hộp (bánh, nước ngọt, bao bì)</option>
                <option value="allocated_overhead">Phân bổ % gia vị/dầu chiên dùng chung</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">Rổ chi phí Combo Buffet (tùy chọn)</label>
              <select
                value={form.buffetPool || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    buffetPool: (e.target.value || undefined) as BuffetCostPool | undefined,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px]"
              >
                <option value="">Không thuộc Buffet (trừ kho BOM thường)</option>
                <option value="pool_standard">Rổ 1 — Quầy chung (mọi hạng vé)</option>
                <option value="pool_premium">Rổ 2 — Hạng nâng cấp (+Lẩu / Hải sản)</option>
                <option value="pool_vip">Rổ 3 — Chỉ dành cho Vé VIP</option>
                <option value="addon_direct">Bán lẻ ngoài vé Buffet</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#EFECE6]">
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
              Lưu nguyên liệu
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
