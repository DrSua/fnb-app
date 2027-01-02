import { describe, expect, it } from 'vitest';
import { FinanceEntry, Order } from '../types/fnb';
import { calcFinanceBarSeries, calcMonthlyFinanceSummary } from './finance';

function makeOrder(overrides: Partial<Order>): Order {
  return {
    id: overrides.id ?? 'o1',
    orderCode: overrides.orderCode ?? 'HD001',
    createdAt: overrides.createdAt ?? '2027-01-03T10:00:00.000Z',
    modelId: 'buffet_skewer',
    orderType: 'dine_in',
    channelId: 'dine_in',
    channelName: 'Tại quán',
    branchId: overrides.branchId ?? 'cn1',
    pax: 2,
    items: [],
    subtotal: 200000,
    discountAmount: 0,
    finalTotal: overrides.finalTotal ?? 200000,
    commissionPercent: 0,
    commissionAmount: overrides.commissionAmount ?? 0,
    totalCogs: overrides.totalCogs ?? 80000,
    grossProfit: 120000,
    netContribution: 120000,
    paymentMethod: 'cash',
    status: overrides.status ?? 'completed',
    deductions: [],
  };
}

function makeEntry(overrides: Partial<FinanceEntry>): FinanceEntry {
  return {
    id: overrides.id ?? 'fe1',
    date: overrides.date ?? '2027-01-02',
    type: overrides.type ?? 'expense',
    category: overrides.category ?? 'rent',
    title: overrides.title ?? 'Tiền mặt bằng',
    amount: overrides.amount ?? 5000000,
    branchId: overrides.branchId ?? 'cn1',
    createdAt: overrides.createdAt ?? '2027-01-02T08:00:00.000Z',
  };
}

describe('calcMonthlyFinanceSummary', () => {
  it('combines sales, other income, auto COGS/commission, and manual expense categories', () => {
    const orders: Order[] = [
      makeOrder({ id: 'o1', finalTotal: 500000, totalCogs: 200000, commissionAmount: 50000, branchId: 'cn1' }),
      makeOrder({ id: 'o2', finalTotal: 300000, totalCogs: 100000, commissionAmount: 0, branchId: 'cn2' }),
      makeOrder({ id: 'o3', finalTotal: 999999, status: 'voided', branchId: 'cn1' }),
      makeOrder({ id: 'o4', createdAt: '2026-12-15T10:00:00.000Z', finalTotal: 400000, totalCogs: 150000 }),
    ];
    const financeEntries: FinanceEntry[] = [
      makeEntry({ id: 'f1', type: 'income', category: 'sales_other', amount: 100000, branchId: 'cn1' }),
      makeEntry({ id: 'f2', type: 'expense', category: 'salary', amount: 300000, branchId: 'cn1' }),
      makeEntry({ id: 'f3', type: 'expense', category: 'rent', amount: 250000, branchId: 'cn1' }),
      makeEntry({ id: 'f4', type: 'expense', category: 'utilities', amount: 80000, branchId: 'cn1' }),
      makeEntry({ id: 'f5', type: 'expense', category: 'ingredient', amount: 70000, branchId: 'cn1' }),
      makeEntry({ id: 'f6', type: 'expense', category: 'other_expense', amount: 20000, branchId: 'cn2' }),
    ];

    const summary = calcMonthlyFinanceSummary(
      { orders, financeEntries },
      { year: 2027, month: 1, branchId: 'all' }
    );

    expect(summary.salesRevenue).toBe(800000);
    expect(summary.otherIncome).toBe(100000);
    expect(summary.totalIncome).toBe(900000);

    const byCat = new Map(summary.expenseRows.map((r) => [r.category, r]));
    expect(byCat.get('ingredient')?.autoAmount).toBe(300000);
    expect(byCat.get('ingredient')?.manualAmount).toBe(70000);
    expect(byCat.get('ingredient')?.totalAmount).toBe(370000);
    expect(byCat.get('marketing_fee')?.autoAmount).toBe(50000);
    expect(byCat.get('salary')?.totalAmount).toBe(300000);
    expect(byCat.get('rent')?.totalAmount).toBe(250000);
    expect(byCat.get('utilities')?.totalAmount).toBe(80000);
    expect(byCat.get('other_expense')?.totalAmount).toBe(20000);

    expect(summary.totalExpense).toBe(1070000);
    expect(summary.netProfit).toBe(-170000);
  });

  it('filters strictly by branchId and allowedBranchIds', () => {
    const orders = [
      makeOrder({ id: 'o1', branchId: 'cn1', finalTotal: 500000, totalCogs: 200000 }),
      makeOrder({ id: 'o2', branchId: 'cn2', finalTotal: 300000, totalCogs: 100000 }),
    ];
    const financeEntries = [
      makeEntry({ id: 'f1', branchId: 'cn1', amount: 150000, category: 'salary' }),
      makeEntry({ id: 'f2', branchId: 'cn2', amount: 90000, category: 'salary' }),
    ];

    const s = calcMonthlyFinanceSummary(
      { orders, financeEntries },
      { year: 2027, month: 1, branchId: 'all', allowedBranchIds: ['cn2'] }
    );
    expect(s.salesRevenue).toBe(300000);
    expect(s.totalExpense).toBe(190000);
    expect(s.netProfit).toBe(110000);
  });
});

describe('calcFinanceBarSeries', () => {
  it('aggregates day, week, and month series accurately', () => {
    const orders = [
      makeOrder({ id: 'o1', createdAt: '2027-01-03T11:00:00.000Z', finalTotal: 400000, totalCogs: 150000 }),
      makeOrder({ id: 'o2', createdAt: '2026-12-20T11:00:00.000Z', finalTotal: 250000, totalCogs: 100000 }),
    ];
    const financeEntries = [
      makeEntry({ id: 'f1', date: '2027-01-03', type: 'expense', category: 'utilities', amount: 50000 }),
    ];
    const anchor = new Date(2027, 0, 3);

    const days = calcFinanceBarSeries({ orders, financeEntries }, { granularity: 'day', anchorDate: anchor });
    expect(days).toHaveLength(7);
    expect(days[6].revenue).toBe(400000);
    expect(days[6].expense).toBe(200000);
    expect(days[6].net).toBe(200000);

    const weeks = calcFinanceBarSeries({ orders, financeEntries }, { granularity: 'week', anchorDate: anchor });
    expect(weeks).toHaveLength(6);
    expect(weeks[5].label).toBe('Tuần này');
    expect(weeks[5].revenue).toBe(400000);

    const months = calcFinanceBarSeries({ orders, financeEntries }, { granularity: 'month', anchorDate: anchor });
    expect(months).toHaveLength(6);
    expect(months[5].label).toBe('T1');
    expect(months[5].revenue).toBe(400000);
    expect(months[4].label).toBe('T12');
    expect(months[4].revenue).toBe(250000);
  });
});
