import { describe, expect, it } from 'vitest';
import {
  calcBreakEven,
  calcBuffetActualVsTheoretical,
  calcEffectiveUnitCost,
  calcItemCostBreakdown,
  calcMenuEngineering,
  calcMovingAverageCost,
  calcOrderFinancials,
  calcRawQtyRequired,
  calcRecommendedDeliveryPrice,
  calcRecommendedPrice,
  calcStocktakeVariance,
} from './calculations';
import { DeliveryChannel, Ingredient, MenuItem, Order } from '../types/fnb';

const makeIngredient = (override: Partial<Ingredient>): Ingredient => ({
  id: 'ing_default',
  sku: 'SKU',
  name: 'Nguyên liệu mẫu',
  category: 'fresh',
  usageUnit: 'g',
  purchaseUnit: 'kg',
  conversionRate: 1000,
  currentStock: 1000,
  minStock: 200,
  unitCost: 100,
  yieldPercent: 100,
  costingRule: 'bom_exact',
  ...override,
});

describe('F&B Calculation Engine', () => {
  it('tính hao hụt sơ chế (Yield) chính xác cho Ba chỉ bò Mỹ (90%)', () => {
    const beef = makeIngredient({
      id: 'beef',
      name: 'Ba chỉ bò Mỹ',
      unitCost: 180, // 180.000đ/kg = 180đ/g
      yieldPercent: 90,
    });
    const rawQty = calcRawQtyRequired(200, beef.yieldPercent);
    expect(rawQty).toBeCloseTo(222.222, 2);
    expect(calcEffectiveUnitCost(beef)).toBeCloseTo(200, 2);

    const dish: MenuItem = {
      id: 'dish_beef',
      name: 'Đĩa ba chỉ bò 200g',
      category: 'Thịt nướng',
      price: 119000,
      imageEmoji: '🥩',
      description: '',
      active: true,
      recipe: [{ ingredientId: 'beef', qty: 200 }],
      takeawayPackaging: [],
    };
    const breakdown = calcItemCostBreakdown(dish, new Map([['beef', beef]]), {
      orderType: 'dine_in',
    });
    expect(breakdown.totalCogs).toBe(40000);
    expect(breakdown.deductions[0].rawQty).toBeCloseTo(222.22, 1);
  });

  it('tính giá vốn bình quân gia quyền di động (MAC) khi nhập lô mới', () => {
    // Đang tồn 2.000g giá 180đ/g, nhập thêm 3.000g giá 200đ/g
    const mac = calcMovingAverageCost(2000, 180, 3000, 200);
    expect(mac).toBeCloseTo(192, 4);
  });

  it('tính MAC khi tồn kho bằng 0 hoặc âm thì lấy đúng giá nhập mới', () => {
    expect(calcMovingAverageCost(0, 180, 5000, 210)).toBe(210);
    expect(calcMovingAverageCost(-100, 180, 5000, 210)).toBe(210);
  });

  it('tính đúng ly Trà sữa Size L (1.35x) + Topping + Bao bì mang về', () => {
    const tea = makeIngredient({ id: 'tea', unitCost: 20, usageUnit: 'ml' });
    const milk = makeIngredient({ id: 'milk', unitCost: 40, usageUnit: 'ml' });
    const pearl = makeIngredient({ id: 'pearl', unitCost: 60, usageUnit: 'g' });
    const cup = makeIngredient({ id: 'cup', unitCost: 1500, usageUnit: 'cái' });
    const map = new Map<string, Ingredient>([
      ['tea', tea],
      ['milk', milk],
      ['pearl', pearl],
      ['cup', cup],
    ]);

    const item: MenuItem = {
      id: 'ts',
      name: 'Trà sữa truyền thống',
      category: 'Trà sữa',
      price: 30000,
      imageEmoji: '🧋',
      description: '',
      active: true,
      recipe: [
        { ingredientId: 'tea', qty: 150, scaleWithSize: true },
        { ingredientId: 'milk', qty: 100, scaleWithSize: true },
      ],
      takeawayPackaging: [{ ingredientId: 'cup', qty: 1, scaleWithSize: false }],
    };

    const dineIn = calcItemCostBreakdown(item, map, {
      orderType: 'dine_in',
      sizeMultiplier: 1.35,
      selectedToppings: [{ id: 't1', name: 'Trân châu', price: 8000, ingredientId: 'pearl', qty: 50 }],
    });
    // Trà: 202.5*20 = 4050, Sữa: 135*40 = 5400, Trân châu: 50*60 = 3000 -> 12450
    expect(dineIn.coreCogs).toBe(9450);
    expect(dineIn.toppingCogs).toBe(3000);
    expect(dineIn.packagingCogs).toBe(0);
    expect(dineIn.totalCogs).toBe(12450);

    const takeaway = calcItemCostBreakdown(item, map, {
      orderType: 'takeaway',
      sizeMultiplier: 1.35,
      selectedToppings: [{ id: 't1', name: 'Trân châu', price: 8000, ingredientId: 'pearl', qty: 50 }],
    });
    expect(takeaway.packagingCogs).toBe(1500);
    expect(takeaway.totalCogs).toBe(13950);
  });

  it('cộng đúng % phụ phí dầu chiên/gia vị dùng chung cho mô hình Ăn vặt', () => {
    const snack = makeIngredient({ id: 'fishball', unitCost: 100, usageUnit: 'g' });
    const item: MenuItem = {
      id: 'skewer',
      name: 'Xiên cá viên chiên',
      category: 'Đồ chiên',
      price: 30000,
      imageEmoji: '🍢',
      description: '',
      active: true,
      overheadCostPercent: 5,
      recipe: [{ ingredientId: 'fishball', qty: 100 }],
      takeawayPackaging: [],
    };
    const breakdown = calcItemCostBreakdown(item, new Map([['fishball', snack]]), {
      orderType: 'dine_in',
    });
    expect(breakdown.coreCogs).toBe(10000);
    expect(breakdown.overheadCogs).toBe(1500);
    expect(breakdown.totalCogs).toBe(11500);
  });

  it('tính chính xác phí sàn GrabFood 25% và lãi ròng thực tế cho Cloud Kitchen', () => {
    const rice = makeIngredient({ id: 'rice', unitCost: 20, usageUnit: 'g' });
    const box = makeIngredient({ id: 'box', unitCost: 2500, usageUnit: 'cái' });
    const menuItem: MenuItem = {
      id: 'm1',
      name: 'Cơm gà xối mỡ',
      category: 'Cơm',
      price: 50000,
      imageEmoji: '🍗',
      description: '',
      active: true,
      recipe: [{ ingredientId: 'rice', qty: 500 }], // 10.000đ
      takeawayPackaging: [{ ingredientId: 'box', qty: 1 }], // 2.500đ
    };
    const grabChannel: DeliveryChannel = {
      id: 'grab',
      name: 'GrabFood',
      orderType: 'delivery',
      commissionPercent: 25,
      color: '#00B14F',
    };
    const res = calcOrderFinancials(
      [
        {
          lineId: 'l1',
          menuItemId: 'm1',
          name: 'Cơm gà xối mỡ',
          quantity: 2,
          unitPrice: 50000,
          recipeMultiplier: 1,
          selectedToppings: [],
          unitCogs: 12500,
        },
      ],
      0,
      grabChannel,
      new Map([['m1', menuItem]]),
      new Map([
        ['rice', rice],
        ['box', box],
      ])
    );

    expect(res.finalTotal).toBe(100000);
    expect(res.commissionAmount).toBe(25000);
    expect(res.totalCogs).toBe(25000);
    expect(res.grossProfit).toBe(75000);
    expect(res.netContribution).toBe(50000);
    expect(res.netMarginPercent).toBeCloseTo(50, 1);
  });

  it('gợi ý giá bán tại quán và giá bán trên app giao hàng chính xác', () => {
    // Vốn 12.000đ, mục tiêu Food Cost 25% -> Giá quán 48.000đ
    const storePrice = calcRecommendedPrice(12000, 25);
    expect(storePrice).toBe(48000);
    // GrabFood cắt 25% -> 48.000 / 0.75 = 64.000đ
    const appPrice = calcRecommendedDeliveryPrice(storePrice, 25);
    expect(appPrice).toBe(64000);
  });

  it('tính chênh lệch kiểm kê và đối chiếu Buffet theo lượt khách (Pax)', () => {
    const beef = makeIngredient({ id: 'beef', name: 'Ba chỉ bò', currentStock: 5000, unitCost: 200 });
    const stocktake = calcStocktakeVariance([beef], { beef: 4500 });
    expect(stocktake.items[0].varianceQty).toBe(-500);
    expect(stocktake.items[0].varianceValue).toBe(-100000);
    expect(stocktake.totalVarianceValue).toBe(-100000);

    // Buffet: Đầu ca 10.000g + nhập 5.000g - cuối ca 3.000g = tiêu thụ 12.000g cho 50 khách (định mức 200g/khách = 10.000g)
    const buffet = calcBuffetActualVsTheoretical(10000, 5000, 3000, 50, 200);
    expect(buffet.actualUsed).toBe(12000);
    expect(buffet.theoreticalUsed).toBe(10000);
    expect(buffet.varianceQty).toBe(2000);
    expect(buffet.variancePercent).toBeCloseTo(20, 1);
    expect(buffet.actualPerPax).toBe(240);
  });

  it('phân loại Ma trận Thực đơn (Star / Plowhorse / Puzzle / Dog)', () => {
    const items: MenuItem[] = [
      { id: 'star', name: 'Món Ngôi Sao', category: 'A', price: 60000, imageEmoji: '⭐', description: '', active: true, recipe: [], takeawayPackaging: [] },
      { id: 'dog', name: 'Món Chậm', category: 'A', price: 30000, imageEmoji: '•', description: '', active: true, recipe: [], takeawayPackaging: [] },
    ];
    const orders: Order[] = [
      {
        id: 'o1',
        orderCode: 'HD1',
        createdAt: new Date().toISOString(),
        modelId: 'milk_tea',
        orderType: 'dine_in',
        channelId: 'c1',
        channelName: 'Tại quán',
        pax: 1,
        items: [
          { lineId: '1', menuItemId: 'star', name: 'Món Ngôi Sao', quantity: 20, unitPrice: 60000, recipeMultiplier: 1, selectedToppings: [], unitCogs: 15000 },
          { lineId: '2', menuItemId: 'dog', name: 'Món Chậm', quantity: 2, unitPrice: 30000, recipeMultiplier: 1, selectedToppings: [], unitCogs: 20000 },
        ],
        subtotal: 1260000,
        discountAmount: 0,
        finalTotal: 1260000,
        commissionPercent: 0,
        commissionAmount: 0,
        totalCogs: 340000,
        grossProfit: 920000,
        netContribution: 920000,
        paymentMethod: 'cash',
        status: 'completed',
        deductions: [],
      },
    ];
    const matrix = calcMenuEngineering(orders, items, new Map());
    expect(matrix.find((m) => m.menuItemId === 'star')?.quadrant).toBe('star');
    expect(matrix.find((m) => m.menuItemId === 'dog')?.quadrant).toBe('dog');
  });

  it('tính chính xác Điểm hòa vốn tháng/ngày và số đơn mục tiêu', () => {
    const be = calcBreakEven({
      fixedCostPerMonth: 60_000_000,
      avgOrderValue: 100_000,
      avgFoodCostPercent: 30,
      deliverySharePercent: 40,
      avgCommissionPercent: 25, // Effective commission = 10%
      otherVariablePercent: 5,
    });
    // Contribution margin = 1 - (0.30 + 0.10 + 0.05) = 0.55
    expect(be.isFeasible).toBe(true);
    expect(be.contributionMarginRatio).toBeCloseTo(0.55, 3);
    expect(be.breakEvenRevenueMonthly).toBe(Math.ceil(60_000_000 / 0.55));
    expect(be.breakEvenOrdersDaily).toBe(Math.ceil(be.breakEvenRevenueDaily / 100_000));
  });
});
