import React, { useRef, useState } from 'react';
import { ArrowUpCircle, BookOpen, Cloud, Download, ImagePlus, Link2, RefreshCw, RotateCcw, Save, Trash2, Upload, UserCircle, X } from 'lucide-react';
import { BusinessModelMeta, StoreSettings } from '../../types/fnb';
import { VIETNAM_BANKS } from '../../utils/vietqr';
import { MoneyInput } from '../common/MoneyInput';

interface SettingsModalProps {
  open: boolean;
  settings: StoreSettings;
  model: BusinessModelMeta;
  onOpenModelSwitcher: () => void;
  onOpenDeliveryPartners: () => void;
  canManageAccounts?: boolean;
  onOpenAccountsRoles?: () => void;
  onOpenCloudSync?: () => void;
  onOpenPlaybook?: () => void;
  onCheckUpdate?: () => void;
  onInstallApp?: () => void;
  isPwaInstalled?: boolean;
  hasUpdate?: boolean;
  cloudLabel?: string;
  onSave: (settings: StoreSettings) => void;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => void;
  onResetDemo: (blank: boolean) => void;
  onClose: () => void;
}

function resizeLogoImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được file ảnh.'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('File ảnh không hợp lệ.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Trình duyệt không hỗ trợ xử lý ảnh.'));
          return;
        }
        ctx.clearRect(0, 0, size, size);
        const scale = Math.min(size / img.width, size / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const dx = (size - drawW) / 2;
        const dy = (size - drawH) / 2;
        ctx.drawImage(img, dx, dy, drawW, drawH);

        let dataUrl = canvas.toDataURL('image/png');
        if (dataUrl.length > 160_000) {
          const jpgCanvas = document.createElement('canvas');
          jpgCanvas.width = size;
          jpgCanvas.height = size;
          const jpgCtx = jpgCanvas.getContext('2d');
          if (jpgCtx) {
            jpgCtx.fillStyle = '#14110E';
            jpgCtx.fillRect(0, 0, size, size);
            jpgCtx.drawImage(img, dx, dy, drawW, drawH);
            dataUrl = jpgCanvas.toDataURL('image/jpeg', 0.85);
          }
        }
        resolve(dataUrl);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  model,
  onOpenModelSwitcher,
  onOpenDeliveryPartners,
  canManageAccounts = false,
  onOpenAccountsRoles,
  onOpenCloudSync,
  onOpenPlaybook,
  onCheckUpdate,
  onInstallApp,
  isPwaInstalled = true,
  hasUpdate = false,
  cloudLabel,
  onSave,
  onExportJson,
  onImportJson,
  onResetDemo,
  onClose,
}) => {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const logoFileRef = useRef<HTMLInputElement>(null);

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

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeLogoImageFile(file);
      setForm((prev) => ({ ...prev, storeLogoUrl: dataUrl }));
      setMessage('Đã tải ảnh logo lên. Bấm "Lưu cài đặt" để áp dụng.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Không tải được ảnh logo.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-1.5 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[94vh] flex flex-col">
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#1E1B18] text-white flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="font-black text-lg">Cài đặt cửa hàng &amp; Sao lưu</h2>
            <p className="text-[12px] text-[#B8AFA2]">Logo, tên quán, mô hình bán, hóa đơn K80 &amp; dữ liệu</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-3.5 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {/* Logo quán tùy chỉnh */}
          <div className="rounded-2xl border border-[#E5E0D7] bg-[#FAF8F5] p-3.5 flex items-center gap-3.5">
            <img
              src={form.storeLogoUrl || './icon-192.png'}
              alt="Logo quán"
              className="w-16 h-16 rounded-2xl object-cover ring-1 ring-[#D4AF37]/55 bg-[#14110E] shrink-0"
            />
            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <div className="text-[12.5px] font-semibold text-[#1E1B18]">Logo quán (thanh trên cùng)</div>
                <div className="text-[11px] text-[#8C8276]">
                  Ảnh tự thu gọn 256×256 để lưu nhẹ và đồng bộ Cloud.
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => logoFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14110E] text-[#F3CF6B] text-[12px] font-medium hover:bg-[#2A2319] transition-colors"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Tải ảnh logo
                </button>
                <input
                  ref={logoFileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoFileChange}
                  className="hidden"
                />
                {form.storeLogoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({ ...prev, storeLogoUrl: undefined }));
                      setMessage('Đã đưa logo về mặc định. Bấm "Lưu cài đặt" để áp dụng.');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#E5E0D7] text-[11.5px] text-[#665E55] hover:text-[#C93B3B] hover:border-[#C93B3B]/40 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Về mặc định
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Mô hình kinh doanh đang bán (đưa từ thanh trên cùng vào đây) */}
          <div className="rounded-2xl border border-[#D4AF37]/45 bg-[#FCF5DE]/60 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-white border border-[#E5E0D7] flex items-center justify-center text-xl shrink-0">
                {model.emoji}
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#7D4D06] uppercase tracking-wider">
                  Mô hình đang bán
                </div>
                <div className="text-[13.5px] font-semibold text-[#1E1B18] truncate">{model.name}</div>
                <div className="text-[11px] text-[#665E55] truncate">{model.costingBadge}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenModelSwitcher();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white text-[12px] font-medium shrink-0 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Đổi mô hình
            </button>
          </div>

          {/* Liên kết ShopeeFood & GrabFood */}
          <div className="rounded-2xl border border-[#E5E0D7] bg-[#FAF8F5] p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-[#14110E] text-[#F3CF6B] flex items-center justify-center shrink-0">
                <Link2 className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-[#1E1B18]">
                  Liên kết ShopeeFood &amp; GrabFood
                </div>
                <div className="text-[11px] text-[#665E55] truncate tabular-nums">
                  ShopeeFood -{settings.deliveryPartners?.shopeefood.commissionPercent ?? 22}% • GrabFood -{settings.deliveryPartners?.grabfood.commissionPercent ?? 25}%
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDeliveryPartners();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#14110E] hover:bg-[#2A2319] text-[#F3CF6B] text-[12px] font-medium shrink-0 transition-colors"
            >
              <Link2 className="w-3.5 h-3.5" />
              Thiết lập
            </button>
          </div>

          {/* Lối tắt tiện ích (gom từ thanh tiêu đề trên cùng cho gọn) */}
          {(onOpenCloudSync || onCheckUpdate || onOpenPlaybook || (!isPwaInstalled && onInstallApp)) && (
            <div className="grid grid-cols-2 gap-2">
              {onOpenCloudSync && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCloudSync();
                  }}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5E0D7] text-[12px] font-bold text-[#1E1B18] hover:border-[#D4AF37] text-left"
                >
                  <Cloud className="w-4 h-4 text-[#1F7A5A] shrink-0" />
                  <span className="truncate">{cloudLabel || 'Đồng bộ Cloud'}</span>
                </button>
              )}
              {onCheckUpdate && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCheckUpdate();
                  }}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-[12px] font-bold text-left ${
                    hasUpdate
                      ? 'bg-[#14110E] text-[#F3CF6B] border-[#D4AF37]/60'
                      : 'bg-[#FAF8F5] text-[#1E1B18] border-[#E5E0D7] hover:border-[#D4AF37]'
                  }`}
                >
                  <ArrowUpCircle className="w-4 h-4 shrink-0" />
                  <span className="truncate">{hasUpdate ? 'Cập nhật mới!' : 'Kiểm tra cập nhật'}</span>
                </button>
              )}
              {onOpenPlaybook && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPlaybook();
                  }}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5E0D7] text-[12px] font-bold text-[#1E1B18] hover:border-[#D4AF37] text-left"
                >
                  <BookOpen className="w-4 h-4 text-[#D95D39] shrink-0" />
                  <span className="truncate">Cẩm nang &amp; Hòa vốn</span>
                </button>
              )}
              {!isPwaInstalled && onInstallApp && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onInstallApp();
                  }}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#D95D39] text-white text-[12px] font-bold text-left"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span className="truncate">Cài App lên ĐT</span>
                </button>
              )}
            </div>
          )}

          {/* Tài khoản & Phân quyền chi nhánh */}
          {onOpenAccountsRoles && (
            <div className="rounded-2xl border border-[#1F7A5A]/30 bg-[#E6F4EE]/60 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#1F7A5A] text-white flex items-center justify-center shrink-0">
                  <UserCircle className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[#1E1B18]">
                    Tài khoản &amp; Phân quyền chi nhánh
                  </div>
                  <div className="text-[11px] text-[#665E55]">
                    {canManageAccounts
                      ? 'Thêm Quản Trị, Quản Lý, Nhân Viên theo từng chi nhánh'
                      : 'Đăng nhập OTP Quản Trị để phân quyền tài khoản'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAccountsRoles();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1F7A5A] hover:bg-[#176147] text-white text-[12px] font-medium shrink-0 transition-colors"
              >
                <UserCircle className="w-4 h-4" />
                {canManageAccounts ? 'Quản lý' : 'Đăng nhập'}
              </button>
            </div>
          )}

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
              <MoneyInput
                min={0}
                value={form.dailyFixedCost}
                onChange={(val) => setForm({ ...form, dailyFixedCost: val })}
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
