import React, { useEffect, useState } from 'react';
import { Bike, CheckCircle2, ExternalLink, Info, Save, ShoppingBag, X } from 'lucide-react';
import { DeliveryChannel, DeliveryPartnersSettings, StoreSettings } from '../../types/fnb';

interface DeliveryPartnersModalProps {
  open: boolean;
  settings: StoreSettings;
  channels: DeliveryChannel[];
  onSave: (partners: DeliveryPartnersSettings) => void;
  onClose: () => void;
}

function buildInitialPartners(
  settings: StoreSettings,
  channels: DeliveryChannel[]
): DeliveryPartnersSettings {
  const spCh = channels.find((c) => c.name.toLowerCase().includes('shopee') || c.id === 'shopee');
  const grCh = channels.find((c) => c.name.toLowerCase().includes('grab') || c.id === 'grab');

  return {
    shopeefood: {
      enabled: settings.deliveryPartners?.shopeefood?.enabled ?? true,
      storeUrl: settings.deliveryPartners?.shopeefood?.storeUrl ?? '',
      merchantCode: settings.deliveryPartners?.shopeefood?.merchantCode ?? '',
      commissionPercent:
        settings.deliveryPartners?.shopeefood?.commissionPercent ?? spCh?.commissionPercent ?? 22,
      merchantVoucherPercent: settings.deliveryPartners?.shopeefood?.merchantVoucherPercent ?? 0,
    },
    grabfood: {
      enabled: settings.deliveryPartners?.grabfood?.enabled ?? true,
      storeUrl: settings.deliveryPartners?.grabfood?.storeUrl ?? '',
      merchantCode: settings.deliveryPartners?.grabfood?.merchantCode ?? '',
      commissionPercent:
        settings.deliveryPartners?.grabfood?.commissionPercent ?? grCh?.commissionPercent ?? 25,
      merchantVoucherPercent: settings.deliveryPartners?.grabfood?.merchantVoucherPercent ?? 0,
    },
  };
}

export const DeliveryPartnersModal: React.FC<DeliveryPartnersModalProps> = ({
  open,
  settings,
  channels,
  onSave,
  onClose,
}) => {
  const [form, setForm] = useState<DeliveryPartnersSettings>(() =>
    buildInitialPartners(settings, channels)
  );

  useEffect(() => {
    if (open) {
      setForm(buildInitialPartners(settings, channels));
    }
  }, [open, settings, channels]);

  if (!open) return null;

  const shopeeTotalPct = Math.min(
    90,
    Math.max(0, (form.shopeefood.commissionPercent || 0) + (form.shopeefood.merchantVoucherPercent || 0))
  );
  const grabTotalPct = Math.min(
    90,
    Math.max(0, (form.grabfood.commissionPercent || 0) + (form.grabfood.merchantVoucherPercent || 0))
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      shopeefood: {
        ...form.shopeefood,
        storeUrl: form.shopeefood.storeUrl?.trim() || '',
        merchantCode: form.shopeefood.merchantCode?.trim() || '',
        commissionPercent: Math.min(90, Math.max(0, Number(form.shopeefood.commissionPercent) || 0)),
        merchantVoucherPercent: Math.min(
          50,
          Math.max(0, Number(form.shopeefood.merchantVoucherPercent) || 0)
        ),
      },
      grabfood: {
        ...form.grabfood,
        storeUrl: form.grabfood.storeUrl?.trim() || '',
        merchantCode: form.grabfood.merchantCode?.trim() || '',
        commissionPercent: Math.min(90, Math.max(0, Number(form.grabfood.commissionPercent) || 0)),
        merchantVoucherPercent: Math.min(
          50,
          Math.max(0, Number(form.grabfood.merchantVoucherPercent) || 0)
        ),
      },
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[74] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-1.5 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#14110E] text-white flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 className="text-[16px] sm:text-lg font-semibold leading-snug text-[#F3CF6B]">
              Liên kết ShopeeFood &amp; GrabFood
            </h2>
            <p className="text-[11.5px] text-[#C8C0B4] mt-0.5">
              Cấu hình phí sàn, mở nhanh app đối tác &amp; đối soát lãi ròng thật (miễn phí 0đ)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 shrink-0"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-3 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Hướng dẫn 3 bước rõ ràng */}
          <div className="rounded-2xl bg-[#FCF5DE] border border-[#D4AF37]/45 p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#7D4D06]">
              <Info className="w-4 h-4 shrink-0" />
              <span>Hướng dẫn liên kết &amp; sử dụng (3 bước nhanh)</span>
            </div>
            <ol className="space-y-1.5 text-[12px] text-[#4A433C] leading-relaxed list-decimal list-inside">
              <li>
                <strong>Cấu hình bên dưới:</strong> Bật sàn đang bán, dán link gian hàng và điền{' '}
                <strong>% chiết khấu sàn</strong> + <strong>% voucher quán tự chịu</strong>.
              </li>
              <li>
                <strong>Lên đơn ở tab Bán Hàng:</strong> Chọn kênh <strong>ShopeeFood</strong> hoặc{' '}
                <strong>GrabFood</strong> → chọn món → nhập <strong>mã đơn sàn</strong> (VD:{' '}
                <code>GF-4821</code>, <code>SPF-9012</code>). Máy tự trừ nguyên liệu, bao bì mang đi
                và phí sàn.
              </li>
              <li>
                <strong>Đối soát dễ dàng:</strong> Xem ngay tỷ trọng 3 kênh ở{' '}
                <strong>biểu đồ đầu tiên tab Tổng Quan</strong> và bảng tiền thực nhận về ví ngân
                hàng ở tab <strong>Báo cáo</strong>.
              </li>
            </ol>
            <div className="text-[11px] text-[#7D4D06]/90 pt-1 border-t border-[#D4AF37]/25">
              Lưu ý minh bạch: ShopeeFood và GrabFood hiện chưa mở API miễn phí cho quán lẻ để tự kéo
              đơn 2 chiều; cách đối soát này dùng miễn phí 0đ và giúp chủ quán biết đúng lãi ròng sau
              phí sàn.
            </div>
          </div>

          {/* ShopeeFood */}
          <div className="rounded-2xl border border-[#EE4D2D]/35 bg-[#FFF7F5] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#EE4D2D] text-white flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="font-semibold text-[14px] text-[#1E1B18]">ShopeeFood</div>
                  <div className="text-[11px] text-[#665E55]">
                    Tổng khấu trừ mỗi đơn:{' '}
                    <strong className="text-[#EE4D2D] tabular-nums">-{shopeeTotalPct}%</strong>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    shopeefood: { ...p.shopeefood, enabled: !p.shopeefood.enabled },
                  }))
                }
                className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors shrink-0 ${
                  form.shopeefood.enabled
                    ? 'bg-[#1F7A5A] text-white'
                    : 'bg-[#E5E0D7] text-[#665E55]'
                }`}
              >
                {form.shopeefood.enabled ? 'Đang bật' : 'Đã tắt'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-[12px]">
              <label className="space-y-1">
                <span className="text-[#665E55] block">Chiết khấu sàn (%)</span>
                <input
                  type="number"
                  min={0}
                  max={60}
                  step="any"
                  value={form.shopeefood.commissionPercent}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      shopeefood: {
                        ...p.shopeefood,
                        commissionPercent: Math.max(0, Number(e.target.value) || 0),
                      },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-white font-medium tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#665E55] block">Voucher quán chịu (%)</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="any"
                  value={form.shopeefood.merchantVoucherPercent || 0}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      shopeefood: {
                        ...p.shopeefood,
                        merchantVoucherPercent: Math.max(0, Number(e.target.value) || 0),
                      },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-white font-medium tabular-nums"
                />
              </label>
              <label className="space-y-1 col-span-2 sm:col-span-1">
                <span className="text-[#665E55] block">Mã gian hàng (tùy chọn)</span>
                <input
                  type="text"
                  value={form.shopeefood.merchantCode || ''}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      shopeefood: { ...p.shopeefood, merchantCode: e.target.value },
                    }))
                  }
                  placeholder="VD: SPF-12345"
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-white"
                />
              </label>
              <label className="space-y-1 col-span-2 sm:col-span-1">
                <span className="text-[#665E55] block">Link gian hàng / Partner</span>
                <input
                  type="url"
                  value={form.shopeefood.storeUrl || ''}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      shopeefood: { ...p.shopeefood, storeUrl: e.target.value },
                    }))
                  }
                  placeholder="https://partner.shopeefood.vn"
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-white"
                />
              </label>
            </div>

            <a
              href={form.shopeefood.storeUrl?.trim() || 'https://partner.shopeefood.vn'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#EE4D2D]/35 text-[#EE4D2D] text-[12px] font-medium hover:bg-[#EE4D2D] hover:text-white transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Mở ShopeeFood Partner
            </a>
          </div>

          {/* GrabFood */}
          <div className="rounded-2xl border border-[#00B14F]/35 bg-[#F2FBF6] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#00B14F] text-white flex items-center justify-center shrink-0">
                  <Bike className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="font-semibold text-[14px] text-[#1E1B18]">GrabFood</div>
                  <div className="text-[11px] text-[#665E55]">
                    Tổng khấu trừ mỗi đơn:{' '}
                    <strong className="text-[#00873D] tabular-nums">-{grabTotalPct}%</strong>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    grabfood: { ...p.grabfood, enabled: !p.grabfood.enabled },
                  }))
                }
                className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors shrink-0 ${
                  form.grabfood.enabled
                    ? 'bg-[#1F7A5A] text-white'
                    : 'bg-[#E5E0D7] text-[#665E55]'
                }`}
              >
                {form.grabfood.enabled ? 'Đang bật' : 'Đã tắt'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-[12px]">
              <label className="space-y-1">
                <span className="text-[#665E55] block">Chiết khấu sàn (%)</span>
                <input
                  type="number"
                  min={0}
                  max={60}
                  step="any"
                  value={form.grabfood.commissionPercent}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      grabfood: {
                        ...p.grabfood,
                        commissionPercent: Math.max(0, Number(e.target.value) || 0),
                      },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-white font-medium tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#665E55] block">Voucher quán chịu (%)</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="any"
                  value={form.grabfood.merchantVoucherPercent || 0}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      grabfood: {
                        ...p.grabfood,
                        merchantVoucherPercent: Math.max(0, Number(e.target.value) || 0),
                      },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-white font-medium tabular-nums"
                />
              </label>
              <label className="space-y-1 col-span-2 sm:col-span-1">
                <span className="text-[#665E55] block">Mã gian hàng (tùy chọn)</span>
                <input
                  type="text"
                  value={form.grabfood.merchantCode || ''}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      grabfood: { ...p.grabfood, merchantCode: e.target.value },
                    }))
                  }
                  placeholder="VD: GF-67890"
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-white"
                />
              </label>
              <label className="space-y-1 col-span-2 sm:col-span-1">
                <span className="text-[#665E55] block">Link gian hàng / GrabMerchant</span>
                <input
                  type="url"
                  value={form.grabfood.storeUrl || ''}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      grabfood: { ...p.grabfood, storeUrl: e.target.value },
                    }))
                  }
                  placeholder="https://merchant.grab.com"
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E0D7] bg-white"
                />
              </label>
            </div>

            <a
              href={form.grabfood.storeUrl?.trim() || 'https://merchant.grab.com'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#00B14F]/35 text-[#00873D] text-[12px] font-medium hover:bg-[#00B14F] hover:text-white transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Mở GrabMerchant
            </a>
          </div>

          <div className="rounded-xl bg-[#E6F4EE] border border-[#1F7A5A]/25 px-3 py-2 flex items-center gap-2 text-[11.5px] text-[#1F7A5A]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Khi lưu, app tự động đồng bộ nút kênh <strong>ShopeeFood</strong> &amp;{' '}
              <strong>GrabFood</strong> và % phí sàn vào màn hình <strong>Bán Hàng</strong>.
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EFECE6]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E5E0D7] text-[13px] text-[#665E55] hover:bg-[#F7F5F0]"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#14110E] hover:bg-[#2A2319] text-[#F3CF6B] text-[13px] font-medium"
            >
              <Save className="w-4 h-4" />
              Lưu liên kết
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
