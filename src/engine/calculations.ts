import {
  BuffetCostingMode,
  BuffetShiftProfitResult,
  BuffetTierConfig,
  BuffetTierId,
  BuffetTierProfitRow,
  BuffetUpgradeDeltaRow,
  BusinessModelId,
  CartItem,
  DeliveryChannel,
  Ingredient,
  IngredientDeduction,
  MenuItem,
  Order,
  OrderType,
  StockMovement,
  StocktakeItemResult,
  StoreState,
  ToppingOption,
} from '../types/fnb';

/**
 * Giới hạn giá trị trong đoạn [min, max] để tránh chia cho 0 hoặc dữ liệu lỗi.
 */
function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

/**
 * Làm tròn lên bội số 1.000đ cho giá bán thực tế tại Việt Nam.
 */
export function ceilToNearest1000(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.ceil(amount / 1000) * 1000;
}

/**
 * Tính lượng nguyên liệu thô cần trừ trong kho khi biết định lượng thành phẩm phục vụ.
 * Ví dụ: Thịt bò có tỷ lệ thu hồi (Yield) = 90%, phục vụ khách 200g -> cần 222.22g thịt thô.
 */
export function calcRawQtyRequired(servedQty: number, yieldPercent: number): number {
  const safeYield = clamp((yieldPercent || 100) / 100, 0.05, 1);
  return Math.max(0, servedQty) / safeYield;
}

/**
 * Tính giá vốn thực tế trên 1 đơn vị thành phẩm sau khi tính hao hụt sơ chế (Yield).
 */
export function calcEffectiveUnitCost(ingredient: Ingredient): number {
  const safeYield = clamp((ingredient.yieldPercent || 100) / 100, 0.05, 1);
  return Math.max(0, ingredient.unitCost) / safeYield;
}

/**
 * Tính giá vốn bình quân gia quyền di động (MAC - Moving Average Cost) khi nhập lô hàng mới.
 * Công thức: ((Tồn hiện tại * Giá cũ) + (SL nhập * Giá nhập mới)) / (Tồn hiện tại + SL nhập)
 */
export function calcMovingAverageCost(
  currentStock: number,
  currentUnitCost: number,
  addedUsageQty: number,
  addedUnitCost: number
): number {
  if (addedUsageQty <= 0) return Math.max(0, currentUnitCost);
  if (currentStock <= 0) return Math.max(0, addedUnitCost);
  const totalQty = currentStock + addedUsageQty;
  const totalVal = currentStock * Math.max(0, currentUnitCost) + addedUsageQty * Math.max(0, addedUnitCost);
  return totalVal / totalQty;
}

export interface ItemCostBreakdown {
  coreCogs: number;
  toppingCogs: number;
  packagingCogs: number;
  overheadCogs: number;
  totalCogs: number;
  deductions: IngredientDeduction[];
}

/**
 * Phân tích chi tiết giá vốn (COGS) và lượng nguyên liệu cần trừ cho 1 đơn vị món ăn/đồ uống.
 * Hỗ trợ đầy đủ: Size multiplier, Topping, Bao bì mang về/giao hàng, Yield %, và % phụ phí gia vị (Ăn vặt).
 */
export function calcItemCostBreakdown(
  item: MenuItem,
  ingredientsMap: Map<string, Ingredient>,
  options: {
    orderType: OrderType;
    sizeMultiplier?: number;
    selectedToppings?: ToppingOption[];
    effectivePrice?: number;
  }
): ItemCostBreakdown {
  const multiplier = options.sizeMultiplier && options.sizeMultiplier > 0 ? options.sizeMultiplier : 1;
  const deductionsMap = new Map<string, { rawQty: number; unitCost: number; totalCost: number }>();

  const addDeduction = (ingredientId: string, rawQty: number, unitCost: number): number => {
    if (rawQty <= 0) return 0;
    const cost = rawQty * unitCost;
    const existing = deductionsMap.get(ingredientId);
    if (existing) {
      existing.rawQty += rawQty;
      existing.totalCost += cost;
    } else {
      deductionsMap.set(ingredientId, { rawQty, unitCost, totalCost: cost });
    }
    return cost;
  };

  // 1. Nguyên liệu công thức chính (BOM)
  let coreCogs = 0;
  for (const line of item.recipe) {
    const ing = ingredientsMap.get(line.ingredientId);
    if (!ing) continue;
    const lineMult = line.scaleWithSize === false ? 1 : multiplier;
    const servedQty = line.qty * lineMult;
    const rawQty = calcRawQtyRequired(servedQty, ing.yieldPercent);
    coreCogs += addDeduction(ing.id, rawQty, ing.unitCost);
  }

  // 2. Nguyên liệu topping đi kèm
  let toppingCogs = 0;
  if (options.selectedToppings) {
    for (const top of options.selectedToppings) {
      const ing = ingredientsMap.get(top.ingredientId);
      if (!ing) continue;
      const rawQty = calcRawQtyRequired(top.qty, ing.yieldPercent);
      toppingCogs += addDeduction(ing.id, rawQty, ing.unitCost);
    }
  }

  // 3. Bao bì mang đi / giao hàng (chỉ trừ khi đơn là takeaway hoặc delivery)
  let packagingCogs = 0;
  if (options.orderType === 'takeaway' || options.orderType === 'delivery') {
    for (const line of item.takeawayPackaging) {
      const ing = ingredientsMap.get(line.ingredientId);
      if (!ing) continue;
      const rawQty = calcRawQtyRequired(line.qty, ing.yieldPercent);
      packagingCogs += addDeduction(ing.id, rawQty, ing.unitCost);
    }
  }

  // 4. Phân bổ chi phí gia vị / dầu chiên dùng chung (áp dụng cho mô hình Ăn vặt)
  const priceBase = options.effectivePrice ?? item.price;
  const overheadCogs =
    item.overheadCostPercent && item.overheadCostPercent > 0
      ? Math.max(0, priceBase) * (item.overheadCostPercent / 100)
      : 0;

  const totalCogs = coreCogs + toppingCogs + packagingCogs + overheadCogs;
  const deductions: IngredientDeduction[] = Array.from(deductionsMap.entries()).map(
    ([ingredientId, data]) => ({
      ingredientId,
      rawQty: Math.round(data.rawQty * 100) / 100,
      unitCost: data.unitCost,
      totalCost: Math.round(data.totalCost),
    })
  );

  return {
    coreCogs: Math.round(coreCogs),
    toppingCogs: Math.round(toppingCogs),
    packagingCogs: Math.round(packagingCogs),
    overheadCogs: Math.round(overheadCogs),
    totalCogs: Math.round(totalCogs),
    deductions,
  };
}

export interface OrderFinancials {
  subtotal: number;
  discountAmount: number;
  finalTotal: number;
  commissionPercent: number;
  commissionAmount: number;
  totalCogs: number;
  grossProfit: number;
  netContribution: number;
  foodCostPercent: number;
  netMarginPercent: number;
  deductions: IngredientDeduction[];
}

/**
 * Tổng hợp tài chính & định lượng trừ kho cho cả đơn hàng.
 */
export function calcOrderFinancials(
  cartItems: CartItem[],
  discountAmount: number,
  channel: DeliveryChannel,
  menuItemsMap: Map<string, MenuItem>,
  ingredientsMap: Map<string, Ingredient>
): OrderFinancials {
  const subtotal = cartItems.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const safeDiscount = clamp(Math.round(discountAmount || 0), 0, subtotal);
  const finalTotal = Math.max(0, subtotal - safeDiscount);
  const commissionPercent = clamp(channel.commissionPercent || 0, 0, 90);
  const commissionAmount = Math.round((finalTotal * commissionPercent) / 100);

  let totalCogs = 0;
  const consolidated = new Map<string, { rawQty: number; unitCost: number; totalCost: number }>();

  for (const line of cartItems) {
    const menuItem = menuItemsMap.get(line.menuItemId);
    if (menuItem) {
      const breakdown = calcItemCostBreakdown(menuItem, ingredientsMap, {
        orderType: channel.orderType,
        sizeMultiplier: line.recipeMultiplier,
        selectedToppings: line.selectedToppings,
        effectivePrice: line.unitPrice,
      });
      totalCogs += breakdown.totalCogs * line.quantity;
      for (const d of breakdown.deductions) {
        const existing = consolidated.get(d.ingredientId);
        if (existing) {
          existing.rawQty += d.rawQty * line.quantity;
          existing.totalCost += d.totalCost * line.quantity;
        } else {
          consolidated.set(d.ingredientId, {
            rawQty: d.rawQty * line.quantity,
            unitCost: d.unitCost,
            totalCost: d.totalCost * line.quantity,
          });
        }
      }
    } else {
      totalCogs += line.unitCogs * line.quantity;
    }
  }

  totalCogs = Math.round(totalCogs);
  const grossProfit = finalTotal - totalCogs;
  const netContribution = finalTotal - commissionAmount - totalCogs;
  const foodCostPercent = finalTotal > 0 ? (totalCogs / finalTotal) * 100 : 0;
  const netMarginPercent = finalTotal > 0 ? (netContribution / finalTotal) * 100 : 0;

  const deductions: IngredientDeduction[] = Array.from(consolidated.entries()).map(
    ([ingredientId, data]) => ({
      ingredientId,
      rawQty: Math.round(data.rawQty * 100) / 100,
      unitCost: data.unitCost,
      totalCost: Math.round(data.totalCost),
    })
  );

  return {
    subtotal,
    discountAmount: safeDiscount,
    finalTotal,
    commissionPercent,
    commissionAmount,
    totalCogs,
    grossProfit,
    netContribution,
    foodCostPercent,
    netMarginPercent,
    deductions,
  };
}

/**
 * Gợi ý giá bán tại quán dựa trên Giá vốn (COGS) và % Food Cost mục tiêu.
 * Ví dụ: Giá vốn 12.000đ, mục tiêu Food Cost 25% -> Giá gợi ý 48.000đ.
 */
export function calcRecommendedPrice(totalCogs: number, targetFoodCostPercent: number): number {
  const ratio = clamp(targetFoodCostPercent / 100, 0.05, 0.95);
  return ceilToNearest1000(totalCogs / ratio);
}

/**
 * Gợi ý giá bán trên app giao hàng (GrabFood / ShopeeFood) để quán vẫn thu về số tiền
 * tương đương bán tại quán sau khi bị trừ % chiết khấu sàn.
 * Công thức: Giá app = Giá quán / (1 - %chiết khấu sàn)
 */
export function calcRecommendedDeliveryPrice(storePrice: number, commissionPercent: number): number {
  const c = clamp(commissionPercent / 100, 0, 0.8);
  return ceilToNearest1000(storePrice / (1 - c));
}

/**
 * Tính chênh lệch kiểm kê thực tế so với tồn kho lý thuyết trên máy.
 * varianceQty âm = hao hụt/thất thoát, dương = dư kho.
 */
export function calcStocktakeVariance(
  ingredients: Ingredient[],
  actualCounts: Record<string, number>
): { items: StocktakeItemResult[]; totalVarianceValue: number } {
  const items: StocktakeItemResult[] = [];
  let totalVarianceValue = 0;

  for (const ing of ingredients) {
    if (actualCounts[ing.id] === undefined || Number.isNaN(actualCounts[ing.id])) continue;
    const theoreticalStock = Math.round(ing.currentStock * 100) / 100;
    const actualStock = Math.max(0, Math.round(actualCounts[ing.id] * 100) / 100);
    const varianceQty = Math.round((actualStock - theoreticalStock) * 100) / 100;
    const varianceValue = Math.round(varianceQty * ing.unitCost);
    const base = Math.max(Math.abs(theoreticalStock), Math.abs(actualStock), 1);
    const variancePercent = (Math.abs(varianceQty) / base) * 100;

    totalVarianceValue += varianceValue;
    items.push({
      ingredientId: ing.id,
      ingredientName: ing.name,
      usageUnit: ing.usageUnit,
      theoreticalStock,
      actualStock,
      varianceQty,
      varianceValue,
      variancePercent,
      unitCost: ing.unitCost,
    });
  }

  return { items, totalVarianceValue };
}

/**
 * Đối chiếu tiêu hao thực tế và định mức lý thuyết theo lượt khách (Pax) cho mô hình Buffet.
 * Công thức thực tế: Tồn đầu + Nhập trong ca - Tồn cuối.
 */
export function calcBuffetActualVsTheoretical(
  openingStock: number,
  purchasedQty: number,
  closingStock: number,
  paxCount: number,
  theoreticalPerPax: number
): {
  actualUsed: number;
  theoreticalUsed: number;
  varianceQty: number;
  variancePercent: number;
  actualPerPax: number;
} {
  const actualUsed = Math.max(0, openingStock + purchasedQty - closingStock);
  const theoreticalUsed = Math.max(0, paxCount * theoreticalPerPax);
  const varianceQty = actualUsed - theoreticalUsed; // dương = khách ăn vượt định mức / thất thoát
  const variancePercent = theoreticalUsed > 0 ? (varianceQty / theoreticalUsed) * 100 : 0;
  const actualPerPax = paxCount > 0 ? actualUsed / paxCount : 0;

  return {
    actualUsed: Math.round(actualUsed * 100) / 100,
    theoreticalUsed: Math.round(theoreticalUsed * 100) / 100,
    varianceQty: Math.round(varianceQty * 100) / 100,
    variancePercent,
    actualPerPax: Math.round(actualPerPax * 100) / 100,
  };
}

export type MenuQuadrant = 'star' | 'plowhorse' | 'puzzle' | 'dog';

export interface MenuEngineeringItem {
  menuItemId: string;
  name: string;
  category: string;
  qtySold: number;
  revenue: number;
  totalCogs: number;
  avgPrice: number;
  avgCogs: number;
  unitContribution: number;
  totalProfit: number;
  quadrant: MenuQuadrant;
  recommendation: string;
}

/**
 * Phân tích Ma trận Thực đơn (Menu Engineering - Star / Plowhorse / Puzzle / Dog)
 * dựa trên độ phổ biến (số lượng bán) và lãi gộp trên mỗi món.
 */
export function calcMenuEngineering(
  orders: Order[],
  menuItems: MenuItem[],
  ingredientsMap: Map<string, Ingredient>
): MenuEngineeringItem[] {
  const stats = new Map<string, { qtySold: number; revenue: number; totalCogs: number }>();

  for (const order of orders) {
    if (order.status !== 'completed') continue;
    for (const item of order.items) {
      const existing = stats.get(item.menuItemId) ?? { qtySold: 0, revenue: 0, totalCogs: 0 };
      existing.qtySold += item.quantity;
      existing.revenue += item.unitPrice * item.quantity;
      existing.totalCogs += item.unitCogs * item.quantity;
      stats.set(item.menuItemId, existing);
    }
  }

  const rows: Omit<MenuEngineeringItem, 'quadrant' | 'recommendation'>[] = [];

  for (const menuItem of menuItems) {
    if (menuItem.isBuffetIncluded) continue; // Bỏ qua món gọi thêm 0đ trong Buffet
    const s = stats.get(menuItem.id);
    if (!s || s.qtySold === 0) {
      const estBreakdown = calcItemCostBreakdown(menuItem, ingredientsMap, { orderType: 'dine_in' });
      rows.push({
        menuItemId: menuItem.id,
        name: menuItem.name,
        category: menuItem.category,
        qtySold: 0,
        revenue: 0,
        totalCogs: 0,
        avgPrice: menuItem.price,
        avgCogs: estBreakdown.totalCogs,
        unitContribution: menuItem.price - estBreakdown.totalCogs,
        totalProfit: 0,
      });
      continue;
    }

    const avgPrice = s.revenue / s.qtySold;
    const avgCogs = s.totalCogs / s.qtySold;
    rows.push({
      menuItemId: menuItem.id,
      name: menuItem.name,
      category: menuItem.category,
      qtySold: s.qtySold,
      revenue: s.revenue,
      totalCogs: s.totalCogs,
      avgPrice: Math.round(avgPrice),
      avgCogs: Math.round(avgCogs),
      unitContribution: Math.round(avgPrice - avgCogs),
      totalProfit: Math.round(s.revenue - s.totalCogs),
    });
  }

  if (rows.length === 0) return [];

  const totalQty = rows.reduce((sum, r) => sum + r.qtySold, 0);
  const totalProfit = rows.reduce((sum, r) => sum + r.totalProfit, 0);

  // Ngưỡng phổ biến: trung bình số lượng bán * 0.7 (chuẩn Kasavana & Smith)
  const popThreshold = totalQty > 0 ? (totalQty / rows.length) * 0.7 : 1;
  // Ngưỡng lãi gộp: trung bình có trọng số nếu có bán, ngược lại trung bình đơn giản
  const marginThreshold =
    totalQty > 0
      ? totalProfit / totalQty
      : rows.reduce((sum, r) => sum + r.unitContribution, 0) / rows.length;

  return rows
    .map((row): MenuEngineeringItem => {
      const highPop = row.qtySold >= popThreshold && row.qtySold > 0;
      const highMargin = row.unitContribution >= marginThreshold;

      let quadrant: MenuQuadrant;
      let recommendation: string;

      if (highPop && highMargin) {
        quadrant = 'star';
        recommendation = 'Giữ vững chất lượng & đẩy mạnh hiển thị đầu menu.';
      } else if (highPop && !highMargin) {
        quadrant = 'plowhorse';
        recommendation = 'Bán chạy nhưng lãi mỏng — cân nhắc tăng nhẹ giá hoặc tạo combo.';
      } else if (!highPop && highMargin) {
        quadrant = 'puzzle';
        recommendation = 'Lãi cao nhưng ít khách gọi — đặt ảnh nổi bật và cho nhân viên gợi ý.';
      } else {
        quadrant = 'dog';
        recommendation = 'Ít bán và lãi thấp — xem xét rút khỏi menu hoặc làm mới công thức.';
      }

      return { ...row, quadrant, recommendation };
    })
    .sort((a, b) => b.totalProfit - a.totalProfit);
}

export interface BreakEvenInput {
  fixedCostPerMonth: number;
  avgOrderValue: number;
  avgFoodCostPercent: number;
  deliverySharePercent: number;
  avgCommissionPercent: number;
  otherVariablePercent: number;
}

export interface BreakEvenResult {
  contributionMarginRatio: number; // Tỷ lệ biên lợi nhuận đóng góp (0..1)
  effectiveCommissionPercent: number;
  breakEvenRevenueMonthly: number;
  breakEvenRevenueDaily: number;
  breakEvenOrdersDaily: number;
  isFeasible: boolean;
}

/**
 * Tính điểm hòa vốn tháng/ngày và số đơn cần bán mỗi ngày cho quán F&B.
 */
export function calcBreakEven(input: BreakEvenInput): BreakEvenResult {
  const effectiveCommissionPercent =
    (clamp(input.deliverySharePercent, 0, 100) / 100) * clamp(input.avgCommissionPercent, 0, 80);
  const variableRatio =
    (Math.max(0, input.avgFoodCostPercent) +
      effectiveCommissionPercent +
      Math.max(0, input.otherVariablePercent)) /
    100;
  const contributionMarginRatio = 1 - variableRatio;

  if (contributionMarginRatio <= 0.01) {
    return {
      contributionMarginRatio,
      effectiveCommissionPercent,
      breakEvenRevenueMonthly: 0,
      breakEvenRevenueDaily: 0,
      breakEvenOrdersDaily: 0,
      isFeasible: false,
    };
  }

  const breakEvenRevenueMonthly = Math.ceil(Math.max(0, input.fixedCostPerMonth) / contributionMarginRatio);
  const breakEvenRevenueDaily = Math.ceil(breakEvenRevenueMonthly / 30);
  const breakEvenOrdersDaily =
    input.avgOrderValue > 0 ? Math.ceil(breakEvenRevenueDaily / input.avgOrderValue) : 0;

  return {
    contributionMarginRatio,
    effectiveCommissionPercent,
    breakEvenRevenueMonthly,
    breakEvenRevenueDaily,
    breakEvenOrdersDaily,
    isFeasible: true,
  };
}

// Thứ bậc hạng vé Buffet Tự Chọn (dùng kiểm tra mở khóa món 0đ theo vé bàn)
export const BUFFET_TIER_RANK: Record<BuffetTierId, number> = {
  standard: 1,
  premium: 2,
  vip: 3,
};

/**
 * Kiểm tra mô hình có phải dạng Buffet Tự Chọn bán theo vé (ăn không giới hạn) hay không.
 */
export function isBuffetModel(modelId: BusinessModelId): boolean {
  return modelId === 'buffet' || modelId === 'buffet_skewer';
}

/**
 * Kiểm tra quán hiện tại có đang BẬT gói dịch vụ Combo Buffet hay không (áp dụng được cho mọi mô hình).
 */
export function isBuffetServiceActive(
  state: Pick<StoreState, 'modelId' | 'buffetService' | 'buffetTiers'>
): boolean {
  if (state.buffetService !== undefined) {
    return Boolean(state.buffetService.enabled) && (state.buffetTiers?.length ?? 0) > 0;
  }
  return isBuffetModel(state.modelId) && (state.buffetTiers?.length ?? 0) > 0;
}

/**
 * Lấy phương pháp tính giá vốn riêng cho Combo Buffet của quán.
 */
export function getEffectiveBuffetCostingMode(
  state: Pick<StoreState, 'modelId' | 'buffetService' | 'buffetCostingMode'>
): BuffetCostingMode {
  return (
    state.buffetService?.costingMode ??
    state.buffetCostingMode ??
    (state.modelId === 'buffet' ? 'periodic_weigh' : 'tray_issue')
  );
}

/**
 * Kiểm tra một món 0đ trong Buffet tự chọn có được gọi miễn phí với hạng vé hiện tại của bàn không.
 */
export function isDishUnlockedForTier(
  requiredTier: BuffetTierId | undefined,
  activeTier: BuffetTierId | undefined
): boolean {
  if (!requiredTier) return true;
  if (!activeTier) return false;
  return BUFFET_TIER_RANK[activeTier] >= BUFFET_TIER_RANK[requiredTier];
}

/**
 * Tìm nguyên liệu theo mã vạch (barcode EAN-13 / mã nội bộ) hoặc mã SKU.
 */
export function findIngredientByCode(
  ingredients: Ingredient[],
  rawCode: string
): Ingredient | undefined {
  const code = rawCode.trim();
  if (!code) return undefined;
  const byBarcode = ingredients.find(
    (ing) => ing.barcode && ing.barcode.trim().toLowerCase() === code.toLowerCase()
  );
  if (byBarcode) return byBarcode;
  return ingredients.find((ing) => ing.sku.trim().toLowerCase() === code.toLowerCase());
}

export interface BuffetShiftProfitInput {
  orders: Order[];
  ingredients: Ingredient[];
  stockMovements: StockMovement[];
  tiers: BuffetTierConfig[];
  closingCounts: Record<string, number>;
  dailyFixedCost: number;
  costingMode?: BuffetCostingMode;
  useQuickPoolB?: boolean;
  poolBAllowancePerPax?: number;
}

/**
 * Tính lợi nhuận THỰC TẾ của mô hình Buffet Tự Chọn bán theo vé nhiều hạng.
 * Hỗ trợ 2 chế độ:
 * 1) 'tray_issue' (Khuyên dùng quán nhỏ 69K–79K viên chiên / lẩu viên nhiều món lẻ):
 *    Quét mã xuất bịch nguyên từ tủ đông ra quầy = tính ngay vào chi phí ngày (không cần cân 100 khay lẻ).
 *    Hàng cuối ngày dư trên khay chuyển sang mai bán tiếp; tồn kho chỉ quản lý hàng nguyên bịch trong tủ.
 * 2) 'periodic_weigh' (Buffet lớn 199K–399K ít nhóm nguyên liệu đắt tiền):
 *    Chốt cân cuối ca theo công thức Đầu ca + Nhập trong ca - Cuối ca.
 */
export function calcBuffetShiftProfit(input: BuffetShiftProfitInput): BuffetShiftProfitResult {
  const {
    orders,
    ingredients,
    stockMovements,
    tiers,
    closingCounts,
    dailyFixedCost,
    costingMode = 'periodic_weigh',
    useQuickPoolB = false,
    poolBAllowancePerPax = 18000,
  } = input;

  const ingMap = new Map(ingredients.map((i) => [i.id, i]));

  const tierStats: Record<
    BuffetTierId,
    { adultPax: number; childPax: number; ticketRevenue: number }
  > = {
    standard: { adultPax: 0, childPax: 0, ticketRevenue: 0 },
    premium: { adultPax: 0, childPax: 0, ticketRevenue: 0 },
    vip: { adultPax: 0, childPax: 0, ticketRevenue: 0 },
  };

  let totalAddonRevenue = 0;
  let addonDirectCost = 0;

  for (const order of orders) {
    if (order.status !== 'completed') continue;
    for (const item of order.items) {
      if (item.isBuffetPackage && item.buffetTierId && tierStats[item.buffetTierId]) {
        const st = tierStats[item.buffetTierId];
        if (item.isChildTicket) {
          st.childPax += item.quantity;
        } else {
          st.adultPax += item.quantity;
        }
        st.ticketRevenue += item.unitPrice * item.quantity;
      } else if (!item.isBuffetIncluded && item.unitPrice > 0) {
        totalAddonRevenue += item.unitPrice * item.quantity;
        addonDirectCost += item.unitCogs * item.quantity;
      }
    }
  }

  const eqStd = tierStats.standard.adultPax + tierStats.standard.childPax * 0.5;
  const eqPre = tierStats.premium.adultPax + tierStats.premium.childPax * 0.5;
  const eqVip = tierStats.vip.adultPax + tierStats.vip.childPax * 0.5;
  const eqAll = eqStd + eqPre + eqVip;
  const eqPrePlusVip = eqPre + eqVip;

  let poolStandardCost = 0;
  let poolPremiumCost = 0;
  let poolVipCost = 0;
  let trayOutPackCount = 0;

  if (costingMode === 'tray_issue') {
    // Chế độ xuất bịch tủ đông ra quầy = tính ngay chi phí trong ngày
    for (const mv of stockMovements) {
      if (mv.type !== 'tray_out') continue;
      const ing = ingMap.get(mv.ingredientId);
      const qty = Math.abs(mv.qtyChange);
      const cost =
        mv.totalValue !== 0
          ? Math.abs(mv.totalValue)
          : qty * (ing?.unitCost ?? mv.unitCost);
      trayOutPackCount += qty;

      const pool = ing?.buffetPool ?? 'pool_standard';
      if (pool === 'pool_premium') poolPremiumCost += cost;
      else if (pool === 'pool_vip') poolVipCost += cost;
      else if (pool === 'pool_standard') poolStandardCost += cost;
      else addonDirectCost += cost;
    }
  } else {
    // Chế độ chốt cân cuối ca (Đầu + Nhập - Cuối)
    const purchasedByIng = new Map<string, number>();
    for (const mv of stockMovements) {
      if (mv.type === 'stock_in' && mv.qtyChange > 0) {
        purchasedByIng.set(mv.ingredientId, (purchasedByIng.get(mv.ingredientId) ?? 0) + mv.qtyChange);
      }
    }

    for (const ing of ingredients) {
      if (!ing.buffetPool || ing.buffetPool === 'addon_direct') continue;

      // Chế độ chốt nhanh 5 phút: bỏ qua cân rổ rau/lẩu/tráng miệng giá trị thấp, thay bằng định mức/khách
      if (useQuickPoolB && ing.buffetPool === 'pool_standard' && ing.costingRule === 'allocated_overhead') {
        continue;
      }

      const opening = ing.openingStock ?? ing.currentStock;
      const purchased = purchasedByIng.get(ing.id) ?? 0;
      const closing = closingCounts[ing.id] !== undefined ? closingCounts[ing.id] : ing.currentStock;
      const actualUsedQty = Math.max(0, opening + purchased - Math.max(0, closing));
      const actualValue = actualUsedQty * ing.unitCost;

      if (ing.buffetPool === 'pool_standard') poolStandardCost += actualValue;
      else if (ing.buffetPool === 'pool_premium') poolPremiumCost += actualValue;
      else if (ing.buffetPool === 'pool_vip') poolVipCost += actualValue;
    }

    if (useQuickPoolB) {
      poolStandardCost += eqAll * Math.max(0, poolBAllowancePerPax);
    }
  }

  // Phân bổ đơn giá mỗi rổ theo đúng lượng khách quy đổi được ăn rổ đó
  const pool1PerEq = eqAll > 0 ? poolStandardCost / eqAll : 0;
  const pool2PerEq = eqPrePlusVip > 0 ? poolPremiumCost / eqPrePlusVip : 0;
  const pool3PerEq = eqVip > 0 ? poolVipCost / eqVip : 0;

  // Nếu có nguyên liệu rổ cao bị xuất/hao hụt nhưng không bán được vé hạng tương ứng -> ghi nhận riêng để không giấu lỗ
  let unallocatedOverflowCost = 0;
  if (eqAll === 0 && poolStandardCost > 0) unallocatedOverflowCost += poolStandardCost;
  if (eqPrePlusVip === 0 && poolPremiumCost > 0) unallocatedOverflowCost += poolPremiumCost;
  if (eqVip === 0 && poolVipCost > 0) unallocatedOverflowCost += poolVipCost;

  const eqMap: Record<BuffetTierId, number> = {
    standard: eqStd,
    premium: eqPre,
    vip: eqVip,
  };

  const healthyMax = costingMode === 'tray_issue' ? 42 : 38;
  const warningMax = costingMode === 'tray_issue' ? 48 : 43;

  const tierRows: BuffetTierProfitRow[] = tiers.map((tier) => {
    const st = tierStats[tier.id];
    const eq = eqMap[tier.id];
    let costPerAdultPax = 0;
    if (tier.id === 'standard') costPerAdultPax = eqAll > 0 ? pool1PerEq : 0;
    else if (tier.id === 'premium') costPerAdultPax = pool1PerEq + pool2PerEq;
    else if (tier.id === 'vip') costPerAdultPax = pool1PerEq + pool2PerEq + pool3PerEq;

    const allocatedCost = Math.round(eq * costPerAdultPax);
    const grossProfit = Math.round(st.ticketRevenue - allocatedCost);
    const foodCostPercent = st.ticketRevenue > 0 ? (allocatedCost / st.ticketRevenue) * 100 : 0;
    const status: BuffetTierProfitRow['status'] =
      foodCostPercent <= healthyMax ? 'healthy' : foodCostPercent <= warningMax ? 'warning' : 'danger';

    return {
      tierId: tier.id,
      tierName: tier.name,
      adultPrice: tier.adultPrice,
      adultPax: st.adultPax,
      childPax: st.childPax,
      equivalentPax: eq,
      ticketRevenue: Math.round(st.ticketRevenue),
      allocatedCost,
      costPerAdultPax: Math.round(costPerAdultPax),
      grossProfit,
      foodCostPercent,
      status,
    };
  });

  // Phân tích hiệu quả chênh lệch nâng hạng vé (VD: nâng từ 69K lên 79K (+10K) có thực sự có lãi thêm không?)
  const upgradeDeltas: BuffetUpgradeDeltaRow[] = [];
  for (let i = 0; i < tiers.length - 1; i++) {
    const prevTier = tiers[i];
    const nextTier = tiers[i + 1];
    const prevRow = tierRows[i];
    const nextRow = tierRows[i + 1];
    const upgradePriceDelta = nextTier.adultPrice - prevTier.adultPrice;
    const extraCostPerAdultPax = Math.max(0, Math.round(nextRow.costPerAdultPax - prevRow.costPerAdultPax));
    const extraProfitPerAdultPax = upgradePriceDelta - extraCostPerAdultPax;
    upgradeDeltas.push({
      fromTierId: prevTier.id,
      toTierId: nextTier.id,
      fromTierName: prevTier.shortName,
      toTierName: nextTier.shortName,
      upgradePriceDelta,
      extraCostPerAdultPax,
      extraProfitPerAdultPax,
      isProfitable: extraProfitPerAdultPax >= 0,
    });
  }

  const totalTicketRevenue = Math.round(
    tierStats.standard.ticketRevenue + tierStats.premium.ticketRevenue + tierStats.vip.ticketRevenue
  );
  const totalRevenue = Math.round(totalTicketRevenue + totalAddonRevenue);
  const totalActualCogs = Math.round(poolStandardCost + poolPremiumCost + poolVipCost + addonDirectCost);
  const totalGrossProfit = totalRevenue - totalActualCogs;
  const netProfitAfterFixed = totalGrossProfit - dailyFixedCost;
  const totalPax =
    tierStats.standard.adultPax +
    tierStats.standard.childPax +
    tierStats.premium.adultPax +
    tierStats.premium.childPax +
    tierStats.vip.adultPax +
    tierStats.vip.childPax;
  const actualFoodCostPercent = totalRevenue > 0 ? (totalActualCogs / totalRevenue) * 100 : 0;

  return {
    costingMode,
    trayOutPackCount: Math.round(trayOutPackCount * 100) / 100,
    totalTicketRevenue,
    totalAddonRevenue: Math.round(totalAddonRevenue),
    totalRevenue,
    poolStandardCost: Math.round(poolStandardCost),
    poolPremiumCost: Math.round(poolPremiumCost),
    poolVipCost: Math.round(poolVipCost),
    addonDirectCost: Math.round(addonDirectCost),
    unallocatedOverflowCost: Math.round(unallocatedOverflowCost),
    quickVegAllowanceUsed: costingMode === 'periodic_weigh' && useQuickPoolB,
    totalActualCogs,
    totalGrossProfit,
    netProfitAfterFixed,
    actualFoodCostPercent,
    totalPax,
    totalEquivalentPax: eqAll,
    revenuePerPax: totalPax > 0 ? Math.round(totalRevenue / totalPax) : 0,
    actualCostPerPax: eqAll > 0 ? Math.round((poolStandardCost + poolPremiumCost + poolVipCost) / eqAll) : 0,
    grossProfitPerPax: eqAll > 0 ? Math.round((totalTicketRevenue - (poolStandardCost + poolPremiumCost + poolVipCost)) / eqAll) : 0,
    tiers: tierRows,
    upgradeDeltas,
  };
}

/**
 * Xác định món có tính giá vốn theo rổ/xuất bịch Buffet hay không.
 * Nếu món đã được cài định lượng nguyên liệu chính (BOM), luôn ưu tiên tính giá vốn & lợi nhuận bình thường theo BOM.
 */
export function usesBuffetPoolCosting(item?: MenuItem | null): boolean {
  if (!item) return false;
  return Boolean(item.isBuffetPackage) && item.recipe.length === 0;
}

export interface BuffetTurnItemSummary {
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface BuffetTurnRow {
  turnNumber: number;
  orderId: string;
  orderCode: string;
  createdAt: string;
  totalTickets: number;
  revenue: number;
  items: BuffetTurnItemSummary[];
  channelName: string;
}

export interface BuffetTurnReport {
  totalTurns: number;
  totalTickets: number;
  totalRevenue: number;
  avgTicketsPerTurn: number;
  avgRevenuePerTurn: number;
  byTicketType: { name: string; quantity: number; revenue: number }[];
  turns: BuffetTurnRow[];
}

function isBuffetTicketLine(item: CartItem): boolean {
  if (item.isBuffetPackage) return true;
  if (item.isBuffetIncluded) return false;
  return /vé|buffet/i.test(item.name);
}

/**
 * Thống kê bán vé Buffet theo từng lượt khách (mỗi đơn có vé Buffet = 1 lượt).
 * VD: Lượt 1 bán 4 vé (2 vé tiêu chuẩn, 2 vé trẻ em), Lượt 2 bán 2 vé (2 vé nâng cao 79K)...
 */
export function calcBuffetTurnReport(orders: Order[]): BuffetTurnReport {
  const qualifying = orders
    .filter((o) => o.status === 'completed' && o.items.some(isBuffetTicketLine))
    .slice()
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const typeMap = new Map<string, { name: string; quantity: number; revenue: number }>();
  const turns: BuffetTurnRow[] = [];
  let totalTickets = 0;
  let totalRevenue = 0;

  qualifying.forEach((order, idx) => {
    const ticketItems = order.items.filter(isBuffetTicketLine);
    const turnTickets = ticketItems.reduce((s, it) => s + it.quantity, 0);
    const itemSummaries: BuffetTurnItemSummary[] = ticketItems.map((it) => ({
      name: it.name,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
    }));

    for (const it of ticketItems) {
      const prev = typeMap.get(it.name) ?? { name: it.name, quantity: 0, revenue: 0 };
      prev.quantity += it.quantity;
      prev.revenue += it.unitPrice * it.quantity;
      typeMap.set(it.name, prev);
    }

    totalTickets += turnTickets;
    totalRevenue += order.finalTotal;
    turns.push({
      turnNumber: idx + 1,
      orderId: order.id,
      orderCode: order.orderCode,
      createdAt: order.createdAt,
      totalTickets: turnTickets,
      revenue: order.finalTotal,
      items: itemSummaries,
      channelName: order.channelName,
    });
  });

  const totalTurns = turns.length;
  return {
    totalTurns,
    totalTickets,
    totalRevenue,
    avgTicketsPerTurn: totalTurns > 0 ? Math.round((totalTickets / totalTurns) * 10) / 10 : 0,
    avgRevenuePerTurn: totalTurns > 0 ? Math.round(totalRevenue / totalTurns) : 0,
    byTicketType: Array.from(typeMap.values()).sort((a, b) => b.quantity - a.quantity),
    turns,
  };
}
