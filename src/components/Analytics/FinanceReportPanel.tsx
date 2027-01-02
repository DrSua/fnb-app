import React, { useMemo, useState } from 'react';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { FinanceCategoryId, FinanceEntry, FinanceEntryType, StoreState } from '../../types/fnb';
import { DEFAULT_BRANCHES } from '../../data/seedData';
import {
  calcFinanceBarSeries,
  calcMonthlyFinanceSummary,
  EXPENSE_CATEGORY_ORDER,
  FINANCE_CATEGORY_META,
  FinanceGranularity,
} from '../../engine/finance';
import { formatCompactVnd, formatVnd } from '../../utils/format';
import { MoneyInput } from '../common/MoneyInput';
import { DonutChartCard } from '../Overview/OverviewCharts';
import { FinanceBarChartCard } from './FinanceBarChartCard';

interface FinanceReportPanelProps {
  state: StoreState;
  canViewProfit?: boolean;
  allowedBranchIds?: string[] | null;
  onAddEntry: (entry: Omit<FinanceEntry, 'id' | 'createdAt'>) => void;
  onDeleteEntry: (id: string) => void;
}

function toDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const FinanceReportPanel: React.FC<FinanceReportPanelProps> = ({
  state,
  canViewProfit = true,
  allowedBranchIds = null,
  onAddEntry,
  onDeleteEntry,
}) => {
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [branchId, setBranchId] = useState<string>('all');
  const [granularity, setGranularity] = useState<FinanceGranularity>('month');
  const [donutMode, setDonutMode] = useState<'overview' | 'breakdown'>('overview');

  // Modal ghi Thu / Chi
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryType, setEntryType] = useState<FinanceEntryType>('expense');
  const [entryCategory, setEntryCategory] = useState<FinanceCategoryId>('salary');
  const [entryTitle, setEntryTitle] = useState('');
  const [entryAmount, setEntryAmount] = useState<number>(0);
  const [entryDate, setEntryDate] = useState<string>(() => toDateInput(now));
  const [entryBranchId, setEntryBranchId] = useState<string>(state.settings.activeBranchId || 'cn1');
  const [entryNote, setEntryNote] = useState('');

  const allBranches = useMemo(
    () => (state.settings.branches?.length ? state.settings.branches : DEFAULT_BRANCHES),
    [state.settings.branches]
  );

  const branches = useMemo(
    () => (allowedBranchIds === null ? allBranches : allBranches.filter((b) => allowedBranchIds.includes(b.id))),
    [allBranches, allowedBranchIds]
  );

  const effectiveBranchId =
    allowedBranchIds !== null && branchId === 'all' && branches.length === 1 ? branches[0].id : branchId;

  const summary = useMemo(
    () =>
      calcMonthlyFinanceSummary(state, {
        year: selectedYear,
        month: selectedMonth,
        branchId: effectiveBranchId,
        allowedBranchIds,
      }),
    [state, selectedYear, selectedMonth, effectiveBranchId, allowedBranchIds]
  );

  const barPoints = useMemo(
    () =>
      calcFinanceBarSeries(state, {
        granularity,
        anchorDate: new Date(),
        branchId: effectiveBranchId,
        allowedBranchIds,
      }),
    [state, granularity, effectiveBranchId, allowedBranchIds]
  );

  const branchNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const b of allBranches) m.set(b.id, b.name);
    return m;
  }, [allBranches]);

  const shiftMonth = (delta: number) => {
    const d = new Date(selectedYear, selectedMonth - 1 + delta, 1);
    setSelectedYear(d.getFullYear());
    setSelectedMonth(d.getMonth() + 1);
  };

  const openEntryModal = (type: FinanceEntryType, category: FinanceCategoryId) => {
    setEntryType(type);
    setEntryCategory(category);
    setEntryTitle('');
    setEntryAmount(0);
    const defaultDate =
      selectedYear === now.getFullYear() && selectedMonth === now.getMonth() + 1
        ? toDateInput(now)
        : `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`;
    setEntryDate(defaultDate);
    setEntryBranchId(
      effectiveBranchId !== 'all'
        ? effectiveBranchId
        : branches[0]?.id || state.settings.activeBranchId || 'cn1'
    );
    setEntryNote('');
    setEntryModalOpen(true);
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (entryAmount <= 0) return;
    const meta = FINANCE_CATEGORY_META[entryCategory];
    onAddEntry({
      date: entryDate,
      type: entryType,
      category: entryCategory,
      title: entryTitle.trim() || meta.label,
      amount: Math.round(entryAmount),
      branchId: entryBranchId,
      note: entryNote.trim() || undefined,
    });
    setEntryModalOpen(false);
  };

  return (
    <div className="space-y-3.5">
      {/* Bộ lọc tháng, chi nhánh & nút Ghi Thu/Chi nổi bật */}
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-white rounded-2xl border border-[#E5E0D7] px-2 py-2 flex items-center justify-between gap-1 shadow-sm">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="p-1 rounded-lg hover:bg-[#F7F5F0] text-[#665E55]"
              aria-label="Tháng trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-[12.5px] font-black text-[#1E1B18] tabular-nums whitespace-nowrap">
              Tháng {String(selectedMonth).padStart(2, '0')}/{selectedYear}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="p-1 rounded-lg hover:bg-[#F7F5F0] text-[#665E55]"
              aria-label="Tháng sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5E0D7] px-3 py-2 flex items-center gap-1.5 shadow-sm min-w-0">
            <Building2 className="w-4 h-4 text-[#1F7A5A] shrink-0" />
            <select
              value={effectiveBranchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full bg-transparent text-[12px] font-extrabold text-[#1E1B18] focus:outline-none truncate"
              aria-label="Chi nhánh báo cáo tài chính"
            >
              {(allowedBranchIds === null || branches.length > 1) && (
                <option value="all">
                  {allowedBranchIds === null ? 'Tất cả chi nhánh' : 'Chi nhánh được giao'}
                </option>
              )}
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openEntryModal('expense', 'salary')}
          className="w-full py-3 rounded-2xl bg-[#14110E] hover:bg-[#2A2319] text-[#F3CF6B] border border-[#D4AF37]/45 text-[14px] font-black flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all"
        >
          <Plus className="w-5 h-5" />
          Ghi khoản Thu / Chi mới
        </button>
      </div>

      {/* 3 KPI tổng hợp tháng */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-white rounded-2xl border border-[#E5E0D7] p-3">
          <div className="text-[10.5px] font-semibold text-[#665E55]">Tổng thu</div>
          <div className="text-[17px] sm:text-xl font-black text-[#1F7A5A] mt-0.5 tabular-nums truncate">
            {formatCompactVnd(summary.totalIncome)}
          </div>
          <div className="text-[9.5px] text-[#8C8276] truncate">Bán hàng + khác</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E5E0D7] p-3">
          <div className="text-[10.5px] font-semibold text-[#665E55]">Tổng chi</div>
          <div className="text-[17px] sm:text-xl font-black text-[#D95D39] mt-0.5 tabular-nums truncate">
            {formatCompactVnd(summary.totalExpense)}
          </div>
          <div className="text-[9.5px] text-[#8C8276] truncate">Gồm vốn + định phí</div>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-[#F9E498] via-[#E5BE52] to-[#C69320] text-[#14110E] p-3 border border-[#F3D97C]">
          <div className="text-[10.5px] font-semibold text-[#14110E]/75">Lãi ròng</div>
          <div
            className={`text-[17px] sm:text-xl font-black mt-0.5 tabular-nums truncate ${
              !canViewProfit
                ? 'text-[#14110E]/50'
                : summary.netProfit >= 0
                ? 'text-[#14110E]'
                : 'text-[#991B1B]'
            }`}
          >
            {canViewProfit ? formatCompactVnd(summary.netProfit) : '••••'}
          </div>
          <div className="text-[9.5px] font-semibold text-[#14110E]/75 truncate">
            {canViewProfit ? `Biên ${Math.round(summary.netMarginPercent)}%` : 'Chỉ Quản Trị'}
          </div>
        </div>
      </div>

      {/* Biểu đồ cột đôi Doanh thu – Chi phí theo Ngày / Tuần / Tháng */}
      <FinanceBarChartCard
        granularity={granularity}
        onChangeGranularity={setGranularity}
        points={barPoints}
        hideProfit={!canViewProfit}
      />

      {/* Biểu đồ tròn Chi phí – Doanh thu (2 chế độ: Thu–Chi–Lãi | Cơ cấu từng khoản chi) */}
      <DonutChartCard
        title={donutMode === 'overview' ? 'Cơ cấu Chi phí & Lợi nhuận' : 'Tỷ trọng từng khoản chi'}
        subtitle={
          donutMode === 'overview'
            ? `Tổng thu tháng: ${formatVnd(summary.totalIncome)}`
            : `Tổng chi tháng: ${formatVnd(summary.totalExpense)}`
        }
        slices={donutMode === 'overview' ? summary.overviewDonutSlices : summary.expenseDonutSlices}
        centerLabel={donutMode === 'overview' ? 'Tổng thu' : 'Tổng chi'}
        formatDetailValue={formatVnd}
        headerRight={
          <div className="inline-flex bg-[#F7F5F0] p-0.5 rounded-lg border border-[#E5E0D7]">
            <button
              type="button"
              onClick={() => setDonutMode('overview')}
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                donutMode === 'overview' ? 'bg-[#14110E] text-[#F3CF6B]' : 'text-[#665E55]'
              }`}
            >
              Thu–Chi
            </button>
            <button
              type="button"
              onClick={() => setDonutMode('breakdown')}
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                donutMode === 'breakdown' ? 'bg-[#14110E] text-[#F3CF6B]' : 'text-[#665E55]'
              }`}
            >
              Cơ cấu chi
            </button>
          </div>
        }
      />

      {/* Chi tiết Nguồn thu & Chi phí từng khoản trong tháng */}
      <div className="bg-white rounded-2xl border border-[#E5E0D7] overflow-hidden">
        <div className="px-3.5 py-2.5 bg-[#FAF8F5] border-b border-[#EFECE6] flex items-center justify-between">
          <h3 className="font-bold text-[13.5px] text-[#1E1B18]">Nguồn thu tháng này</h3>
          <button
            type="button"
            onClick={() => openEntryModal('income', 'sales_other')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E6F4EE] text-[#1F7A5A] text-[11px] font-bold"
          >
            <Plus className="w-3.5 h-3.5" /> Thu khác
          </button>
        </div>
        <div className="divide-y divide-[#F2EFE9] text-[12.5px]">
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-semibold text-[#1E1B18]">Doanh thu bán hàng</div>
              <div className="text-[10.5px] text-[#8C8276]">Tự cộng từ đơn hoàn thành trong app</div>
            </div>
            <span className="font-black text-[#1F7A5A] tabular-nums shrink-0">
              {formatVnd(summary.salesRevenue)}
            </span>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-semibold text-[#1E1B18]">Thu khác</div>
              <div className="text-[10.5px] text-[#8C8276]">Thu phụ, hoàn tiền NCC, khác...</div>
            </div>
            <span className="font-black text-[#1F7A5A] tabular-nums shrink-0">
              {formatVnd(summary.otherIncome)}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E5E0D7] overflow-hidden">
        <div className="px-3.5 py-2.5 bg-[#FAF8F5] border-b border-[#EFECE6] flex items-center justify-between">
          <h3 className="font-bold text-[13.5px] text-[#1E1B18]">Chi phí từng khoản</h3>
          <span className="text-[12px] font-black text-[#D95D39] tabular-nums">
            {formatVnd(summary.totalExpense)}
          </span>
        </div>
        <div className="divide-y divide-[#F2EFE9]">
          {summary.expenseRows.map((row) => (
            <div key={row.category} className="px-3.5 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: row.color }}
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-[13px] text-[#1E1B18] truncate">{row.label}</div>
                    {(row.autoAmount > 0 || row.manualAmount > 0) && (
                      <div className="text-[10.5px] text-[#8C8276] tabular-nums">
                        {row.autoAmount > 0 && `Tự động ${formatCompactVnd(row.autoAmount)}`}
                        {row.autoAmount > 0 && row.manualAmount > 0 && ' • '}
                        {row.manualAmount > 0 && `Ghi tay ${formatCompactVnd(row.manualAmount)}`}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right tabular-nums">
                    <div className="font-extrabold text-[13px] text-[#1E1B18]">
                      {formatVnd(row.totalAmount)}
                    </div>
                    <div className="text-[10px] text-[#8C8276]">
                      {Math.round(row.sharePercent)}% tổng chi
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEntryModal('expense', row.category)}
                    className="w-7 h-7 rounded-lg bg-[#F7F5F0] hover:bg-[#14110E] hover:text-[#F3CF6B] text-[#1E1B18] flex items-center justify-center transition-colors"
                    aria-label={`Thêm ${row.label}`}
                    title={`Ghi thêm ${row.label}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-[#EFECE6] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, row.sharePercent)}%`,
                    backgroundColor: row.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sổ Thu – Chi ghi tay tháng này */}
      <div className="bg-white rounded-2xl border border-[#E5E0D7] overflow-hidden">
        <div className="px-3.5 py-2.5 bg-[#FAF8F5] border-b border-[#EFECE6] flex items-center justify-between">
          <h3 className="font-bold text-[13.5px] text-[#1E1B18]">
            Sổ ghi Thu – Chi ({summary.entriesInMonth.length})
          </h3>
        </div>
        {summary.entriesInMonth.length === 0 ? (
          <div className="p-5 text-center text-[12px] text-[#8C8276]">
            Chưa có khoản ghi tay nào trong tháng {String(selectedMonth).padStart(2, '0')}/{selectedYear}. Bấm{' '}
            <strong>&ldquo;Ghi khoản Thu / Chi mới&rdquo;</strong> để thêm lương, mặt bằng, điện nước...
          </div>
        ) : (
          <div className="divide-y divide-[#F2EFE9]">
            {summary.entriesInMonth.map((entry) => {
              const meta = FINANCE_CATEGORY_META[entry.category];
              const isInc = entry.type === 'income';
              return (
                <div key={entry.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-1.5">
                      <span
                        className="px-1.5 py-0.5 rounded-full text-[9.5px] font-bold text-white shrink-0"
                        style={{ backgroundColor: meta.color }}
                      >
                        {meta.shortLabel}
                      </span>
                      <span className="font-bold text-[13px] text-[#1E1B18] truncate">
                        {entry.title}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-[#8C8276] mt-0.5">
                      {entry.date.split('-').reverse().join('/')}
                      {entry.branchId && branchNameMap.get(entry.branchId)
                        ? ` • ${branchNameMap.get(entry.branchId)}`
                        : ''}
                      {entry.note ? ` • ${entry.note}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`font-extrabold text-[13px] tabular-nums ${
                        isInc ? 'text-[#1F7A5A]' : 'text-[#D95D39]'
                      }`}
                    >
                      {isInc ? '+' : '−'}
                      {formatVnd(entry.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      className="p-1.5 rounded-lg text-[#8C8276] hover:bg-[#FDEAEA] hover:text-[#C93B3B]"
                      aria-label={`Xóa ${entry.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal thêm khoản Thu / Chi */}
      {entryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="px-4 py-3 bg-[#1E1B18] text-white flex items-center justify-between">
              <h3 className="font-black text-[15.5px]">Ghi khoản Thu / Chi</h3>
              <button
                type="button"
                onClick={() => setEntryModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEntry} className="p-4 space-y-3.5 overflow-y-auto">
              <div className="grid grid-cols-2 gap-1.5 bg-[#F7F5F0] p-1 rounded-xl border border-[#E5E0D7]">
                <button
                  type="button"
                  onClick={() => {
                    setEntryType('expense');
                    if (entryCategory === 'sales_other') setEntryCategory('salary');
                  }}
                  className={`py-2 rounded-lg text-[12.5px] font-bold transition-colors ${
                    entryType === 'expense' ? 'bg-[#D95D39] text-white' : 'text-[#665E55]'
                  }`}
                >
                  Khoản Chi (−)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEntryType('income');
                    setEntryCategory('sales_other');
                  }}
                  className={`py-2 rounded-lg text-[12.5px] font-bold transition-colors ${
                    entryType === 'income' ? 'bg-[#1F7A5A] text-white' : 'text-[#665E55]'
                  }`}
                >
                  Nguồn Thu khác (+)
                </button>
              </div>

              {entryType === 'expense' && (
                <div>
                  <div className="text-[11.5px] font-bold text-[#665E55] mb-1.5">Chọn nhóm chi phí</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {EXPENSE_CATEGORY_ORDER.map((cat) => {
                      const meta = FINANCE_CATEGORY_META[cat];
                      const active = entryCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setEntryCategory(cat)}
                          className={`px-2.5 py-2 rounded-xl text-[12px] font-bold border text-left transition-colors ${
                            active
                              ? 'bg-[#14110E] text-[#F3CF6B] border-[#14110E]'
                              : 'bg-white text-[#1E1B18] border-[#E5E0D7]'
                          }`}
                        >
                          {meta.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11.5px] font-bold text-[#665E55] mb-1">
                  Số tiền (đ) *
                </label>
                <MoneyInput
                  min={0}
                  value={entryAmount}
                  onChange={setEntryAmount}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[18px] font-black text-[#1E1B18] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-bold text-[#665E55] mb-1">
                  Nội dung khoản {entryType === 'income' ? 'thu' : 'chi'}
                </label>
                <input
                  type="text"
                  value={entryTitle}
                  onChange={(e) => setEntryTitle(e.target.value)}
                  placeholder={
                    entryType === 'income'
                      ? 'VD: Hoàn tiền nhà cung cấp, bán vỏ chai...'
                      : `VD: ${FINANCE_CATEGORY_META[entryCategory].label} tháng ${selectedMonth}`
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11.5px] font-bold text-[#665E55] mb-1">Ngày</label>
                  <input
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[12.5px]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-bold text-[#665E55] mb-1">Chi nhánh</label>
                  <select
                    value={entryBranchId}
                    onChange={(e) => setEntryBranchId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[12.5px]"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-bold text-[#665E55] mb-1">
                  Ghi chú (tùy chọn)
                </label>
                <input
                  type="text"
                  value={entryNote}
                  onChange={(e) => setEntryNote(e.target.value)}
                  placeholder="Số hóa đơn điện, tên nhân viên..."
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[12.5px]"
                />
              </div>

              <button
                type="submit"
                disabled={entryAmount <= 0}
                className="w-full py-3 rounded-xl bg-[#1F7A5A] hover:bg-[#176147] disabled:bg-[#C8C0B4] text-white font-black text-[14px] transition-colors"
              >
                Lưu khoản {entryType === 'income' ? 'thu' : 'chi'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
