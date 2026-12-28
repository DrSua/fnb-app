import {
  CartItem,
  DeliveryChannel,
  Ingredient,
  IngredientDeduction,
  MenuItem,
  Order,
  OrderType,
  StocktakeItemResult,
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
