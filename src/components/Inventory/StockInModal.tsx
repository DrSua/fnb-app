import React, { useMemo, useState } from 'react';
import { ArrowRight, PackagePlus, X } from 'lucide-react';
import { Ingredient } from '../../types/fnb';
import { calcMovingAverageCost } from '../../engine/calculations';
import { formatDualStock, formatNumber, formatVnd } from '../../utils/format';
import { MoneyInput } from '../common/MoneyInput';

interface StockInModalProps {
  open: boolean;
  ingredients: Ingredient[];
  initialIngredientId?: string | null;
  onConfirm: (payload: {
    ingredientId: string;
    purchaseQty: number;
    purchasePricePerUnit: number;
    expiryDate?: string;
    note?: string;
  }) => void;
  onClose: () => void;
}

export const StockInModal: React.FC<StockInModalProps> = ({
  open,
  ingredients,
  initialIngredientId,
  onConfirm,
  onClose,
}) => {
  const [ingredientId, setIngredientId] = useState<string>(initialIngredientId || ingredients[0]?.id || '');
  const [purchaseQty, setPurchaseQty] = useState<number>(5);
  const [purchasePrice, setPurchasePrice] = useState<number>(0);
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [note, setNote] = useState<string>('');

  const selected = useMemo(
    () => ingredients.find((i) => i.id === ingredientId) ?? ingredients[0],
    [ingredients, ingredientId]
  );

  React.useEffect(() => {
    if (open) {
      const target = ingredients.find((i) => i.id === (initialIngredientId || ingredientId)) ?? ingredients[0];
      if (target) {
        setIngredientId(target.id);
        setPurchaseQty(target.conversionRate > 1 ? 5 : 20);
        setPurchasePrice(Math.round(target.unitCost * target.conversionRate));
        setExpiryDate(target.expiryDate || '');
        setNote('');
      }
    }
  }, [open, initialIngredientId]);

  const preview = useMemo(() => {
    if (!selected) return null;
    const addedUsageQty = Math.max(0, purchaseQty) * selected.conversionRate;
    const addedUnitCost = selected.conversionRate > 0 ? Math.max(0, purchasePrice) / selected.conversionRate : 0;
    const newMac = calcMovingAverageCost(
      selected.currentStock,
      selected.unitCost,
      addedUsageQty,
      addedUnitCost
    );
    const totalReceiptValue = Math.round(Math.max(0, purchaseQty) * Math.max(0, purchasePrice));
    return {
      addedUsageQty,
      addedUnitCost,
      newMac,
      newStock: selected.currentStock + addedUsageQty,
      totalReceiptValue,
    };
  }, [selected, purchaseQty, purchasePrice]);

  if (!open || !selected || !preview) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (purchaseQty <= 0) return;
    onConfirm({
      ingredientId: selected.id,
      purchaseQty,
      purchasePricePerUnit: purchasePrice,
      expiryDate: expiryDate || undefined,
      note: note.trim() || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-1.5 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[94vh] flex flex-col">
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#1E1B18] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <PackagePlus className="w-5 h-5 text-[#FF8A65] shrink-0" />
            <div className="min-w-0">
              <h3 className="font-bold text-[16px] sm:text-lg leading-tight">Tạo phiếu nhập kho (MAC / FIFO)</h3>
              <p className="text-[11.5px] text-[#C8C0B4]">
                Nhập theo đơn vị mua ({selected.purchaseUnit}) — tự quy đổi sang {selected.usageUnit}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-3.5 sm:p-6 space-y-4 overflow-y-auto flex-1">
          <div>
            <label className="block text-[12px] font-bold text-[#1E1B18] mb-1">Chọn nguyên liệu</label>
            <select
              value={selected.id}
              onChange={(e) => {
                const next = ingredients.find((i) => i.id === e.target.value);
                if (next) {
                  setIngredientId(next.id);
                  setPurchasePrice(Math.round(next.unitCost * next.conversionRate));
                  setExpiryDate(next.expiryDate || '');
                }
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13.5px] font-medium"
            >
              {ingredients.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} (Tồn: {formatDualStock(i.currentStock, i.usageUnit, i.purchaseUnit, i.conversionRate)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[12px] font-bold text-[#1E1B18] mb-1">
                Số lượng nhập ({selected.purchaseUnit})
              </label>
              <input
                type="number"
                min={0.1}
                step="any"
                value={purchaseQty}
                onChange={(e) => setPurchaseQty(Number(e.target.value) || 0)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[14px] font-bold tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-[#1E1B18] mb-1">
                Đơn giá nhập (đ / {selected.purchaseUnit})
              </label>
              <MoneyInput
                min={0}
                value={purchasePrice}
                onChange={setPurchasePrice}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[14px] font-bold tabular-nums"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">
                Hạn sử dụng lô mới (FIFO)
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#665E55] mb-1">Ghi chú / NCC</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Chợ đầu mối, hóa đơn..."
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px]"
              />
            </div>
          </div>

          {/* Minh họa trực tiếp công thức MAC */}
          <div className="rounded-2xl bg-[#E6F4EE] border border-[#1F7A5A]/25 p-4 space-y-2 text-[12.5px]">
            <div className="font-bold text-[#1F7A5A]">
              Xem trước cập nhật Bình quân gia quyền (MAC)
            </div>
            <div className="flex items-center justify-between text-[#1E1B18]">
              <span>Tổng tiền phiếu nhập:</span>
              <span className="font-extrabold text-[15px] text-[#1F7A5A] tabular-nums">
                {formatVnd(preview.totalReceiptValue)}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[12px] text-[#1E1B18]">
              <span className="tabular-nums">
                Tồn cũ: <strong>{formatNumber(selected.currentStock, 0)} {selected.usageUnit}</strong>
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#1F7A5A]" />
              <span className="tabular-nums">
                Tồn mới: <strong>{formatNumber(preview.newStock, 0)} {selected.usageUnit}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2 text-[12px] text-[#1E1B18]">
              <span className="tabular-nums">
                Giá vốn cũ: <strong>{formatVnd(selected.unitCost * selected.conversionRate)}/{selected.purchaseUnit}</strong>
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#1F7A5A]" />
              <span className="tabular-nums">
                MAC mới: <strong className="text-[#D95D39]">{formatVnd(preview.newMac * selected.conversionRate)}/{selected.purchaseUnit}</strong>
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#E5E0D7] text-[13px] font-semibold text-[#665E55]"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#1F7A5A] hover:bg-[#176147] text-white text-[13px] font-bold transition-colors"
            >
              Xác nhận nhập kho
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
