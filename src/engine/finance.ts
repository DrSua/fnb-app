import { FinanceCategoryId, FinanceEntry, FinanceEntryType, Order, StoreState } from '../types/fnb';
import { DonutSlice } from '../components/Overview/OverviewCharts';

export interface FinanceCategoryMeta {
  id: FinanceCategoryId;
  type: FinanceEntryType;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  autoHint?: string;
}

export const FINANCE_CATEGORY_META: Record<FinanceCategoryId, FinanceCategoryMeta> = {
  sales_other: {
    id: 'sales_other',
    type: 'income',
    label: 'Thu khác',
    shortLabel: 'Thu khác',
    description: 'Thu phụ, hoàn tiền NCC, bán phế liệu / vỏ chai...',
    color: '#1F7A5A',
  },
  ingredient: {
    id: 'ingredient',
    type: 'expense',
    label: 'Nguyên liệu / Nhập hàng',
    shortLabel: 'Nguyên liệu',
    description: 'Tự cộng giá vốn đơn bán + khoản chi mua thêm ghi tay',
    color: '#D95D39',
    autoHint: 'Gồm giá vốn tự động từ đơn hàng',
  },
  salary: {
    id: 'salary',
    type: 'expense',
    label: 'Lương nhân viên',
    shortLabel: 'Lương NV',
    description: 'Lương tháng, ca part-time, thưởng KPI',
    color: '#2563EB',
  },
  rent: {
    id: 'rent',
    type: 'expense',
    label: 'Mặt bằng',
    shortLabel: 'Mặt bằng',
    description: 'Tiền thuê quán, phí quản lý / giữ xe',
    color: '#7B3458',
  },
  utilities: {
    id: 'utilities',
    type: 'expense',
    label: 'Điện – Nước – Internet',
    shortLabel: 'Điện nước',
    description: 'Điện, nước, Wi-Fi, gas bếp, rác',
    color: '#0D9488',
  },
  marketing_fee: {
    id: 'marketing_fee',
    type: 'expense',
    label: 'Phí sàn & Marketing',
    shortLabel: 'Sàn & MKT',
    description: 'Tự cộng phí ShopeeFood / GrabFood + quảng cáo, khuyến mãi',
    color: '#C87F0E',
    autoHint: 'Gồm phí sàn tự động từ đơn App',
  },
  other_expense: {
    id: 'other_expense',
    type: 'expense',
    label: 'Chi khác',
    shortLabel: 'Chi khác',
    description: 'Sửa chữa, dụng cụ, túi rác, hóa chất vệ sinh...',
    color: '#665E55',
  },
};

export const EXPENSE_CATEGORY_ORDER: FinanceCategoryId[] = [
  'ingredient',
  'salary',
  'rent',
  'utilities',
  'marketing_fee',
  'other_expense',
];

export interface ExpenseBreakdownRow {
  category: FinanceCategoryId;
  label: string;
  shortLabel: string;
  color: string;
  autoAmount: number;
  manualAmount: number;
  totalAmount: number;
  sharePercent: number;
  autoHint?: string;
}

export interface MonthlyFinanceSummary {
  year: number;
  month: number; // 1..12
  salesRevenue: number;
  otherIncome: number;
  totalIncome: number;
  expenseRows: ExpenseBreakdownRow[];
  totalExpense: number;
  netProfit: number;
  netMarginPercent: number;
  overviewDonutSlices: DonutSlice[];
  expenseDonutSlices: DonutSlice[];
  entriesInMonth: FinanceEntry[];
}

export type FinanceGranularity = 'day' | 'week' | 'month';

export interface FinanceBarPoint {
  key: string;
  label: string;
  fullLabel: string;
  revenue: number;
  expense: number;
  net: number;
}

function inBranchScope(
  itemBranchId: string | undefined,
  branchId: string,
  allowedBranchIds: string[] | null
): boolean {
  if (allowedBranchIds !== null) {
    if (!itemBranchId) return allowedBranchIds.includes('cn1') || allowedBranchIds.length > 0;
    if (!allowedBranchIds.includes(itemBranchId)) return false;
  }
  if (branchId === 'all') return true;
  const effective = itemBranchId || 'cn1';
  return effective === branchId;
}

function parseEntryDate(dateStr: string): Date {
  const parts = dateStr.split('-').map(Number);
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date(dateStr);
}

function formatDayMonth(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function filterOrdersAndEntries(
  orders: Order[],
  entries: FinanceEntry[],
  start: Date,
  end: Date,
  branchId: string,
  allowedBranchIds: string[] | null
) {
  const tStart = start.getTime();
  const tEnd = end.getTime();

  const matchedOrders = orders.filter((o) => {
    if (o.status !== 'completed') return false;
    if (!inBranchScope(o.branchId, branchId, allowedBranchIds)) return false;
    const t = new Date(o.createdAt).getTime();
    return t >= tStart && t <= tEnd;
  });

  const matchedEntries = entries.filter((e) => {
    if (!inBranchScope(e.branchId, branchId, allowedBranchIds)) return false;
    const d = parseEntryDate(e.date).getTime();
    return d >= tStart && d <= tEnd;
  });

  return { matchedOrders, matchedEntries };
}

export function calcMonthlyFinanceSummary(
  state: Pick<StoreState, 'orders' | 'financeEntries'>,
  opts: {
    year: number;
    month: number; // 1..12
    branchId?: string;
    allowedBranchIds?: string[] | null;
  }
): MonthlyFinanceSummary {
  const { year, month, branchId = 'all', allowedBranchIds = null } = opts;
  const start = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const end = new Date(year, month, 0, 23, 59, 59, 999);

  const { matchedOrders, matchedEntries } = filterOrdersAndEntries(
    state.orders,
    state.financeEntries ?? [],
    start,
    end,
    branchId,
    allowedBranchIds
  );

  const salesRevenue = matchedOrders.reduce((s, o) => s + o.finalTotal, 0);
  const autoCogs = matchedOrders.reduce((s, o) => s + o.totalCogs, 0);
  const autoCommission = matchedOrders.reduce((s, o) => s + o.commissionAmount, 0);

  let otherIncome = 0;
  const manualExpenseByCat: Record<FinanceCategoryId, number> = {
    sales_other: 0,
    ingredient: 0,
    salary: 0,
    rent: 0,
    utilities: 0,
    marketing_fee: 0,
    other_expense: 0,
  };

  for (const e of matchedEntries) {
    if (e.type === 'income') {
      otherIncome += e.amount;
    } else {
      manualExpenseByCat[e.category] = (manualExpenseByCat[e.category] ?? 0) + e.amount;
    }
  }

  const totalIncome = salesRevenue + otherIncome;

  const rawRows = EXPENSE_CATEGORY_ORDER.map((cat) => {
    const meta = FINANCE_CATEGORY_META[cat];
    const autoAmount = cat === 'ingredient' ? autoCogs : cat === 'marketing_fee' ? autoCommission : 0;
    const manualAmount = manualExpenseByCat[cat] ?? 0;
    return {
      category: cat,
      label: meta.label,
      shortLabel: meta.shortLabel,
      color: meta.color,
      autoAmount,
      manualAmount,
      totalAmount: autoAmount + manualAmount,
      autoHint: meta.autoHint,
    };
  });

  const totalExpense = rawRows.reduce((s, r) => s + r.totalAmount, 0);
  const expenseRows: ExpenseBreakdownRow[] = rawRows.map((r) => ({
    ...r,
    sharePercent: totalExpense > 0 ? (r.totalAmount / totalExpense) * 100 : 0,
  }));

  const netProfit = totalIncome - totalExpense;
  const netMarginPercent = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;

  const overviewDonutSlices: DonutSlice[] = [];
  if (totalExpense > 0) {
    overviewDonutSlices.push({
      id: 'total_expense',
      label: 'Tổng chi phí',
      value: totalExpense,
      color: '#D95D39',
    });
  }
  if (netProfit > 0) {
    overviewDonutSlices.push({
      id: 'net_profit',
      label: 'Lãi ròng giữ lại',
      value: netProfit,
      color: '#1F7A5A',
    });
  } else if (totalIncome > 0 && netProfit < 0) {
    overviewDonutSlices.push({
      id: 'net_loss',
      label: 'Phần vượt thu (lỗ)',
      value: Math.abs(netProfit),
      color: '#C93B3B',
    });
  }

  const expenseDonutSlices: DonutSlice[] = expenseRows
    .filter((r) => r.totalAmount > 0)
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .map((r) => ({
      id: r.category,
      label: r.shortLabel,
      value: r.totalAmount,
      color: r.color,
    }));

  const entriesInMonth = [...matchedEntries].sort((a, b) => {
    const dDiff = b.date.localeCompare(a.date);
    return dDiff !== 0 ? dDiff : b.createdAt.localeCompare(a.createdAt);
  });

  return {
    year,
    month,
    salesRevenue,
    otherIncome,
    totalIncome,
    expenseRows,
    totalExpense,
    netProfit,
    netMarginPercent,
    overviewDonutSlices,
    expenseDonutSlices,
    entriesInMonth,
  };
}

export function calcFinanceBarSeries(
  state: Pick<StoreState, 'orders' | 'financeEntries'>,
  opts: {
    granularity: FinanceGranularity;
    anchorDate?: Date;
    branchId?: string;
    allowedBranchIds?: string[] | null;
  }
): FinanceBarPoint[] {
  const { granularity, branchId = 'all', allowedBranchIds = null } = opts;
  const anchor = startOfDay(opts.anchorDate ?? new Date());
  const entries = state.financeEntries ?? [];
  const points: FinanceBarPoint[] = [];

  if (granularity === 'day') {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(anchor);
      d.setDate(d.getDate() - i);
      const { matchedOrders, matchedEntries } = filterOrdersAndEntries(
        state.orders,
        entries,
        startOfDay(d),
        endOfDay(d),
        branchId,
        allowedBranchIds
      );
      const rev =
        matchedOrders.reduce((s, o) => s + o.finalTotal, 0) +
        matchedEntries.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0);
      const exp =
        matchedOrders.reduce((s, o) => s + o.totalCogs + o.commissionAmount, 0) +
        matchedEntries.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
      const lbl = formatDayMonth(d);
      points.push({
        key: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`,
        label: lbl,
        fullLabel: `Ngày ${lbl}/${d.getFullYear()}`,
        revenue: rev,
        expense: exp,
        net: rev - exp,
      });
    }
    return points;
  }

  if (granularity === 'week') {
    // Đầu tuần theo Thứ Hai
    const dayOfWeek = anchor.getDay();
    const diffToMon = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const currentMon = new Date(anchor);
    currentMon.setDate(currentMon.getDate() - diffToMon);

    for (let i = 5; i >= 0; i--) {
      const wkStart = new Date(currentMon);
      wkStart.setDate(wkStart.getDate() - i * 7);
      const wkEnd = new Date(wkStart);
      wkEnd.setDate(wkEnd.getDate() + 6);
      const { matchedOrders, matchedEntries } = filterOrdersAndEntries(
        state.orders,
        entries,
        startOfDay(wkStart),
        endOfDay(wkEnd),
        branchId,
        allowedBranchIds
      );
      const rev =
        matchedOrders.reduce((s, o) => s + o.finalTotal, 0) +
        matchedEntries.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0);
      const exp =
        matchedOrders.reduce((s, o) => s + o.totalCogs + o.commissionAmount, 0) +
        matchedEntries.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
      const shortRange = `${formatDayMonth(wkStart)}–${formatDayMonth(wkEnd)}`;
      points.push({
        key: `w-${wkStart.getFullYear()}-${wkStart.getMonth() + 1}-${wkStart.getDate()}`,
        label: i === 0 ? 'Tuần này' : `T-${i}`,
        fullLabel: `Tuần ${shortRange}`,
        revenue: rev,
        expense: exp,
        net: rev - exp,
      });
    }
    return points;
  }

  // granularity === 'month' (6 tháng gần nhất)
  for (let i = 5; i >= 0; i--) {
    const mDate = new Date(anchor.getFullYear(), anchor.getMonth() - i, 1);
    const mStart = new Date(mDate.getFullYear(), mDate.getMonth(), 1, 0, 0, 0, 0);
    const mEnd = new Date(mDate.getFullYear(), mDate.getMonth() + 1, 0, 23, 59, 59, 999);
    const { matchedOrders, matchedEntries } = filterOrdersAndEntries(
      state.orders,
      entries,
      mStart,
      mEnd,
      branchId,
      allowedBranchIds
    );
    const rev =
      matchedOrders.reduce((s, o) => s + o.finalTotal, 0) +
      matchedEntries.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0);
    const exp =
      matchedOrders.reduce((s, o) => s + o.totalCogs + o.commissionAmount, 0) +
      matchedEntries.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
    const mNum = mDate.getMonth() + 1;
    points.push({
      key: `m-${mDate.getFullYear()}-${mNum}`,
      label: `T${mNum}`,
      fullLabel: `Tháng ${String(mNum).padStart(2, '0')}/${mDate.getFullYear()}`,
      revenue: rev,
      expense: exp,
      net: rev - exp,
    });
  }
  return points;
}
