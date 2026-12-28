import React from 'react';
import { CheckCircle2, Sparkles, X } from 'lucide-react';
import { BUSINESS_MODELS } from '../../data/models';
import { BusinessModelId } from '../../types/fnb';

interface ModelOnboardingModalProps {
  open: boolean;
  currentModelId: BusinessModelId;
  allowClose: boolean;
  onSelectModel: (modelId: BusinessModelId, blank?: boolean) => void;
  onClose: () => void;
}

export const ModelOnboardingModal: React.FC<ModelOnboardingModalProps> = ({
  open,
  currentModelId,
  allowClose,
  onSelectModel,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-[#F7F5F0] w-full max-w-5xl rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="bg-[#1E1B18] text-white px-6 py-5 flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D95D39]/25 border border-[#D95D39]/50 text-[#FFB49A] text-[11px] font-semibold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              Chọn mô hình kinh doanh F&amp;B
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              F&amp;B App tự động tối ưu quy trình &amp; cách tính giá vốn theo mô hình
            </h2>
            <p className="text-[13px] text-[#C8C0B4] mt-1">
              Mỗi mô hình được nạp sẵn công thức định lượng (BOM), đơn vị quy đổi, cảnh báo hao hụt và dữ liệu mẫu sát thực tế Việt Nam.
            </p>
          </div>
          {allowClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-white/10 text-[#C8C0B4] hover:text-white transition-colors shrink-0"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Lưới 9 mô hình */}
        <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {BUSINESS_MODELS.map((m) => {
            const isSelected = m.id === currentModelId;
            return (
              <div
                key={m.id}
                className={`rounded-2xl bg-white border p-4 flex flex-col transition-all hover:shadow-lg hover:-translate-y-0.5 ${
                  isSelected
                    ? 'border-[#D95D39] ring-2 ring-[#D95D39]/20'
                    : 'border-[#E5E0D7] hover:border-[#D95D39]/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl shrink-0"
                    style={{ backgroundColor: `${m.accentColor}16` }}
                  >
                    {m.emoji}
                  </div>
                  {m.isTrendingSuggestion ? (
                    <span className="px-2 py-0.5 rounded-full bg-[#E6F4EE] text-[#1F7A5A] text-[10px] font-bold">
                      Thịnh hành
                    </span>
                  ) : isSelected ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FDEEE9] text-[#D95D39] text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      Đang chọn
                    </span>
                  ) : null}
                </div>

                <h3 className="font-bold text-[15px] text-[#1E1B18] leading-snug">{m.shortName}</h3>
                <p className="text-[11.5px] text-[#665E55] mt-1 leading-relaxed line-clamp-2 flex-1">
                  {m.tagline}
                </p>

                <div className="mt-3 pt-3 border-t border-[#EFECE6] space-y-1.5">
                  <div className="text-[10.5px] font-semibold text-[#1E1B18] bg-[#F7F5F0] rounded-lg px-2 py-1 leading-snug">
                    {m.costingBadge}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#665E55]">
                    <span>Food Cost chuẩn:</span>
                    <span className="font-bold text-[#1F7A5A] tabular-nums">
                      {m.benchmarkMin}%–{m.benchmarkMax}%
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex gap-1.5">
                  <button
                    onClick={() => onSelectModel(m.id, false)}
                    className={`flex-1 py-2 px-3 rounded-xl text-[12px] font-bold transition-colors ${
                      isSelected
                        ? 'bg-[#D95D39] text-white hover:bg-[#BF4A27]'
                        : 'bg-[#1E1B18] text-white hover:bg-[#D95D39]'
                    }`}
                  >
                    {isSelected ? 'Tiếp tục dùng' : 'Chạy thử mẫu'}
                  </button>
                  <button
                    onClick={() => onSelectModel(m.id, true)}
                    className="py-2 px-2.5 rounded-xl text-[11px] font-semibold border border-[#E5E0D7] text-[#665E55] hover:bg-[#EFECE6] hover:text-[#1E1B18] transition-colors"
                    title="Khởi tạo cửa hàng trống không có dữ liệu mẫu"
                  >
                    Trống
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer note */}
        <div className="px-6 py-3 bg-white border-t border-[#E5E0D7] flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#665E55] shrink-0">
          <span>
            Mỗi mô hình lưu dữ liệu riêng biệt trên máy — anh có thể đổi qua lại để trải nghiệm mà không mất dữ liệu đã nhập.
          </span>
          <span className="font-semibold text-[#1F7A5A]">Hoạt động 100% miễn phí (0đ)</span>
        </div>
      </div>
    </div>
  );
};
