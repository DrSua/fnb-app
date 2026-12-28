import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Save, Upload, X } from 'lucide-react';
import { StoreSettings } from '../../types/fnb';
import { VIETNAM_BANKS } from '../../utils/vietqr';

interface SettingsModalProps {
  open: boolean;
  settings: StoreSettings;
  onSave: (settings: StoreSettings) => void;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => void;
  onResetDemo: (blank: boolean) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onSave,
  onExportJson,
  onImportJson,
  onResetDemo,
  onClose,
}) => {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      setForm(settings);
      setMessage(null);
    }
  }, [open, settings]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportJson(String(reader.result || ''));
        setMessage('Khôi phục dữ liệu thành công!');
      } catch (err) {
        setMessage(err instanceof Error ? err.message : 'Không đọc được file sao lưu.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto">
        <div className="px-6 py-4 bg-[#1E1B18] text-white flex items-center justify-between">
          <div>
            <h2 className="font-black text-lg">Cài đặt cửa hàng &amp; Sao lưu</h2>
            <p className="text-[12px] text-[#B8AFA2]">Thông tin in hóa đơn K80, tài khoản nhận VietQR &amp; dữ liệu</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-semibold text-[#1E1B18] mb-1">Tên quán (in trên hóa đơn)</label>
              <input
                type="text"
                value={form.storeName}
                onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#D95D39]/30 focus:border-[#D95D39]"
                required
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#1E1B18] mb-1">Số điện thoại</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#D95D39]/30"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#1E1B18] mb-1">Chi phí cố định/ngày (đ)</label>
              <input
                type="number"
                min={0}
                step={50000}
                value={form.dailyFixedCost}
                onChange={(e) => setForm({ ...form, dailyFixedCost: Number(e.target.value) || 0 })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13.5px] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#D95D39]/30"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-semibold text-[#1E1B18] mb-1">Địa chỉ cửa hàng</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#D95D39]/30"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#1E1B18] mb-1">Mục tiêu Food Cost (%)</label>
              <input
                type="number"
                min={10}
                max={75}
                value={form.targetFoodCostPercent}
                onChange={(e) => setForm({ ...form, targetFoodCostPercent: Number(e.target.value) || 30 })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13.5px] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#D95D39]/30"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#EFECE6]">
            <div className="text-[12.5px] font-bold text-[#1E1B18] mb-2.5">
              Cấu hình VietQR miễn phí (khách quét đúng số tiền)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11.5px] font-medium text-[#665E55] mb-1">Ngân hàng</label>
                <select
                  value={form.bankBin}
                  onChange={(e) => {
                    const bank = VIETNAM_BANKS.find((b) => b.bin === e.target.value);
                    setForm({ ...form, bankBin: e.target.value, bankName: bank?.name || '' });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px]"
                >
                  {VIETNAM_BANKS.map((b) => (
                    <option key={b.bin} value={b.bin}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[#665E55] mb-1">Số tài khoản</label>
                <input
                  type="text"
                  value={form.bankAccountNo}
                  onChange={(e) => setForm({ ...form, bankAccountNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px] font-mono-num"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11.5px] font-medium text-[#665E55] mb-1">
                  Tên chủ tài khoản (không dấu, in hoa)
                </label>
                <input
                  type="text"
                  value={form.bankAccountName}
                  onChange={(e) => setForm({ ...form, bankAccountName: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-[#F7F5F0] text-[13px]"
                />
              </div>
            </div>
          </div>

          {/* Sao lưu & Khôi phục dữ liệu */}
          <div className="pt-3 border-t border-[#EFECE6] space-y-2.5">
            <div className="text-[12.5px] font-bold text-[#1E1B18]">Quản lý dữ liệu (Offline-First)</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#E6F4EE] text-[#1F7A5A] text-[12px] font-semibold hover:bg-[#d5ecdf] transition-colors"
              >
                <Download className="w-4 h-4" />
                Xuất file sao lưu (JSON)
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFECE6] text-[#1E1B18] text-[12px] font-semibold hover:bg-[#e2ddd4] transition-colors"
              >
                <Upload className="w-4 h-4" />
                Nhập file sao lưu
              </button>
              <input ref={fileRef} type="file" accept=".json" onChange={handleFileChange} className="hidden" />
              <button
                type="button"
                onClick={() => {
                  onResetDemo(false);
                  setMessage('Đã khôi phục dữ liệu mẫu mặc định.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FEF4DF] text-[#9A6008] text-[12px] font-semibold hover:bg-[#fceac3] transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Khôi phục mẫu
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetDemo(true);
                  setMessage('Đã xóa sạch để tạo cửa hàng trống.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FDEAEA] text-[#C93B3B] text-[12px] font-semibold hover:bg-[#fbd5d5] transition-colors"
              >
                Làm trống cửa hàng
              </button>
            </div>
            {message && (
              <div className="text-[12px] font-medium text-[#1F7A5A] bg-[#E6F4EE] px-3 py-1.5 rounded-lg">
                {message}
              </div>
            )}
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#EFECE6]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E5E0D7] text-[13px] font-semibold text-[#665E55] hover:bg-[#F7F5F0]"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white text-[13px] font-bold transition-colors"
            >
              <Save className="w-4 h-4" />
              Lưu cài đặt
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
