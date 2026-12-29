import { describe, expect, it } from 'vitest';
import {
  calcBreakEven,
  calcBuffetActualVsTheoretical,
  calcBuffetShiftProfit,
  calcBuffetTurnReport,
  calcEffectiveUnitCost,
  calcItemCostBreakdown,
  calcMenuEngineering,
  calcMovingAverageCost,
  calcOrderFinancials,
  calcRawQtyRequired,
  calcRecommendedDeliveryPrice,
  calcRecommendedPrice,
  calcStocktakeVariance,
  findIngredientByCode,
  getEffectiveBuffetCostingMode,
  isBuffetModel,
  isBuffetServiceActive,
  isDishUnlockedForTier,
  usesBuffetPoolCosting,
} from './calculations';
import { BuffetTierConfig, DeliveryChannel, Ingredient, MenuItem, Order, StockMovement } from '../types/fnb';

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

  it('mở khóa món 0đ theo đúng thứ bậc hạng vé Buffet tự chọn', () => {
    expect(isDishUnlockedForTier('standard', 'standard')).toBe(true);
    expect(isDishUnlockedForTier('premium', 'standard')).toBe(false);
    expect(isDishUnlockedForTier('vip', 'premium')).toBe(false);
    expect(isDishUnlockedForTier('premium', 'vip')).toBe(true);
    expect(isDishUnlockedForTier(undefined, undefined)).toBe(true);
  });

  it('tìm nguyên liệu chính xác bằng barcode EAN-13 hoặc SKU', () => {
    const list = [
      makeIngredient({ id: 'a', sku: 'BF-BO', barcode: '200001000059', name: 'Ba chỉ bò' }),
      makeIngredient({ id: 'b', sku: 'BF-BIA', barcode: '8934822212339', name: 'Bia Tiger' }),
    ];
    expect(findIngredientByCode(list, '8934822212339')?.id).toBe('b');
    expect(findIngredientByCode(list, '  bf-bo ')?.id).toBe('a');
    expect(findIngredientByCode(list, '0000000000')).toBeUndefined();
  });

  it('tính lợi nhuận thực tế Buffet tự chọn theo 3 rổ hạng vé & khách trẻ em quy đổi 0.5 Pax', () => {
    const tiers: BuffetTierConfig[] = [
      { id: 'standard', name: 'Vé Tiêu Chuẩn', shortName: '199K', adultPrice: 199000, childPrice: 99000, targetCostPerAdult: 65000, color: '#1F7A5A', highlights: '' },
      { id: 'premium', name: 'Vé Hải Sản', shortName: '289K', adultPrice: 289000, childPrice: 145000, targetCostPerAdult: 105000, color: '#D95D39', highlights: '' },
      { id: 'vip', name: 'Vé VIP', shortName: '399K', adultPrice: 399000, childPrice: 199000, targetCostPerAdult: 158000, color: '#8B3A62', highlights: '' },
    ];
    const ingredients: Ingredient[] = [
      makeIngredient({ id: 'p1', name: 'Heo', unitCost: 100, openingStock: 10000, currentStock: 6000, buffetPool: 'pool_standard' }), // dùng 4000*100 = 400.000đ
      makeIngredient({ id: 'p1_veg', name: 'Rau', unitCost: 50, openingStock: 5000, currentStock: 3000, buffetPool: 'pool_standard', costingRule: 'allocated_overhead' }), // dùng 2000*50 = 100.000đ
      makeIngredient({ id: 'p2', name: 'Bò Mỹ', unitCost: 200, openingStock: 5000, currentStock: 3000, buffetPool: 'pool_premium' }), // dùng 2000*200 = 400.000đ
      makeIngredient({ id: 'p3', name: 'Wagyu', unitCost: 500, openingStock: 1000, currentStock: 600, buffetPool: 'pool_vip' }), // dùng 400*500 = 200.000đ
    ];
    const orders: Order[] = [
      {
        id: 'o1', orderCode: 'HD1', createdAt: new Date().toISOString(), modelId: 'buffet', orderType: 'dine_in',
        channelId: 'dine_in', channelName: 'Tại quán', pax: 12,
        items: [
          // 4 NL + 2 TE (eq = 5) ở vé 199K
          { lineId: '1', menuItemId: 's_a', name: 'Vé 199K', quantity: 4, unitPrice: 199000, recipeMultiplier: 1, selectedToppings: [], unitCogs: 0, isBuffetPackage: true, buffetTierId: 'standard' },
          { lineId: '2', menuItemId: 's_c', name: 'Vé TE 99K', quantity: 2, unitPrice: 99000, recipeMultiplier: 1, selectedToppings: [], unitCogs: 0, isBuffetPackage: true, buffetTierId: 'standard', isChildTicket: true },
          // 3 NL (eq = 3) ở vé 289K
          { lineId: '3', menuItemId: 'p_a', name: 'Vé 289K', quantity: 3, unitPrice: 289000, recipeMultiplier: 1, selectedToppings: [], unitCogs: 0, isBuffetPackage: true, buffetTierId: 'premium' },
          // 2 NL (eq = 2) ở vé 399K
          { lineId: '4', menuItemId: 'v_a', name: 'Vé 399K', quantity: 2, unitPrice: 399000, recipeMultiplier: 1, selectedToppings: [], unitCogs: 0, isBuffetPackage: true, buffetTierId: 'vip' },
        ],
        subtotal: 2659000, discountAmount: 0, finalTotal: 2659000, commissionPercent: 0, commissionAmount: 0,
        totalCogs: 0, grossProfit: 0, netContribution: 0, paymentMethod: 'vietqr', status: 'completed', deductions: [],
      },
    ];
    // Tổng eqAll = 5 + 3 + 2 = 10; eqPrePlusVip = 3 + 2 = 5; eqVip = 2
    // Rổ 1 = 500.000đ -> 50.000đ/eq
    // Rổ 2 = 400.000đ -> 80.000đ/eq
    // Rổ 3 = 200.000đ -> 100.000đ/eq
    const res = calcBuffetShiftProfit({
      orders, ingredients, stockMovements: [], tiers, closingCounts: {}, dailyFixedCost: 500000, useQuickPoolB: false,
    });
    expect(res.poolStandardCost).toBe(500000);
    expect(res.poolPremiumCost).toBe(400000);
    expect(res.poolVipCost).toBe(200000);
    expect(res.tiers[0].costPerAdultPax).toBe(50000);
    expect(res.tiers[1].costPerAdultPax).toBe(130000);
    expect(res.tiers[2].costPerAdultPax).toBe(230000);
    const sumAllocated = res.tiers.reduce((s, t) => s + t.allocatedCost, 0);
    expect(sumAllocated).toBe(1100000);

    // Chế độ chốt nhanh 5 phút: bỏ qua cân p1_veg (100k), thay bằng 10 eq * 18.000 = 180.000đ
    const quick = calcBuffetShiftProfit({
      orders, ingredients, stockMovements: [], tiers, closingCounts: {}, dailyFixedCost: 500000,
      useQuickPoolB: true, poolBAllowancePerPax: 18000,
    });
    expect(quick.poolStandardCost).toBe(400000 + 180000);
    expect(quick.quickVegAllowanceUsed).toBe(true);
  });

  it('nhận diện đúng các mô hình Buffet tự chọn bán theo vé', () => {
    expect(isBuffetModel('buffet')).toBe(true);
    expect(isBuffetModel('buffet_skewer')).toBe(true);
    expect(isBuffetModel('set_combo')).toBe(false);
    expect(isBuffetModel('milk_tea')).toBe(false);
  });

  it('tính lãi Buffet 69K–79K bằng phương pháp quét xuất bịch ra quầy (tray_issue) và phân tích nâng vé +10K', () => {
    const tiers: BuffetTierConfig[] = [
      { id: 'standard', name: 'Vé Viên Chiên 69K', shortName: '69K', adultPrice: 69000, childPrice: 39000, targetCostPerAdult: 25000, color: '#D95D39', highlights: '' },
      { id: 'premium', name: 'Vé + Lẩu Viên 79K', shortName: '79K', adultPrice: 79000, childPrice: 49000, targetCostPerAdult: 33000, color: '#1F7A5A', highlights: '' },
    ];
    const ingredients: Ingredient[] = [
      // Tồn nguyên bịch trong tủ đông rất lớn nhưng không được tính vào chi phí hôm nay cho đến khi quét xuất quầy
      makeIngredient({ id: 'sk_fish', name: 'Cá viên bịch', usageUnit: 'bịch', unitCost: 60000, currentStock: 50, buffetPool: 'pool_standard' }),
      makeIngredient({ id: 'sk_broth', name: 'Gói lẩu Thái', usageUnit: 'gói', unitCost: 20000, currentStock: 40, buffetPool: 'pool_premium' }),
    ];
    const movements: StockMovement[] = [
      // Quét xuất 8 bịch cá viên (480.000đ) ra quầy chung & 4 gói lẩu (80.000đ) ra quầy nâng cấp
      { id: 'm1', createdAt: new Date().toISOString(), ingredientId: 'sk_fish', ingredientName: 'Cá viên bịch', type: 'tray_out', qtyChange: -8, unitCost: 60000, totalValue: -480000 },
      { id: 'm2', createdAt: new Date().toISOString(), ingredientId: 'sk_broth', ingredientName: 'Gói lẩu Thái', type: 'tray_out', qtyChange: -4, unitCost: 20000, totalValue: -80000 },
      // Phiếu nhập kho không ảnh hưởng COGS trong chế độ tray_issue
      { id: 'm3', createdAt: new Date().toISOString(), ingredientId: 'sk_fish', ingredientName: 'Cá viên bịch', type: 'stock_in', qtyChange: 20, unitCost: 60000, totalValue: 1200000 },
    ];
    const orders: Order[] = [
      {
        id: 'o1', orderCode: 'HD1', createdAt: new Date().toISOString(), modelId: 'buffet_skewer', orderType: 'dine_in',
        channelId: 'dine_in', channelName: 'Tại quán', pax: 20,
        items: [
          // 10 khách vé 69K + 10 khách vé 79K -> eqAll = 20, eqPre = 10
          { lineId: '1', menuItemId: 'v69', name: 'Vé 69K', quantity: 10, unitPrice: 69000, recipeMultiplier: 1, selectedToppings: [], unitCogs: 0, isBuffetPackage: true, buffetTierId: 'standard' },
          { lineId: '2', menuItemId: 'v79', name: 'Vé 79K', quantity: 10, unitPrice: 79000, recipeMultiplier: 1, selectedToppings: [], unitCogs: 0, isBuffetPackage: true, buffetTierId: 'premium' },
        ],
        subtotal: 1480000, discountAmount: 0, finalTotal: 1480000, commissionPercent: 0, commissionAmount: 0,
        totalCogs: 0, grossProfit: 0, netContribution: 0, paymentMethod: 'cash', status: 'completed', deductions: [],
      },
    ];
    const res = calcBuffetShiftProfit({
      orders, ingredients, stockMovements: movements, tiers, closingCounts: {}, dailyFixedCost: 300000, costingMode: 'tray_issue',
    });
    expect(res.costingMode).toBe('tray_issue');
    expect(res.trayOutPackCount).toBe(12);
    expect(res.poolStandardCost).toBe(480000); // 24.000đ / eq
    expect(res.poolPremiumCost).toBe(80000); // 8.000đ / eq
    expect(res.tiers[0].costPerAdultPax).toBe(24000);
    expect(res.tiers[1].costPerAdultPax).toBe(32000);
    expect(res.upgradeDeltas).toHaveLength(1);
    expect(res.upgradeDeltas[0].upgradePriceDelta).toBe(10000);
    expect(res.upgradeDeltas[0].extraCostPerAdultPax).toBe(8000);
    expect(res.upgradeDeltas[0].extraProfitPerAdultPax).toBe(2000);
    expect(res.upgradeDeltas[0].isProfitable).toBe(true);
  });

  it('nhận diện dịch vụ Combo Buffet bật/tắt trên mọi mô hình và tính đúng đơn kết hợp BOM + Buffet', () => {
    const sampleTier: BuffetTierConfig = {
      id: 'standard',
      name: 'Vé Buffet 69K',
      shortName: 'Vé 69K',
      adultPrice: 69000,
      childPrice: 39000,
      targetCostPerAdult: 26000,
      color: '#1F7A5A',
      highlights: '',
    };

    expect(isBuffetServiceActive({ modelId: 'snacks', buffetTiers: undefined })).toBe(false);
    expect(
      isBuffetServiceActive({
        modelId: 'snacks',
        buffetService: { enabled: true, name: 'Buffet Viên Chiên', costingMode: 'tray_issue' },
        buffetTiers: [sampleTier],
      })
    ).toBe(true);
    expect(
      getEffectiveBuffetCostingMode({
        modelId: 'milk_tea',
        buffetService: { enabled: true, name: 'Buffet Topping', costingMode: 'tray_issue' },
      })
    ).toBe('tray_issue');
    expect(
      getEffectiveBuffetCostingMode({
        modelId: 'buffet',
        buffetService: undefined,
        buffetCostingMode: undefined,
      })
    ).toBe('periodic_weigh');

    const res = calcBuffetShiftProfit({
      orders: [
        {
          id: 'o_mix',
          orderCode: 'HD-MIX',
          createdAt: new Date().toISOString(),
          modelId: 'milk_tea',
          orderType: 'dine_in',
          channelId: 'dine_in',
          channelName: 'Tại quán',
          pax: 2,
          items: [
            // 2 vé buffet (69K) + 1 ly trà sữa thường BOM (35K, vốn 12K)
            { lineId: 't1', menuItemId: 'v69', name: 'Vé 69K', quantity: 2, unitPrice: 69000, recipeMultiplier: 1, selectedToppings: [], unitCogs: 26000, isBuffetPackage: true, buffetTierId: 'standard' },
            { lineId: 'a1', menuItemId: 'ts1', name: 'Trà sữa thường', quantity: 1, unitPrice: 35000, recipeMultiplier: 1, selectedToppings: [], unitCogs: 12000 },
          ],
          subtotal: 173000,
          discountAmount: 0,
          finalTotal: 173000,
          commissionPercent: 0,
          commissionAmount: 0,
          totalCogs: 64000,
          grossProfit: 109000,
          netContribution: 109000,
          paymentMethod: 'cash',
          status: 'completed',
          deductions: [],
        },
      ],
      ingredients: [
        makeIngredient({ id: 'p_std', name: 'Bịch topping', usageUnit: 'bịch', unitCost: 50000, currentStock: 10, buffetPool: 'pool_standard' }),
      ],
      stockMovements: [
        { id: 'mv1', createdAt: new Date().toISOString(), ingredientId: 'p_std', ingredientName: 'Bịch topping', type: 'tray_out', qtyChange: -1, unitCost: 50000, totalValue: -50000 },
      ],
      tiers: [sampleTier],
      closingCounts: {},
      dailyFixedCost: 0,
      costingMode: 'tray_issue',
    });

    // Tách bạch doanh thu vé (138K) và món thường BOM (35K), không cộng trùng giá vốn
    expect(res.totalTicketRevenue).toBe(138000);
    expect(res.totalAddonRevenue).toBe(35000);
    expect(res.poolStandardCost).toBe(50000);
    expect(res.addonDirectCost).toBe(12000);
    expect(res.totalActualCogs).toBe(62000);
  });

  it('ưu tiên tính giá vốn BOM bình thường khi món đã có định lượng nguyên liệu chính', () => {
    const ticketWithoutBom: MenuItem = {
      id: 'bf_1',
      name: 'Vé Buffet 69K',
      category: 'Combo Buffet',
      price: 69000,
      imageEmoji: '🍢',
      description: '',
      active: true,
      isBuffetPackage: true,
      buffetTierId: 'standard',
      recipe: [],
      takeawayPackaging: [],
    };
    const ticketWithBom: MenuItem = {
      ...ticketWithoutBom,
      recipe: [{ ingredientId: 'ing_1', qty: 100 }],
    };

    expect(usesBuffetPoolCosting(ticketWithoutBom)).toBe(true);
    expect(usesBuffetPoolCosting(ticketWithBom)).toBe(false);
    expect(usesBuffetPoolCosting(null)).toBe(false);
  });

  it('thống kê chính xác vé Buffet theo từng lượt khách', () => {
    const orders: Order[] = [
      {
        id: 't1',
        orderCode: 'HD01',
        createdAt: '2026-12-29T10:00:00.000Z',
        modelId: 'buffet_skewer',
        orderType: 'dine_in',
        channelId: 'dine_in',
        channelName: 'Tại quán',
        pax: 4,
        items: [
          { lineId: '1', menuItemId: 'skv_69_a', name: 'Vé Buffet Tiêu Chuẩn 69K', quantity: 2, unitPrice: 69000, recipeMultiplier: 1, selectedToppings: [], unitCogs: 0, isBuffetPackage: true },
          { lineId: '2', menuItemId: 'skv_69_c', name: 'Vé Buffet Trẻ Em 49K', quantity: 2, unitPrice: 49000, recipeMultiplier: 1, selectedToppings: [], unitCogs: 0, isBuffetPackage: true, isChildTicket: true },
        ],
        subtotal: 236000,
        discountAmount: 0,
        finalTotal: 236000,
        commissionPercent: 0,
        commissionAmount: 0,
        totalCogs: 0,
        grossProfit: 236000,
        netContribution: 236000,
        paymentMethod: 'cash',
        status: 'completed',
        deductions: [],
      },
      {
        id: 't2',
        orderCode: 'HD02',
        createdAt: '2026-12-29T11:00:00.000Z',
        modelId: 'buffet_skewer',
        orderType: 'dine_in',
        channelId: 'dine_in',
        channelName: 'Tại quán',
        pax: 2,
        items: [
          { lineId: '3', menuItemId: 'skv_79_a', name: 'Vé Buffet Nâng Cao (+Lẩu) 79K', quantity: 2, unitPrice: 79000, recipeMultiplier: 1, selectedToppings: [], unitCogs: 0, isBuffetPackage: true },
        ],
        subtotal: 158000,
        discountAmount: 0,
        finalTotal: 158000,
        commissionPercent: 0,
        commissionAmount: 0,
        totalCogs: 0,
        grossProfit: 158000,
        netContribution: 158000,
        paymentMethod: 'vietqr',
        status: 'completed',
        deductions: [],
      },
    ];

    const report = calcBuffetTurnReport(orders);
    expect(report.totalTurns).toBe(2);
    expect(report.totalTickets).toBe(6);
    expect(report.avgTicketsPerTurn).toBe(3);
    expect(report.totalRevenue).toBe(394000);
    expect(report.turns[0].turnNumber).toBe(1);
    expect(report.turns[0].totalTickets).toBe(4);
    expect(report.turns[1].turnNumber).toBe(2);
    expect(report.turns[1].totalTickets).toBe(2);
    expect(report.byTicketType).toHaveLength(3);
  });
});
