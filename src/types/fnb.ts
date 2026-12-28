// Định nghĩa kiểu dữ liệu cốt lõi cho hệ thống F&B App

export type BusinessModelId =
  | 'buffet'
  | 'hotpot_bbq'
  | 'milk_tea'
  | 'coffee'
  | 'snacks'
  | 'take_away'
  | 'rice_noodle'
  | 'cloud_kitchen';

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

export type AppTab = 'pos' | 'inventory' | 'menu' | 'analytics' | 'playbook';

export interface DeliveryChannel {
  id: string;
  name: string;
  orderType: OrderType;
  commissionPercent: number;
  color: string;
}

export interface Ingredient {
  id: string;
  sku: string;
  name: string;
  category: IngredientCategory;
  usageUnit: 'g' | 'ml' | 'cái' | 'lon' | 'gói' | 'phần';
  purchaseUnit: 'kg' | 'lít' | 'thùng' | 'hộp' | 'bịch' | 'cái' | 'lon' | 'gói';
  conversionRate: number; // VD: 1 kg = 1000 g -> conversionRate = 1000
  currentStock: number; // Tồn kho thô hiện tại tính theo usageUnit
  minStock: number; // Ngưỡng cảnh báo sắp hết tính theo usageUnit
  unitCost: number; // Giá vốn bình quân gia quyền (VNĐ / 1 usageUnit)
  yieldPercent: number; // Tỷ lệ thu hồi sau sơ chế (1-100%, VD bò 90%)
  expiryDate?: string; // Ngày hết hạn ISO (YYYY-MM-DD) để theo dõi FIFO
  costingRule: CostingRule;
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
  description: string;
  active: boolean;
  isBuffetPackage?: boolean;
  isBuffetIncluded?: boolean;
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
  cart: CartItem[];
  channelId?: string;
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
  note?: string;
  status: 'completed' | 'voided';
  deductions: IngredientDeduction[];
}

export type StockMovementType =
  | 'stock_in'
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

export interface StoreSettings {
  storeName: string;
  address: string;
  phone: string;
  bankBin: string;
  bankName: string;
  bankAccountNo: string;
  bankAccountName: string;
  dailyFixedCost: number; // Mặt bằng + nhân sự + điện nước / 30 ngày
  targetFoodCostPercent: number;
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
  nextQueueNumber: number;
}

export interface BusinessModelMeta {
  id: BusinessModelId;
  name: string;
  shortName: string;
  emoji: string;
  isTrendingSuggestion?: boolean;
  workflow: 'table_buffet' | 'table_service' | 'counter_custom' | 'table_and_counter' | 'quick_counter' | 'express_queue' | 'delivery_channels';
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
