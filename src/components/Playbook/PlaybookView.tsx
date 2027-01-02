import React, { useMemo, useState } from 'react';
import { Calculator, Check, CheckCircle2, Cloud, Edit3, Layers, Rocket, ShieldCheck } from 'lucide-react';
import { BUSINESS_MODELS } from '../../data/models';
import { BusinessModelId, BusinessModelMeta } from '../../types/fnb';
import { calcBreakEven } from '../../engine/calculations';
import {
  formatCompactVnd,
  formatLiveVietnameseMoneyText,
  formatMoneyInput,
  formatPercent,
  formatVnd,
  parseVietnameseMoneyInput,
} from '../../utils/format';

interface PlaybookViewProps {
  activeModel: BusinessModelMeta;
  isMobileLayout?: boolean;
  onSwitchModel: (modelId: BusinessModelId) => void;
}

export const PlaybookView: React.FC<PlaybookViewProps> = ({ activeModel, isMobileLayout = false, onSwitchModel }) => {
  const [fixedCost, setFixedCost] = useState(45_000_000);
  const [avgOrderValue, setAvgOrderValue] = useState(activeModel.id === 'buffet' ? 520_000 : activeModel.id === 'hotpot_bbq' ? 360_000 : 65_000);
  const [foodCostPct, setFoodCostPct] = useState(activeModel.targetFoodCost);
  const [deliveryShare, setDeliveryShare] = useState(activeModel.id === 'cloud_kitchen' ? 85 : activeModel.id === 'milk_tea' ? 40 : 15);
  const [commissionPct, setCommissionPct] = useState(25);
  const [otherVarPct, setOtherVarPct] = useState(5);
  const [expectedOrdersDaily, setExpectedOrdersDaily] = useState(45);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [manualText, setManualText] = useState<string>('');
  const [manualText2, setManualText2] = useState<string>('');

  const openManual = (field: string, current: string, current2 = '') => {
    setEditingField(field);
    setManualText(current);
    setManualText2(current2);
  };

  const applyManualFixedCost = () => {
    const val = parseVietnameseMoneyInput(manualText);
    if (val !== null && val >= 0) setFixedCost(val);
    setEditingField(null);
  };

  const applyManualAvgOrder = () => {
    const val = parseVietnameseMoneyInput(manualText);
    if (val !== null && val > 0) setAvgOrderValue(val);
    setEditingField(null);
  };

  const applyManualPercent = (setter: (n: number) => void, min: number, max: number) => {
    const n = Number(manualText.replace(',', '.').replace('%', '').trim());
    if (Number.isFinite(n)) setter(Math.min(max, Math.max(min, n)));
    setEditingField(null);
  };

  const applyManualCommOther = () => {
    const n1 = Number(manualText.replace(',', '.').replace('%', '').trim());
    const n2 = Number(manualText2.replace(',', '.').replace('%', '').trim());
    if (Number.isFinite(n1)) setCommissionPct(Math.min(60, Math.max(0, n1)));
    if (Number.isFinite(n2)) setOtherVarPct(Math.min(50, Math.max(0, n2)));
    setEditingField(null);
  };

  const applyManualOrders = () => {
    const n = Number(manualText.replace(/[^\d.]/g, ''));
    if (Number.isFinite(n) && n > 0) setExpectedOrdersDaily(Math.round(n));
    setEditingField(null);
  };

  React.useEffect(() => {
    setFoodCostPct(activeModel.targetFoodCost);
    setAvgOrderValue(activeModel.id === 'buffet' ? 520_000 : activeModel.id === 'hotpot_bbq' ? 360_000 : activeModel.id === 'milk_tea' ? 62_000 : activeModel.id === 'cloud_kitchen' ? 95_000 : 55_000);
    setDeliveryShare(activeModel.id === 'cloud_kitchen' ? 85 : activeModel.id === 'milk_tea' ? 40 : activeModel.id === 'buffet' ? 0 : 20);
  }, [activeModel.id]);

  const result = useMemo(
    () =>
      calcBreakEven({
        fixedCostPerMonth: fixedCost,
        avgOrderValue,
        avgFoodCostPercent: foodCostPct,
        deliverySharePercent: deliveryShare,
        avgCommissionPercent: commissionPct,
        otherVariablePercent: otherVarPct,
      }),
    [fixedCost, avgOrderValue, foodCostPct, deliveryShare, commissionPct, otherVarPct]
  );

  const projectedMonthlyRevenue = expectedOrdersDaily * avgOrderValue * 30;
  const projectedMonthlyProfit =
    projectedMonthlyRevenue * result.contributionMarginRatio - fixedCost;

  return (
    <div className="space-y-5">
      {/* Banner tóm tắt phương pháp đang áp dụng */}
      <div className={`rounded-2xl bg-[#1E1B18] text-white ${isMobileLayout ? 'p-4' : 'p-6'} flex flex-col ${isMobileLayout ? '' : 'md:flex-row md:items-center'} justify-between gap-4`}>
        <div className="space-y-1.5 max-w-3xl">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D95D39]/25 text-[#FFB49A] text-[11px] font-bold">
            Phương pháp đang áp dụng: {activeModel.emoji} {activeModel.shortName}
          </div>
          <h2 className="text-xl font-black">{activeModel.costingBadge}</h2>
          <p className="text-[13px] text-[#C8C0B4] leading-relaxed">{activeModel.costingSummary}</p>
        </div>
        <div className="bg-white/10 rounded-2xl p-4 border border-white/10 shrink-0 text-center min-w-[170px]">
          <div className="text-[11px] text-[#C8C0B4]">Ngưỡng Food Cost chuẩn</div>
          <div className="text-2xl font-black text-[#6EE7B7] tabular-nums mt-0.5">
            {activeModel.benchmarkMin}%–{activeModel.benchmarkMax}%
          </div>
          <div className="text-[10.5px] text-[#B8AFA2] mt-1">Tối ưu cho vận hành VN</div>
        </div>
      </div>

      {/* Điểm thất thoát & lời khuyên chuyên gia cho mô hình đang chọn */}
      <div className={`grid grid-cols-1 ${isMobileLayout ? '' : 'md:grid-cols-2'} gap-3.5`}>
        <div className="bg-white rounded-2xl border border-[#E5E0D7] p-5">
          <h3 className="font-extrabold text-[15px] text-[#C93B3B] mb-2.5">
            3 điểm dễ thất thoát nhất của {activeModel.shortName}
          </h3>
          <ul className="space-y-2 text-[13px] text-[#1E1B18]">
            {activeModel.keyLeakagePoints.map((pt, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#FDEAEA] text-[#C93B3B] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-[#E6F4EE] rounded-2xl border border-[#1F7A5A]/25 p-5">
          <h3 className="font-extrabold text-[15px] text-[#1F7A5A] mb-2.5">Lời khuyên chuyên gia F&amp;B</h3>
          <p className="text-[13.5px] text-[#1E1B18] leading-relaxed">{activeModel.expertAdvice}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {activeModel.recommendedFeatures.map((f) => (
              <span
                key={f}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-[#1F7A5A] text-[11.5px] font-semibold border border-[#1F7A5A]/20"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> {f}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Máy tính Điểm hòa vốn & Lợi nhuận tương tác */}
      <div className="bg-white rounded-2xl border border-[#E5E0D7] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Calculator className="w-5 h-5 text-[#D95D39]" />
          <div>
            <h3 className="font-extrabold text-[16px] text-[#1E1B18]">
              Máy tính Điểm hòa vốn &amp; Dự phóng lợi nhuận (Trước khi mở quán / thương mại hóa)
            </h3>
            <p className="text-[12px] text-[#665E55]">
              Kéo các thanh trượt để tính chính xác mỗi ngày cần bán bao nhiêu đơn mới có lãi.
            </p>
          </div>
        </div>

        <div className={`grid grid-cols-1 ${isMobileLayout ? '' : 'lg:grid-cols-12'} gap-4`}>
          <div className={`${isMobileLayout ? '' : 'lg:col-span-7'} grid grid-cols-1 ${isMobileLayout ? '' : 'sm:grid-cols-2'} gap-3.5`}>
            {/* 1. Chi phí cố định / tháng */}
            <div className="space-y-1.5 text-[12.5px] bg-[#FAF8F5] rounded-xl border border-[#E5E0D7] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#1E1B18]">Chi phí cố định / tháng</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-[#D95D39] tabular-nums">{formatCompactVnd(fixedCost)}</span>
                  <button
                    type="button"
                    onClick={() => openManual('fixedCost', formatMoneyInput(fixedCost))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-[#E5E0D7] text-[10.5px] font-bold text-[#1E1B18] hover:border-[#D95D39]"
                  >
                    <Edit3 className="w-3 h-3" /> Điền tay
                  </button>
                </div>
              </div>
              {editingField === 'fixedCost' ? (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    autoFocus
                    value={manualText}
                    onChange={(e) => setManualText(formatLiveVietnameseMoneyText(e.target.value))}
                    onKeyDown={(e) => e.key === 'Enter' && applyManualFixedCost()}
                    placeholder="VD: 8.500.000 hoặc 8.5tr"
                    className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-[#D95D39] text-[12px] tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={applyManualFixedCost}
                    className="px-2.5 py-1 rounded-lg bg-[#D95D39] text-white text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" /> Lưu
                  </button>
                </div>
              ) : (
                <input
                  type="range"
                  min={1_000_000}
                  max={250_000_000}
                  step={500_000}
                  value={Math.min(250_000_000, Math.max(1_000_000, fixedCost))}
                  onChange={(e) => setFixedCost(Number(e.target.value))}
                  className="w-full accent-[#D95D39]"
                />
              )}
              <span className="text-[10.5px] text-[#8C8276]">Hỗ trợ nhập nhanh: 8.5tr, 15tr, 45000000</span>
            </div>

            {/* 2. Giá trị TB 1 đơn */}
            <div className="space-y-1.5 text-[12.5px] bg-[#FAF8F5] rounded-xl border border-[#E5E0D7] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#1E1B18]">Giá trị TB 1 đơn</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-[#D95D39] tabular-nums">{formatCompactVnd(avgOrderValue)}</span>
                  <button
                    type="button"
                    onClick={() => openManual('avgOrder', formatMoneyInput(avgOrderValue))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-[#E5E0D7] text-[10.5px] font-bold text-[#1E1B18] hover:border-[#D95D39]"
                  >
                    <Edit3 className="w-3 h-3" /> Điền tay
                  </button>
                </div>
              </div>
              {editingField === 'avgOrder' ? (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    autoFocus
                    value={manualText}
                    onChange={(e) => setManualText(formatLiveVietnameseMoneyText(e.target.value))}
                    onKeyDown={(e) => e.key === 'Enter' && applyManualAvgOrder()}
                    placeholder="VD: 69.000 hoặc 69k"
                    className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-[#D95D39] text-[12px] tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={applyManualAvgOrder}
                    className="px-2.5 py-1 rounded-lg bg-[#D95D39] text-white text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" /> Lưu
                  </button>
                </div>
              ) : (
                <input
                  type="range"
                  min={15_000}
                  max={800_000}
                  step={5_000}
                  value={Math.min(800_000, Math.max(15_000, avgOrderValue))}
                  onChange={(e) => setAvgOrderValue(Number(e.target.value))}
                  className="w-full accent-[#D95D39]"
                />
              )}
            </div>

            {/* 3. Tỷ lệ giá vốn % */}
            <div className="space-y-1.5 text-[12.5px] bg-[#FAF8F5] rounded-xl border border-[#E5E0D7] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#1E1B18]">Tỷ lệ giá vốn (Food Cost %)</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-[#D95D39] tabular-nums">{foodCostPct}%</span>
                  <button
                    type="button"
                    onClick={() => openManual('foodCost', String(foodCostPct))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-[#E5E0D7] text-[10.5px] font-bold text-[#1E1B18] hover:border-[#D95D39]"
                  >
                    <Edit3 className="w-3 h-3" /> Điền tay
                  </button>
                </div>
              </div>
              {editingField === 'foodCost' ? (
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    autoFocus
                    min={5}
                    max={90}
                    step="any"
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && applyManualPercent(setFoodCostPct, 5, 90)}
                    className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-[#D95D39] text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={() => applyManualPercent(setFoodCostPct, 5, 90)}
                    className="px-2.5 py-1 rounded-lg bg-[#D95D39] text-white text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" /> Lưu
                  </button>
                </div>
              ) : (
                <input
                  type="range"
                  min={15}
                  max={60}
                  value={Math.min(60, Math.max(15, foodCostPct))}
                  onChange={(e) => setFoodCostPct(Number(e.target.value))}
                  className="w-full accent-[#D95D39]"
                />
              )}
            </div>

            {/* 4. % doanh thu qua App giao hàng */}
            <div className="space-y-1.5 text-[12.5px] bg-[#FAF8F5] rounded-xl border border-[#E5E0D7] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#1E1B18]">% doanh thu qua App</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-[#D95D39] tabular-nums">{deliveryShare}%</span>
                  <button
                    type="button"
                    onClick={() => openManual('deliveryShare', String(deliveryShare))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-[#E5E0D7] text-[10.5px] font-bold text-[#1E1B18] hover:border-[#D95D39]"
                  >
                    <Edit3 className="w-3 h-3" /> Điền tay
                  </button>
                </div>
              </div>
              {editingField === 'deliveryShare' ? (
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    autoFocus
                    min={0}
                    max={100}
                    step="any"
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && applyManualPercent(setDeliveryShare, 0, 100)}
                    className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-[#D95D39] text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={() => applyManualPercent(setDeliveryShare, 0, 100)}
                    className="px-2.5 py-1 rounded-lg bg-[#D95D39] text-white text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" /> Lưu
                  </button>
                </div>
              ) : (
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.min(100, Math.max(0, deliveryShare))}
                  onChange={(e) => setDeliveryShare(Number(e.target.value))}
                  className="w-full accent-[#D95D39]"
                />
              )}
            </div>

            {/* 5. Phí sàn TB / Chi phí biến đổi khác */}
            <div className="space-y-1.5 text-[12.5px] bg-[#FAF8F5] rounded-xl border border-[#E5E0D7] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#1E1B18]">Phí sàn / Biến đổi khác</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-[#D95D39] tabular-nums">{commissionPct}% / {otherVarPct}%</span>
                  <button
                    type="button"
                    onClick={() => openManual('commOther', String(commissionPct), String(otherVarPct))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-[#E5E0D7] text-[10.5px] font-bold text-[#1E1B18] hover:border-[#D95D39]"
                  >
                    <Edit3 className="w-3 h-3" /> Điền tay
                  </button>
                </div>
              </div>
              {editingField === 'commOther' ? (
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    autoFocus
                    min={0}
                    max={60}
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder="Phí sàn %"
                    className="w-1/3 px-2 py-1 rounded-lg bg-white border border-[#D95D39] text-[12px]"
                  />
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={manualText2}
                    onChange={(e) => setManualText2(e.target.value)}
                    placeholder="Khác %"
                    className="w-1/3 px-2 py-1 rounded-lg bg-white border border-[#D95D39] text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={applyManualCommOther}
                    className="flex-1 px-2 py-1 rounded-lg bg-[#D95D39] text-white text-[11px] font-bold"
                  >
                    Lưu
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    max={45}
                    value={commissionPct}
                    onChange={(e) => setCommissionPct(Number(e.target.value) || 0)}
                    className="w-1/2 px-2.5 py-1.5 rounded-lg border border-[#E5E0D7] bg-white text-[12.5px] tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={otherVarPct}
                    onChange={(e) => setOtherVarPct(Number(e.target.value) || 0)}
                    className="w-1/2 px-2.5 py-1.5 rounded-lg border border-[#E5E0D7] bg-white text-[12.5px] tabular-nums"
                  />
                </div>
              )}
            </div>

            {/* 6. Số đơn dự kiến bán / ngày */}
            <div className="space-y-1.5 text-[12.5px] bg-[#FAF8F5] rounded-xl border border-[#E5E0D7] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#1E1B18]">Số đơn dự kiến / ngày</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-[#1F7A5A] tabular-nums">{expectedOrdersDaily} đơn</span>
                  <button
                    type="button"
                    onClick={() => openManual('orders', String(expectedOrdersDaily))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-[#E5E0D7] text-[10.5px] font-bold text-[#1E1B18] hover:border-[#1F7A5A]"
                  >
                    <Edit3 className="w-3 h-3" /> Điền tay
                  </button>
                </div>
              </div>
              {editingField === 'orders' ? (
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    autoFocus
                    min={1}
                    max={2000}
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && applyManualOrders()}
                    className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-[#1F7A5A] text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={applyManualOrders}
                    className="px-2.5 py-1 rounded-lg bg-[#1F7A5A] text-white text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" /> Lưu
                  </button>
                </div>
              ) : (
                <input
                  type="range"
                  min={5}
                  max={300}
                  step={5}
                  value={Math.min(300, Math.max(5, expectedOrdersDaily))}
                  onChange={(e) => setExpectedOrdersDaily(Number(e.target.value))}
                  className="w-full accent-[#1F7A5A]"
                />
              )}
            </div>
          </div>

          <div className={`${isMobileLayout ? '' : 'lg:col-span-5'} rounded-2xl bg-[#F7F5F0] border border-[#E5E0D7] p-4 flex flex-col justify-between space-y-3`}>
            {result.isFeasible ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white rounded-xl p-3 border border-[#E5E0D7]">
                    <div className="text-[11px] text-[#665E55]">Hòa vốn / tháng</div>
                    <div className="font-extrabold text-[17px] text-[#1E1B18] tabular-nums mt-0.5">
                      {formatCompactVnd(result.breakEvenRevenueMonthly)}
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-[#E5E0D7]">
                    <div className="text-[11px] text-[#665E55]">Hòa vốn / ngày</div>
                    <div className="font-extrabold text-[17px] text-[#D95D39] tabular-nums mt-0.5">
                      {formatVnd(result.breakEvenRevenueDaily)}
                    </div>
                  </div>
                </div>
                <div className="bg-[#1E1B18] text-white rounded-xl p-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-[#C8C0B4]">Mốc đơn tối thiểu để hòa vốn</div>
                    <div className="text-2xl font-black text-[#FFB49A] tabular-nums">
                      {result.breakEvenOrdersDaily} đơn/ngày
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-[#C8C0B4]">
                    <div>Biên đóng góp</div>
                    <div className="font-bold text-white text-[14px] tabular-nums">
                      {formatPercent(result.contributionMarginRatio * 100)}
                    </div>
                  </div>
                </div>
                <div
                  className={`rounded-xl p-3.5 border ${
                    projectedMonthlyProfit >= 0
                      ? 'bg-[#E6F4EE] border-[#1F7A5A]/30 text-[#1F7A5A]'
                      : 'bg-[#FDEAEA] border-[#C93B3B]/30 text-[#C93B3B]'
                  }`}
                >
                  <div className="text-[11.5px] font-semibold">
                    Với {expectedOrdersDaily} đơn/ngày (Doanh thu {formatCompactVnd(projectedMonthlyRevenue)}/tháng):
                  </div>
                  <div className="text-xl font-black tabular-nums mt-0.5">
                    {projectedMonthlyProfit >= 0 ? 'Lãi ròng ' : 'Đang lỗ '}
                    {formatCompactVnd(Math.abs(projectedMonthlyProfit))}/tháng
                  </div>
                </div>
              </>
            ) : (
              <div className="p-6 text-center text-[#C93B3B] font-bold">
                Chi phí biến đổi (Food Cost + Phí sàn + Khác) đang ≥ 100% — cần tăng giá bán hoặc giảm chiết khấu!
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bảng so sánh 10 mô hình F&B */}
      <div className="bg-white rounded-2xl border border-[#E5E0D7] overflow-hidden">
        <div className="p-4 border-b border-[#EFECE6]">
          <h3 className="font-extrabold text-[15.5px] text-[#1E1B18]">
            So sánh 10 mô hình F&amp;B &amp; phương pháp tính Nhập – Bán chính xác nhất
          </h3>
          <p className="text-[12px] text-[#665E55] mt-0.5">
            Tách biệt rõ <strong>Buffet Viên Chiên 69K–79K (quét xuất bịch ra quầy)</strong>, <strong>Buffet Tự Chọn lớn 199K–399K (chốt cân cuối ca)</strong> và <strong>Lẩu / Nướng Set &amp; Combo</strong>.
          </p>
        </div>
        <div className={isMobileLayout ? 'divide-y divide-[#EFECE6]' : 'md:hidden divide-y divide-[#EFECE6]'}>
          {BUSINESS_MODELS.map((m) => {
            const isActive = m.id === activeModel.id;
            return (
              <div key={m.id} className={`p-3 space-y-1.5 ${isActive ? 'bg-[#FDEEE9]/60' : ''}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-[13px] text-[#1E1B18] flex items-center gap-1.5 min-w-0">
                    <span className="text-lg shrink-0">{m.emoji}</span>
                    <span className="truncate">{m.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSwitchModel(m.id)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#D95D39] text-white'
                        : 'bg-[#EFECE6] text-[#1E1B18]'
                    }`}
                  >
                    {isActive ? 'Đang dùng' : 'Chuyển thử'}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11.5px]">
                  <span className="font-semibold text-[#1E1B18] min-w-0 truncate">{m.costingBadge}</span>
                  <span className="font-bold text-[#1F7A5A] tabular-nums whitespace-nowrap shrink-0">
                    FC {m.benchmarkMin}%–{m.benchmarkMax}%
                  </span>
                </div>
                <p className="text-[11px] text-[#665E55] leading-snug">{m.costingSummary}</p>
              </div>
            );
          })}
        </div>
        <div className={isMobileLayout ? 'hidden' : 'hidden md:block overflow-x-auto'}>
          <table className="w-full text-left text-[12.5px]">
            <thead className="bg-[#FAF8F5] text-[#665E55] text-[11px] uppercase border-b border-[#E5E0D7]">
              <tr>
                <th className="py-3 px-4">Mô hình</th>
                <th className="py-3 px-3">Phương pháp tính chuẩn</th>
                <th className="py-3 px-3 text-center">Food Cost chuẩn</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EFE9]">
              {BUSINESS_MODELS.map((m) => {
                const isActive = m.id === activeModel.id;
                return (
                  <tr key={m.id} className={isActive ? 'bg-[#FDEEE9]/60' : 'hover:bg-[#FAF8F5]'}>
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#1E1B18] flex items-center gap-2">
                        <span className="text-lg">{m.emoji}</span>
                        <span>{m.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#1E1B18]">{m.costingBadge}</div>
                      <div className="text-[11px] text-[#665E55] mt-0.5 line-clamp-2">{m.costingSummary}</div>
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-[#1F7A5A] tabular-nums whitespace-nowrap">
                      {m.benchmarkMin}%–{m.benchmarkMax}%
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onSwitchModel(m.id)}
                        className={`px-3 py-1.5 rounded-xl text-[11.5px] font-bold whitespace-nowrap ${
                          isActive
                            ? 'bg-[#D95D39] text-white'
                            : 'bg-[#EFECE6] text-[#1E1B18] hover:bg-[#1E1B18] hover:text-white'
                        }`}
                      >
                        {isActive ? 'Đang dùng' : 'Chuyển thử'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* So sánh 2 phương pháp tính lãi Buffet Tự Chọn */}
      <div className="bg-white rounded-2xl border-2 border-[#D95D39]/25 p-4 space-y-3">
        <h3 className="font-extrabold text-[15px] text-[#1E1B18]">
          2 phương pháp tính lợi nhuận Buffet Tự Chọn (Nhanh — Chuẩn — Ít nhân sự)
        </h3>
        <div className={`grid grid-cols-1 ${isMobileLayout ? '' : 'md:grid-cols-2'} gap-3 text-[12.5px]`}>
          <div className="p-4 rounded-xl bg-[#FDEEE9] border border-[#D95D39]/30 space-y-1.5">
            <div className="font-extrabold text-[#D95D39]">Cách 1 (Quán nhỏ — Viên chiên 69K / Lẩu viên 79K)</div>
            <p className="text-[#1E1B18]">
              <strong>Quét xuất bịch nguyên từ tủ đông ra quầy = Tính ngay chi phí ngày.</strong>
            </p>
            <ul className="list-disc pl-4 text-[#665E55] space-y-1">
              <li>Không cần cân ký 100 khay lẻ cuối ngày.</li>
              <li>Hàng dư trên khay để ngày mai bán tiếp (tự bù trừ chuẩn theo chu kỳ 3–7 ngày).</li>
              <li>Tồn kho chỉ đếm <strong>hàng nguyên bịch trong tủ mát/tủ đông</strong> để kiểm lệch/thất thoát.</li>
              <li>Tự tách rổ để đo riêng khoản <strong>nâng vé +10K thêm lẩu viên</strong> có lãi hay lỗ!</li>
            </ul>
          </div>
          <div className="p-4 rounded-xl bg-[#E6F4EE] border border-[#1F7A5A]/30 space-y-1.5">
            <div className="font-extrabold text-[#1F7A5A]">Cách 2 (Buffet lớn — Bò Mỹ / Hải sản / Wagyu 199K–399K)</div>
            <p className="text-[#1E1B18]">
              <strong>Chốt cân cuối ca (Đầu ca + Nhập − Cuối ca) + Phân bổ 3 rổ hạng vé.</strong>
            </p>
            <ul className="list-disc pl-4 text-[#665E55] space-y-1">
              <li>Rổ 1 (heo, gà, rau/lẩu) chia đều cho cả 3 hạng vé.</li>
              <li>Rổ 2 (bò Mỹ, tôm, mực, hàu) chỉ chia cho khách vé 289K &amp; 399K.</li>
              <li>Rổ 3 (Wagyu, cá hồi, tôm càng) tính 100% cho khách vé VIP 399K.</li>
              <li>Có <em>Chế độ chốt nhanh 5 phút</em> chỉ cân nhóm thịt/hải sản đắt tiền.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Kiến trúc Miễn phí 0đ & Lộ trình Thương mại hóa */}
      <div className={`grid grid-cols-1 ${isMobileLayout ? '' : 'md:grid-cols-3'} gap-3.5`}>
        <div className="bg-white rounded-2xl border border-[#1F7A5A]/40 p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#E6F4EE] text-[#1F7A5A] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="text-[11px] font-bold uppercase text-[#1F7A5A]">Giai đoạn 1 — 0đ/tháng (Hiện tại)</div>
          <h4 className="font-bold text-[15px] text-[#1E1B18]">Chạy thử thực tế không tốn phí</h4>
          <ul className="text-[12.5px] text-[#665E55] space-y-1.5 list-disc pl-4">
            <li>React + Vite + Tailwind lưu trữ ngay trên máy (Local-First)</li>
            <li>Thanh toán VietQR động miễn phí qua Napas247</li>
            <li>In hóa đơn nhiệt K80 trực tiếp từ trình duyệt</li>
            <li>Xuất file Excel (CSV tiếng Việt) &amp; Sao lưu JSON</li>
          </ul>
        </div>
        <div className="bg-white rounded-2xl border border-[#E5E0D7] p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#EBF2FF] text-[#1E5AA8] flex items-center justify-center">
            <Cloud className="w-5 h-5" />
          </div>
          <div className="text-[11px] font-bold uppercase text-[#1E5AA8]">Giai đoạn 2 — Cloud Free Tier (0đ)</div>
          <h4 className="font-bold text-[15px] text-[#1E1B18]">Đồng bộ nhiều máy &amp; chủ xem từ xa</h4>
          <ul className="text-[12.5px] text-[#665E55] space-y-1.5 list-disc pl-4">
            <li>Đưa giao diện lên <strong>Cloudflare Pages / Vercel</strong> (miễn phí)</li>
            <li>Nối dữ liệu vào <strong>Supabase PostgreSQL</strong> gói miễn phí (đã thiết kế sẵn lớp Repository)</li>
            <li>Cài thành ứng dụng trên điện thoại/iPad qua <strong>PWA</strong></li>
            <li>Phân quyền Thu ngân / Bếp / Chủ quán</li>
          </ul>
        </div>
        <div className="bg-white rounded-2xl border border-[#E5E0D7] p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#FDEEE9] text-[#D95D39] flex items-center justify-center">
            <Rocket className="w-5 h-5" />
          </div>
          <div className="text-[11px] font-bold uppercase text-[#D95D39]">Giai đoạn 3 — Thương mại hóa SaaS</div>
          <h4 className="font-bold text-[15px] text-[#1E1B18]">Bán gói thuê bao cho chủ quán</h4>
          <ul className="text-[12.5px] text-[#665E55] space-y-1.5 list-disc pl-4">
            <li>Quản lý chuỗi nhiều chi nhánh &amp; kho tổng trung tâm</li>
            <li>Tích hợp hóa đơn điện tử &amp; kế toán thuế</li>
            <li>Gọi món tại bàn bằng QR (khách tự quét đặt món)</li>
            <li>Cảnh báo doanh thu/thất thoát qua Zalo / Telegram Bot</li>
          </ul>
        </div>
      </div>

      <div className="flex items-center gap-2 text-[12px] text-[#665E55] bg-white rounded-xl border border-[#E5E0D7] px-4 py-3">
        <Layers className="w-4 h-4 text-[#D95D39] shrink-0" />
        <span>
          <strong>Ghi chú kỹ thuật:</strong> Toàn bộ dữ liệu được tách lớp qua file{' '}
          <code className="px-1.5 py-0.5 rounded bg-[#F7F5F0] text-[11px]">src/storage/repository.ts</code> để khi anh Minh sẵn sàng thương mại hóa chỉ cần gắn Supabase là đồng bộ đám mây mà không phải viết lại giao diện.
        </span>
      </div>
    </div>
  );
};
