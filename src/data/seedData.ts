import {
  BuffetCostingMode,
  BuffetTierConfig,
  BuffetTierId,
  BusinessModelId,
  CartItem,
  DeliveryChannel,
  Ingredient,
  MenuItem,
  Order,
  PaymentMethod,
  StockMovement,
  StoreSettings,
  StoreState,
  TableEntity,
} from '../types/fnb';
import { calcItemCostBreakdown, calcOrderFinancials, isBuffetModel } from '../engine/calculations';
import { BUSINESS_MODEL_MAP } from './models';

function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoMinutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60000).toISOString();
}

export const DEFAULT_BRANCHES = [
  { id: 'cn1', name: 'CN1 Nguyễn Khuyến' },
  { id: 'cn2', name: 'CN2 Ven Sông' },
  { id: 'cn3', name: 'CN3 Thánh Tâm' },
  { id: 'cn4', name: 'CN4 Sắp ra mắt' },
  { id: 'cn5', name: 'CN5 Sắp ra mắt' },
];

export const DEFAULT_BUFFET_TIERS: BuffetTierConfig[] = [
  {
    id: 'standard',
    name: 'Vé Tiêu Chuẩn (199K)',
    shortName: 'Vé 199K',
    adultPrice: 199000,
    childPrice: 99000,
    targetCostPerAdult: 62000,
    color: '#1F7A5A',
    highlights: 'Heo, gà ướp BBQ, viên thả lẩu, rau nấm & nước lẩu 2 vị không giới hạn',
  },
  {
    id: 'premium',
    name: 'Vé Hải Sản & Bò Mỹ (289K)',
    shortName: 'Vé 289K',
    adultPrice: 289000,
    childPrice: 145000,
    targetCostPerAdult: 105000,
    color: '#D95D39',
    highlights: 'Gồm toàn bộ Vé 199K + Ba chỉ bò Mỹ, tôm sú, mực ống & hàu nướng phô mai',
  },
  {
    id: 'vip',
    name: 'Vé VIP Wagyu & Sashimi (399K)',
    shortName: 'Vé 399K',
    adultPrice: 399000,
    childPrice: 199000,
    targetCostPerAdult: 155000,
    color: '#7B3458',
    highlights: 'Gồm toàn bộ Vé 289K + Bò Wagyu Nhật, Sashimi cá hồi Nauy & tôm càng xanh',
  },
];

export const SKEWER_BUFFET_TIERS: BuffetTierConfig[] = [
  {
    id: 'standard',
    name: 'Vé Buffet Viên Chiên (69K)',
    shortName: 'Vé 69K',
    adultPrice: 69000,
    childPrice: 39000,
    targetCostPerAdult: 25000,
    color: '#D95D39',
    highlights: 'Ăn thỏa thích 40+ loại viên chiên, xúc xích, phô mai que & sốt chấm',
  },
  {
    id: 'premium',
    name: 'Vé Viên Chiên + Lẩu Viên (79K)',
    shortName: 'Vé 79K',
    adultPrice: 79000,
    childPrice: 49000,
    targetCostPerAdult: 33000,
    color: '#1F7A5A',
    highlights: 'Toàn bộ quầy viên chiên + Thêm nồi lẩu Thái/Tomyum, mì, rau nấm & viên thả lẩu (+10K)',
  },
];

function defaultSettings(modelId: BusinessModelId): StoreSettings {
  const meta = BUSINESS_MODEL_MAP[modelId];
  const names: Record<BusinessModelId, string> = {
    buffet: 'Buffet Tự Chọn Lửa Hồng',
    buffet_skewer: 'Buffet Viên Chiên Xiên Que 69K',
    set_combo: 'Lẩu & Nướng Set Combo',
    hotpot_bbq: 'Lẩu & Nướng Phố Đêm',
    milk_tea: 'Tiệm Trà Sữa Mộc Trà',
    coffee: 'Nắng Cafe Roastery',
    snacks: 'Ăn Vặt Ngõ Nhỏ',
    take_away: 'Bếp Nhanh Take Away',
    rice_noodle: 'Phở & Cơm Nhà Mình',
    cloud_kitchen: 'Bếp Online Ngon 24H',
  };
  const fixedCosts: Record<BusinessModelId, number> = {
    buffet: 4500000,
    buffet_skewer: 950000,
    set_combo: 3200000,
    hotpot_bbq: 2800000,
    milk_tea: 1200000,
    coffee: 1400000,
    snacks: 850000,
    take_away: 950000,
    rice_noodle: 1500000,
    cloud_kitchen: 700000,
  };
  return {
    storeName: names[modelId],
    address: '128 Nguyễn Huệ, Quận 1, TP.HCM',
    phone: '0901 234 567',
    bankBin: '970436',
    bankName: 'Vietcombank (VCB)',
    bankAccountNo: '0123456789',
    bankAccountName: 'NGUYEN MINH DEMO',
    dailyFixedCost: fixedCosts[modelId],
    targetFoodCostPercent: meta.targetFoodCost,
  };
}

function defaultChannels(modelId: BusinessModelId): DeliveryChannel[] {
  if (modelId === 'cloud_kitchen') {
    return [
      { id: 'grab', name: 'GrabFood', orderType: 'delivery', commissionPercent: 25, color: '#00B14F' },
      { id: 'shopee', name: 'ShopeeFood', orderType: 'delivery', commissionPercent: 22, color: '#EE4D2D' },
      { id: 'befood', name: 'BeFood', orderType: 'delivery', commissionPercent: 20, color: '#F5B800' },
      { id: 'self_delivery', name: 'Khách đặt trực tiếp', orderType: 'delivery', commissionPercent: 0, color: '#1F7A5A' },
    ];
  }
  if (modelId === 'take_away') {
    return [
      { id: 'takeaway', name: 'Mang đi (Tại quầy)', orderType: 'takeaway', commissionPercent: 0, color: '#1F7A5A' },
      { id: 'grab', name: 'GrabFood', orderType: 'delivery', commissionPercent: 25, color: '#00B14F' },
      { id: 'shopee', name: 'ShopeeFood', orderType: 'delivery', commissionPercent: 22, color: '#EE4D2D' },
    ];
  }
  if (modelId === 'buffet' || modelId === 'buffet_skewer') {
    return [
      { id: 'dine_in', name: 'Tại quán (Buffet vé)', orderType: 'dine_in', commissionPercent: 0, color: '#D95D39' },
    ];
  }
  return [
    { id: 'dine_in', name: 'Tại quán', orderType: 'dine_in', commissionPercent: 0, color: '#D95D39' },
    { id: 'takeaway', name: 'Mang về', orderType: 'takeaway', commissionPercent: 0, color: '#1F7A5A' },
    { id: 'grab', name: 'GrabFood', orderType: 'delivery', commissionPercent: 25, color: '#00B14F' },
    { id: 'shopee', name: 'ShopeeFood', orderType: 'delivery', commissionPercent: 22, color: '#EE4D2D' },
  ];
}

function makeTables(modelId: BusinessModelId): TableEntity[] {
  if (modelId === 'buffet' || modelId === 'buffet_skewer') {
    return [
      { id: 't1', name: 'Bàn 01', zone: 'Tầng 1', seats: 4, status: 'available', buffetMinutesLimit: 90, cart: [] },
      { id: 't2', name: 'Bàn 02', zone: 'Tầng 1', seats: 4, status: 'available', buffetMinutesLimit: 90, cart: [] },
      { id: 't3', name: 'Bàn 03', zone: 'Tầng 1', seats: 6, status: 'available', buffetMinutesLimit: 120, cart: [] },
      { id: 't4', name: 'Bàn 04', zone: 'Tầng 1', seats: 6, status: 'available', buffetMinutesLimit: 90, cart: [] },
      { id: 't5', name: 'Bàn 05', zone: 'Sân vườn', seats: 4, status: 'available', buffetMinutesLimit: 90, cart: [] },
      { id: 't6', name: 'Bàn 06', zone: 'Sân vườn', seats: 8, status: 'available', buffetMinutesLimit: 120, cart: [] },
      { id: 't7', name: 'VIP 01', zone: 'Phòng lạnh', seats: 10, status: 'available', buffetMinutesLimit: 120, cart: [] },
      { id: 't8', name: 'VIP 02', zone: 'Phòng lạnh', seats: 8, status: 'available', buffetMinutesLimit: 120, cart: [] },
    ];
  }
  if (modelId === 'set_combo' || modelId === 'hotpot_bbq' || modelId === 'coffee' || modelId === 'rice_noodle') {
    return [
      { id: 't1', name: 'Bàn 01', zone: 'Tầng 1', seats: 4, status: 'available', cart: [] },
      { id: 't2', name: 'Bàn 02', zone: 'Tầng 1', seats: 4, status: 'available', cart: [] },
      { id: 't3', name: 'Bàn 03', zone: 'Tầng 1', seats: 2, status: 'available', cart: [] },
      { id: 't4', name: 'Bàn 04', zone: 'Tầng 1', seats: 6, status: 'available', cart: [] },
      { id: 't5', name: 'Bàn 05', zone: 'Ngoài trời', seats: 4, status: 'available', cart: [] },
      { id: 't6', name: 'Bàn 06', zone: 'Ngoài trời', seats: 4, status: 'available', cart: [] },
      { id: 't7', name: 'Bàn 07', zone: 'Tầng 2', seats: 6, status: 'available', cart: [] },
      { id: 't8', name: 'Bàn 08', zone: 'Tầng 2', seats: 8, status: 'available', cart: [] },
    ];
  }
  return [];
}

interface RawSeedBlueprint {
  ingredients: Ingredient[];
  menuItems: MenuItem[];
  sampleOrders: {
    channelId: string;
    minutesAgo: number;
    pax: number;
    paymentMethod: PaymentMethod;
    tableName?: string;
    discountAmount?: number;
    lines: { menuItemId: string; qty: number; sizeId?: string; toppingIds?: string[] }[];
  }[];
  activeTableSeeds?: {
    tableId: string;
    pax: number;
    adultPax?: number;
    childPax?: number;
    buffetTier?: BuffetTierId;
    minutesAgo: number;
    lines: { menuItemId: string; qty: number }[];
  }[];
  buffetTiers?: BuffetTierConfig[];
  buffetClosingCounts?: Record<string, number>;
  trayOutSeeds?: { ingredientId: string; qty: number; minutesAgo: number; note?: string }[];
  buffetCostingMode?: BuffetCostingMode;
}

function getBlueprint(modelId: BusinessModelId): RawSeedBlueprint {
  switch (modelId) {
    // ============ MÔ HÌNH 1: BUFFET TỰ CHỌN (BÁN THEO VÉ 3 HẠNG) ============
    case 'buffet':
      return {
        buffetTiers: DEFAULT_BUFFET_TIERS,
        ingredients: [
          // RỔ 1 — Chung cho TẤT CẢ hạng vé (199K, 289K, 399K) -> Tổng dùng thực tế: 1.260.000đ / 21 eq = 60.000đ/eq (30,2% trên vé 199K)
          { id: 'bf_pork', sku: 'BF-HEO', barcode: '200001000011', name: 'Nạc vai heo ướp BBQ', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, openingStock: 20000, currentStock: 15500, minStock: 5000, unitCost: 120, yieldPercent: 95, expiryDate: isoDaysFromNow(4), costingRule: 'periodic_count', buffetPool: 'pool_standard' },
          { id: 'bf_chicken', sku: 'BF-GA', barcode: '200001000028', name: 'Đùi gà phi lê sốt mật ong', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, openingStock: 14000, currentStock: 11000, minStock: 4000, unitCost: 95, yieldPercent: 94, expiryDate: isoDaysFromNow(3), costingRule: 'periodic_count', buffetPool: 'pool_standard' },
          { id: 'bf_balls', sku: 'BF-VIEN', barcode: '200001000035', name: 'Viên thả lẩu tổng hợp', category: 'ready_made', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, openingStock: 10000, currentStock: 8500, minStock: 3000, unitCost: 90, yieldPercent: 100, expiryDate: isoDaysFromNow(14), costingRule: 'periodic_count', buffetPool: 'pool_standard' },
          { id: 'bf_veg', sku: 'BF-RAU', barcode: '200001000042', name: 'Rau nấm + Cốt lẩu + Tráng miệng', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, openingStock: 25000, currentStock: 17500, minStock: 6000, unitCost: 40, yieldPercent: 88, expiryDate: isoDaysFromNow(2), costingRule: 'allocated_overhead', buffetPool: 'pool_standard' },

          // RỔ 2 — Chỉ mở cho Vé Hải Sản (289K) & Vé VIP (399K) -> Tổng dùng thực tế: 631.500đ / 14 eq = 45.107đ/eq (36,4% trên vé 289K)
          { id: 'bf_beef', sku: 'BF-BO', barcode: '200001000059', name: 'Ba chỉ bò Mỹ cuộn nấm', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, openingStock: 16000, currentStock: 14500, minStock: 5000, unitCost: 190, yieldPercent: 92, expiryDate: isoDaysFromNow(5), costingRule: 'periodic_count', buffetPool: 'pool_premium' },
          { id: 'bf_shrimp', sku: 'BF-TOM', barcode: '200001000066', name: 'Tôm sú tươi size 30', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, openingStock: 5800, currentStock: 4900, minStock: 5000, unitCost: 235, yieldPercent: 85, expiryDate: isoDaysFromNow(2), costingRule: 'periodic_count', buffetPool: 'pool_premium' },
          { id: 'bf_squid', sku: 'BF-MUC', barcode: '200001000073', name: 'Mực ống & Hàu nướng phô mai', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, openingStock: 10000, currentStock: 9250, minStock: 3000, unitCost: 180, yieldPercent: 88, expiryDate: isoDaysFromNow(2), costingRule: 'periodic_count', buffetPool: 'pool_premium' },

          // RỔ 3 — Chỉ mở cho Vé VIP Wagyu & Sashimi (399K) -> Tổng dùng thực tế: 245.000đ / 4 eq = 61.250đ/eq (41,7% trên vé 399K - vàng cảnh báo!)
          { id: 'bf_wagyu', sku: 'BF-WG', barcode: '200001000080', name: 'Bò Wagyu Nhật nướng đá', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, openingStock: 4000, currentStock: 3850, minStock: 1500, unitCost: 620, yieldPercent: 94, expiryDate: isoDaysFromNow(3), costingRule: 'periodic_count', buffetPool: 'pool_vip' },
          { id: 'bf_salmon', sku: 'BF-HOI', barcode: '200001000097', name: 'Sashimi Cá hồi Nauy tươi', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, openingStock: 3500, currentStock: 3300, minStock: 1200, unitCost: 420, yieldPercent: 90, expiryDate: isoDaysFromNow(2), costingRule: 'periodic_count', buffetPool: 'pool_vip' },
          { id: 'bf_lobster', sku: 'BF-TCX', barcode: '200001000103', name: 'Tôm càng xanh nướng bơ tỏi', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, openingStock: 5000, currentStock: 4800, minStock: 1800, unitCost: 340, yieldPercent: 84, expiryDate: isoDaysFromNow(1), costingRule: 'periodic_count', buffetPool: 'pool_vip' },

          // ĐỒ UỐNG / PHỤ THU NGOÀI VÉ (trừ trực tiếp từng cái/lon/phần)
          { id: 'bf_drink_bar', sku: 'BF-LNC', barcode: '8934588012112', name: 'Line nước ngọt & kem tươi', category: 'beverage', usageUnit: 'phần', purchaseUnit: 'hộp', conversionRate: 20, openingStock: 120, currentStock: 98, minStock: 20, unitCost: 11000, yieldPercent: 100, expiryDate: isoDaysFromNow(30), costingRule: 'unit_direct', buffetPool: 'addon_direct' },
          { id: 'bf_beer', sku: 'BF-BIA', barcode: '8934822212339', name: 'Bia Tiger lon 330ml', category: 'beverage', usageUnit: 'lon', purchaseUnit: 'thùng', conversionRate: 24, openingStock: 96, currentStock: 76, minStock: 24, unitCost: 14500, yieldPercent: 100, expiryDate: isoDaysFromNow(150), costingRule: 'unit_direct', buffetPool: 'addon_direct' },
          { id: 'bf_cheese', sku: 'BF-PM', barcode: '8935049500194', name: 'Phô mai Mozzarella gọi thêm', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, openingStock: 3500, currentStock: 2900, minStock: 1500, unitCost: 230, yieldPercent: 98, expiryDate: isoDaysFromNow(14), costingRule: 'unit_direct', buffetPool: 'addon_direct' },
        ],
        buffetClosingCounts: {
          bf_pork: 15500,
          bf_chicken: 11000,
          bf_balls: 8500,
          bf_veg: 17500,
          bf_beef: 14500,
          bf_shrimp: 4900,
          bf_squid: 9250,
          bf_wagyu: 3850,
          bf_salmon: 3300,
          bf_lobster: 4800,
        },
        menuItems: [
          // 6 MẶT HÀNG VÉ BUFFET (tính lợi nhuận thực bằng chốt cân 3 rổ cuối ca)
          { id: 'vt_std_a', name: 'Vé Tiêu Chuẩn (Người lớn)', category: 'Vé Buffet', price: 199000, imageEmoji: '🟢', description: 'Ăn không giới hạn Rổ 1: heo, gà, viên lẩu, rau nấm', active: true, isBuffetPackage: true, buffetTierId: 'standard', recipe: [], takeawayPackaging: [] },
          { id: 'vt_std_c', name: 'Vé Tiêu Chuẩn (Trẻ em)', category: 'Vé Buffet', price: 99000, imageEmoji: '🧒', description: 'Cao 1m–1m3 (quy đổi 0,5 khách lớn)', active: true, isBuffetPackage: true, buffetTierId: 'standard', isChildTicket: true, recipe: [], takeawayPackaging: [] },
          { id: 'vt_pre_a', name: 'Vé Hải Sản & Bò Mỹ (Người lớn)', category: 'Vé Buffet', price: 289000, imageEmoji: '🔥', description: 'Mở khóa thêm bò Mỹ, tôm sú, mực ống, hàu nướng', active: true, isBuffetPackage: true, buffetTierId: 'premium', recipe: [], takeawayPackaging: [] },
          { id: 'vt_pre_c', name: 'Vé Hải Sản (Trẻ em)', category: 'Vé Buffet', price: 145000, imageEmoji: '🧒', description: 'Cao 1m–1m3 (quy đổi 0,5 khách lớn)', active: true, isBuffetPackage: true, buffetTierId: 'premium', isChildTicket: true, recipe: [], takeawayPackaging: [] },
          { id: 'vt_vip_a', name: 'Vé VIP Wagyu & Sashimi (Người lớn)', category: 'Vé Buffet', price: 399000, imageEmoji: '👑', description: 'Full menu không giới hạn + Wagyu, cá hồi, tôm càng', active: true, isBuffetPackage: true, buffetTierId: 'vip', recipe: [], takeawayPackaging: [] },
          { id: 'vt_vip_c', name: 'Vé VIP (Trẻ em)', category: 'Vé Buffet', price: 199000, imageEmoji: '🧒', description: 'Cao 1m–1m3 (quy đổi 0,5 khách lớn)', active: true, isBuffetPackage: true, buffetTierId: 'vip', isChildTicket: true, recipe: [], takeawayPackaging: [] },

          // MÓN TỰ CHỌN 0Đ — MỞ KHÓA THEO HẠNG VÉ (Hỗ trợ gọi tại bàn & quét QR!)
          { id: 'm0_pork', name: 'Nạc vai heo ướp BBQ', category: 'Món Vé 199K', price: 0, imageEmoji: '🥩', description: 'Đĩa 150g — Gọi lại thoải mái', active: true, isBuffetIncluded: true, buffetTierRequired: 'standard', recipe: [], takeawayPackaging: [] },
          { id: 'm0_chicken', name: 'Đùi gà nướng mật ong', category: 'Món Vé 199K', price: 0, imageEmoji: '🍗', description: 'Đĩa 150g — Gọi lại thoải mái', active: true, isBuffetIncluded: true, buffetTierRequired: 'standard', recipe: [], takeawayPackaging: [] },
          { id: 'm0_balls', name: 'Mẹt viên thả lẩu tổng hợp', category: 'Món Vé 199K', price: 0, imageEmoji: '🍢', description: 'Bò viên, cá viên, đậu hũ phô mai', active: true, isBuffetIncluded: true, buffetTierRequired: 'standard', recipe: [], takeawayPackaging: [] },
          { id: 'm0_veg', name: 'Rau nấm & Nước lẩu 2 vị', category: 'Món Vé 199K', price: 0, imageEmoji: '🥬', description: 'Thái Tomyum / Nấm thanh ngọt', active: true, isBuffetIncluded: true, buffetTierRequired: 'standard', recipe: [], takeawayPackaging: [] },

          { id: 'm0_beef', name: 'Ba chỉ bò Mỹ cuộn nấm', category: 'Món Vé 289K', price: 0, imageEmoji: '🥓', description: 'Cần Vé Hải Sản 289K trở lên', active: true, isBuffetIncluded: true, buffetTierRequired: 'premium', recipe: [], takeawayPackaging: [] },
          { id: 'm0_shrimp', name: 'Tôm sú tươi nướng mọi', category: 'Món Vé 289K', price: 0, imageEmoji: '🦐', description: 'Cần Vé Hải Sản 289K trở lên', active: true, isBuffetIncluded: true, buffetTierRequired: 'premium', recipe: [], takeawayPackaging: [] },
          { id: 'm0_squid', name: 'Mực ống tươi nhúng lẩu', category: 'Món Vé 289K', price: 0, imageEmoji: '🦑', description: 'Cần Vé Hải Sản 289K trở lên', active: true, isBuffetIncluded: true, buffetTierRequired: 'premium', recipe: [], takeawayPackaging: [] },
          { id: 'm0_oyster', name: 'Hàu sữa nướng phô mai', category: 'Món Vé 289K', price: 0, imageEmoji: '🦪', description: 'Cần Vé Hải Sản 289K trở lên', active: true, isBuffetIncluded: true, buffetTierRequired: 'premium', recipe: [], takeawayPackaging: [] },

          { id: 'm0_wagyu', name: 'Bò Wagyu Nhật nướng đá', category: 'Món Vé VIP 399K', price: 0, imageEmoji: '👑', description: 'Chỉ dành cho Vé VIP 399K', active: true, isBuffetIncluded: true, buffetTierRequired: 'vip', recipe: [], takeawayPackaging: [] },
          { id: 'm0_salmon', name: 'Sashimi Cá hồi Nauy', category: 'Món Vé VIP 399K', price: 0, imageEmoji: '🍣', description: 'Chỉ dành cho Vé VIP 399K', active: true, isBuffetIncluded: true, buffetTierRequired: 'vip', recipe: [], takeawayPackaging: [] },
          { id: 'm0_lobster', name: 'Tôm càng xanh nướng bơ tỏi', category: 'Món Vé VIP 399K', price: 0, imageEmoji: '🦞', description: 'Chỉ dành cho Vé VIP 399K', active: true, isBuffetIncluded: true, buffetTierRequired: 'vip', recipe: [], takeawayPackaging: [] },

          // ĐỒ UỐNG & PHỤ THU NGOÀI VÉ
          { id: 'bf_add_drink', name: 'Line nước ngọt & kem tươi', category: 'Phụ thu / Đồ uống', price: 39000, imageEmoji: '🥤', description: 'Uống & ăn kem không giới hạn', active: true, recipe: [{ ingredientId: 'bf_drink_bar', qty: 1 }], takeawayPackaging: [] },
          { id: 'bf_add_beer', name: 'Bia Tiger lon 330ml', category: 'Phụ thu / Đồ uống', price: 30000, imageEmoji: '🍺', description: 'Ướp lạnh sẵn', active: true, recipe: [{ ingredientId: 'bf_beer', qty: 1 }], takeawayPackaging: [] },
          { id: 'bf_add_cheese', name: 'Khay phô mai kéo sợi', category: 'Phụ thu / Đồ uống', price: 39000, imageEmoji: '🧀', description: '70g Mozzarella béo ngậy', active: true, recipe: [{ ingredientId: 'bf_cheese', qty: 70 }], takeawayPackaging: [] },
        ],
        // Đơn hôm nay bao quát cả 3 hạng vé -> Tổng 19 NL + 4 TE (21 khách quy đổi)
        // Standard: 6 NL + 2 TE (eq 7), Premium: 9 NL + 2 TE (eq 10), VIP: 4 NL (eq 4)
        sampleOrders: [
          {
            channelId: 'dine_in', minutesAgo: 210, pax: 4, tableName: 'Bàn 01', paymentMethod: 'vietqr',
            lines: [{ menuItemId: 'vt_std_a', qty: 3 }, { menuItemId: 'vt_std_c', qty: 1 }, { menuItemId: 'bf_add_drink', qty: 4 }],
          },
          {
            channelId: 'dine_in', minutesAgo: 170, pax: 4, tableName: 'Bàn 03', paymentMethod: 'cash',
            lines: [{ menuItemId: 'vt_std_a', qty: 3 }, { menuItemId: 'vt_std_c', qty: 1 }, { menuItemId: 'bf_add_cheese', qty: 2 }],
          },
          {
            channelId: 'dine_in', minutesAgo: 130, pax: 6, tableName: 'Bàn 05', paymentMethod: 'card_ewallet',
            lines: [{ menuItemId: 'vt_pre_a', qty: 5 }, { menuItemId: 'vt_pre_c', qty: 1 }, { menuItemId: 'bf_add_drink', qty: 6 }],
          },
          {
            channelId: 'dine_in', minutesAgo: 95, pax: 5, tableName: 'VIP 01', paymentMethod: 'vietqr',
            lines: [{ menuItemId: 'vt_pre_a', qty: 4 }, { menuItemId: 'vt_pre_c', qty: 1 }, { menuItemId: 'bf_add_beer', qty: 8 }],
          },
          {
            channelId: 'dine_in', minutesAgo: 50, pax: 4, tableName: 'VIP 02', paymentMethod: 'vietqr',
            lines: [{ menuItemId: 'vt_vip_a', qty: 4 }, { menuItemId: 'bf_add_beer', qty: 6 }, { menuItemId: 'bf_add_cheese', qty: 2 }],
          },
        ],
        activeTableSeeds: [
          {
            tableId: 't2', pax: 4, adultPax: 4, childPax: 0, buffetTier: 'premium', minutesAgo: 74,
            lines: [{ menuItemId: 'vt_pre_a', qty: 4 }, { menuItemId: 'bf_add_drink', qty: 4 }],
          },
          {
            tableId: 't4', pax: 6, adultPax: 4, childPax: 2, buffetTier: 'standard', minutesAgo: 28,
            lines: [{ menuItemId: 'vt_std_a', qty: 4 }, { menuItemId: 'vt_std_c', qty: 2 }],
          },
        ],
      };

    // ============ MÔ HÌNH 2: BUFFET VIÊN CHIÊN / LẨU VIÊN (69K–79K, QUÉT XUẤT BỊCH TỦ ĐÔNG) ============
    case 'buffet_skewer':
      return {
        buffetTiers: SKEWER_BUFFET_TIERS,
        buffetCostingMode: 'tray_issue',
        ingredients: [
          // RỔ 1 — Quầy viên chiên chung (Vé 69K + 79K). Đơn vị tồn kho chỉ tính BỊCH/CAN NGUYÊN trong tủ đông!
          { id: 'sk_fish', sku: 'VC-CV', barcode: '200010000011', name: 'Cá viên chiên (bịch 1kg)', category: 'fresh', usageUnit: 'bịch', purchaseUnit: 'bịch', conversionRate: 1, currentStock: 18, minStock: 6, unitCost: 62000, yieldPercent: 100, expiryDate: isoDaysFromNow(25), costingRule: 'periodic_count', buffetPool: 'pool_standard' },
          { id: 'sk_beef', sku: 'VC-BV', barcode: '200010000028', name: 'Bò viên gân & Tôm viên (bịch 1kg)', category: 'fresh', usageUnit: 'bịch', purchaseUnit: 'bịch', conversionRate: 1, currentStock: 14, minStock: 5, unitCost: 78000, yieldPercent: 100, expiryDate: isoDaysFromNow(25), costingRule: 'periodic_count', buffetPool: 'pool_standard' },
          { id: 'sk_sausage', sku: 'VC-XX', barcode: '200010000035', name: 'Xúc xích hồ lô & Đức (bịch 500g)', category: 'fresh', usageUnit: 'bịch', purchaseUnit: 'bịch', conversionRate: 1, currentStock: 16, minStock: 5, unitCost: 55000, yieldPercent: 100, expiryDate: isoDaysFromNow(20), costingRule: 'periodic_count', buffetPool: 'pool_standard' },
          { id: 'sk_cheese', sku: 'VC-PMQ', barcode: '200010000042', name: 'Phô mai que & Chả cá cốm (bịch 500g)', category: 'fresh', usageUnit: 'bịch', purchaseUnit: 'bịch', conversionRate: 1, currentStock: 6, minStock: 8, unitCost: 68000, yieldPercent: 100, expiryDate: isoDaysFromNow(18), costingRule: 'periodic_count', buffetPool: 'pool_standard' },
          { id: 'sk_crab', sku: 'VC-TC', barcode: '200010000059', name: 'Thanh cua & Hồ lô xiên que (bịch 500g)', category: 'fresh', usageUnit: 'bịch', purchaseUnit: 'bịch', conversionRate: 1, currentStock: 12, minStock: 4, unitCost: 52000, yieldPercent: 100, expiryDate: isoDaysFromNow(22), costingRule: 'periodic_count', buffetPool: 'pool_standard' },
          { id: 'sk_oil', sku: 'VC-DAU', barcode: '200010000066', name: 'Dầu chiên + Sốt chấm tổng hợp (chai 2L)', category: 'condiment', usageUnit: 'chai', purchaseUnit: 'chai', conversionRate: 1, currentStock: 9, minStock: 3, unitCost: 72000, yieldPercent: 100, expiryDate: isoDaysFromNow(90), costingRule: 'periodic_count', buffetPool: 'pool_standard' },

          // RỔ 2 — Riêng cho khách nâng cấp Lẩu Viên +10K (Vé 79K)
          { id: 'sk_broth', sku: 'LV-COT', barcode: '8936012349911', name: 'Cốt lẩu Thái Tomyum (gói 200g)', category: 'condiment', usageUnit: 'gói', purchaseUnit: 'gói', conversionRate: 1, currentStock: 26, minStock: 8, unitCost: 18000, yieldPercent: 100, expiryDate: isoDaysFromNow(60), costingRule: 'periodic_count', buffetPool: 'pool_premium' },
          { id: 'sk_tofu', sku: 'LV-DH', barcode: '200010000080', name: 'Đậu hũ phô mai & Viên trứng nhím (bịch 500g)', category: 'fresh', usageUnit: 'bịch', purchaseUnit: 'bịch', conversionRate: 1, currentStock: 11, minStock: 4, unitCost: 64000, yieldPercent: 100, expiryDate: isoDaysFromNow(20), costingRule: 'periodic_count', buffetPool: 'pool_premium' },
          { id: 'sk_noodle_veg', sku: 'LV-MR', barcode: '200010000097', name: 'Combo Mì gói + Rau nấm thả lẩu (bịch)', category: 'fresh', usageUnit: 'bịch', purchaseUnit: 'bịch', conversionRate: 1, currentStock: 10, minStock: 4, unitCost: 35000, yieldPercent: 100, expiryDate: isoDaysFromNow(2), costingRule: 'periodic_count', buffetPool: 'pool_premium' },

          // Đồ uống bán riêng ngoài vé
          { id: 'sk_tea', sku: 'VC-TT', barcode: '8934588033315', name: 'Trà tắc khổng lồ (ly pha sẵn)', category: 'beverage', usageUnit: 'phần', purchaseUnit: 'bịch', conversionRate: 20, currentStock: 85, minStock: 20, unitCost: 4500, yieldPercent: 100, expiryDate: isoDaysFromNow(2), costingRule: 'unit_direct', buffetPool: 'addon_direct' },
          { id: 'sk_coke', sku: 'VC-NC', barcode: '8935049501016', name: 'Nước ngọt lon các loại', category: 'beverage', usageUnit: 'lon', purchaseUnit: 'thùng', conversionRate: 24, currentStock: 72, minStock: 24, unitCost: 8500, yieldPercent: 100, expiryDate: isoDaysFromNow(120), costingRule: 'unit_direct', buffetPool: 'addon_direct' },
        ],
        menuItems: [
          // 4 loại vé
          { id: 'skv_69_a', name: 'Vé Buffet Viên Chiên (Người lớn)', category: 'Vé Buffet', price: 69000, imageEmoji: '🍡', description: 'Ăn thỏa thích 40+ loại viên chiên tại quầy', active: true, isBuffetPackage: true, buffetTierId: 'standard', recipe: [], takeawayPackaging: [] },
          { id: 'skv_69_c', name: 'Vé Viên Chiên (Trẻ em)', category: 'Vé Buffet', price: 39000, imageEmoji: '🧒', description: 'Dưới 1m3 (quy đổi 0,5 khách lớn)', active: true, isBuffetPackage: true, buffetTierId: 'standard', isChildTicket: true, recipe: [], takeawayPackaging: [] },
          { id: 'skv_79_a', name: 'Vé Viên Chiên + Lẩu Viên (NL)', category: 'Vé Buffet', price: 79000, imageEmoji: '🍲', description: 'Thêm nồi lẩu Thái + mì + rau nấm (+10K)', active: true, isBuffetPackage: true, buffetTierId: 'premium', recipe: [], takeawayPackaging: [] },
          { id: 'skv_79_c', name: 'Vé + Lẩu Viên (Trẻ em)', category: 'Vé Buffet', price: 49000, imageEmoji: '🧒', description: 'Dưới 1m3 (quy đổi 0,5 khách lớn)', active: true, isBuffetPackage: true, buffetTierId: 'premium', isChildTicket: true, recipe: [], takeawayPackaging: [] },

          // Món 0đ quầy tự chọn (mở khóa theo vé 69K / 79K)
          { id: 'sk0_mix', name: 'Rổ viên chiên thập cẩm', category: 'Quầy Viên Chiên', price: 0, imageEmoji: '🍢', description: 'Cá viên, bò viên, tôm viên, xúc xích', active: true, isBuffetIncluded: true, buffetTierRequired: 'standard', recipe: [], takeawayPackaging: [] },
          { id: 'sk0_cheese', name: 'Phô mai que & Chả cá cốm', category: 'Quầy Viên Chiên', price: 0, imageEmoji: '🧀', description: 'Lấy thoải mái tại line nóng', active: true, isBuffetIncluded: true, buffetTierRequired: 'standard', recipe: [], takeawayPackaging: [] },
          { id: 'sk0_sausage', name: 'Xúc xích hồ lô & Thanh cua', category: 'Quầy Viên Chiên', price: 0, imageEmoji: '🌭', description: 'Chiên mới liên tục mỗi 15 phút', active: true, isBuffetIncluded: true, buffetTierRequired: 'standard', recipe: [], takeawayPackaging: [] },
          { id: 'sk0_sauce', name: 'Sốt tương ớt / Mayonnaise / Phô mai', category: 'Quầy Viên Chiên', price: 0, imageEmoji: '🥣', description: 'Tự chọn tại quầy gia vị', active: true, isBuffetIncluded: true, buffetTierRequired: 'standard', recipe: [], takeawayPackaging: [] },

          { id: 'sk0_hotpot', name: 'Nồi lẩu Thái Tomyum (thả viên)', category: 'Thêm Lẩu Viên (+10K)', price: 0, imageEmoji: '🍲', description: 'Chỉ mở cho Vé + Lẩu Viên 79K', active: true, isBuffetIncluded: true, buffetTierRequired: 'premium', recipe: [], takeawayPackaging: [] },
          { id: 'sk0_tofu', name: 'Đậu hũ phô mai & Trứng nhím', category: 'Thêm Lẩu Viên (+10K)', price: 0, imageEmoji: '🥟', description: 'Chỉ mở cho Vé + Lẩu Viên 79K', active: true, isBuffetIncluded: true, buffetTierRequired: 'premium', recipe: [], takeawayPackaging: [] },
          { id: 'sk0_noodle', name: 'Mì gói & Rau nấm thả lẩu', category: 'Thêm Lẩu Viên (+10K)', price: 0, imageEmoji: '🥬', description: 'Chỉ mở cho Vé + Lẩu Viên 79K', active: true, isBuffetIncluded: true, buffetTierRequired: 'premium', recipe: [], takeawayPackaging: [] },

          // Đồ uống ngoài vé
          { id: 'sk_add_tea', name: 'Trà tắc khổng lồ (700ml)', category: 'Đồ uống', price: 15000, imageEmoji: '🍋', description: 'Mát lạnh giải ngấy', active: true, recipe: [{ ingredientId: 'sk_tea', qty: 1 }], takeawayPackaging: [] },
          { id: 'sk_add_coke', name: 'Nước ngọt lon ướp lạnh', category: 'Đồ uống', price: 20000, imageEmoji: '🥤', description: 'Coca / Pepsi / Sprite', active: true, recipe: [{ ingredientId: 'sk_coke', qty: 1 }], takeawayPackaging: [] },
        ],
        // Tổng 35 NL + 6 TE = 38 khách quy đổi (69K: 20 NL + 4 TE = 22 eq; 79K: 15 NL + 2 TE = 16 eq)
        sampleOrders: [
          { channelId: 'dine_in', minutesAgo: 195, pax: 6, tableName: 'Bàn 01', paymentMethod: 'cash', lines: [{ menuItemId: 'skv_69_a', qty: 6 }, { menuItemId: 'sk_add_tea', qty: 6 }] },
          { channelId: 'dine_in', minutesAgo: 165, pax: 7, tableName: 'Bàn 03', paymentMethod: 'vietqr', lines: [{ menuItemId: 'skv_69_a', qty: 5 }, { menuItemId: 'skv_69_c', qty: 2 }, { menuItemId: 'sk_add_coke', qty: 4 }] },
          { channelId: 'dine_in', minutesAgo: 130, pax: 6, tableName: 'Bàn 04', paymentMethod: 'vietqr', lines: [{ menuItemId: 'skv_69_a', qty: 5 }, { menuItemId: 'skv_69_c', qty: 1 }, { menuItemId: 'sk_add_tea', qty: 5 }] },
          { channelId: 'dine_in', minutesAgo: 105, pax: 5, tableName: 'Bàn 06', paymentMethod: 'cash', lines: [{ menuItemId: 'skv_69_a', qty: 4 }, { menuItemId: 'skv_69_c', qty: 1 }] },
          { channelId: 'dine_in', minutesAgo: 80, pax: 9, tableName: 'Bàn 07', paymentMethod: 'vietqr', lines: [{ menuItemId: 'skv_79_a', qty: 8 }, { menuItemId: 'skv_79_c', qty: 1 }, { menuItemId: 'sk_add_tea', qty: 8 }] },
          { channelId: 'dine_in', minutesAgo: 45, pax: 8, tableName: 'Bàn 08', paymentMethod: 'card_ewallet', lines: [{ menuItemId: 'skv_79_a', qty: 7 }, { menuItemId: 'skv_79_c', qty: 1 }, { menuItemId: 'sk_add_coke', qty: 6 }] },
        ],
        // Hàng nguyên bịch đã quét xuất từ tủ đông ra quầy hôm nay (tính thẳng vào chi phí ngày!)
        // Rổ 1 = 959.000đ / 38 eq = 25.237đ/eq (36,6% trên vé 69K - Xanh!)
        // Rổ 2 = 135.000đ / 16 eq = 8.438đ/eq vs nâng vé +10.000đ -> Lãi thêm +1.562đ/khách (42,6% vàng nhẹ trên vé 79K!)
        trayOutSeeds: [
          { ingredientId: 'sk_fish', qty: 4, minutesAgo: 210, note: 'Xuất tủ đông đầu ca sáng' },
          { ingredientId: 'sk_beef', qty: 3, minutesAgo: 205, note: 'Xuất tủ đông đầu ca sáng' },
          { ingredientId: 'sk_sausage', qty: 3, minutesAgo: 150, note: 'Châm thêm khay giờ trưa' },
          { ingredientId: 'sk_cheese', qty: 2, minutesAgo: 120, note: 'Châm thêm khay chiều' },
          { ingredientId: 'sk_crab', qty: 2, minutesAgo: 90, note: 'Châm thêm khay tối' },
          { ingredientId: 'sk_oil', qty: 1, minutesAgo: 220, note: 'Thay dầu chiên + sốt mới' },
          { ingredientId: 'sk_broth', qty: 2, minutesAgo: 110, note: 'Mở cốt lẩu Thái bàn nâng vé 79K' },
          { ingredientId: 'sk_tofu', qty: 1, minutesAgo: 95, note: 'Xuất quầy lẩu viên 79K' },
          { ingredientId: 'sk_noodle_veg', qty: 1, minutesAgo: 85, note: 'Xuất rau nấm + mì thả lẩu' },
        ],
        activeTableSeeds: [
          { tableId: 't2', pax: 4, adultPax: 4, childPax: 0, buffetTier: 'standard', minutesAgo: 38, lines: [{ menuItemId: 'skv_69_a', qty: 4 }, { menuItemId: 'sk_add_tea', qty: 4 }] },
          { tableId: 't5', pax: 5, adultPax: 4, childPax: 1, buffetTier: 'premium', minutesAgo: 24, lines: [{ menuItemId: 'skv_79_a', qty: 4 }, { menuItemId: 'skv_79_c', qty: 1 }] },
        ],
      };

    // ============ MÔ HÌNH 3: LẨU / NƯỚNG SET & COMBO (đổi tên chuẩn từ Buffet cũ) ============
    case 'set_combo':
      return {
        ingredients: [
          { id: 'b_beef', sku: 'SC-BO', barcode: '200002000018', name: 'Ba chỉ bò Mỹ cuộn', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 18500, minStock: 6000, unitCost: 195, yieldPercent: 92, expiryDate: isoDaysFromNow(5), costingRule: 'bom_exact' },
          { id: 'b_shrimp', sku: 'SC-TOM', barcode: '200002000025', name: 'Tôm sú tươi size 30', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 4200, minStock: 5000, unitCost: 240, yieldPercent: 85, expiryDate: isoDaysFromNow(2), costingRule: 'bom_exact' },
          { id: 'b_squid', sku: 'SC-MUC', barcode: '200002000032', name: 'Mực ống tươi', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 8600, minStock: 3000, unitCost: 185, yieldPercent: 88, expiryDate: isoDaysFromNow(2), costingRule: 'bom_exact' },
          { id: 'b_pork', sku: 'SC-HEO', barcode: '200002000049', name: 'Nạc vai heo ướp nướng', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 14000, minStock: 4000, unitCost: 125, yieldPercent: 95, expiryDate: isoDaysFromNow(4), costingRule: 'bom_exact' },
          { id: 'b_broth', sku: 'SC-LAU', barcode: '200002000056', name: 'Cốt nước lẩu Thái/Kimchi', category: 'condiment', usageUnit: 'ml', purchaseUnit: 'lít', conversionRate: 1000, currentStock: 24000, minStock: 5000, unitCost: 38, yieldPercent: 100, costingRule: 'bom_exact' },
          { id: 'b_veg', sku: 'SC-RAU', barcode: '200002000063', name: 'Combo rau nấm ăn kèm', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 11000, minStock: 3000, unitCost: 42, yieldPercent: 88, expiryDate: isoDaysFromNow(2), costingRule: 'bom_exact' },
          { id: 'b_cheese', sku: 'SC-PM', barcode: '8935049500194', name: 'Phô mai Mozzarella kéo sợi', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 3200, minStock: 2000, unitCost: 230, yieldPercent: 98, expiryDate: isoDaysFromNow(14), costingRule: 'bom_exact' },
          { id: 'b_coke', sku: 'SC-NC', barcode: '8935049501016', name: 'Nước ngọt lon các loại', category: 'beverage', usageUnit: 'lon', purchaseUnit: 'thùng', conversionRate: 24, currentStock: 96, minStock: 24, unitCost: 8500, yieldPercent: 100, expiryDate: isoDaysFromNow(120), costingRule: 'unit_direct' },
          { id: 'b_beer', sku: 'SC-BIA', barcode: '8934822212339', name: 'Bia Tiger lon 330ml', category: 'beverage', usageUnit: 'lon', purchaseUnit: 'thùng', conversionRate: 24, currentStock: 72, minStock: 24, unitCost: 14500, yieldPercent: 100, expiryDate: isoDaysFromNow(150), costingRule: 'unit_direct' },
        ],
        menuItems: [
          {
            id: 'sc_199', name: 'Set Nướng Tiêu Chuẩn (1 người)', category: 'Set / Combo', price: 199000, imageEmoji: '🔥', description: 'Định lượng chuẩn: 160g bò + 140g heo + rau nấm', active: true,
            recipe: [{ ingredientId: 'b_beef', qty: 160 }, { ingredientId: 'b_pork', qty: 140 }, { ingredientId: 'b_veg', qty: 150 }, { ingredientId: 'b_broth', qty: 200 }], takeawayPackaging: [],
          },
          {
            id: 'sc_269', name: 'Set Lẩu & Nướng Hải Sản (1 người)', category: 'Set / Combo', price: 269000, imageEmoji: '🍱', description: 'Định lượng chuẩn: bò Mỹ + tôm + mực + lẩu', active: true,
            recipe: [{ ingredientId: 'b_beef', qty: 180 }, { ingredientId: 'b_shrimp', qty: 100 }, { ingredientId: 'b_squid', qty: 90 }, { ingredientId: 'b_pork', qty: 100 }, { ingredientId: 'b_broth', qty: 300 }, { ingredientId: 'b_veg', qty: 150 }], takeawayPackaging: [],
          },
          {
            id: 'sc_kid', name: 'Set Trẻ Em (1m–1m3)', category: 'Set / Combo', price: 119000, imageEmoji: '🧒', description: 'Định lượng cố định 55% suất người lớn', active: true,
            recipe: [{ ingredientId: 'b_beef', qty: 90 }, { ingredientId: 'b_pork', qty: 80 }, { ingredientId: 'b_veg', qty: 80 }, { ingredientId: 'b_broth', qty: 150 }], takeawayPackaging: [],
          },
          {
            id: 'sc_cheese', name: 'Khay Phô Mai Kéo Sợi (Gọi thêm)', category: 'Món lẻ', price: 39000, imageEmoji: '🧀', description: '70g phô mai Mozzarella', active: true,
            recipe: [{ ingredientId: 'b_cheese', qty: 70 }], takeawayPackaging: [],
          },
          {
            id: 'sc_coke', name: 'Nước ngọt lon', category: 'Đồ uống', price: 22000, imageEmoji: '🥤', description: 'Coca / Sprite / Pepsi ướp lạnh', active: true,
            recipe: [{ ingredientId: 'b_coke', qty: 1 }], takeawayPackaging: [],
          },
          {
            id: 'sc_beer', name: 'Bia Tiger lon', category: 'Đồ uống', price: 30000, imageEmoji: '🍺', description: 'Tiger Crystal / Xanh 330ml', active: true,
            recipe: [{ ingredientId: 'b_beer', qty: 1 }], takeawayPackaging: [],
          },
        ],
        sampleOrders: [
          { channelId: 'dine_in', minutesAgo: 180, pax: 4, tableName: 'Bàn 01', paymentMethod: 'vietqr', lines: [{ menuItemId: 'sc_269', qty: 4 }, { menuItemId: 'sc_coke', qty: 4 }, { menuItemId: 'sc_cheese', qty: 2 }] },
          { channelId: 'dine_in', minutesAgo: 135, pax: 6, tableName: 'Bàn 03', paymentMethod: 'card_ewallet', lines: [{ menuItemId: 'sc_199', qty: 4 }, { menuItemId: 'sc_kid', qty: 2 }, { menuItemId: 'sc_beer', qty: 6 }] },
          { channelId: 'dine_in', minutesAgo: 95, pax: 2, tableName: 'Bàn 05', paymentMethod: 'cash', lines: [{ menuItemId: 'sc_269', qty: 2 }, { menuItemId: 'sc_coke', qty: 2 }] },
          { channelId: 'dine_in', minutesAgo: 45, pax: 5, tableName: 'Bàn 07', paymentMethod: 'vietqr', discountAmount: 50000, lines: [{ menuItemId: 'sc_269', qty: 5 }, { menuItemId: 'sc_beer', qty: 8 }, { menuItemId: 'sc_cheese', qty: 2 }] },
        ],
        activeTableSeeds: [
          { tableId: 't2', pax: 4, minutesAgo: 45, lines: [{ menuItemId: 'sc_269', qty: 4 }, { menuItemId: 'sc_coke', qty: 3 }] },
        ],
      };

    case 'hotpot_bbq':
      return {
        ingredients: [
          { id: 'h_beef', sku: 'LN-BO', barcode: '200003000015', name: 'Ba chỉ bò Mỹ cắt cuộn', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 7500, minStock: 3000, unitCost: 185, yieldPercent: 90, expiryDate: isoDaysFromNow(4), costingRule: 'bom_exact' },
          { id: 'h_rib', sku: 'LN-SUON', barcode: '200003000022', name: 'Sườn non heo rút xương', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 2100, minStock: 2500, unitCost: 170, yieldPercent: 86, expiryDate: isoDaysFromNow(3), costingRule: 'bom_exact' },
          { id: 'h_shrimp', sku: 'LN-TOM', barcode: '200003000039', name: 'Tôm sú tươi', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 4200, minStock: 1500, unitCost: 235, yieldPercent: 85, expiryDate: isoDaysFromNow(2), costingRule: 'bom_exact' },
          { id: 'h_broth', sku: 'LN-COT', barcode: '200003000046', name: 'Nước lẩu Thái Tomyum cô đặc', category: 'condiment', usageUnit: 'ml', purchaseUnit: 'lít', conversionRate: 1000, currentStock: 12000, minStock: 3000, unitCost: 42, yieldPercent: 100, costingRule: 'bom_exact' },
          { id: 'h_noodle', sku: 'LN-MI', barcode: '8934563138165', name: 'Mì udon / mì trứng tươi', category: 'dry', usageUnit: 'gói', purchaseUnit: 'bịch', conversionRate: 10, currentStock: 65, minStock: 15, unitCost: 4500, yieldPercent: 100, costingRule: 'unit_direct' },
          { id: 'h_veg', sku: 'LN-RAU', barcode: '200003000053', name: 'Set rau nấm tổng hợp', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 6800, minStock: 2000, unitCost: 45, yieldPercent: 88, expiryDate: isoDaysFromNow(2), costingRule: 'bom_exact' },
          { id: 'h_sauce', sku: 'LN-SOT', barcode: '8936012340012', name: 'Sốt nướng mật ong / BBQ', category: 'condiment', usageUnit: 'ml', purchaseUnit: 'lít', conversionRate: 1000, currentStock: 5000, minStock: 1000, unitCost: 65, yieldPercent: 100, costingRule: 'bom_exact' },
          { id: 'h_box', sku: 'LN-HOP', barcode: '200003000060', name: 'Hộp giấy + túi giao lẩu', category: 'packaging', usageUnit: 'cái', purchaseUnit: 'bịch', conversionRate: 50, currentStock: 120, minStock: 30, unitCost: 4500, yieldPercent: 100, costingRule: 'unit_direct' },
        ],
        menuItems: [
          { id: 'hm_beef', name: 'Ba chỉ bò Mỹ nướng (200g)', category: 'Thịt nướng', price: 119000, imageEmoji: '🥩', description: 'Tặng kèm sốt chấm BBQ chuẩn vị', active: true, recipe: [{ ingredientId: 'h_beef', qty: 200 }, { ingredientId: 'h_sauce', qty: 40 }], takeawayPackaging: [{ ingredientId: 'h_box', qty: 1 }] },
          { id: 'hm_rib', name: 'Sườn non heo sốt mật ong (250g)', category: 'Thịt nướng', price: 139000, imageEmoji: '🍖', description: 'Ướp đậm đà 12 tiếng, Yield 86%', active: true, recipe: [{ ingredientId: 'h_rib', qty: 250 }, { ingredientId: 'h_sauce', qty: 50 }], takeawayPackaging: [{ ingredientId: 'h_box', qty: 1 }] },
          { id: 'hm_shrimp', name: 'Tôm sú nướng muối ớt (200g)', category: 'Hải sản', price: 159000, imageEmoji: '🦐', description: 'Tôm tươi sống mỗi sáng', active: true, recipe: [{ ingredientId: 'h_shrimp', qty: 200 }], takeawayPackaging: [{ ingredientId: 'h_box', qty: 1 }] },
          { id: 'hm_hotpot', name: 'Nồi Lẩu Thái Tomyum (2–3 người)', category: 'Lẩu', price: 249000, imageEmoji: '🍲', description: 'Gồm bò Mỹ, tôm, rau nấm & 2 gói mì', active: true, recipe: [{ ingredientId: 'h_broth', qty: 500 }, { ingredientId: 'h_beef', qty: 150 }, { ingredientId: 'h_shrimp', qty: 100 }, { ingredientId: 'h_veg', qty: 250 }, { ingredientId: 'h_noodle', qty: 2 }], takeawayPackaging: [{ ingredientId: 'h_box', qty: 2 }] },
          { id: 'hm_combo', name: 'Combo Nướng Lẩu Cặp Đôi', category: 'Combo', price: 329000, imageEmoji: '🔥', description: '1 bò Mỹ + 1 sườn + 1 lẩu nhỏ + rau nấm', active: true, recipe: [{ ingredientId: 'h_beef', qty: 180 }, { ingredientId: 'h_rib', qty: 180 }, { ingredientId: 'h_broth', qty: 350 }, { ingredientId: 'h_veg', qty: 200 }, { ingredientId: 'h_sauce', qty: 50 }, { ingredientId: 'h_noodle', qty: 2 }], takeawayPackaging: [{ ingredientId: 'h_box', qty: 2 }] },
          { id: 'hm_veg', name: 'Đĩa rau nấm tổng hợp', category: 'Món ăn kèm', price: 45000, imageEmoji: '🥬', description: 'Nấm kim châm, cải thảo, rau muống', active: true, recipe: [{ ingredientId: 'h_veg', qty: 250 }], takeawayPackaging: [{ ingredientId: 'h_box', qty: 1 }] },
          { id: 'hm_noodle', name: 'Mì udon thêm', category: 'Món ăn kèm', price: 18000, imageEmoji: '🍜', description: '1 phần mì dai ngon', active: true, recipe: [{ ingredientId: 'h_noodle', qty: 1 }], takeawayPackaging: [] },
        ],
        sampleOrders: [
          { channelId: 'dine_in', minutesAgo: 150, pax: 3, tableName: 'Bàn 01', paymentMethod: 'vietqr', lines: [{ menuItemId: 'hm_hotpot', qty: 1 }, { menuItemId: 'hm_beef', qty: 1 }, { menuItemId: 'hm_noodle', qty: 2 }] },
          { channelId: 'dine_in', minutesAgo: 105, pax: 2, tableName: 'Bàn 03', paymentMethod: 'cash', lines: [{ menuItemId: 'hm_combo', qty: 1 }] },
          { channelId: 'grab', minutesAgo: 70, pax: 1, paymentMethod: 'vietqr', lines: [{ menuItemId: 'hm_hotpot', qty: 1 }, { menuItemId: 'hm_veg', qty: 1 }] },
          { channelId: 'dine_in', minutesAgo: 35, pax: 4, tableName: 'Bàn 05', paymentMethod: 'card_ewallet', lines: [{ menuItemId: 'hm_rib', qty: 2 }, { menuItemId: 'hm_shrimp', qty: 1 }, { menuItemId: 'hm_beef', qty: 1 }, { menuItemId: 'hm_hotpot', qty: 1 }] },
        ],
        activeTableSeeds: [
          { tableId: 't2', pax: 4, minutesAgo: 42, lines: [{ menuItemId: 'hm_combo', qty: 1 }, { menuItemId: 'hm_shrimp', qty: 1 }] },
        ],
      };

    case 'milk_tea':
      return {
        ingredients: [
          { id: 'mt_tea', sku: 'TS-TRA', barcode: '8936000010011', name: 'Cốt trà đen Ô Long ủ lạnh', category: 'beverage', usageUnit: 'ml', purchaseUnit: 'lít', conversionRate: 1000, currentStock: 14000, minStock: 4000, unitCost: 18, yieldPercent: 100, expiryDate: isoDaysFromNow(2), costingRule: 'bom_exact' },
          { id: 'mt_milk', sku: 'TS-SUA', barcode: '8935217400028', name: 'Sữa tươi thanh trùng Dalat', category: 'beverage', usageUnit: 'ml', purchaseUnit: 'lít', conversionRate: 1000, currentStock: 3500, minStock: 4000, unitCost: 38, yieldPercent: 100, expiryDate: isoDaysFromNow(3), costingRule: 'bom_exact' },
          { id: 'mt_creamer', sku: 'TS-BEO', barcode: '8934673100035', name: 'Bột sữa béo / sữa đặc', category: 'dry', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 9200, minStock: 2500, unitCost: 85, yieldPercent: 100, expiryDate: isoDaysFromNow(90), costingRule: 'bom_exact' },
          { id: 'mt_sugar', sku: 'TS-DG', barcode: '8935012300042', name: 'Syrup đường mía', category: 'condiment', usageUnit: 'ml', purchaseUnit: 'lít', conversionRate: 1000, currentStock: 7500, minStock: 1500, unitCost: 26, yieldPercent: 100, costingRule: 'bom_exact' },
          { id: 'mt_pearl', sku: 'TS-TC', barcode: '200004000059', name: 'Trân châu đen nấu mật ong', category: 'ready_made', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 4800, minStock: 1500, unitCost: 55, yieldPercent: 95, expiryDate: isoDaysFromNow(1), costingRule: 'bom_exact' },
          { id: 'mt_pudding', sku: 'TS-PD', barcode: '200004000066', name: 'Pudding trứng / Thạch phô mai', category: 'ready_made', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 2600, minStock: 1000, unitCost: 75, yieldPercent: 96, expiryDate: isoDaysFromNow(3), costingRule: 'bom_exact' },
          { id: 'mt_peach', sku: 'TS-DAO', barcode: '8936019800073', name: 'Đào ngâm miếng + syrup đào', category: 'dry', usageUnit: 'g', purchaseUnit: 'hộp', conversionRate: 820, currentStock: 4100, minStock: 1200, unitCost: 62, yieldPercent: 98, expiryDate: isoDaysFromNow(45), costingRule: 'bom_exact' },
          { id: 'mt_matcha', sku: 'TS-MC', barcode: '4901234500080', name: 'Bột Matcha Nhật Bản', category: 'dry', usageUnit: 'g', purchaseUnit: 'hộp', conversionRate: 500, currentStock: 900, minStock: 300, unitCost: 420, yieldPercent: 100, expiryDate: isoDaysFromNow(120), costingRule: 'bom_exact' },
          { id: 'mt_cream', sku: 'TS-KEM', barcode: '200004000097', name: 'Kem cheese macchiato', category: 'fresh', usageUnit: 'ml', purchaseUnit: 'lít', conversionRate: 1000, currentStock: 2200, minStock: 800, unitCost: 88, yieldPercent: 95, expiryDate: isoDaysFromNow(2), costingRule: 'bom_exact' },
          { id: 'mt_cup', sku: 'TS-LY', barcode: '200004000103', name: 'Ly PP + màng ép + ống hút + túi', category: 'packaging', usageUnit: 'cái', purchaseUnit: 'thùng', conversionRate: 500, currentStock: 420, minStock: 150, unitCost: 1600, yieldPercent: 100, costingRule: 'unit_direct' },
        ],
        menuItems: [
          {
            id: 'mt_trad', name: 'Trà Sữa Truyền Thống', category: 'Trà sữa', price: 32000, imageEmoji: '🧋', description: 'Đậm vị trà Ô Long, béo nhẹ sữa đặc', active: true, allowSugarIce: true,
            recipe: [{ ingredientId: 'mt_tea', qty: 180 }, { ingredientId: 'mt_creamer', qty: 35 }, { ingredientId: 'mt_sugar', qty: 30 }],
            takeawayPackaging: [{ ingredientId: 'mt_cup', qty: 1, scaleWithSize: false }],
            sizes: [{ id: 'M', label: 'Size M', priceDelta: 0, recipeMultiplier: 1 }, { id: 'L', label: 'Size L', priceDelta: 8000, recipeMultiplier: 1.35 }],
            toppings: [
              { id: 'tp_pearl', name: 'Trân châu đen', price: 8000, ingredientId: 'mt_pearl', qty: 50 },
              { id: 'tp_pudding', name: 'Pudding trứng', price: 10000, ingredientId: 'mt_pudding', qty: 50 },
              { id: 'tp_cream', name: 'Kem cheese', price: 12000, ingredientId: 'mt_cream', qty: 60 },
            ],
          },
          {
            id: 'mt_brown', name: 'Sữa Tươi Trân Châu Đường Đen', category: 'Trà sữa', price: 39000, imageEmoji: '🥛', description: 'Sữa thanh trùng Dalat + trân châu ấm', active: true, allowSugarIce: true,
            recipe: [{ ingredientId: 'mt_milk', qty: 200 }, { ingredientId: 'mt_pearl', qty: 60 }, { ingredientId: 'mt_sugar', qty: 35 }],
            takeawayPackaging: [{ ingredientId: 'mt_cup', qty: 1, scaleWithSize: false }],
            sizes: [{ id: 'M', label: 'Size M', priceDelta: 0, recipeMultiplier: 1 }, { id: 'L', label: 'Size L', priceDelta: 9000, recipeMultiplier: 1.35 }],
            toppings: [
              { id: 'tp_pearl', name: 'Thêm trân châu', price: 8000, ingredientId: 'mt_pearl', qty: 50 },
              { id: 'tp_cream', name: 'Kem cheese', price: 12000, ingredientId: 'mt_cream', qty: 60 },
            ],
          },
          {
            id: 'mt_peach', name: 'Trà Đào Cam Sả', category: 'Trà trái cây', price: 35000, imageEmoji: '🍑', description: 'Thanh mát giải nhiệt, có 3 miếng đào giòn', active: true, allowSugarIce: true,
            recipe: [{ ingredientId: 'mt_tea', qty: 200 }, { ingredientId: 'mt_peach', qty: 80 }, { ingredientId: 'mt_sugar', qty: 25 }],
            takeawayPackaging: [{ ingredientId: 'mt_cup', qty: 1, scaleWithSize: false }],
            sizes: [{ id: 'M', label: 'Size M', priceDelta: 0, recipeMultiplier: 1 }, { id: 'L', label: 'Size L', priceDelta: 8000, recipeMultiplier: 1.35 }],
            toppings: [{ id: 'tp_pudding', name: 'Thạch phô mai', price: 10000, ingredientId: 'mt_pudding', qty: 50 }],
          },
          {
            id: 'mt_matcha', name: 'Matcha Latte Kem Cheese', category: 'Đặc biệt', price: 45000, imageEmoji: '🍵', description: 'Matcha Nhật hòa quyện sữa tươi & kem béo', active: true, allowSugarIce: true,
            recipe: [{ ingredientId: 'mt_matcha', qty: 8 }, { ingredientId: 'mt_milk', qty: 180 }, { ingredientId: 'mt_cream', qty: 55 }, { ingredientId: 'mt_sugar', qty: 25 }],
            takeawayPackaging: [{ ingredientId: 'mt_cup', qty: 1, scaleWithSize: false }],
            sizes: [{ id: 'M', label: 'Size M', priceDelta: 0, recipeMultiplier: 1 }, { id: 'L', label: 'Size L', priceDelta: 10000, recipeMultiplier: 1.35 }],
            toppings: [{ id: 'tp_pearl', name: 'Trân châu đen', price: 8000, ingredientId: 'mt_pearl', qty: 50 }],
          },
          {
            id: 'mt_oolong', name: 'Ô Long Macchiato', category: 'Đặc biệt', price: 38000, imageEmoji: '🧊', description: 'Trà Ô Long rang thơm kèm lớp kem mặn', active: true, allowSugarIce: true,
            recipe: [{ ingredientId: 'mt_tea', qty: 220 }, { ingredientId: 'mt_cream', qty: 60 }, { ingredientId: 'mt_sugar', qty: 25 }],
            takeawayPackaging: [{ ingredientId: 'mt_cup', qty: 1, scaleWithSize: false }],
            sizes: [{ id: 'M', label: 'Size M', priceDelta: 0, recipeMultiplier: 1 }, { id: 'L', label: 'Size L', priceDelta: 8000, recipeMultiplier: 1.35 }],
            toppings: [{ id: 'tp_pearl', name: 'Trân châu đen', price: 8000, ingredientId: 'mt_pearl', qty: 50 }],
          },
          {
            id: 'mt_combo', name: 'Combo 2 Ly Trà Sữa + Topping', category: 'Combo', price: 69000, imageEmoji: '🎁', description: '2 Trà sữa truyền thống kèm trân châu đen', active: true,
            recipe: [{ ingredientId: 'mt_tea', qty: 360 }, { ingredientId: 'mt_creamer', qty: 70 }, { ingredientId: 'mt_sugar', qty: 60 }, { ingredientId: 'mt_pearl', qty: 100 }],
            takeawayPackaging: [{ ingredientId: 'mt_cup', qty: 2, scaleWithSize: false }],
          },
        ],
        sampleOrders: [
          { channelId: 'takeaway', minutesAgo: 165, pax: 1, paymentMethod: 'cash', lines: [{ menuItemId: 'mt_trad', qty: 2, sizeId: 'L', toppingIds: ['tp_pearl'] }] },
          { channelId: 'grab', minutesAgo: 120, pax: 1, paymentMethod: 'vietqr', lines: [{ menuItemId: 'mt_brown', qty: 2, sizeId: 'M' }, { menuItemId: 'mt_peach', qty: 1, sizeId: 'L' }] },
          { channelId: 'dine_in', minutesAgo: 88, pax: 2, paymentMethod: 'vietqr', lines: [{ menuItemId: 'mt_matcha', qty: 2, sizeId: 'L' }] },
          { channelId: 'shopee', minutesAgo: 55, pax: 1, paymentMethod: 'card_ewallet', lines: [{ menuItemId: 'mt_combo', qty: 2 }, { menuItemId: 'mt_oolong', qty: 1, sizeId: 'M' }] },
          { channelId: 'takeaway', minutesAgo: 25, pax: 1, paymentMethod: 'cash', lines: [{ menuItemId: 'mt_peach', qty: 2, sizeId: 'M' }, { menuItemId: 'mt_trad', qty: 1, sizeId: 'M', toppingIds: ['tp_pudding'] }] },
        ],
      };

    case 'coffee':
      return {
        ingredients: [
          { id: 'cf_bean', sku: 'CF-HAT', barcode: '8935024100018', name: 'Hạt Robusta + Arabica rang mộc', category: 'dry', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 6200, minStock: 1500, unitCost: 260, yieldPercent: 94, expiryDate: isoDaysFromNow(60), costingRule: 'bom_exact' },
          { id: 'cf_milk', sku: 'CF-SUA', barcode: '8935217400028', name: 'Sữa tươi không đường Barista', category: 'beverage', usageUnit: 'ml', purchaseUnit: 'lít', conversionRate: 1000, currentStock: 2800, minStock: 3500, unitCost: 39, yieldPercent: 100, expiryDate: isoDaysFromNow(2), costingRule: 'bom_exact' },
          { id: 'cf_cond', sku: 'CF-SD', barcode: '8934673100035', name: 'Sữa đặc Ngôi Sao Phương Nam', category: 'condiment', usageUnit: 'ml', purchaseUnit: 'hộp', conversionRate: 380, currentStock: 4200, minStock: 1000, unitCost: 58, yieldPercent: 100, expiryDate: isoDaysFromNow(90), costingRule: 'bom_exact' },
          { id: 'cf_cream', sku: 'CF-KEM', barcode: '200005000049', name: 'Kem muối / Whipping cream', category: 'fresh', usageUnit: 'ml', purchaseUnit: 'lít', conversionRate: 1000, currentStock: 1800, minStock: 600, unitCost: 92, yieldPercent: 96, expiryDate: isoDaysFromNow(3), costingRule: 'bom_exact' },
          { id: 'cf_orange', sku: 'CF-CAM', barcode: '200005000056', name: 'Cam vàng tươi ép', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 5500, minStock: 1500, unitCost: 48, yieldPercent: 60, expiryDate: isoDaysFromNow(5), costingRule: 'bom_exact' },
          { id: 'cf_croissant', sku: 'CF-BANH', barcode: '200005000063', name: 'Bánh sừng bò Croissant bơ', category: 'ready_made', usageUnit: 'cái', purchaseUnit: 'hộp', conversionRate: 10, currentStock: 14, minStock: 6, unitCost: 13000, yieldPercent: 100, expiryDate: isoDaysFromNow(1), costingRule: 'unit_direct' },
          { id: 'cf_cup', sku: 'CF-LY', barcode: '200005000070', name: 'Ly giấy kraft + nắp nóng/lạnh + túi', category: 'packaging', usageUnit: 'cái', purchaseUnit: 'thùng', conversionRate: 500, currentStock: 380, minStock: 120, unitCost: 1800, yieldPercent: 100, costingRule: 'unit_direct' },
        ],
        menuItems: [
          { id: 'cm_den', name: 'Cà Phê Đen Đá / Nóng', category: 'Cà phê máy', price: 25000, imageEmoji: '☕', description: 'Single shot 18g rang mộc (tính 6% hao cối xay)', active: true, allowSugarIce: true, recipe: [{ ingredientId: 'cf_bean', qty: 18 }], takeawayPackaging: [{ ingredientId: 'cf_cup', qty: 1, scaleWithSize: false }] },
          { id: 'cm_sua', name: 'Cà Phê Sữa Đá Sài Gòn', category: 'Cà phê máy', price: 29000, imageEmoji: '🥤', description: 'Đậm đà cà phê & sữa đặc béo ngậy', active: true, allowSugarIce: true, recipe: [{ ingredientId: 'cf_bean', qty: 18 }, { ingredientId: 'cf_cond', qty: 35 }], takeawayPackaging: [{ ingredientId: 'cf_cup', qty: 1, scaleWithSize: false }] },
          { id: 'cm_muoi', name: 'Cà Phê Kem Muối', category: 'Signature', price: 39000, imageEmoji: '🧂', description: 'Best-seller lớp kem mặn béo mịn', active: true, allowSugarIce: true, recipe: [{ ingredientId: 'cf_bean', qty: 18 }, { ingredientId: 'cf_cond', qty: 25 }, { ingredientId: 'cf_cream', qty: 45 }], takeawayPackaging: [{ ingredientId: 'cf_cup', qty: 1, scaleWithSize: false }] },
          { id: 'cm_latte', name: 'Latte Nóng / Đá', category: 'Cà phê máy', price: 45000, imageEmoji: '🥛', description: 'Espresso thơm lừng + sữa tươi Barista', active: true, recipe: [{ ingredientId: 'cf_bean', qty: 18 }, { ingredientId: 'cf_milk', qty: 180 }], takeawayPackaging: [{ ingredientId: 'cf_cup', qty: 1, scaleWithSize: false }], sizes: [{ id: 'M', label: 'Size M', priceDelta: 0, recipeMultiplier: 1 }, { id: 'L', label: 'Size L', priceDelta: 10000, recipeMultiplier: 1.3 }] },
          { id: 'cm_orange', name: 'Cold Brew Cam Sả', category: 'Trà & Cold Brew', price: 49000, imageEmoji: '🍊', description: 'Cam ép tươi (Yield 60%)', active: true, recipe: [{ ingredientId: 'cf_bean', qty: 20 }, { ingredientId: 'cf_orange', qty: 150 }], takeawayPackaging: [{ ingredientId: 'cf_cup', qty: 1, scaleWithSize: false }] },
          { id: 'cm_croissant', name: 'Bánh Croissant Bơ Pháp', category: 'Bánh ngọt', price: 32000, imageEmoji: '🥐', description: 'Trừ trực tiếp 1 bánh/phần — FIFO hạn ngắn', active: true, recipe: [{ ingredientId: 'cf_croissant', qty: 1 }], takeawayPackaging: [{ ingredientId: 'cf_cup', qty: 1, scaleWithSize: false }] },
        ],
        sampleOrders: [
          { channelId: 'takeaway', minutesAgo: 170, pax: 1, paymentMethod: 'vietqr', lines: [{ menuItemId: 'cm_sua', qty: 3 }, { menuItemId: 'cm_den', qty: 1 }] },
          { channelId: 'dine_in', minutesAgo: 115, pax: 2, tableName: 'Bàn 02', paymentMethod: 'card_ewallet', lines: [{ menuItemId: 'cm_latte', qty: 2, sizeId: 'L' }, { menuItemId: 'cm_croissant', qty: 2 }] },
          { channelId: 'dine_in', minutesAgo: 60, pax: 2, tableName: 'Bàn 04', paymentMethod: 'vietqr', lines: [{ menuItemId: 'cm_muoi', qty: 2 }, { menuItemId: 'cm_orange', qty: 1 }] },
          { channelId: 'grab', minutesAgo: 30, pax: 1, paymentMethod: 'vietqr', lines: [{ menuItemId: 'cm_muoi', qty: 2 }, { menuItemId: 'cm_croissant', qty: 1 }] },
        ],
        activeTableSeeds: [
          { tableId: 't1', pax: 2, minutesAgo: 48, lines: [{ menuItemId: 'cm_latte', qty: 1 }, { menuItemId: 'cm_muoi', qty: 1 }] },
        ],
      };

    case 'snacks':
      return {
        ingredients: [
          { id: 'sn_ball', sku: 'AV-CV', barcode: '200006000014', name: 'Cá viên / bò viên / tôm viên', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 6400, minStock: 2000, unitCost: 95, yieldPercent: 98, expiryDate: isoDaysFromNow(14), costingRule: 'bom_exact' },
          { id: 'sn_cheese', sku: 'AV-PM', barcode: '200006000021', name: 'Phô mai que / xúc xích Đức', category: 'fresh', usageUnit: 'cái', purchaseUnit: 'bịch', conversionRate: 20, currentStock: 35, minStock: 40, unitCost: 3500, yieldPercent: 100, expiryDate: isoDaysFromNow(10), costingRule: 'unit_direct' },
          { id: 'sn_ricep', sku: 'AV-BTT', barcode: '200006000038', name: 'Bánh tráng Tây Ninh phơi sương', category: 'dry', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 3200, minStock: 1000, unitCost: 65, yieldPercent: 96, expiryDate: isoDaysFromNow(25), costingRule: 'bom_exact' },
          { id: 'sn_chicken', sku: 'AV-GA', barcode: '200006000045', name: 'Khô gà lá chanh / chân gà', category: 'ready_made', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 2800, minStock: 800, unitCost: 175, yieldPercent: 100, expiryDate: isoDaysFromNow(30), costingRule: 'bom_exact' },
          { id: 'sn_potato', sku: 'AV-KT', barcode: '200006000052', name: 'Khoai tây cắt sợi đông lạnh', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 7500, minStock: 2000, unitCost: 52, yieldPercent: 95, expiryDate: isoDaysFromNow(30), costingRule: 'bom_exact' },
          { id: 'sn_box', sku: 'AV-HOP', barcode: '200006000069', name: 'Hộp giấy Kraft + xiên tre + túi', category: 'packaging', usageUnit: 'cái', purchaseUnit: 'bịch', conversionRate: 100, currentStock: 240, minStock: 80, unitCost: 1200, yieldPercent: 100, costingRule: 'unit_direct' },
          { id: 'sn_tea', sku: 'AV-TRAT', barcode: '200006000076', name: 'Cốt trà tắc xí muội', category: 'beverage', usageUnit: 'ml', purchaseUnit: 'lít', conversionRate: 1000, currentStock: 8500, minStock: 2000, unitCost: 16, yieldPercent: 100, expiryDate: isoDaysFromNow(3), costingRule: 'allocated_overhead' },
        ],
        menuItems: [
          { id: 'sm_skewer', name: 'Cá viên chiên thập cẩm (Nhỏ)', category: 'Đồ chiên', price: 30000, imageEmoji: '🍢', description: 'Tự động cộng 5% chi phí dầu chiên & tương ớt', active: true, overheadCostPercent: 5, recipe: [{ ingredientId: 'sn_ball', qty: 120 }], takeawayPackaging: [{ ingredientId: 'sn_box', qty: 1 }] },
          { id: 'sm_cheese', name: 'Phô mai que giòn tan (5 cây)', category: 'Đồ chiên', price: 35000, imageEmoji: '🧀', description: 'Tự cộng 4% dầu chiên & tương cà', active: true, overheadCostPercent: 4, recipe: [{ ingredientId: 'sn_cheese', qty: 5 }], takeawayPackaging: [{ ingredientId: 'sn_box', qty: 1 }] },
          { id: 'sm_btt', name: 'Bánh tráng trộn đặc biệt', category: 'Bánh tráng', price: 28000, imageEmoji: '🥗', description: 'Phủ đầy khô gà, muối tôm, bơ trứng (+5% gia vị)', active: true, overheadCostPercent: 5, recipe: [{ ingredientId: 'sn_ricep', qty: 70 }, { ingredientId: 'sn_chicken', qty: 25 }], takeawayPackaging: [{ ingredientId: 'sn_box', qty: 1 }] },
          { id: 'sm_fries', name: 'Khoai tây lắc phô mai', category: 'Đồ chiên', price: 25000, imageEmoji: '🍟', description: 'Tự cộng 6% dầu chiên & bột phô mai', active: true, overheadCostPercent: 6, recipe: [{ ingredientId: 'sn_potato', qty: 150 }], takeawayPackaging: [{ ingredientId: 'sn_box', qty: 1 }] },
          { id: 'sm_combo', name: 'Mẹt Ăn Vặt Đầy Đủ (2–3 người)', category: 'Combo', price: 89000, imageEmoji: '🎉', description: 'Cá viên + phô mai que + khoai lắc + 2 trà tắc', active: true, overheadCostPercent: 4, recipe: [{ ingredientId: 'sn_ball', qty: 160 }, { ingredientId: 'sn_cheese', qty: 4 }, { ingredientId: 'sn_potato', qty: 150 }, { ingredientId: 'sn_tea', qty: 500 }], takeawayPackaging: [{ ingredientId: 'sn_box', qty: 2 }] },
          { id: 'sm_tea', name: 'Trà tắc khổng lồ', category: 'Đồ uống', price: 15000, imageEmoji: '🍋', description: 'Ly 700ml mát lạnh', active: true, recipe: [{ ingredientId: 'sn_tea', qty: 250 }], takeawayPackaging: [{ ingredientId: 'sn_box', qty: 1 }] },
        ],
        sampleOrders: [
          { channelId: 'dine_in', minutesAgo: 130, pax: 2, paymentMethod: 'cash', lines: [{ menuItemId: 'sm_combo', qty: 1 }] },
          { channelId: 'takeaway', minutesAgo: 85, pax: 1, paymentMethod: 'vietqr', lines: [{ menuItemId: 'sm_btt', qty: 2 }, { menuItemId: 'sm_tea', qty: 2 }] },
          { channelId: 'grab', minutesAgo: 45, pax: 1, paymentMethod: 'vietqr', lines: [{ menuItemId: 'sm_skewer', qty: 2 }, { menuItemId: 'sm_cheese', qty: 1 }, { menuItemId: 'sm_fries', qty: 1 }] },
          { channelId: 'takeaway', minutesAgo: 15, pax: 1, paymentMethod: 'cash', lines: [{ menuItemId: 'sm_fries', qty: 2 }, { menuItemId: 'sm_skewer', qty: 1 }] },
        ],
      };

    case 'take_away':
      return {
        ingredients: [
          { id: 'ta_bread', sku: 'TA-BM', barcode: '200007000011', name: 'Bánh mì ổ giòn nóng', category: 'ready_made', usageUnit: 'cái', purchaseUnit: 'bịch', conversionRate: 20, currentStock: 85, minStock: 30, unitCost: 3000, yieldPercent: 100, expiryDate: isoDaysFromNow(1), costingRule: 'unit_direct' },
          { id: 'ta_pork', sku: 'TA-THIT', barcode: '200007000028', name: 'Thịt xá xíu / heo quay', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 4200, minStock: 1500, unitCost: 155, yieldPercent: 92, expiryDate: isoDaysFromNow(2), costingRule: 'bom_exact' },
          { id: 'ta_pate', sku: 'TA-PATE', barcode: '200007000035', name: 'Pate gan + bơ trứng nhà làm', category: 'condiment', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 1600, minStock: 800, unitCost: 110, yieldPercent: 95, expiryDate: isoDaysFromNow(3), costingRule: 'bom_exact' },
          { id: 'ta_sticky', sku: 'TA-XOI', barcode: '200007000042', name: 'Xôi nếp dẻo nấu sẵn', category: 'ready_made', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 6000, minStock: 2000, unitCost: 42, yieldPercent: 98, expiryDate: isoDaysFromNow(1), costingRule: 'bom_exact' },
          { id: 'ta_coffee', sku: 'TA-CF', barcode: '200007000059', name: 'Cốt cà phê phin đậm đặc', category: 'beverage', usageUnit: 'ml', purchaseUnit: 'lít', conversionRate: 1000, currentStock: 4500, minStock: 1200, unitCost: 65, yieldPercent: 100, expiryDate: isoDaysFromNow(2), costingRule: 'bom_exact' },
          { id: 'ta_cond', sku: 'TA-SD', barcode: '8934673100035', name: 'Sữa đặc có đường', category: 'condiment', usageUnit: 'ml', purchaseUnit: 'hộp', conversionRate: 380, currentStock: 3400, minStock: 900, unitCost: 58, yieldPercent: 100, costingRule: 'bom_exact' },
          { id: 'ta_bag', sku: 'TA-TUI', barcode: '200007000066', name: 'Túi giấy Kraft + khăn ướt + ống hút', category: 'packaging', usageUnit: 'cái', purchaseUnit: 'bịch', conversionRate: 100, currentStock: 90, minStock: 120, unitCost: 1400, yieldPercent: 100, costingRule: 'unit_direct' },
          { id: 'ta_cup', sku: 'TA-LY', barcode: '200007000073', name: 'Ly mang đi + nắp bật', category: 'packaging', usageUnit: 'cái', purchaseUnit: 'bịch', conversionRate: 100, currentStock: 260, minStock: 80, unitCost: 1300, yieldPercent: 100, costingRule: 'unit_direct' },
        ],
        menuItems: [
          { id: 'tam_bm', name: 'Bánh mì thịt xá xíu đặc biệt', category: 'Bánh mì', price: 28000, imageEmoji: '🥖', description: 'Tự động trừ túi giấy kraft 100% đơn', active: true, recipe: [{ ingredientId: 'ta_bread', qty: 1 }, { ingredientId: 'ta_pork', qty: 65 }, { ingredientId: 'ta_pate', qty: 20 }], takeawayPackaging: [{ ingredientId: 'ta_bag', qty: 1 }] },
          { id: 'tam_xoi', name: 'Xôi mặn xá xíu pate', category: 'Xôi sáng', price: 30000, imageEmoji: '🍙', description: 'Đầy đặn nhanh gọn mang đi làm', active: true, recipe: [{ ingredientId: 'ta_sticky', qty: 200 }, { ingredientId: 'ta_pork', qty: 55 }, { ingredientId: 'ta_pate', qty: 15 }], takeawayPackaging: [{ ingredientId: 'ta_bag', qty: 1 }] },
          { id: 'tam_cf', name: 'Cà phê sữa mang đi', category: 'Đồ uống', price: 22000, imageEmoji: '☕', description: 'Cốt phin đậm, pha 10 giây giao ngay', active: true, recipe: [{ ingredientId: 'ta_coffee', qty: 60 }, { ingredientId: 'ta_cond', qty: 35 }], takeawayPackaging: [{ ingredientId: 'ta_cup', qty: 1 }, { ingredientId: 'ta_bag', qty: 1 }] },
          { id: 'tam_combo', name: 'Combo Bữa Sáng (Bánh mì + CF Sữa)', category: 'Combo', price: 45000, imageEmoji: '⚡', description: 'Tiết kiệm 5.000đ cho dân văn phòng', active: true, recipe: [{ ingredientId: 'ta_bread', qty: 1 }, { ingredientId: 'ta_pork', qty: 65 }, { ingredientId: 'ta_pate', qty: 20 }, { ingredientId: 'ta_coffee', qty: 60 }, { ingredientId: 'ta_cond', qty: 35 }], takeawayPackaging: [{ ingredientId: 'ta_bag', qty: 1 }, { ingredientId: 'ta_cup', qty: 1 }] },
        ],
        sampleOrders: [
          { channelId: 'takeaway', minutesAgo: 150, pax: 1, paymentMethod: 'cash', lines: [{ menuItemId: 'tam_combo', qty: 2 }] },
          { channelId: 'takeaway', minutesAgo: 100, pax: 1, paymentMethod: 'vietqr', lines: [{ menuItemId: 'tam_bm', qty: 3 }, { menuItemId: 'tam_cf', qty: 2 }] },
          { channelId: 'grab', minutesAgo: 65, pax: 1, paymentMethod: 'vietqr', lines: [{ menuItemId: 'tam_xoi', qty: 2 }, { menuItemId: 'tam_cf', qty: 2 }] },
          { channelId: 'takeaway', minutesAgo: 20, pax: 1, paymentMethod: 'vietqr', lines: [{ menuItemId: 'tam_combo', qty: 3 }] },
        ],
      };

    case 'rice_noodle':
      return {
        ingredients: [
          { id: 'rn_broth', sku: 'BP-ND', barcode: '200008000018', name: 'Nước dùng phở ninh xương (mẻ 100 tô)', category: 'ready_made', usageUnit: 'ml', purchaseUnit: 'lít', conversionRate: 1000, currentStock: 28000, minStock: 8000, unitCost: 24, yieldPercent: 100, expiryDate: isoDaysFromNow(1), costingRule: 'bom_exact' },
          { id: 'rn_noodle', sku: 'BP-BPH', barcode: '200008000025', name: 'Bánh phở tươi / bún', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 9000, minStock: 3000, unitCost: 24, yieldPercent: 98, expiryDate: isoDaysFromNow(1), costingRule: 'bom_exact' },
          { id: 'rn_beef', sku: 'BP-BO', barcode: '200008000032', name: 'Thịt bò tái / nạm gầu', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 3200, minStock: 3500, unitCost: 240, yieldPercent: 88, expiryDate: isoDaysFromNow(2), costingRule: 'bom_exact' },
          { id: 'rn_rice', sku: 'BP-COM', barcode: '8936005000049', name: 'Gạo tấm / cơm dẻo nấu sẵn', category: 'dry', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 15000, minStock: 5000, unitCost: 22, yieldPercent: 100, costingRule: 'bom_exact' },
          { id: 'rn_chop', sku: 'BP-SUON', barcode: '200008000056', name: 'Sườn cốt lết heo ướp nướng', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 5800, minStock: 2000, unitCost: 135, yieldPercent: 90, expiryDate: isoDaysFromNow(2), costingRule: 'bom_exact' },
          { id: 'rn_egg', sku: 'BP-TRUNG', barcode: '200008000063', name: 'Trứng gà ốp la', category: 'fresh', usageUnit: 'cái', purchaseUnit: 'hộp', conversionRate: 30, currentStock: 75, minStock: 20, unitCost: 3200, yieldPercent: 100, expiryDate: isoDaysFromNow(10), costingRule: 'unit_direct' },
          { id: 'rn_box', sku: 'BP-HOP', barcode: '200008000070', name: 'Tô giấy + túi đựng nước dùng', category: 'packaging', usageUnit: 'cái', purchaseUnit: 'bịch', conversionRate: 50, currentStock: 180, minStock: 50, unitCost: 3200, yieldPercent: 100, costingRule: 'unit_direct' },
        ],
        menuItems: [
          { id: 'rnm_tai', name: 'Phở Bò Tái (Tô thường)', category: 'Phở & Bún', price: 50000, imageEmoji: '🍜', description: 'Định mức chuẩn 65g bò tươi + 400ml nước dùng', active: true, recipe: [{ ingredientId: 'rn_broth', qty: 400 }, { ingredientId: 'rn_noodle', qty: 180 }, { ingredientId: 'rn_beef', qty: 65 }], takeawayPackaging: [{ ingredientId: 'rn_box', qty: 1 }] },
          { id: 'rnm_db', name: 'Phở Bò Đặc Biệt (Full topping)', category: 'Phở & Bún', price: 69000, imageEmoji: '🍲', description: '110g thịt bò tái nạm gầu + bánh phở', active: true, recipe: [{ ingredientId: 'rn_broth', qty: 450 }, { ingredientId: 'rn_noodle', qty: 200 }, { ingredientId: 'rn_beef', qty: 110 }], takeawayPackaging: [{ ingredientId: 'rn_box', qty: 1 }] },
          { id: 'rnm_com', name: 'Cơm Tấm Sườn Bì Trứng', category: 'Cơm trưa', price: 48000, imageEmoji: '🍛', description: 'Miếng sườn 120g + trứng ốp la + cơm', active: true, recipe: [{ ingredientId: 'rn_rice', qty: 250 }, { ingredientId: 'rn_chop', qty: 120 }, { ingredientId: 'rn_egg', qty: 1 }], takeawayPackaging: [{ ingredientId: 'rn_box', qty: 1 }] },
          { id: 'rnm_com_add', name: 'Thêm trứng ốp la', category: 'Món thêm', price: 8000, imageEmoji: '🍳', description: 'Ốp la lòng đào nóng hổi', active: true, recipe: [{ ingredientId: 'rn_egg', qty: 1 }], takeawayPackaging: [] },
          { id: 'rnm_beef_add', name: 'Chén thịt bò trần thêm', category: 'Món thêm', price: 28000, imageEmoji: '🥩', description: '50g bò tái trụng nước dùng', active: true, recipe: [{ ingredientId: 'rn_beef', qty: 50 }], takeawayPackaging: [] },
        ],
        sampleOrders: [
          { channelId: 'dine_in', minutesAgo: 140, pax: 2, tableName: 'Bàn 01', paymentMethod: 'cash', lines: [{ menuItemId: 'rnm_db', qty: 2 }, { menuItemId: 'rnm_beef_add', qty: 1 }] },
          { channelId: 'dine_in', minutesAgo: 95, pax: 3, tableName: 'Bàn 04', paymentMethod: 'vietqr', lines: [{ menuItemId: 'rnm_com', qty: 3 }, { menuItemId: 'rnm_com_add', qty: 1 }] },
          { channelId: 'grab', minutesAgo: 50, pax: 1, paymentMethod: 'vietqr', lines: [{ menuItemId: 'rnm_tai', qty: 2 }, { menuItemId: 'rnm_com', qty: 1 }] },
          { channelId: 'takeaway', minutesAgo: 20, pax: 1, paymentMethod: 'cash', lines: [{ menuItemId: 'rnm_db', qty: 1 }, { menuItemId: 'rnm_tai', qty: 1 }] },
        ],
      };

    case 'cloud_kitchen':
      return {
        ingredients: [
          { id: 'ck_rice', sku: 'CK-GAO', barcode: '8936005000049', name: 'Gạo thơm ST25 nấu chín', category: 'dry', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 18000, minStock: 5000, unitCost: 24, yieldPercent: 100, costingRule: 'bom_exact' },
          { id: 'ck_chick', sku: 'CK-GA', barcode: '200009000022', name: 'Đùi gà góc tư lọc xương', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 4500, minStock: 5000, unitCost: 112, yieldPercent: 90, expiryDate: isoDaysFromNow(3), costingRule: 'bom_exact' },
          { id: 'ck_beef', sku: 'CK-BO', barcode: '200009000039', name: 'Thịt bò thăn xào lúc lắc', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 5600, minStock: 2000, unitCost: 235, yieldPercent: 92, expiryDate: isoDaysFromNow(3), costingRule: 'bom_exact' },
          { id: 'ck_salmon', sku: 'CK-HOI', barcode: '200009000046', name: 'Phi lê cá hồi Nauy', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 2400, minStock: 1000, unitCost: 390, yieldPercent: 90, expiryDate: isoDaysFromNow(2), costingRule: 'bom_exact' },
          { id: 'ck_salad', sku: 'CK-RAU', barcode: '200009000053', name: 'Xà lách trộn sốt mè rang', category: 'fresh', usageUnit: 'g', purchaseUnit: 'kg', conversionRate: 1000, currentStock: 4800, minStock: 1500, unitCost: 58, yieldPercent: 85, expiryDate: isoDaysFromNow(2), costingRule: 'bom_exact' },
          { id: 'ck_sauce', sku: 'CK-SOT', barcode: '8936012340012', name: 'Sốt Teriyaki / Mắm tỏi', category: 'condiment', usageUnit: 'ml', purchaseUnit: 'lít', conversionRate: 1000, currentStock: 6000, minStock: 1500, unitCost: 55, yieldPercent: 100, costingRule: 'bom_exact' },
          { id: 'ck_pack', sku: 'CK-HOP', barcode: '200009000060', name: 'Bộ hộp bã mía + túi + niêm phong', category: 'packaging', usageUnit: 'cái', purchaseUnit: 'thùng', conversionRate: 200, currentStock: 280, minStock: 80, unitCost: 4200, yieldPercent: 100, costingRule: 'unit_direct' },
          { id: 'ck_tea', sku: 'CK-TRA', barcode: '8934588022227', name: 'Trà ô long đào đóng chai', category: 'beverage', usageUnit: 'lon', purchaseUnit: 'thùng', conversionRate: 24, currentStock: 48, minStock: 12, unitCost: 9000, yieldPercent: 100, expiryDate: isoDaysFromNow(30), costingRule: 'unit_direct' },
        ],
        menuItems: [
          { id: 'ckm_chicken', name: 'Cơm Gà Teriyaki (Giá App)', category: 'Cơm healthy', price: 69000, imageEmoji: '🍗', description: 'Đùi gà 140g + gạo ST25 + rau + hộp giữ nhiệt', active: true, recipe: [{ ingredientId: 'ck_rice', qty: 220 }, { ingredientId: 'ck_chick', qty: 140 }, { ingredientId: 'ck_sauce', qty: 35 }, { ingredientId: 'ck_salad', qty: 60 }], takeawayPackaging: [{ ingredientId: 'ck_pack', qty: 1 }] },
          { id: 'ckm_beef', name: 'Cơm Bò Lúc Lắc Tiêu Đen', category: 'Cơm healthy', price: 89000, imageEmoji: '🥩', description: 'Bò thăn 120g + sốt tiêu đen + salad', active: true, recipe: [{ ingredientId: 'ck_rice', qty: 220 }, { ingredientId: 'ck_beef', qty: 120 }, { ingredientId: 'ck_sauce', qty: 35 }, { ingredientId: 'ck_salad', qty: 60 }], takeawayPackaging: [{ ingredientId: 'ck_pack', qty: 1 }] },
          { id: 'ckm_salmon', name: 'Poke Bowl Cá Hồi Nauy', category: 'Healthy Bowl', price: 119000, imageEmoji: '🐟', description: 'Cá hồi tươi 100g + salad mè rang + cơm', active: true, recipe: [{ ingredientId: 'ck_rice', qty: 180 }, { ingredientId: 'ck_salmon', qty: 100 }, { ingredientId: 'ck_salad', qty: 100 }, { ingredientId: 'ck_sauce', qty: 30 }], takeawayPackaging: [{ ingredientId: 'ck_pack', qty: 1 }] },
          { id: 'ckm_combo', name: 'Combo Văn Phòng (Cơm Gà + Trà Đào)', category: 'Combo App', price: 95000, imageEmoji: '📦', description: 'Thiết kế tối ưu lãi ròng sau phí sàn 25%', active: true, recipe: [{ ingredientId: 'ck_rice', qty: 220 }, { ingredientId: 'ck_chick', qty: 140 }, { ingredientId: 'ck_sauce', qty: 35 }, { ingredientId: 'ck_salad', qty: 60 }, { ingredientId: 'ck_tea', qty: 1 }], takeawayPackaging: [{ ingredientId: 'ck_pack', qty: 1 }] },
          { id: 'ckm_tea', name: 'Trà Ô Long Đào ủ lạnh (Chai 350ml)', category: 'Đồ uống', price: 29000, imageEmoji: '🧋', description: 'Bán kèm đẩy giá trị đơn hàng', active: true, recipe: [{ ingredientId: 'ck_tea', qty: 1 }], takeawayPackaging: [] },
        ],
        sampleOrders: [
          { channelId: 'grab', minutesAgo: 155, pax: 1, paymentMethod: 'vietqr', lines: [{ menuItemId: 'ckm_combo', qty: 2 }, { menuItemId: 'ckm_beef', qty: 1 }] },
          { channelId: 'shopee', minutesAgo: 110, pax: 1, paymentMethod: 'card_ewallet', lines: [{ menuItemId: 'ckm_salmon', qty: 2 }] },
          { channelId: 'befood', minutesAgo: 72, pax: 1, paymentMethod: 'vietqr', lines: [{ menuItemId: 'ckm_chicken', qty: 3 }, { menuItemId: 'ckm_tea', qty: 2 }] },
          { channelId: 'self_delivery', minutesAgo: 40, pax: 1, paymentMethod: 'vietqr', lines: [{ menuItemId: 'ckm_beef', qty: 2 }, { menuItemId: 'ckm_combo', qty: 1 }] },
          { channelId: 'grab', minutesAgo: 18, pax: 1, paymentMethod: 'vietqr', lines: [{ menuItemId: 'ckm_chicken', qty: 2 }, { menuItemId: 'ckm_salmon', qty: 1 }] },
        ],
      };
  }
}

export function createSeedStoreState(modelId: BusinessModelId, blank = false): StoreState {
  const settings = defaultSettings(modelId);
  const channels = defaultChannels(modelId);
  const tables = makeTables(modelId);

  if (blank) {
    return {
      modelId,
      settings: { ...settings, storeName: `${settings.storeName} (Mới)` },
      ingredients: [],
      menuItems: [],
      tables,
      channels,
      orders: [],
      stockMovements: [],
      stocktakes: [],
      nextQueueNumber: 1,
      buffetCostingMode: modelId === 'buffet_skewer' ? 'tray_issue' : modelId === 'buffet' ? 'periodic_weigh' : undefined,
      buffetTiers:
        modelId === 'buffet'
          ? DEFAULT_BUFFET_TIERS
          : modelId === 'buffet_skewer'
          ? SKEWER_BUFFET_TIERS
          : undefined,
      buffetClosingCounts: modelId === 'buffet' ? {} : undefined,
      buffetUseQuickPoolB: false,
      buffetPoolBAllowancePerPax: 18000,
    };
  }

  const bp = getBlueprint(modelId);
  const ingredients = bp.ingredients.map((i) => ({ ...i }));
  const menuItems = bp.menuItems.map((m) => ({ ...m }));
  const ingMap = new Map(ingredients.map((i) => [i.id, i]));
  const menuMap = new Map(menuItems.map((m) => [m.id, m]));
  const channelMap = new Map(channels.map((c) => [c.id, c]));
  const tierMap = new Map((bp.buffetTiers ?? []).map((t) => [t.id, t]));

  const orders: Order[] = [];
  const stockMovements: StockMovement[] = [];
  let queue = 1;

  bp.sampleOrders.forEach((seed, idx) => {
    const channel = channelMap.get(seed.channelId) ?? channels[0];
    const cartItems: CartItem[] = [];

    for (const line of seed.lines) {
      const m = menuMap.get(line.menuItemId);
      if (!m) continue;
      const size = line.sizeId ? m.sizes?.find((s) => s.id === line.sizeId) : m.sizes?.[0];
      const toppings = (line.toppingIds ?? [])
        .map((tid) => m.toppings?.find((t) => t.id === tid))
        .filter((t): t is NonNullable<typeof t> => Boolean(t));
      const mult = size?.recipeMultiplier ?? 1;
      const unitPrice = m.price + (size?.priceDelta ?? 0) + toppings.reduce((s, t) => s + t.price, 0);
      const bd = calcItemCostBreakdown(m, ingMap, {
        orderType: channel.orderType,
        sizeMultiplier: mult,
        selectedToppings: toppings,
        effectivePrice: unitPrice,
      });

      // Trong Buffet tự chọn, giá vốn vé tạm tính theo ngân sách hạng vé (trẻ em 50%)
      let unitCogs = bd.totalCogs;
      if (isBuffetModel(modelId) && m.isBuffetPackage && m.buffetTierId) {
        const tier = tierMap.get(m.buffetTierId);
        if (tier) {
          unitCogs = Math.round(tier.targetCostPerAdult * (m.isChildTicket ? 0.5 : 1));
        }
      }

      cartItems.push({
        lineId: `seed_${idx}_${line.menuItemId}_${Math.random().toString(36).slice(2, 5)}`,
        menuItemId: m.id,
        name: m.name,
        quantity: line.qty,
        unitPrice,
        sizeId: size?.id,
        sizeLabel: size?.label,
        recipeMultiplier: mult,
        sugarLevel: m.allowSugarIce ? '70%' : undefined,
        iceLevel: m.allowSugarIce ? '100%' : undefined,
        selectedToppings: toppings,
        unitCogs,
        isBuffetPackage: m.isBuffetPackage,
        isBuffetIncluded: m.isBuffetIncluded,
        buffetTierId: m.buffetTierId,
        isChildTicket: m.isChildTicket,
      });
    }

    const fin = calcOrderFinancials(cartItems, seed.discountAmount ?? 0, channel, menuMap, ingMap);
    // Nếu là vé Buffet tự chọn (không có recipe cứng), lấy tổng giá vốn tạm tính theo hạng vé
    const totalCogs =
      isBuffetModel(modelId)
        ? cartItems.reduce((s, c) => s + c.unitCogs * c.quantity, 0)
        : fin.totalCogs;
    const grossProfit = fin.finalTotal - totalCogs;
    const netContribution = fin.finalTotal - fin.commissionAmount - totalCogs;

    const demoBranches = [
      { id: 'cn1', name: 'Chi nhánh 1 (Trung tâm)' },
      { id: 'cn2', name: 'Chi nhánh 2 (Thảo Điền)' },
    ];
    const demoStaff = ['Minh Anh', 'Hoàng Nam', 'Thu Hà'];
    const branchObj = demoBranches[idx % demoBranches.length];
    const staffName = demoStaff[idx % demoStaff.length];
    const seededPayment = idx % 3 === 2 ? 'card_ewallet' : seed.paymentMethod;
    // Giữ phần lớn đơn trong hôm nay, 1–2 đơn cuối ở hôm qua để tính % tăng/giảm trực quan
    const createdAt =
      idx >= bp.sampleOrders.length - 2 && bp.sampleOrders.length >= 4
        ? isoMinutesAgo(seed.minutesAgo + 24 * 60)
        : isoMinutesAgo(seed.minutesAgo);
    const orderCode = `HD${String(101 + idx)}`;
    const qNum = queue++;

    orders.unshift({
      id: `ord_seed_${idx}`,
      orderCode,
      queueNumber: qNum,
      createdAt,
      modelId,
      orderType: channel.orderType,
      channelId: channel.id,
      channelName: channel.name,
      branchId: branchObj.id,
      branchName: branchObj.name,
      staffName,
      tableName: seed.tableName,
      pax: seed.pax,
      items: cartItems,
      subtotal: fin.subtotal,
      discountAmount: fin.discountAmount,
      finalTotal: fin.finalTotal,
      commissionPercent: fin.commissionPercent,
      commissionAmount: fin.commissionAmount,
      totalCogs,
      grossProfit,
      netContribution,
      paymentMethod: seededPayment,
      cashReceived: seededPayment === 'cash' ? fin.finalTotal : undefined,
      changeAmount: seededPayment === 'cash' ? 0 : undefined,
      status: 'completed',
      deductions: fin.deductions,
    });

    for (const d of fin.deductions) {
      const ing = ingMap.get(d.ingredientId);
      if (!ing) continue;
      stockMovements.unshift({
        id: `mv_seed_${idx}_${d.ingredientId}`,
        createdAt,
        ingredientId: d.ingredientId,
        ingredientName: ing.name,
        type: 'sale_deduct',
        qtyChange: -d.rawQty,
        unitCost: d.unitCost,
        totalValue: -d.totalCost,
        referenceCode: orderCode,
        note: `Xuất bán theo đơn ${orderCode} (${channel.name})`,
      });
    }
  });

  if (bp.activeTableSeeds) {
    for (const tSeed of bp.activeTableSeeds) {
      const tbl = tables.find((t) => t.id === tSeed.tableId);
      if (!tbl) continue;
      tbl.status = 'occupied';
      tbl.pax = tSeed.pax;
      tbl.adultPax = tSeed.adultPax ?? tSeed.pax;
      tbl.childPax = tSeed.childPax ?? 0;
      tbl.buffetTier = tSeed.buffetTier;
      tbl.openedAt = isoMinutesAgo(tSeed.minutesAgo);
      tbl.channelId = 'dine_in';
      tbl.cart = tSeed.lines
        .map((l, i): CartItem | null => {
          const m = menuMap.get(l.menuItemId);
          if (!m) return null;
          const bd = calcItemCostBreakdown(m, ingMap, { orderType: 'dine_in', effectivePrice: m.price });
          let unitCogs = bd.totalCogs;
          if (isBuffetModel(modelId) && m.isBuffetPackage && m.buffetTierId) {
            const tier = tierMap.get(m.buffetTierId);
            if (tier) unitCogs = Math.round(tier.targetCostPerAdult * (m.isChildTicket ? 0.5 : 1));
          }
          return {
            lineId: `tcart_${tbl.id}_${i}`,
            menuItemId: m.id,
            name: m.name,
            quantity: l.qty,
            unitPrice: m.price,
            recipeMultiplier: 1,
            selectedToppings: [],
            unitCogs,
            isBuffetPackage: m.isBuffetPackage,
            isBuffetIncluded: m.isBuffetIncluded,
            buffetTierId: m.buffetTierId,
            isChildTicket: m.isChildTicket,
          };
        })
        .filter((x): x is CartItem => x !== null);
    }
  }

  // Nạp lịch sử quét xuất bịch nguyên từ tủ đông ra quầy cho mô hình Buffet Viên Chiên 69K–79K
  if (bp.trayOutSeeds) {
    for (const [i, tSeed] of bp.trayOutSeeds.entries()) {
      const ing = ingMap.get(tSeed.ingredientId);
      if (!ing) continue;
      const cost = Math.round(tSeed.qty * ing.unitCost);
      stockMovements.unshift({
        id: `mv_tray_seed_${i}`,
        createdAt: isoMinutesAgo(tSeed.minutesAgo),
        ingredientId: ing.id,
        ingredientName: ing.name,
        type: 'tray_out',
        qtyChange: -tSeed.qty,
        unitCost: ing.unitCost,
        totalValue: -cost,
        referenceCode: `XK${String(101 + i)}`,
        note: tSeed.note || `Xuất ${tSeed.qty} ${ing.usageUnit} ra quầy Buffet`,
      });
    }
  }

  return {
    modelId,
    settings: {
      ...settings,
      branches: settings.branches ?? DEFAULT_BRANCHES,
      staffList: settings.staffList ?? ['Minh Anh', 'Hoàng Nam', 'Thu Hà'],
      activeBranchId: settings.activeBranchId ?? 'cn1',
      activeStaffName: settings.activeStaffName ?? 'Minh Anh',
    },
    ingredients,
    menuItems,
    tables,
    channels,
    orders,
    stockMovements: stockMovements.slice(0, 60),
    stocktakes: [],
    nextQueueNumber: queue,
    buffetCostingMode: bp.buffetCostingMode ?? (modelId === 'buffet' ? 'periodic_weigh' : undefined),
    buffetTiers: bp.buffetTiers,
    buffetClosingCounts: bp.buffetClosingCounts,
    buffetUseQuickPoolB: false,
    buffetPoolBAllowancePerPax: 18000,
  };
}
