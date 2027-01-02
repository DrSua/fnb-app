// Định nghĩa kiểu dữ liệu cốt lõi cho hệ thống FnB App

export type BusinessModelId =
  | 'buffet'
  | 'buffet_skewer'
  | 'set_combo'
  | 'hotpot_bbq'
  | 'milk_tea'
  | 'coffee'
  | 'snacks'
  | 'take_away'
  | 'rice_noodle'
  | 'cloud_kitchen';

// Phương pháp tính chi phí Buffet: xuất bịch nguyên từ tủ đông ra quầy (quán nhỏ) vs chốt cân cuối ca
export type BuffetCostingMode = 'tray_issue' | 'periodic_weigh';

// Mẫu đóng gói sẵn dịch vụ Combo Buffet để gắn vào bất kỳ mô hình nào
export type BuffetPresetId = 'skewer_69_79' | 'topping_snack_49_69' | 'hotpot_199_289' | 'custom';

export interface BuffetServiceConfig {
  enabled: boolean;
  name: string;
  costingMode: BuffetCostingMode;
  presetId?: BuffetPresetId;
}

export type CostingMethod = 'MAC' | 'FIFO' | 'PERIODIC_PAX' | 'BATCH_BOM';

export type OrderType = 'dine_in' | 'takeaway' | 'delivery';

export type IngredientCategory =
  | 'fresh'
  | 'beverage'
  | 'dry'
  | 'packaging'
  | 'condiment'
  | 'ready_made';

export type CostingRule =
  | 'bom_exact'
  | 'periodic_count'
  | 'unit_direct'
  | 'allocated_overhead';

export type PaymentMethod = 'cash' | 'vietqr' | 'card_ewallet';

export type AppTab = 'overview' | 'pos' | 'inventory' | 'menu' | 'analytics';

export type UserRole = 'admin' | 'manager' | 'staff';

export interface UserMembership {
  id: string;
  workspaceCode: string;
  userId?: string | null;
  email: string;
  fullName: string;
  role: UserRole;
  branchIds: string[]; // ['all'] hoặc danh sách ID chi nhánh được phép truy cập
  active: boolean;
  createdAt?: string;
}

// Hạng vé Buffet tự chọn (ăn không giới hạn theo từng mức giá vé)
export type BuffetTierId = 'standard' | 'premium' | 'vip';

// Rổ nguyên liệu theo hạng vé để phân bổ giá vốn thực tế chính xác
export type BuffetCostPool = 'pool_standard' | 'pool_premium' | 'pool_vip' | 'addon_direct';

export interface BuffetTierConfig {
  id: BuffetTierId;
  name: string;
  shortName: string;
  adultPrice: number;
  childPrice: number;
  targetCostPerAdult: number; // Ngân sách vốn tạm tính trong ca trước khi chốt cân
  color: string;
  highlights: string;
}

export interface DeliveryChannel {
  id: string;
  name: string;
  orderType: OrderType;
  commissionPercent: number;
  color: string;
}

export interface DeliveryPartnerConfig {
  enabled: boolean;
  storeUrl?: string;
  merchantCode?: string;
  commissionPercent: number;
  merchantVoucherPercent?: number;
}

export interface DeliveryPartnersSettings {
  shopeefood: DeliveryPartnerConfig;
  grabfood: DeliveryPartnerConfig;
}

export interface Ingredient {
  id: string;
  sku: string;
  barcode?: string; // Mã vạch EAN-13 / mã nội bộ dùng quét nhập kho
  name: string;
  category: IngredientCategory;
  usageUnit: 'g' | 'ml' | 'cái' | 'lon' | 'gói' | 'phần' | 'bịch' | 'chai';
  purchaseUnit: 'kg' | 'lít' | 'thùng' | 'hộp' | 'bịch' | 'cái' | 'lon' | 'gói' | 'chai';
  conversionRate: number; // VD: 1 kg = 1000 g -> conversionRate = 1000
  currentStock: number; // Tồn kho thô hiện tại tính theo usageUnit
  openingStock?: number; // Tồn đầu ca (phục vụ chốt cân thực tế Buffet: Đầu + Nhập - Cuối)
  minStock: number; // Ngưỡng cảnh báo sắp hết tính theo usageUnit
  unitCost: number; // Giá vốn bình quân gia quyền (VNĐ / 1 usageUnit)
  yieldPercent: number; // Tỷ lệ thu hồi sau sơ chế (1-100%, VD bò 90%)
  expiryDate?: string; // Ngày hết hạn ISO (YYYY-MM-DD) để theo dõi FIFO
  costingRule: CostingRule;
  buffetPool?: BuffetCostPool; // Gắn rổ chi phí cho mô hình Buffet tự chọn
}

export interface RecipeLine {
  ingredientId: string;
  qty: number; // Định lượng thành phẩm phục vụ khách (theo usageUnit)
  scaleWithSize?: boolean; // Mặc định true; đặt false cho ly, ống hút, túi
}

export interface SizeOption {
  id: string;
  label: string;
  priceDelta: number;
  recipeMultiplier: number;
}

export interface ToppingOption {
  id: string;
  name: string;
  price: number;
  ingredientId: string;
  qty: number;
}

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  imageEmoji: string;
  imageUrl?: string; // Ảnh món ăn/đồ uống tùy chỉnh (Data URL đã nén)
  description: string;
  active: boolean;
  isBuffetPackage?: boolean; // Đánh dấu là vé Buffet / suất ăn chính
  isBuffetIncluded?: boolean; // Món 0đ nằm trong vé Buffet tự chọn
  buffetTierId?: BuffetTierId; // Hạng vé của mặt hàng vé Buffet
  isChildTicket?: boolean; // Vé trẻ em (tính 0.5 khách quy đổi)
  buffetTierRequired?: BuffetTierId; // Yêu cầu hạng vé tối thiểu để gọi món 0đ
  overheadCostPercent?: number; // Phân bổ % dầu chiên/gia vị dùng chung (cho Ăn vặt)
  recipe: RecipeLine[];
  takeawayPackaging: RecipeLine[];
  sizes?: SizeOption[];
  allowSugarIce?: boolean;
  toppings?: ToppingOption[];
}

export interface CartItem {
  lineId: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number; // Đã bao gồm chênh lệch size + topping
  sizeId?: string;
  sizeLabel?: string;
  recipeMultiplier: number;
  sugarLevel?: string;
  iceLevel?: string;
  selectedToppings: ToppingOption[];
  note?: string;
  unitCogs: number;
  isBuffetPackage?: boolean;
  isBuffetIncluded?: boolean;
  buffetTierId?: BuffetTierId;
  isChildTicket?: boolean;
}

export interface TableEntity {
  id: string;
  name: string;
  zone: string;
  seats: number;
  status: 'available' | 'occupied';
  openedAt?: string;
  buffetMinutesLimit?: number;
  pax?: number;
  adultPax?: number;
  childPax?: number;
  buffetTier?: BuffetTierId;
  cart: CartItem[];
  channelId?: string;
}

export interface QrOrderRequest {
  id: string;
  createdAt: string;
  modelId: BusinessModelId;
  tableId: string;
  tableName: string;
  customerName?: string;
  items: CartItem[];
  requestUpgradeTier?: BuffetTierId;
  note?: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface IngredientDeduction {
  ingredientId: string;
  rawQty: number;
  unitCost: number;
  totalCost: number;
}

export interface Order {
  id: string;
  orderCode: string;
  queueNumber?: number;
  createdAt: string;
  modelId: BusinessModelId;
  orderType: OrderType;
  channelId: string;
  channelName: string;
  branchId?: string;
  branchName?: string;
  staffName?: string;
  tableId?: string;
  tableName?: string;
  pax: number;
  items: CartItem[];
  subtotal: number;
  discountAmount: number;
  finalTotal: number;
  commissionPercent: number;
  commissionAmount: number;
  totalCogs: number;
  grossProfit: number;
  netContribution: number;
  paymentMethod: PaymentMethod;
  cashReceived?: number;
  changeAmount?: number;
  externalOrderCode?: string; // Mã đơn sàn ShopeeFood / GrabFood để đối soát
  note?: string;
  status: 'completed' | 'voided';
  deductions: IngredientDeduction[];
}

export type StockMovementType =
  | 'stock_in'
  | 'tray_out'
  | 'sale_deduct'
  | 'stocktake_adjust'
  | 'spoilage'
  | 'void_return';

export interface StockMovement {
  id: string;
  createdAt: string;
  ingredientId: string;
  ingredientName: string;
  type: StockMovementType;
  qtyChange: number; // Dương là tăng kho, âm là xuất/hao hụt (usageUnit)
  unitCost: number;
  totalValue: number;
  referenceCode?: string;
  note?: string;
}

export interface StocktakeItemResult {
  ingredientId: string;
  ingredientName: string;
  usageUnit: string;
  theoreticalStock: number;
  actualStock: number;
  varianceQty: number; // actual - theoretical (âm = thiếu hụt)
  varianceValue: number;
  variancePercent: number;
  unitCost: number;
}

export interface StocktakeRecord {
  id: string;
  createdAt: string;
  note: string;
  items: StocktakeItemResult[];
  totalVarianceValue: number;
}

export interface BuffetTierProfitRow {
  tierId: BuffetTierId;
  tierName: string;
  adultPrice: number;
  adultPax: number;
  childPax: number;
  equivalentPax: number; // Người lớn + 0.5 * Trẻ em
  ticketRevenue: number;
  allocatedCost: number;
  costPerAdultPax: number;
  grossProfit: number;
  foodCostPercent: number;
  status: 'healthy' | 'warning' | 'danger';
}

export interface BuffetUpgradeDeltaRow {
  fromTierId: BuffetTierId;
  toTierId: BuffetTierId;
  fromTierName: string;
  toTierName: string;
  upgradePriceDelta: number; // VD: 79K - 69K = +10.000đ
  extraCostPerAdultPax: number; // Chi phí rổ nâng cấp chia bình quân / khách nâng vé
  extraProfitPerAdultPax: number; // Lãi hoặc lỗ thêm khi khách nâng vé
  isProfitable: boolean;
}

export interface BuffetShiftProfitResult {
  costingMode: BuffetCostingMode;
  trayOutPackCount: number; // Tổng số bịch/gói đã quét xuất từ tủ đông ra quầy hôm nay
  totalTicketRevenue: number;
  totalAddonRevenue: number;
  totalRevenue: number;
  poolStandardCost: number;
  poolPremiumCost: number;
  poolVipCost: number;
  addonDirectCost: number;
  unallocatedOverflowCost: number;
  quickVegAllowanceUsed: boolean;
  totalActualCogs: number;
  totalGrossProfit: number;
  netProfitAfterFixed: number;
  actualFoodCostPercent: number;
  totalPax: number;
  totalEquivalentPax: number;
  revenuePerPax: number;
  actualCostPerPax: number;
  grossProfitPerPax: number;
  tiers: BuffetTierProfitRow[];
  upgradeDeltas: BuffetUpgradeDeltaRow[];
}

export interface StoreSettings {
  storeName: string;
  storeLogoUrl?: string; // Ảnh logo quán tùy chỉnh (Data URL đã nén)
  address: string;
  phone: string;
  bankBin: string;
  bankName: string;
  bankAccountNo: string;
  bankAccountName: string;
  dailyFixedCost: number; // Mặt bằng + nhân sự + điện nước / 30 ngày
  targetFoodCostPercent: number;
  branches?: { id: string; name: string }[];
  staffList?: string[];
  activeBranchId?: string;
  activeStaffName?: string;
  deliveryPartners?: DeliveryPartnersSettings;
  showTableMap?: boolean; // Bật/tắt hiển thị sơ đồ bàn ở màn Bán Hàng
}

export type FinanceEntryType = 'income' | 'expense';

export type FinanceCategoryId =
  | 'sales_other'
  | 'ingredient'
  | 'salary'
  | 'rent'
  | 'utilities'
  | 'marketing_fee'
  | 'other_expense';

export interface FinanceEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: FinanceEntryType;
  category: FinanceCategoryId;
  title: string;
  amount: number;
  branchId?: string;
  note?: string;
  createdAt: string;
}

export interface StoreState {
  modelId: BusinessModelId;
  settings: StoreSettings;
  ingredients: Ingredient[];
  menuItems: MenuItem[];
  tables: TableEntity[];
  channels: DeliveryChannel[];
  orders: Order[];
  stockMovements: StockMovement[];
  stocktakes: StocktakeRecord[];
  financeEntries?: FinanceEntry[];
  nextQueueNumber: number;
  // Cấu hình & dữ liệu gói dịch vụ Combo Buffet (bật được ở MỌI mô hình kinh doanh)
  buffetService?: BuffetServiceConfig;
  buffetCostingMode?: BuffetCostingMode;
  buffetTiers?: BuffetTierConfig[];
  buffetClosingCounts?: Record<string, number>;
  buffetUseQuickPoolB?: boolean;
  buffetPoolBAllowancePerPax?: number;
}

export interface BusinessModelMeta {
  id: BusinessModelId;
  name: string;
  shortName: string;
  emoji: string;
  isTrendingSuggestion?: boolean;
  workflow:
    | 'table_buffet'
    | 'table_service'
    | 'counter_custom'
    | 'table_and_counter'
    | 'quick_counter'
    | 'express_queue'
    | 'delivery_channels';
  costingMethod: CostingMethod;
  costingBadge: string;
  costingSummary: string;
  benchmarkMin: number;
  benchmarkMax: number;
  targetFoodCost: number;
  tagline: string;
  keyLeakagePoints: string[];
  expertAdvice: string;
  recommendedFeatures: string[];
  accentColor: string;
}
