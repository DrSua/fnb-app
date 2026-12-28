import React, { useEffect, useState } from 'react';
import { Printer, QrCode, X } from 'lucide-react';
import { Ingredient } from '../../types/fnb';
import { generateQrDataUrl } from '../../utils/qrCode';

interface BarcodeLabelModalProps {
  ingredient: Ingredient | null;
  storeName: string;
  onClose: () => void;
}

export const BarcodeLabelModal: React.FC<BarcodeLabelModalProps> = ({
  ingredient,
  storeName,
  onClose,
}) => {
  const [qrUrl, setQrUrl] = useState<string>('');

  useEffect(() => {
    if (!ingredient) return;
    let active = true;
    generateQrDataUrl(ingredient.barcode || ingredient.sku, 220).then((url) => {
      if (active) setQrUrl(url);
    });
    return () => {
      active = false;
    };
  }, [ingredient]);

  if (!ingredient) return null;

  const code = ingredient.barcode || ingredient.sku;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-[#F7F5F0] w-full max-w-xs rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden">
        <div className="px-4 py-3 bg-[#1E1B18] text-white flex items-center justify-between">
          <span className="font-bold text-[13.5px]">Tem mã QR dán thùng kho</span>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex justify-center">
          <div
            id="barcode-label-print"
            className="w-60 bg-white rounded-xl border border-dashed border-[#C8C0B4] p-4 flex flex-col items-center text-center"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#665E55]">
              {storeName}
            </div>
            <div className="font-extrabold text-[14.5px] text-[#1E1B18] mt-1 leading-snug">
              {ingredient.name}
            </div>
            <div className="my-3 w-36 h-36 flex items-center justify-center">
              {qrUrl ? (
                <img src={qrUrl} alt={`QR ${code}`} className="w-full h-full object-contain" />
              ) : (
                <QrCode className="w-10 h-10 text-[#C8C0B4]" />
              )}
            </div>
            <div className="font-mono-num text-[14px] font-bold tracking-wider text-[#1E1B18]">
              {code}
            </div>
            <div className="text-[11px] text-[#665E55] mt-1">
              SKU: {ingredient.sku} • 1 {ingredient.purchaseUnit} = {ingredient.conversionRate} {ingredient.usageUnit}
            </div>
          </div>
        </div>

        <div className="px-4 py-3 bg-white border-t border-[#E5E0D7] flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 py-2.5 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white font-bold text-[12.5px] inline-flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4" /> In tem dán
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-[#E5E0D7] text-[12.5px] font-semibold"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
