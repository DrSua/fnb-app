import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  ImageUp,
  PackageMinus,
  ScanBarcode,
  Trash2,
  X,
} from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { BuffetCostPool, Ingredient } from '../../types/fnb';
import { findIngredientByCode } from '../../engine/calculations';
import { formatNumber, formatVnd } from '../../utils/format';
import { playScanBeep } from '../../utils/qrCode';

export interface TrayOutLine {
  ingredientId: string;
  packQty: number; // Số bịch/gói/can xuất ra quầy (tính theo purchaseUnit nếu kho lưu g/ml)
}

interface BarcodeTrayOutModalProps {
  open: boolean;
  ingredients: Ingredient[];
  onCommitTrayOut: (
    lines: { ingredientId: string; usageQty: number; packQty: number; packUnit: string }[],
    note: string
  ) => void;
  onClose: () => void;
}

const SCANNER_ELEMENT_ID = 'fnb-trayout-camera-reader';

const POOL_LABELS: Record<BuffetCostPool, { label: string; cls: string }> = {
  pool_standard: { label: 'Rổ 1 (Quầy chung)', cls: 'bg-[#E6F4EE] text-[#1F7A5A]' },
  pool_premium: { label: 'Rổ 2 (Nâng cấp)', cls: 'bg-[#FDEEE9] text-[#D95D39]' },
  pool_vip: { label: 'Rổ 3 (VIP)', cls: 'bg-[#F4E6EE] text-[#7B3458]' },
  addon_direct: { label: 'Bán ngoài vé', cls: 'bg-[#EFECE6] text-[#665E55]' },
};

// Đơn vị xuất bịch nguyên từ tủ đông: nếu kho lưu theo g/ml thì xuất theo purchaseUnit (kg/lít)
function getTrayPackMeta(ing: Ingredient): { packUnit: string; packSizeInUsage: number; packCost: number } {
  const isBulkMeasure = ing.usageUnit === 'g' || ing.usageUnit === 'ml';
  if (isBulkMeasure && ing.conversionRate > 1) {
    return {
      packUnit: ing.purchaseUnit,
      packSizeInUsage: ing.conversionRate,
      packCost: Math.round(ing.unitCost * ing.conversionRate),
    };
  }
  return {
    packUnit: ing.usageUnit,
    packSizeInUsage: 1,
    packCost: Math.round(ing.unitCost),
  };
}

export const BarcodeTrayOutModal: React.FC<BarcodeTrayOutModalProps> = ({
  open,
  ingredients,
  onCommitTrayOut,
  onClose,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [lines, setLines] = useState<TrayOutLine[]>([]);
  const [note, setNote] = useState('Xuất tủ đông ra khay quầy Buffet');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanMsg, setScanMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastScannedRef = useRef<{ code: string; ts: number }>({ code: '', ts: 0 });

  const ingMap = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);

  const poolIngredients = useMemo(() => {
    const withPool = ingredients.filter((i) => i.buffetPool && i.buffetPool !== 'addon_direct');
    return withPool.length > 0 ? withPool : ingredients.filter((i) => i.category !== 'packaging');
  }, [ingredients]);

  const stopCamera = async () => {
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (inst) {
      try {
        if (inst.isScanning) await inst.stop();
        inst.clear();
      } catch {
        // Bỏ qua lỗi dừng camera
      }
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (open) {
      setCodeInput('');
      setLines([]);
      setNote('Xuất tủ đông ra khay quầy Buffet');
      setCameraError(null);
      setScanMsg(null);
      setTimeout(() => inputRef.current?.focus(), 120);
    } else {
      void stopCamera();
    }
    return () => {
      void stopCamera();
    };
  }, [open]);

  const handleScannedCode = (rawCode: string, fromCamera = false) => {
    const code = rawCode.trim();
    if (!code) return;

    if (fromCamera) {
      const now = Date.now();
      if (lastScannedRef.current.code === code && now - lastScannedRef.current.ts < 1500) return;
      lastScannedRef.current = { code, ts: now };
    }

    const found = findIngredientByCode(ingredients, code);
    if (!found) {
      playScanBeep(false);
      setScanMsg({ text: `Không tìm thấy hàng có mã "${code}" trong kho tủ đông.`, ok: false });
      return;
    }

    const meta = getTrayPackMeta(found);
    playScanBeep(true);
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.ingredientId === found.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], packQty: next[idx].packQty + 1 };
        return next;
      }
      return [...prev, { ingredientId: found.id, packQty: 1 }];
    });
    setScanMsg({
      text: `Đã quét xuất: ${found.name} (+1 ${meta.packUnit} = +${formatVnd(meta.packCost)} chi phí ngày)`,
      ok: true,
    });
    setCodeInput('');
    inputRef.current?.focus();
  };

  const startCamera = async () => {
    setCameraError(null);
    setCameraActive(true);
    setTimeout(async () => {
      try {
        const scanner = new Html5Qrcode(SCANNER_ELEMENT_ID);
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 240, height: 140 } },
          (decoded) => handleScannedCode(decoded, true),
          () => {}
        );
      } catch (err) {
        setCameraActive(false);
        setCameraError(
          err instanceof Error
            ? `Không mở được camera: ${err.message}. Anh có thể bấm nhanh tên bịch bên dưới hoặc dùng máy quét USB.`
            : 'Thiết bị không có camera.'
        );
      }
    }, 80);
  };

  const handleScanImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const tmp = new Html5Qrcode(SCANNER_ELEMENT_ID);
      const decoded = await tmp.scanFile(file, true);
      handleScannedCode(decoded, false);
    } catch {
      playScanBeep(false);
      setScanMsg({ text: 'Không nhận diện được mã trong ảnh.', ok: false });
    }
    e.target.value = '';
  };

  const totalCost = useMemo(
    () =>
      lines.reduce((sum, l) => {
        const ing = ingMap.get(l.ingredientId);
        if (!ing) return sum;
        return sum + getTrayPackMeta(ing).packCost * l.packQty;
      }, 0),
    [lines, ingMap]
  );

  const totalPacks = lines.reduce((s, l) => s + l.packQty, 0);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-1.5 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#1E1B18] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D95D39] flex items-center justify-center">
              <PackageMinus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg leading-tight">Quét xuất bịch từ tủ đông ra quầy Buffet</h3>
              <p className="text-[11.5px] text-[#C8C0B4]">
                Trừ tồn kho nguyên bịch &amp; tính ngay vào chi phí ngày (không cần cân lại khay dư cuối ngày!)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-lg hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Thanh quét mã USB + Camera */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleScannedCode(codeInput, false);
              }}
              className="flex-1 flex gap-2"
            >
              <div className="relative flex-1">
                <ScanBarcode className="w-4 h-4 text-[#8C8276] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={inputRef}
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="Quét mã vạch trên bịch hoặc gõ mã barcode/SKU rồi bấm Enter..."
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] text-[13px] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#D95D39]/30 focus:border-[#D95D39]"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#1E1B18] hover:bg-[#D95D39] text-white text-[12.5px] font-bold whitespace-nowrap"
              >
                Xuất 1 bịch
              </button>
            </form>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => (cameraActive ? void stopCamera() : void startCamera())}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-[12.5px] font-bold whitespace-nowrap ${
                  cameraActive
                    ? 'bg-[#C93B3B] text-white'
                    : 'bg-[#FDEEE9] text-[#D95D39] hover:bg-[#fbdcd2]'
                }`}
              >
                {cameraActive ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
                {cameraActive ? 'Tắt Camera' : 'Bật Camera'}
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#E5E0D7] text-[12px] font-semibold text-[#1E1B18] hover:bg-[#F7F5F0] whitespace-nowrap"
              >
                <ImageUp className="w-4 h-4" /> Quét ảnh
              </button>
              <input ref={fileRef} type="file" accept="image/*" onChange={handleScanImageFile} className="hidden" />
            </div>
          </div>

          <div className={cameraActive ? 'rounded-2xl overflow-hidden border border-[#D95D39] bg-black' : 'hidden'}>
            <div id={SCANNER_ELEMENT_ID} className="w-full max-w-md mx-auto" />
          </div>

          {cameraError && (
            <div className="px-3.5 py-2 rounded-xl bg-[#FEF4DF] text-[#9A6008] text-[12px] font-medium">
              {cameraError}
            </div>
          )}

          {/* Nút bấm xuất nhanh theo từng Rổ tủ đông */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8C8276]">
              Chạm nhanh để giả lập quét xuất bịch từ tủ đông
            </div>
            <div className="flex flex-wrap gap-1.5">
              {poolIngredients.map((ing) => {
                const meta = getTrayPackMeta(ing);
                const poolInfo = ing.buffetPool ? POOL_LABELS[ing.buffetPool] : null;
                return (
                  <button
                    key={ing.id}
                    type="button"
                    onClick={() => handleScannedCode(ing.barcode || ing.sku, false)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#F7F5F0] hover:bg-[#FDEEE9] hover:border-[#D95D39] border border-[#E5E0D7] text-[11.5px] font-semibold transition-colors inline-flex items-center gap-1.5"
                  >
                    {poolInfo && (
                      <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${poolInfo.cls}`}>
                        {ing.buffetPool === 'pool_standard' ? 'Rổ 1' : ing.buffetPool === 'pool_premium' ? 'Rổ 2' : 'Rổ 3'}
                      </span>
                    )}
                    <span>{ing.name}</span>
                    <span className="text-[10.5px] text-[#D95D39] font-bold tabular-nums">
                      {formatVnd(meta.packCost)}/{meta.packUnit}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {scanMsg && (
            <div
              className={`px-3.5 py-2 rounded-xl text-[12.5px] font-bold ${
                scanMsg.ok ? 'bg-[#E6F4EE] text-[#1F7A5A]' : 'bg-[#FEF4DF] text-[#9A6008]'
              }`}
            >
              {scanMsg.text}
            </div>
          )}

          {/* Bảng hàng chuẩn bị xuất ra quầy */}
          <div className="rounded-2xl border border-[#E5E0D7] overflow-hidden">
            <div className="px-4 py-2.5 bg-[#FAF8F5] border-b border-[#E5E0D7] flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[13px] text-[#1E1B18]">
                Phiếu xuất quầy Buffet ({lines.length} mặt hàng • {totalPacks} bịch/gói)
              </span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi chú ca xuất..."
                className="px-3 py-1 rounded-lg border border-[#E5E0D7] bg-white text-[12px] w-60"
              />
            </div>

            {lines.length === 0 ? (
              <div className="p-8 text-center text-[#8C8276] text-[13px]">
                Quét mã vạch trên bịch hàng hoặc chạm nhanh vào danh sách phía trên để xuất ra khay Buffet.
              </div>
            ) : (
              <>
                {/* Dạng thẻ gọn đầy đủ thông tin trên điện thoại */}
                <div className="sm:hidden divide-y divide-[#F2EFE9]">
                  {lines.map((line, idx) => {
                    const ing = ingMap.get(line.ingredientId);
                    if (!ing) return null;
                    const meta = getTrayPackMeta(ing);
                    const poolInfo = ing.buffetPool ? POOL_LABELS[ing.buffetPool] : null;
                    const remainingPack = ing.currentStock / meta.packSizeInUsage;
                    const rowCost = meta.packCost * line.packQty;
                    return (
                      <div key={line.ingredientId} className="p-3 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-[13.5px] text-[#1E1B18] leading-snug">{ing.name}</div>
                            <div className="flex items-center flex-wrap gap-1.5 mt-0.5">
                              {poolInfo && (
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${poolInfo.cls}`}>
                                  {poolInfo.label}
                                </span>
                              )}
                              <span className="text-[11px] text-[#665E55] tabular-nums">
                                Tồn: {formatNumber(remainingPack, 1)} {meta.packUnit}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                            className="w-8 h-8 rounded-lg hover:bg-[#FDEAEA] text-[#C93B3B] flex items-center justify-center shrink-0"
                            aria-label="Xóa dòng xuất"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0.5}
                              step="any"
                              value={line.packQty}
                              onChange={(e) => {
                                const val = Math.max(0.5, Number(e.target.value) || 0.5);
                                setLines((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, packQty: val } : l))
                                );
                              }}
                              className="w-20 px-2.5 py-1.5 rounded-lg border border-[#E5E0D7] bg-[#F7F5F0] text-right text-[13px] font-semibold tabular-nums"
                            />
                            <span className="text-[12px] text-[#665E55]">{meta.packUnit}</span>
                          </div>
                          <div className="text-right tabular-nums">
                            <div className="text-[10.5px] text-[#8C8276]">{formatVnd(meta.packCost)}/{meta.packUnit}</div>
                            <div className="font-semibold text-[13.5px] text-[#D95D39]">{formatVnd(rowCost)}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bảng trên màn hình lớn */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-[12.5px]">
                  <thead className="bg-[#FAF8F5] text-[#665E55] text-[11px] uppercase border-b border-[#E5E0D7]">
                    <tr>
                      <th className="py-2.5 px-3">Nguyên liệu / Rổ chi phí</th>
                      <th className="py-2.5 px-2 text-right">Tồn tủ đông</th>
                      <th className="py-2.5 px-2 text-right">SL xuất khay</th>
                      <th className="py-2.5 px-2 text-right">Giá vốn/đv</th>
                      <th className="py-2.5 px-3 text-right">Chi phí hôm nay</th>
                      <th className="py-2.5 px-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2EFE9]">
                    {lines.map((line, idx) => {
                      const ing = ingMap.get(line.ingredientId);
                      if (!ing) return null;
                      const meta = getTrayPackMeta(ing);
                      const poolInfo = ing.buffetPool ? POOL_LABELS[ing.buffetPool] : null;
                      const remainingPack = ing.currentStock / meta.packSizeInUsage;
                      const rowCost = meta.packCost * line.packQty;

                      return (
                        <tr key={line.ingredientId}>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-[#1E1B18]">{ing.name}</div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              {poolInfo && (
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${poolInfo.cls}`}>
                                  {poolInfo.label}
                                </span>
                              )}
                              <span className="text-[10.5px] font-mono-num text-[#8C8276]">
                                {ing.barcode || ing.sku}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right tabular-nums text-[#665E55] whitespace-nowrap">
                            {formatNumber(remainingPack, 1)} {meta.packUnit}
                          </td>
                          <td className="py-2.5 px-2 text-right whitespace-nowrap">
                            <input
                              type="number"
                              min={0.5}
                              step="any"
                              value={line.packQty}
                              onChange={(e) => {
                                const val = Math.max(0.5, Number(e.target.value) || 0.5);
                                setLines((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, packQty: val } : l))
                                );
                              }}
                              className="w-16 px-2 py-1 rounded-lg border border-[#E5E0D7] bg-[#F7F5F0] text-right font-bold tabular-nums"
                            />
                            <span className="ml-1 text-[11px] text-[#665E55]">{meta.packUnit}</span>
                          </td>
                          <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">
                            {formatVnd(meta.packCost)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-extrabold text-[#D95D39] tabular-nums whitespace-nowrap">
                            {formatVnd(rowCost)}
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            <button
                              type="button"
                              onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                              className="p-1 rounded-lg hover:bg-[#FDEAEA] text-[#C93B3B]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#FAF8F5] border-t border-[#E5E0D7] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <span className="text-[12px] text-[#665E55]">Tổng chi phí cộng vào giá vốn ngày: </span>
            <span className="text-xl font-extrabold text-[#D95D39] tabular-nums">
              {formatVnd(totalCost)}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                void stopCamera();
                onClose();
              }}
              className="px-4 py-2.5 rounded-xl border border-[#E5E0D7] text-[13px] font-semibold text-[#665E55]"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={lines.length === 0}
              onClick={() => {
                const payload = lines
                  .map((l) => {
                    const ing = ingMap.get(l.ingredientId);
                    if (!ing) return null;
                    const meta = getTrayPackMeta(ing);
                    return {
                      ingredientId: ing.id,
                      usageQty: Math.round(l.packQty * meta.packSizeInUsage * 100) / 100,
                      packQty: l.packQty,
                      packUnit: meta.packUnit,
                    };
                  })
                  .filter((x): x is NonNullable<typeof x> => x !== null);
                onCommitTrayOut(payload, note);
                void stopCamera();
                onClose();
              }}
              className="px-5 py-2.5 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] disabled:bg-[#C8C0B4] text-white text-[13px] font-bold"
            >
              Xác nhận xuất quầy &amp; Tính chi phí ngày
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
