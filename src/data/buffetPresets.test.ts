import { describe, expect, it } from 'vitest';
import { createSeedStoreState } from './seedData';
import { applyBuffetComboConfig, BUFFET_COMBO_PRESETS } from './buffetPresets';
import { isBuffetServiceActive } from '../engine/calculations';

describe('Combo Buffet dùng chung cho mọi mô hình', () => {
  it('bật được Combo Buffet Viên Chiên 69K–79K trong quán Ăn Vặt mà không mất món thường', () => {
    const snacks = createSeedStoreState('snacks', false);
    const regularCountBefore = snacks.menuItems.filter((m) => !m.isBuffetPackage).length;
    const preset = BUFFET_COMBO_PRESETS[0];

    expect(isBuffetServiceActive(snacks)).toBe(false);

    const updated = applyBuffetComboConfig(snacks, {
      enabled: true,
      name: preset.name,
      costingMode: preset.costingMode,
      presetId: preset.id,
      tiers: preset.tiers,
      ingredientPools: {},
      includePresetIngredients: true,
    });

    expect(isBuffetServiceActive(updated)).toBe(true);
    expect(updated.buffetCostingMode).toBe('tray_issue');
    expect(updated.menuItems.filter((m) => !m.isBuffetPackage).length).toBe(regularCountBefore);
    expect(updated.menuItems.filter((m) => m.isBuffetPackage && m.active).length).toBe(4);
    expect(updated.ingredients.some((i) => i.id === 'cb_sk_fish')).toBe(true);
  });

  it('cập nhật giá vé trên mô hình Buffet Viên Chiên mà không tạo trùng mặt hàng vé', () => {
    const skewer = createSeedStoreState('buffet_skewer', false);
    const ticketIdsBefore = skewer.menuItems
      .filter((m) => m.isBuffetPackage)
      .map((m) => m.id)
      .sort();

    const editedTiers = (skewer.buffetTiers ?? []).map((t) =>
      t.id === 'standard' ? { ...t, adultPrice: 75000 } : t
    );
    const updated = applyBuffetComboConfig(skewer, {
      enabled: true,
      name: 'Buffet Viên Chiên Nâng Giá',
      costingMode: 'tray_issue',
      presetId: 'skewer_69_79',
      tiers: editedTiers,
      ingredientPools: {},
    });

    const ticketIdsAfter = updated.menuItems
      .filter((m) => m.isBuffetPackage)
      .map((m) => m.id)
      .sort();
    expect(ticketIdsAfter).toEqual(ticketIdsBefore);
    expect(
      updated.menuItems.find((m) => m.isBuffetPackage && m.buffetTierId === 'standard' && !m.isChildTicket)?.price
    ).toBe(75000);
  });

  it('tắt Combo Buffet chỉ ẩn mặt hàng vé, giữ nguyên dữ liệu lịch sử', () => {
    const tea = createSeedStoreState('milk_tea', false);
    const preset = BUFFET_COMBO_PRESETS[1];
    const enabled = applyBuffetComboConfig(tea, {
      enabled: true,
      name: preset.name,
      costingMode: preset.costingMode,
      presetId: preset.id,
      tiers: preset.tiers,
      ingredientPools: {},
    });
    const disabled = applyBuffetComboConfig(enabled, {
      enabled: false,
      name: preset.name,
      costingMode: preset.costingMode,
      presetId: preset.id,
      tiers: preset.tiers,
      ingredientPools: {},
    });

    expect(isBuffetServiceActive(disabled)).toBe(false);
    expect(disabled.menuItems.filter((m) => m.isBuffetPackage && m.active).length).toBe(0);
    expect(disabled.menuItems.filter((m) => m.isBuffetPackage).length).toBeGreaterThan(0);
  });
});
