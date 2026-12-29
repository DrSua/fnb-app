import React, { useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Ingredient, MenuItem, OrderType, SizeOption, ToppingOption } from '../../types/fnb';
import { calcItemCostBreakdown } from '../../engine/calculations';
import { formatPercent, formatVnd } from '../../utils/format';

interface ItemCustomizeModalProps {
  item: MenuItem | null;
  orderType: OrderType;
  ingredientsMap: Map<string, Ingredient>;
  showCostInfo: boolean;
  onAdd: (payload: {
    item: MenuItem;
    quantity: number;
    size?: SizeOption;
    sugarLevel?: string;
    iceLevel?: string;
    selectedToppings: ToppingOption[];
    note?: string;
    unitPrice: number;
    unitCogs: number;
  }) => void;
  onClose: () => void;
}

const SUGAR_OPTIONS = ['0%', '30%', '50%', '70%', '100%'];
const ICE_OPTIONS = ['Nóng', '0%', '30%', '50%', '70%', '100%'];

export const ItemCustomizeModal: React.FC<ItemCustomizeModalProps> = ({
  item,
  orderType,
  ingredientsMap,
  showCostInfo,
  onAdd,
  onClose,
}) => {
  const [selectedSizeId, setSelectedSizeId] = useState<string>('');
  const [sugarLevel, setSugarLevel] = useState('70%');
  const [iceLevel, setIceLevel] = useState('100%');
  const [toppingIds, setToppingIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');

  React.useEffect(() => {
    if (item) {
      setSelectedSizeId(item.sizes?.[0]?.id ?? '');
      setSugarLevel('70%');
      setIceLevel('100%');
      setToppingIds([]);
      setQuantity(1);
      setNote('');
    }
  }, [item]);

  const activeSize = useMemo(() => {
    if (!item?.sizes || item.sizes.length === 0) return undefined;
    return item.sizes.find((s) => s.id === selectedSizeId) ?? item.sizes[0];
  }, [item, selectedSizeId]);

  const selectedToppings = useMemo(() => {
    if (!item?.toppings) return [];
    return item.toppings.filter((t) => toppingIds.includes(t.id));
  }, [item, toppingIds]);

  const unitPrice = useMemo(() => {
    if (!item) return 0;
    return item.price + (activeSize?.priceDelta ?? 0) + selectedToppings.reduce((s, t) => s + t.price, 0);
  }, [item, activeSize, selectedToppings]);

  const breakdown = useMemo(() => {
    if (!item) return null;
    return calcItemCostBreakdown(item, ingredientsMap, {
      orderType,
      sizeMultiplier: activeSize?.recipeMultiplier ?? 1,
      selectedToppings,
      effectivePrice: unitPrice,
    });
  }, [item, ingredientsMap, orderType, activeSize, selectedToppings, unitPrice]);

  if (!item || !breakdown) return null;

  const toggleTopping = (tid: string) => {
    setToppingIds((prev) => (prev.includes(tid) ? prev.filter((id) => id !== tid) : [...prev, tid]));
  };

  const foodCostPct = unitPrice > 0 ? (breakdown.totalCogs / unitPrice) * 100 : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-1.5 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="px-4 py-3 sm:px-5 sm:py-4 bg-[#F7F5F0] border-b border-[#E5E0D7] flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-white border border-[#E5E0D7] flex items-center justify-center text-2xl shrink-0">
              {item.imageEmoji}
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-[16px] text-[#1E1B18] leading-snug">{item.name}</h3>
              <p className="text-[12px] text-[#665E55] mt-0.5">{item.description}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#E5E0D7]/60 text-[#665E55] shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 sm:p-5 space-y-4 sm:space-y-5 overflow-y-auto flex-1">
          {/* Chọn Size */}
          {item.sizes && item.sizes.length > 0 && (
            <div>
              <div className="text-[12.5px] font-bold text-[#1E1B18] mb-2">Chọn kích cỡ (tự nhân hệ số công thức)</div>
              <div className="grid grid-cols-2 gap-2.5">
                {item.sizes.map((size) => {
                  const active = activeSize?.id === size.id;
                  return (
                    <button
                      key={size.id}
                      type="button"
                      onClick={() => setSelectedSizeId(size.id)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        active
                          ? 'border-[#D95D39] bg-[#FDEEE9] text-[#1E1B18]'
                          : 'border-[#E5E0D7] bg-white hover:border-[#D95D39]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[13.5px]">{size.label}</span>
                        <span className="text-[12px] font-semibold text-[#D95D39] tabular-nums">
                          {size.priceDelta > 0 ? `+${formatVnd(size.priceDelta)}` : 'Gốc'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#665E55] mt-0.5">
                        Định lượng ×{size.recipeMultiplier}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Mức đường & đá */}
          {item.allowSugarIce && (
            <>
              <div>
                <div className="text-[12.5px] font-bold text-[#1E1B18] mb-2">Mức đường</div>
                <div className="flex flex-wrap gap-1.5">
                  {SUGAR_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSugarLevel(opt)}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition-colors ${
                        sugarLevel === opt
                          ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                          : 'bg-[#F7F5F0] text-[#1E1B18] border-[#E5E0D7] hover:bg-[#EFECE6]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-[12.5px] font-bold text-[#1E1B18] mb-2">Mức đá / Nóng</div>
                <div className="flex flex-wrap gap-1.5">
                  {ICE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setIceLevel(opt)}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition-colors ${
                        iceLevel === opt
                          ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                          : 'bg-[#F7F5F0] text-[#1E1B18] border-[#E5E0D7] hover:bg-[#EFECE6]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Topping */}
          {item.toppings && item.toppings.length > 0 && (
            <div>
              <div className="text-[12.5px] font-bold text-[#1E1B18] mb-2">Topping thêm</div>
              <div className="space-y-2">
                {item.toppings.map((top) => {
                  const checked = toppingIds.includes(top.id);
                  return (
                    <button
                      key={top.id}
                      type="button"
                      onClick={() => toggleTopping(top.id)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                        checked
                          ? 'border-[#D95D39] bg-[#FDEEE9]'
                          : 'border-[#E5E0D7] hover:bg-[#F7F5F0]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                            checked ? 'bg-[#D95D39] border-[#D95D39] text-white' : 'border-[#C8C0B4] bg-white'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                        <span className="text-[13px] font-medium text-[#1E1B18]">{top.name}</span>
                      </span>
                      <span className="text-[12.5px] font-bold text-[#D95D39] tabular-nums">
                        +{formatVnd(top.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Ghi chú */}
          <div>
            <label className="block text-[12.5px] font-bold text-[#1E1B18] mb-1.5">Ghi chú pha chế / bếp</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: ít ngọt, để đá riêng..."
              className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#D95D39]/30"
            />
          </div>

          {/* Tóm tắt giá vốn (khi chủ quán bật chế độ xem giá vốn) */}
          {showCostInfo && (
            <div className="p-3 rounded-xl bg-[#E6F4EE] border border-[#1F7A5A]/25 text-[12px] flex items-center justify-between">
              <div className="text-[#1F7A5A]">
                <span className="font-bold">Giá vốn dự tính:</span> {formatVnd(breakdown.totalCogs)}
                {breakdown.packagingCogs > 0 && (
                  <span className="ml-1 text-[11px]">(gồm bao bì {formatVnd(breakdown.packagingCogs)})</span>
                )}
              </div>
              <span className="font-bold text-[#1F7A5A] tabular-nums">FC {formatPercent(foodCostPct)}</span>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-5 py-3.5 border-t border-[#E5E0D7] bg-[#F7F5F0] flex items-center gap-3">
          <div className="flex items-center bg-white border border-[#E5E0D7] rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="w-10 h-10 text-lg font-bold text-[#1E1B18] hover:bg-[#EFECE6]"
            >
              −
            </button>
            <span className="w-9 text-center font-bold tabular-nums">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="w-10 h-10 text-lg font-bold text-[#1E1B18] hover:bg-[#EFECE6]"
            >
              +
            </button>
          </div>
          <button
            type="button"
            onClick={() =>
              onAdd({
                item,
                quantity,
                size: activeSize,
                sugarLevel: item.allowSugarIce ? sugarLevel : undefined,
                iceLevel: item.allowSugarIce ? iceLevel : undefined,
                selectedToppings,
                note: note.trim() || undefined,
                unitPrice,
                unitCogs: breakdown.totalCogs,
              })
            }
            className="flex-1 h-10 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white font-bold text-[13.5px] transition-colors tabular-nums"
          >
            Thêm vào đơn — {formatVnd(unitPrice * quantity)}
          </button>
        </div>
      </div>
    </div>
  );
};
