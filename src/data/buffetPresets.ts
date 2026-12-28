import {
  BuffetCostingMode,
  BuffetCostPool,
  BuffetPresetId,
  BuffetTierConfig,
  Ingredient,
  MenuItem,
  StoreState,
} from '../types/fnb';

export interface BuffetComboPreset {
  id: Exclude<BuffetPresetId, 'custom'>;
  name: string;
  shortLabel: string;
  description: string;
  costingMode: BuffetCostingMode;
  tiers: BuffetTierConfig[];
  ingredients: Ingredient[];
}

export interface BuffetComboSavePayload {
  enabled: boolean;
  name: string;
  costingMode: BuffetCostingMode;
  presetId: BuffetPresetId;
  tiers: BuffetTierConfig[];
  ingredientPools: Record<string, BuffetCostPool | undefined>;
  includePresetIngredients?: boolean;
}

// 3 gói Combo Buffet mẫu có thể bật ngay trong bất kỳ mô hình nào (Ăn vặt, Trà sữa, Cafe, Lẩu nướng, Take Away...)
export const BUFFET_COMBO_PRESETS: BuffetComboPreset[] = [
  {
    id: 'skewer_69_79',
    name: 'Combo Buffet Viên Chiên & Lẩu Viên',
    shortLabel: 'Viên chiên 69K–79K',
    description: 'Quét mã xuất bịch nguyên từ tủ đông ra quầy = tính ngay chi phí ngày.',
    costingMode: 'tray_issue',
    tiers: [
      {
        id: 'standard',
        name: 'Vé Buffet Viên Chiên 69K',
        shortName: 'Vé 69K',
        adultPrice: 69000,
        childPrice: 39000,
        targetCostPerAdult: 26000,
        color: '#1F7A5A',
        highlights: 'Tự chọn quầy viên chiên không giới hạn',
      },
      {
        id: 'premium',
        name: 'Vé Buffet + Lẩu Viên 79K',
        shortName: 'Vé 79K (+Lẩu)',
        adultPrice: 79000,
        childPrice: 45000,
        targetCostPerAdult: 31000,
        color: '#D95D39',
        highlights: 'Toàn bộ quầy viên chiên + nồi lẩu viên (+10K)',
      },
    ],
    ingredients: [
      {
        id: 'cb_sk_fish',
        sku: 'BF-CAV',
        barcode: '8936001100011',
        name: 'Cá viên chiên (bịch 500g)',
        category: 'ready_made',
        usageUnit: 'bịch',
        purchaseUnit: 'bịch',
        conversionRate: 1,
        currentStock: 20,
        minStock: 5,
        unitCost: 52000,
        yieldPercent: 100,
        costingRule: 'unit_direct',
        buffetPool: 'pool_standard',
      },
      {
        id: 'cb_sk_beef',
        sku: 'BF-BOV',
        barcode: '8936001100028',
        name: 'Bò viên gân (bịch 500g)',
        category: 'ready_made',
        usageUnit: 'bịch',
        purchaseUnit: 'bịch',
        conversionRate: 1,
        currentStock: 16,
        minStock: 4,
        unitCost: 68000,
        yieldPercent: 100,
        costingRule: 'unit_direct',
        buffetPool: 'pool_standard',
      },
      {
        id: 'cb_sk_shrimp',
        sku: 'BF-TOM',
        barcode: '8936001100035',
        name: 'Tôm viên surimi (bịch 500g)',
        category: 'ready_made',
        usageUnit: 'bịch',
        purchaseUnit: 'bịch',
        conversionRate: 1,
        currentStock: 14,
        minStock: 4,
        unitCost: 58000,
        yieldPercent: 100,
        costingRule: 'unit_direct',
        buffetPool: 'pool_standard',
      },
      {
        id: 'cb_sk_sausage',
        sku: 'BF-XXD',
        barcode: '8936001100042',
        name: 'Xúc xích Đức (bịch 10 cây)',
        category: 'ready_made',
        usageUnit: 'bịch',
        purchaseUnit: 'bịch',
        conversionRate: 1,
        currentStock: 18,
        minStock: 5,
        unitCost: 48000,
        yieldPercent: 100,
        costingRule: 'unit_direct',
        buffetPool: 'pool_standard',
      },
      {
        id: 'cb_sk_broth',
        sku: 'BF-NLT',
        barcode: '8936001100059',
        name: 'Gói cốt lẩu Thái (nâng cấp +10K)',
        category: 'condiment',
        usageUnit: 'gói',
        purchaseUnit: 'gói',
        conversionRate: 1,
        currentStock: 24,
        minStock: 6,
        unitCost: 18000,
        yieldPercent: 100,
        costingRule: 'unit_direct',
        buffetPool: 'pool_premium',
      },
      {
        id: 'cb_sk_veg',
        sku: 'BF-RML',
        barcode: '8936001100066',
        name: 'Set rau & mì lẩu (bịch dùng liền)',
        category: 'fresh',
        usageUnit: 'bịch',
        purchaseUnit: 'bịch',
        conversionRate: 1,
        currentStock: 20,
        minStock: 5,
        unitCost: 22000,
        yieldPercent: 100,
        costingRule: 'unit_direct',
        buffetPool: 'pool_premium',
      },
    ],
  },
  {
    id: 'topping_snack_49_69',
    name: 'Combo Buffet Topping & Ăn Vặt',
    shortLabel: 'Topping / Ăn vặt 49K–69K',
    description: 'Phù hợp tiệm Trà sữa, Cafe, Ăn vặt bán kèm quầy tự chọn topping hoặc bánh.',
    costingMode: 'tray_issue',
    tiers: [
      {
        id: 'standard',
        name: 'Vé Buffet Topping 49K',
        shortName: 'Vé 49K',
        adultPrice: 49000,
        childPrice: 29000,
        targetCostPerAdult: 18000,
        color: '#1F7A5A',
        highlights: 'Tự chọn quầy trân châu, thạch, pudding không giới hạn',
      },
      {
        id: 'premium',
        name: 'Vé Topping + Bánh/Ăn vặt 69K',
        shortName: 'Vé 69K (+Bánh)',
        adultPrice: 69000,
        childPrice: 39000,
        targetCostPerAdult: 26000,
        color: '#D95D39',
        highlights: 'Toàn bộ quầy topping + bánh ngọt / đồ ăn vặt tự chọn',
      },
    ],
    ingredients: [
      {
        id: 'cb_tp_boba',
        sku: 'BF-TCD',
        barcode: '8936002200011',
        name: 'Trân châu đường đen (gói 1kg)',
        category: 'dry',
        usageUnit: 'gói',
        purchaseUnit: 'gói',
        conversionRate: 1,
        currentStock: 12,
        minStock: 3,
        unitCost: 42000,
        yieldPercent: 100,
        costingRule: 'unit_direct',
        buffetPool: 'pool_standard',
      },
      {
        id: 'cb_tp_jelly',
        sku: 'BF-THC',
        barcode: '8936002200028',
        name: 'Thạch trái cây tổng hợp (hộp)',
        category: 'ready_made',
        usageUnit: 'bịch',
        purchaseUnit: 'bịch',
        conversionRate: 1,
        currentStock: 10,
        minStock: 3,
        unitCost: 45000,
        yieldPercent: 100,
        costingRule: 'unit_direct',
        buffetPool: 'pool_standard',
      },
      {
        id: 'cb_tp_snack',
        sku: 'BF-AVT',
        barcode: '8936002200035',
        name: 'Khoai tây chiên đông lạnh (bịch 1kg)',
        category: 'ready_made',
        usageUnit: 'bịch',
        purchaseUnit: 'bịch',
        conversionRate: 1,
        currentStock: 12,
        minStock: 3,
        unitCost: 58000,
        yieldPercent: 100,
        costingRule: 'unit_direct',
        buffetPool: 'pool_premium',
      },
      {
        id: 'cb_tp_pastry',
        sku: 'BF-BNG',
        barcode: '8936002200042',
        name: 'Khay bánh ngọt mini (khay 12 cái)',
        category: 'ready_made',
        usageUnit: 'bịch',
        purchaseUnit: 'bịch',
        conversionRate: 1,
        currentStock: 8,
        minStock: 2,
        unitCost: 65000,
        yieldPercent: 100,
        costingRule: 'unit_direct',
        buffetPool: 'pool_premium',
      },
    ],
  },
  {
    id: 'hotpot_199_289',
    name: 'Combo Buffet Lẩu Nướng Tự Chọn',
    shortLabel: 'Lẩu nướng 199K–399K',
    description: 'Chốt cân cuối ca (Đầu ca + Nhập − Cuối ca) chia theo 3 rổ hạng vé.',
    costingMode: 'periodic_weigh',
    tiers: [
      {
        id: 'standard',
        name: 'Vé Buffet Tiêu Chuẩn 199K',
        shortName: 'Vé 199K',
        adultPrice: 199000,
        childPrice: 99000,
        targetCostPerAdult: 68000,
        color: '#1F7A5A',
        highlights: 'Thịt heo, gà, rau nấm & nước lẩu tự chọn',
      },
      {
        id: 'premium',
        name: 'Vé Buffet Hải Sản 289K',
        shortName: 'Vé 289K',
        adultPrice: 289000,
        childPrice: 149000,
        targetCostPerAdult: 105000,
        color: '#D95D39',
        highlights: 'Thêm bò Mỹ & hải sản tươi',
      },
      {
        id: 'vip',
        name: 'Vé Buffet VIP 399K',
        shortName: 'Vé 399K (VIP)',
        adultPrice: 399000,
        childPrice: 199000,
        targetCostPerAdult: 162000,
        color: '#7B3458',
        highlights: 'Thêm bò Wagyu & tôm càng xanh',
      },
    ],
    ingredients: [
      {
        id: 'cb_hp_pork',
        sku: 'BF-HEO',
        barcode: '8936003300011',
        name: 'Ba chỉ heo cắt lát (Buffet)',
        category: 'fresh',
        usageUnit: 'g',
        purchaseUnit: 'kg',
        conversionRate: 1000,
        currentStock: 8000,
        openingStock: 8000,
        minStock: 2000,
        unitCost: 145,
        yieldPercent: 95,
        costingRule: 'periodic_count',
        buffetPool: 'pool_standard',
      },
      {
        id: 'cb_hp_veg',
        sku: 'BF-RAU',
        barcode: '8936003300028',
        name: 'Rau nấm & mì lẩu tổng hợp',
        category: 'fresh',
        usageUnit: 'g',
        purchaseUnit: 'kg',
        conversionRate: 1000,
        currentStock: 10000,
        openingStock: 10000,
        minStock: 3000,
        unitCost: 42,
        yieldPercent: 90,
        costingRule: 'allocated_overhead',
        buffetPool: 'pool_standard',
      },
      {
        id: 'cb_hp_beef',
        sku: 'BF-BOM',
        barcode: '8936003300035',
        name: 'Ba chỉ bò Mỹ (Buffet nâng cấp)',
        category: 'fresh',
        usageUnit: 'g',
        purchaseUnit: 'kg',
        conversionRate: 1000,
        currentStock: 6000,
        openingStock: 6000,
        minStock: 2000,
        unitCost: 235,
        yieldPercent: 96,
        costingRule: 'periodic_count',
        buffetPool: 'pool_premium',
      },
      {
        id: 'cb_hp_wagyu',
        sku: 'BF-WGY',
        barcode: '8936003300042',
        name: 'Bò Wagyu & hải sản VIP',
        category: 'fresh',
        usageUnit: 'g',
        purchaseUnit: 'kg',
        conversionRate: 1000,
        currentStock: 2500,
        openingStock: 2500,
        minStock: 800,
        unitCost: 620,
        yieldPercent: 98,
        costingRule: 'periodic_count',
        buffetPool: 'pool_vip',
      },
    ],
  },
];

export function getBuffetPresetById(id?: BuffetPresetId): BuffetComboPreset | undefined {
  if (!id || id === 'custom') return undefined;
  return BUFFET_COMBO_PRESETS.find((p) => p.id === id);
}

/**
 * Gắn hoặc cập nhật gói dịch vụ Combo Buffet vào bất kỳ StoreState nào (không xóa món thường, không mất lịch sử).
 */
export function applyBuffetComboConfig(
  state: StoreState,
  payload: BuffetComboSavePayload
): StoreState {
  const cleanName = payload.name.trim() || 'Combo Buffet';
  const enabledTierIds = new Set(payload.tiers.map((t) => t.id));

  // 1. Cập nhật rổ nguyên liệu trên kho hiện tại + nạp thêm nguyên liệu mẫu nếu người dùng chọn
  const nextIngredients: Ingredient[] = state.ingredients.map((ing) => {
    if (Object.prototype.hasOwnProperty.call(payload.ingredientPools, ing.id)) {
      return { ...ing, buffetPool: payload.ingredientPools[ing.id] };
    }
    return ing;
  });

  if (payload.includePresetIngredients) {
    const preset = getBuffetPresetById(payload.presetId);
    if (preset) {
      const existingIds = new Set(nextIngredients.map((i) => i.id));
      for (const pIng of preset.ingredients) {
        if (!existingIds.has(pIng.id)) {
          nextIngredients.push({ ...pIng });
        }
      }
    }
  }

  // 2. Đồng bộ mặt hàng vé Buffet trong thực đơn (giữ nguyên toàn bộ món thường à la carte!)
  let nextMenuItems: MenuItem[] = state.menuItems.map((m) => {
    if (!m.isBuffetPackage) return m;
    if (!payload.enabled || !m.buffetTierId || !enabledTierIds.has(m.buffetTierId)) {
      return { ...m, active: false };
    }
    return m;
  });

  if (payload.enabled) {
    for (const tier of payload.tiers) {
      const adultDesc =
        payload.costingMode === 'tray_issue'
          ? `${cleanName} — Người lớn (tính vốn theo xuất bịch tủ đông)`
          : `${cleanName} — Người lớn (tính vốn theo chốt cân cuối ca)`;
      const childDesc =
        payload.costingMode === 'tray_issue'
          ? `${cleanName} — Trẻ em 0.5 suất (tính vốn xuất bịch)`
          : `${cleanName} — Trẻ em 0.5 suất (tính vốn chốt cân)`;

      const existingAdultIdx = nextMenuItems.findIndex(
        (m) => m.isBuffetPackage && m.buffetTierId === tier.id && !m.isChildTicket
      );
      if (existingAdultIdx >= 0) {
        nextMenuItems[existingAdultIdx] = {
          ...nextMenuItems[existingAdultIdx],
          name: tier.name,
          category: 'Combo Buffet',
          price: tier.adultPrice,
          description: adultDesc,
          active: true,
        };
      } else {
        nextMenuItems.unshift({
          id: `cb_tkt_${tier.id}_adult`,
          name: tier.name,
          category: 'Combo Buffet',
          price: tier.adultPrice,
          imageEmoji: '🎟️',
          description: adultDesc,
          active: true,
          isBuffetPackage: true,
          buffetTierId: tier.id,
          isChildTicket: false,
          recipe: [],
          takeawayPackaging: [],
        });
      }

      const existingChildIdx = nextMenuItems.findIndex(
        (m) => m.isBuffetPackage && m.buffetTierId === tier.id && Boolean(m.isChildTicket)
      );
      if (existingChildIdx >= 0) {
        nextMenuItems[existingChildIdx] = {
          ...nextMenuItems[existingChildIdx],
          name: `${tier.shortName} (Trẻ em)`,
          category: 'Combo Buffet',
          price: tier.childPrice,
          description: childDesc,
          active: true,
        };
      } else {
        nextMenuItems.unshift({
          id: `cb_tkt_${tier.id}_child`,
          name: `${tier.shortName} (Trẻ em)`,
          category: 'Combo Buffet',
          price: tier.childPrice,
          imageEmoji: '🧒',
          description: childDesc,
          active: true,
          isBuffetPackage: true,
          buffetTierId: tier.id,
          isChildTicket: true,
          recipe: [],
          takeawayPackaging: [],
        });
      }
    }
  }

  return {
    ...state,
    buffetService: {
      enabled: payload.enabled,
      name: cleanName,
      costingMode: payload.costingMode,
      presetId: payload.presetId,
    },
    buffetCostingMode: payload.costingMode,
    buffetTiers: payload.tiers.map((t) => ({ ...t })),
    ingredients: nextIngredients,
    menuItems: nextMenuItems,
  };
}
