import React, { useEffect, useState } from 'react';
import { PackageMinus, Save, Scale, Sparkles, X } from 'lucide-react';
import {
  BuffetCostingMode,
  BuffetCostPool,
  BuffetPresetId,
  BuffetTierConfig,
  BuffetTierId,
  StoreState,
} from '../../types/fnb';
import {
  BUFFET_COMBO_PRESETS,
  BuffetComboSavePayload,
  getBuffetPresetById,
} from '../../data/buffetPresets';
import {
  getEffectiveBuffetCostingMode,
  isBuffetServiceActive,
} from '../../engine/calculations';

interface BuffetComboConfigModalProps {
  open: boolean;
  state: StoreState;
  onSave: (payload: BuffetComboSavePayload) => void;
  onClose: () => void;
}

const DEFAULT_TIERS_BY_ID: Record<BuffetTierId, BuffetTierConfig> = {
  standard: {
    id: 'standard',
    name: 'Vé Buffet Viên Chiên 69K',
    shortName: 'Vé 69K',
    adultPrice: 69000,
    childPrice: 39000,
    targetCostPerAdult: 26000,
    color: '#1F7A5A',
    highlights: 'Tự chọn quầy chung không giới hạn',
  },
  premium: {
    id: 'premium',
    name: 'Vé Buffet + Lẩu Viên 79K',
    shortName: 'Vé 79K (+Lẩu)',
    adultPrice: 79000,
    childPrice: 45000,
    targetCostPerAdult: 31000,
    color: '#D95D39',
    highlights: 'Quầy chung + hạng nâng cấp',
  },
  vip: {
    id: 'vip',
    name: 'Vé Buffet VIP 399K',
    shortName: 'Vé 399K (VIP)',
    adultPrice: 399000,
    childPrice: 199000,
    targetCostPerAdult: 162000,
    color: '#7B3458',
    highlights: 'Toàn bộ thực đơn cao cấp VIP',
  },
};

export const BuffetComboConfigModal: React.FC<BuffetComboConfigModalProps> = ({
  open,
  state,
  onSave,
  onClose,
}) => {
  const [enabled, setEnabled] = useState(true);
  const [name, setName] = useState('Combo Buffet Viên Chiên & Lẩu Viên');
  const [presetId, setPresetId] = useState<BuffetPresetId>('skewer_69_79');
  const [costingMode, setCostingMode] = useState<BuffetCostingMode>('tray_issue');
  const [tiersDraft, setTiersDraft] = useState<Record<BuffetTierId, BuffetTierConfig>>(DEFAULT_TIERS_BY_ID);
  const [premiumEnabled, setPremiumEnabled] = useState(true);
  const [vipEnabled, setVipEnabled] = useState(false);
  const [ingredientPools, setIngredientPools] = useState<Record<string, BuffetCostPool | undefined>>({});
  const [includePresetIngredients, setIncludePresetIngredients] = useState(false);

  useEffect(() => {
    if (!open) return;
    const active = isBuffetServiceActive(state);
    const hasExistingPools = state.ingredients.some((i) => i.buffetPool && i.buffetPool !== 'addon_direct');
    const existingTiers = state.buffetTiers ?? [];

    const pools: Record<string, BuffetCostPool | undefined> = {};
    for (const ing of state.ingredients) {
      pools[ing.id] = ing.buffetPool;
    }
    setIngredientPools(pools);

    if (existingTiers.length > 0) {
      const nextDraft: Record<BuffetTierId, BuffetTierConfig> = {
        standard: { ...DEFAULT_TIERS_BY_ID.standard },
        premium: { ...DEFAULT_TIERS_BY_ID.premium },
        vip: { ...DEFAULT_TIERS_BY_ID.vip },
      };
      for (const t of existingTiers) {
        nextDraft[t.id] = { ...t };
      }
      setEnabled(active || true);
      setName(state.buffetService?.name || 'Combo Buffet Tự Chọn');
      setPresetId(state.buffetService?.presetId || (state.modelId === 'buffet' ? 'hotpot_199_289' : 'skewer_69_79'));
      setCostingMode(getEffectiveBuffetCostingMode(state));
      setTiersDraft(nextDraft);
      setPremiumEnabled(existingTiers.some((t) => t.id === 'premium'));
      setVipEnabled(existingTiers.some((t) => t.id === 'vip'));
      setIncludePresetIngredients(!hasExistingPools);
    } else {
      const p = BUFFET_COMBO_PRESETS[0];
      const nextDraft: Record<BuffetTierId, BuffetTierConfig> = {
        standard: { ...DEFAULT_TIERS_BY_ID.standard },
        premium: { ...DEFAULT_TIERS_BY_ID.premium },
        vip: { ...DEFAULT_TIERS_BY_ID.vip },
      };
      for (const t of p.tiers) {
        nextDraft[t.id] = { ...t };
      }
      setEnabled(true);
      setName(p.name);
      setPresetId(p.id);
      setCostingMode(p.costingMode);
      setTiersDraft(nextDraft);
      setPremiumEnabled(p.tiers.some((t) => t.id === 'premium'));
      setVipEnabled(p.tiers.some((t) => t.id === 'vip'));
      setIncludePresetIngredients(!hasExistingPools);
    }
  }, [open, state]);

  if (!open) return null;

  const applyPreset = (id: Exclude<BuffetPresetId, 'custom'>) => {
    const preset = getBuffetPresetById(id);
    if (!preset) return;
    const nextDraft: Record<BuffetTierId, BuffetTierConfig> = {
      standard: { ...DEFAULT_TIERS_BY_ID.standard },
      premium: { ...DEFAULT_TIERS_BY_ID.premium },
      vip: { ...DEFAULT_TIERS_BY_ID.vip },
    };
    for (const t of preset.tiers) {
      nextDraft[t.id] = { ...t };
    }
    setPresetId(id);
    setName(preset.name);
    setCostingMode(preset.costingMode);
    setTiersDraft(nextDraft);
    setPremiumEnabled(preset.tiers.some((t) => t.id === 'premium'));
    setVipEnabled(preset.tiers.some((t) => t.id === 'vip'));
    const hasExistingPools = state.ingredients.some((i) => i.buffetPool && i.buffetPool !== 'addon_direct');
    setIncludePresetIngredients(!hasExistingPools);
  };

  const updateTier = (tierId: BuffetTierId, patch: Partial<BuffetTierConfig>) => {
    setTiersDraft((prev) => ({
      ...prev,
      [tierId]: { ...prev[tierId], ...patch },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const activeTiers: BuffetTierConfig[] = [tiersDraft.standard];
    if (premiumEnabled) activeTiers.push(tiersDraft.premium);
    if (vipEnabled) activeTiers.push(tiersDraft.vip);

    onSave({
      enabled,
      name: name.trim() || 'Combo Buffet',
      costingMode,
      presetId,
      tiers: activeTiers,
      ingredientPools,
      includePresetIngredients: enabled && includePresetIngredients,
    });
    onClose();
  };

  const selectedPreset = getBuffetPresetById(presetId);

  return (
    <div className="fixed inset-0 z-[72] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-[#14110E] text-white flex items-start justify-between gap-3 shrink-0">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[#F3CF6B] text-[10.5px] font-bold mb-1">
              <Sparkles className="w-3 h-3" /> Đóng gói sản phẩm dịch vụ riêng
            </div>
            <h3 className="font-black text-[17px] leading-tight">
              Cấu hình Combo Buffet (dùng cho mọi mô hình)
            </h3>
            <p className="text-[11.5px] text-[#C8C0B4] mt-0.5">
              Bán song song món lẻ thường (trừ kho BOM) và gói vé Buffet (tính giá vốn riêng).
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Bật / tắt + Tên Combo */}
          <div className="bg-[#F7F5F0] rounded-2xl border border-[#E5E0D7] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-extrabold text-[13.5px] text-[#1E1B18]">
                  Bán kèm gói Combo Buffet tại quán
                </div>
                <div className="text-[11px] text-[#665E55]">
                  Khi tắt, vé Buffet chỉ tạm ẩn khỏi menu bán — lịch sử đơn cũ giữ nguyên.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEnabled((v) => !v)}
                className={`w-12 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                  enabled ? 'bg-[#1F7A5A]' : 'bg-[#C8C0B4]'
                }`}
                aria-label="Bật tắt Combo Buffet"
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    enabled ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div>
              <label className="block text-[11.5px] font-bold text-[#1E1B18] mb-1">
                Tên gói dịch vụ Combo Buffet
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Combo Buffet Viên Chiên & Lẩu Viên"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5E0D7] text-[13px] font-semibold"
              />
            </div>
          </div>

          {enabled && (
            <>
              {/* 3 mẫu đóng gói nhanh */}
              <div className="space-y-1.5">
                <div className="text-[12px] font-extrabold text-[#1E1B18]">
                  1. Chọn nhanh mẫu đóng gói (có thể chỉnh giá sau)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {BUFFET_COMBO_PRESETS.map((p) => {
                    const active = presetId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p.id)}
                        className={`text-left rounded-xl border p-2.5 transition-all ${
                          active
                            ? 'bg-[#14110E] text-white border-[#D4AF37]'
                            : 'bg-white text-[#1E1B18] border-[#E5E0D7] hover:border-[#D4AF37]'
                        }`}
                      >
                        <div className={`text-[12px] font-extrabold ${active ? 'text-[#F3CF6B]' : ''}`}>
                          {p.shortLabel}
                        </div>
                        <div className={`text-[10.5px] mt-0.5 leading-snug ${active ? 'text-[#C8C0B4]' : 'text-[#665E55]'}`}>
                          {p.costingMode === 'tray_issue' ? 'Xuất bịch tủ đông' : 'Chốt cân cuối ca'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Chọn phương pháp tính giá vốn riêng */}
              <div className="space-y-1.5">
                <div className="text-[12px] font-extrabold text-[#1E1B18]">
                  2. Cách tính giá vốn riêng cho Combo Buffet
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCostingMode('tray_issue')}
                    className={`text-left rounded-xl border p-3 transition-all ${
                      costingMode === 'tray_issue'
                        ? 'bg-[#FDEEE9] border-[#D95D39] ring-1 ring-[#D95D39]/30'
                        : 'bg-white border-[#E5E0D7] hover:border-[#D95D39]/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-extrabold text-[12.5px] text-[#D95D39]">
                      <PackageMinus className="w-4 h-4 shrink-0" />
                      Quét xuất bịch tủ đông
                    </div>
                    <p className="text-[11px] text-[#665E55] mt-1 leading-snug">
                      Khuyên dùng quán nhỏ (như Buffet viên chiên 69K–79K): Xé bịch nào quét mã bịch đó = tính ngay chi phí ngày.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCostingMode('periodic_weigh')}
                    className={`text-left rounded-xl border p-3 transition-all ${
                      costingMode === 'periodic_weigh'
                        ? 'bg-[#E6F4EE] border-[#1F7A5A] ring-1 ring-[#1F7A5A]/30'
                        : 'bg-white border-[#E5E0D7] hover:border-[#1F7A5A]/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-extrabold text-[12.5px] text-[#1F7A5A]">
                      <Scale className="w-4 h-4 shrink-0" />
                      Chốt cân cuối ca
                    </div>
                    <p className="text-[11px] text-[#665E55] mt-1 leading-snug">
                      Phù hợp Buffet lớn (thịt bò, hải sản 199K–399K): Thực xuất = Tồn đầu ca + Nhập − Tồn cuối.
                    </p>
                  </button>
                </div>
              </div>

              {/* Hạng vé Buffet */}
              <div className="space-y-2">
                <div className="text-[12px] font-extrabold text-[#1E1B18]">
                  3. Cấu hình hạng vé Buffet (đưa thẳng vào thực đơn bán)
                </div>

                {(['standard', 'premium', 'vip'] as BuffetTierId[]).map((tierId) => {
                  const isLockedOn = tierId === 'standard';
                  const isOn = tierId === 'standard' ? true : tierId === 'premium' ? premiumEnabled : vipEnabled;
                  const t = tiersDraft[tierId];
                  const tierLabel =
                    tierId === 'standard'
                      ? 'Hạng 1 — Cơ bản (bắt buộc)'
                      : tierId === 'premium'
                      ? 'Hạng 2 — Nâng cấp (VD: +Lẩu viên)'
                      : 'Hạng 3 — Cao cấp VIP';

                  return (
                    <div
                      key={tierId}
                      className={`rounded-xl border p-3 space-y-2 ${
                        isOn ? 'bg-white border-[#E5E0D7]' : 'bg-[#FAF8F5] border-dashed border-[#D5CEC3] opacity-80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-bold" style={{ color: t.color }}>
                          {tierLabel}
                        </span>
                        {!isLockedOn && (
                          <button
                            type="button"
                            onClick={() =>
                              tierId === 'premium' ? setPremiumEnabled((v) => !v) : setVipEnabled((v) => !v)
                            }
                            className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                              isOn ? 'bg-[#E6F4EE] text-[#1F7A5A]' : 'bg-[#EFECE6] text-[#665E55]'
                            }`}
                          >
                            {isOn ? 'Đang bật' : 'Tắt — bấm bật'}
                          </button>
                        )}
                      </div>

                      {isOn && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11.5px]">
                          <div className="col-span-2">
                            <label className="block text-[10.5px] text-[#8C8276] mb-0.5">Tên vé hiển thị</label>
                            <input
                              type="text"
                              value={t.name}
                              onChange={(e) => updateTier(tierId, { name: e.target.value })}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-[#F7F5F0] border border-[#E5E0D7] font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] text-[#8C8276] mb-0.5">Tên ngắn</label>
                            <input
                              type="text"
                              value={t.shortName}
                              onChange={(e) => updateTier(tierId, { shortName: e.target.value })}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-[#F7F5F0] border border-[#E5E0D7]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] text-[#8C8276] mb-0.5">Vốn dự toán / NL</label>
                            <input
                              type="number"
                              min={0}
                              step={1000}
                              value={t.targetCostPerAdult}
                              onChange={(e) =>
                                updateTier(tierId, { targetCostPerAdult: Math.max(0, Number(e.target.value) || 0) })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-[#F7F5F0] border border-[#E5E0D7] tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] text-[#8C8276] mb-0.5">Giá người lớn (đ)</label>
                            <input
                              type="number"
                              min={0}
                              step={1000}
                              value={t.adultPrice}
                              onChange={(e) =>
                                updateTier(tierId, { adultPrice: Math.max(0, Number(e.target.value) || 0) })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-[#F7F5F0] border border-[#E5E0D7] font-bold text-[#D95D39] tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] text-[#8C8276] mb-0.5">Giá trẻ em (đ)</label>
                            <input
                              type="number"
                              min={0}
                              step={1000}
                              value={t.childPrice}
                              onChange={(e) =>
                                updateTier(tierId, { childPrice: Math.max(0, Number(e.target.value) || 0) })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-[#F7F5F0] border border-[#E5E0D7] tabular-nums"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Gắn rổ chi phí Buffet cho nguyên liệu */}
              <div className="space-y-2">
                <div className="text-[12px] font-extrabold text-[#1E1B18]">
                  4. Nguyên liệu thuộc rổ giá vốn Buffet
                </div>

                {selectedPreset && (
                  <label className="flex items-start gap-2 rounded-xl bg-[#FEF4DF] border border-[#D98A16]/35 px-3 py-2 text-[11.5px] text-[#7D4D06] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includePresetIngredients}
                      onChange={(e) => setIncludePresetIngredients(e.target.checked)}
                      className="mt-0.5 accent-[#D95D39]"
                    />
                    <span>
                      Tự thêm <strong>{selectedPreset.ingredients.length} nguyên liệu mẫu</strong> của gói{' '}
                      <strong>{selectedPreset.shortLabel}</strong> vào kho (kèm mã vạch để quét xuất quầy ngay, không ghi đè hàng có sẵn).
                    </span>
                  </label>
                )}

                <div className="rounded-xl border border-[#E5E0D7] divide-y divide-[#F2EFE9] max-h-48 overflow-y-auto">
                  {state.ingredients.map((ing) => (
                    <div key={ing.id} className="px-3 py-2 flex items-center justify-between gap-2 text-[12px]">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#1E1B18] truncate">{ing.name}</div>
                        <div className="text-[10.5px] text-[#8C8276]">
                          Tồn: {Math.round(ing.currentStock)} {ing.usageUnit}
                        </div>
                      </div>
                      <select
                        value={ingredientPools[ing.id] || ''}
                        onChange={(e) =>
                          setIngredientPools((prev) => ({
                            ...prev,
                            [ing.id]: (e.target.value || undefined) as BuffetCostPool | undefined,
                          }))
                        }
                        className="px-2 py-1 rounded-lg bg-[#F7F5F0] border border-[#E5E0D7] text-[11px] font-semibold shrink-0"
                      >
                        <option value="">Không thuộc Buffet</option>
                        <option value="pool_standard">Rổ 1 — Quầy chung</option>
                        <option value="pool_premium">Rổ 2 — Nâng cấp</option>
                        <option value="pool_vip">Rổ 3 — VIP</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Submit */}
          <div className="pt-2 flex gap-2 sticky bottom-0 bg-white">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#E5E0D7] text-[#665E55] text-[13px] font-bold"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-[#14110E] hover:bg-[#2A2319] text-[#F3CF6B] border border-[#D4AF37]/45 text-[13px] font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Save className="w-4 h-4" />
              Lưu cấu hình Combo Buffet
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
