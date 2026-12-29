import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  ImageUp,
  Plus,
  ScanBarcode,
  Trash2,
  X,
} from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { Ingredient } from '../../types/fnb';
import { calcMovingAverageCost, findIngredientByCode } from '../../engine/calculations';
import { formatNumber, formatVnd, generateId } from '../../utils/format';
import { playScanBeep } from '../../utils/qrCode';
import { MoneyInput } from '../common/MoneyInput';

export interface BatchStockInLine {
  ingredientId: string;
  purchaseQty: number;
  purchasePricePerUnit: number;
  expiryDate: string;
}

interface BarcodeStockInModalProps {
  open: boolean;
  ingredients: Ingredient[];
  onCommitBatch: (lines: BatchStockInLine[], note: string) => void;
  onQuickCreateIngredient: (ingredient: Ingredient) => void;
  onClose: () => void;
}

const SCANNER_ELEMENT_ID = 'fnb-barcode-camera-reader';

export const BarcodeStockInModal: React.FC<BarcodeStockInModalProps> = ({
  open,
  ingredients,
  onCommitBatch,
  onQuickCreateIngredient,
  onClose,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [lines, setLines] = useState<BatchStockInLine[]>([]);
  const [receiptNote, setReceiptNote] = useState('Nhập kho quét mã');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanMsg, setScanMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [unknownCode, setUnknownCode] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState(100000);
  const [newUnit, setNewUnit] = useState<Ingredient['purchaseUnit']>('kg');

  const inputRef = useRef<HTMLInputElement>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastScannedRef = useRef<{ code: string; ts: number }>({ code: '', ts: 0 });

  const ingMap = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);

  const stopCamera = async () => {
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (inst) {
      try {
        if (inst.isScanning) {
          await inst.stop();
        }
        inst.clear();
      } catch {
        // Bỏ qua lỗi cleanup camera
      }
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (open) {
      setCodeInput('');
      setLines([]);
      setReceiptNote('Nhập kho quét mã');
      setCameraError(null);
      setScanMsg(null);
      setUnknownCode(null);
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

    // Chống quét lặp trong 1,5 giây từ camera
    if (fromCamera) {
      const now = Date.now();
      if (lastScannedRef.current.code === code && now - lastScannedRef.current.ts < 1500) {
        return;
      }
      lastScannedRef.current = { code, ts: now };
    }

    const found = findIngredientByCode(ingredients, code);
    if (!found) {
      playScanBeep(false);
      setUnknownCode(code);
      setNewName('');
      setScanMsg({ text: `Chưa có nguyên liệu gắn mã "${code}" — anh có thể thêm nhanh bên dưới.`, ok: false });
      return;
    }

    playScanBeep(true);
    setUnknownCode(null);
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.ingredientId === found.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], purchaseQty: next[idx].purchaseQty + 1 };
        return next;
      }
      return [
        ...prev,
        {
          ingredientId: found.id,
          purchaseQty: 1,
          purchasePricePerUnit: Math.round(found.unitCost * found.conversionRate),
          expiryDate: found.expiryDate || '',
        },
      ];
    });
    setScanMsg({ text: `Đã quét: ${found.name} (+1 ${found.purchaseUnit})`, ok: true });
    setCodeInput('');
    inputRef.current?.focus();
  };

  const startCamera = async () => {
    setCameraError(null);
    setCameraActive(true);
    // Đợi DOM hiển thị vùng video
    setTimeout(async () => {
      try {
        const scanner = new Html5Qrcode(SCANNER_ELEMENT_ID);
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 240, height: 140 } },
          (decodedText) => handleScannedCode(decodedText, true),
          () => {
            // Bỏ qua lỗi frame không có mã
          }
        );
      } catch (err) {
        setCameraActive(false);
        setCameraError(
          err instanceof Error
            ? `Không mở được camera: ${err.message}. Anh có thể dùng máy quét USB, chọn ảnh mã vạch, hoặc gõ mã trực tiếp.`
            : 'Thiết bị không có camera hoặc chưa cấp quyền.'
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
      setScanMsg({ text: 'Không nhận diện được mã vạch/QR trong ảnh đã chọn.', ok: false });
    }
    e.target.value = '';
  };

  const handleQuickCreate = () => {
    if (!unknownCode || !newName.trim()) return;
    const conv = newUnit === 'kg' || newUnit === 'lít' ? 1000 : newUnit === 'thùng' ? 24 : 1;
    const usageUnit: Ingredient['usageUnit'] =
      newUnit === 'kg' ? 'g' : newUnit === 'lít' ? 'ml' : newUnit === 'thùng' ? 'lon' : 'cái';
    const created: Ingredient = {
      id: generateId('ing'),
      sku: `NV-${Math.floor(100 + Math.random() * 900)}`,
      barcode: unknownCode,
      name: newName.trim(),
      category: 'fresh',
      usageUnit,
      purchaseUnit: newUnit,
      conversionRate: conv,
      currentStock: 0,
      minStock: conv,
      unitCost: newPrice / conv,
      yieldPercent: 100,
      costingRule: 'bom_exact',
    };
    onQuickCreateIngredient(created);
    setLines((prev) => [
      ...prev,
      {
        ingredientId: created.id,
        purchaseQty: 1,
        purchasePricePerUnit: newPrice,
        expiryDate: '',
      },
    ]);
    setScanMsg({ text: `Đã tạo mới & thêm "${created.name}" vào phiếu nhập!`, ok: true });
    setUnknownCode(null);
  };

  const totalReceiptValue = lines.reduce(
    (sum, l) => sum + Math.round(l.purchaseQty * l.purchasePricePerUnit),
    0
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-1.5 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#1E1B18] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1F7A5A] flex items-center justify-center">
              <ScanBarcode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg leading-tight">Quét mã vạch / QR nhập hàng (Đa món)</h3>
              <p className="text-[11.5px] text-[#C8C0B4]">
                Hỗ trợ máy quét USB, camera điện thoại/webcam, ảnh mã vạch — tự tính lại giá vốn MAC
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
          {/* Thanh quét mã USB / Gõ mã + Nút Camera */}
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
                  placeholder="Quét mã vạch bằng máy USB hoặc nhập mã barcode/SKU rồi bấm Enter..."
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] text-[13px] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#1F7A5A]/30 focus:border-[#1F7A5A]"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#1E1B18] hover:bg-[#D95D39] text-white text-[12.5px] font-bold whitespace-nowrap"
              >
                Tìm &amp; thêm
              </button>
            </form>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => (cameraActive ? void stopCamera() : void startCamera())}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-[12.5px] font-bold whitespace-nowrap ${
                  cameraActive
                    ? 'bg-[#C93B3B] text-white'
                    : 'bg-[#E6F4EE] text-[#1F7A5A] hover:bg-[#d5ecdf]'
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

          {/* Vùng camera scanner (ẩn khi chưa bật) */}
          <div className={cameraActive ? 'rounded-2xl overflow-hidden border border-[#1F7A5A] bg-black' : 'hidden'}>
            <div id={SCANNER_ELEMENT_ID} className="w-full max-w-md mx-auto" />
          </div>

          {cameraError && (
            <div className="px-3.5 py-2 rounded-xl bg-[#FEF4DF] text-[#9A6008] text-[12px] font-medium">
              {cameraError}
            </div>
          )}

          {/* Nút quét thử nhanh (không cần máy quét thật) */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8C8276]">
              Quét thử nhanh (bấm để giả lập tít mã vạch)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ingredients.slice(0, 6).map((ing) => (
                <button
                  key={ing.id}
                  type="button"
                  onClick={() => handleScannedCode(ing.barcode || ing.sku, false)}
                  className="px-2.5 py-1 rounded-lg bg-[#F7F5F0] hover:bg-[#E6F4EE] hover:text-[#1F7A5A] border border-[#E5E0D7] text-[11.5px] font-semibold transition-colors"
                >
                  {ing.name}{' '}
                  <span className="font-mono-num text-[10px] text-[#8C8276]">
                    ({ing.barcode || ing.sku})
                  </span>
                </button>
              ))}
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

          {/* Tạo nhanh nguyên liệu nếu quét phải mã mới */}
          {unknownCode && (
            <div className="rounded-2xl border border-[#D98A16] bg-[#FEF4DF]/50 p-4 space-y-2.5">
              <div className="font-bold text-[13px] text-[#9A6008]">
                Thêm nhanh nguyên liệu cho mã mới: <span className="font-mono-num">{unknownCode}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Tên nguyên liệu..."
                  className="sm:col-span-5 px-3 py-2 rounded-xl bg-white border border-[#E5E0D7] text-[13px]"
                />
                <select
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value as Ingredient['purchaseUnit'])}
                  className="sm:col-span-2 px-2.5 py-2 rounded-xl bg-white border border-[#E5E0D7] text-[13px]"
                >
                  <option value="kg">kg</option>
                  <option value="lít">lít</option>
                  <option value="thùng">thùng</option>
                  <option value="hộp">hộp</option>
                  <option value="cái">cái</option>
                </select>
                <MoneyInput
                  min={0}
                  value={newPrice}
                  onChange={setNewPrice}
                  placeholder="Giá nhập"
                  className="sm:col-span-3 px-3 py-2 rounded-xl bg-white border border-[#E5E0D7] text-[13px] tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleQuickCreate}
                  className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#D95D39] text-white text-[12px] font-bold inline-flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm
                </button>
              </div>
            </div>
          )}

          {/* Bảng danh sách hàng vừa quét */}
          <div className="rounded-2xl border border-[#E5E0D7] overflow-hidden">
            <div className="px-4 py-2.5 bg-[#FAF8F5] border-b border-[#E5E0D7] flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[13px] text-[#1E1B18]">
                Phiếu nhập hiện tại ({lines.length} mặt hàng)
              </span>
              <input
                type="text"
                value={receiptNote}
                onChange={(e) => setReceiptNote(e.target.value)}
                placeholder="Ghi chú phiếu nhập / NCC..."
                className="px-3 py-1 rounded-lg border border-[#E5E0D7] bg-white text-[12px] w-60"
              />
            </div>

            {lines.length === 0 ? (
              <div className="p-8 text-center text-[#8C8276] text-[13px]">
                Quét mã vạch ở trên (hoặc bấm nút &ldquo;Quét thử nhanh&rdquo;) để tự động thêm hàng vào phiếu nhập.
              </div>
            ) : (
              <>
                {/* Dạng thẻ gọn đầy đủ thông tin trên điện thoại */}
                <div className="sm:hidden divide-y divide-[#F2EFE9]">
                  {lines.map((line, idx) => {
                    const ing = ingMap.get(line.ingredientId);
                    if (!ing) return null;
                    const rowTotal = Math.round(line.purchaseQty * line.purchasePricePerUnit);
                    return (
                      <div key={line.ingredientId} className="p-3 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-[13.5px] text-[#1E1B18] leading-snug">{ing.name}</div>
                            <div className="text-[11px] font-mono-num text-[#8C8276]">
                              {ing.barcode || ing.sku} • Tồn: {formatNumber(ing.currentStock / ing.conversionRate, 2)} {ing.purchaseUnit}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                            className="w-8 h-8 rounded-lg hover:bg-[#FDEAEA] text-[#C93B3B] flex items-center justify-center shrink-0"
                            aria-label="Xóa dòng nhập"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[12px]">
                          <label className="space-y-1">
                            <span className="text-[11px] text-[#665E55]">SL nhập ({ing.purchaseUnit})</span>
                            <input
                              type="number"
                              min={0.1}
                              step="any"
                              value={line.purchaseQty}
                              onChange={(e) => {
                                const val = Math.max(0.1, Number(e.target.value) || 0.1);
                                setLines((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, purchaseQty: val } : l))
                                );
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E0D7] bg-[#F7F5F0] text-right font-semibold tabular-nums"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-[11px] text-[#665E55]">Đơn giá (đ)</span>
                            <MoneyInput
                              min={0}
                              value={line.purchasePricePerUnit}
                              onChange={(val) => {
                                setLines((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, purchasePricePerUnit: val } : l))
                                );
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E0D7] bg-[#F7F5F0] text-right font-semibold tabular-nums"
                            />
                          </label>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <input
                            type="date"
                            value={line.expiryDate}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((l, i) => (i === idx ? { ...l, expiryDate: e.target.value } : l))
                              )
                            }
                            className="px-2 py-1 rounded-lg border border-[#E5E0D7] bg-[#F7F5F0] text-[11.5px]"
                          />
                          <div className="font-semibold text-[13.5px] text-[#1E1B18] tabular-nums">
                            {formatVnd(rowTotal)}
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
                      <th className="py-2.5 px-3">Nguyên liệu</th>
                      <th className="py-2.5 px-2 text-right">SL nhập</th>
                      <th className="py-2.5 px-2 text-right">Đơn giá nhập</th>
                      <th className="py-2.5 px-2 text-right">MAC mới</th>
                      <th className="py-2.5 px-2">Hạn dùng</th>
                      <th className="py-2.5 px-3 text-right">Thành tiền</th>
                      <th className="py-2.5 px-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2EFE9]">
                    {lines.map((line, idx) => {
                      const ing = ingMap.get(line.ingredientId);
                      if (!ing) return null;
                      const addedUsage = line.purchaseQty * ing.conversionRate;
                      const newMac = calcMovingAverageCost(
                        ing.currentStock,
                        ing.unitCost,
                        addedUsage,
                        line.purchasePricePerUnit / ing.conversionRate
                      );
                      const rowTotal = Math.round(line.purchaseQty * line.purchasePricePerUnit);

                      return (
                        <tr key={line.ingredientId}>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-[#1E1B18]">{ing.name}</div>
                            <div className="text-[10.5px] font-mono-num text-[#8C8276]">
                              {ing.barcode || ing.sku} • Tồn: {formatNumber(ing.currentStock / ing.conversionRate, 2)} {ing.purchaseUnit}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right whitespace-nowrap">
                            <input
                              type="number"
                              min={0.1}
                              step="any"
                              value={line.purchaseQty}
                              onChange={(e) => {
                                const val = Math.max(0.1, Number(e.target.value) || 0.1);
                                setLines((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, purchaseQty: val } : l))
                                );
                              }}
                              className="w-16 px-2 py-1 rounded-lg border border-[#E5E0D7] bg-[#F7F5F0] text-right font-bold tabular-nums"
                            />
                            <span className="ml-1 text-[11px] text-[#665E55]">{ing.purchaseUnit}</span>
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            <MoneyInput
                              min={0}
                              value={line.purchasePricePerUnit}
                              onChange={(val) => {
                                setLines((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, purchasePricePerUnit: val } : l))
                                );
                              }}
                              className="w-28 px-2 py-1 rounded-lg border border-[#E5E0D7] bg-[#F7F5F0] text-right font-semibold tabular-nums"
                            />
                          </td>
                          <td className="py-2.5 px-2 text-right text-[11.5px] text-[#1F7A5A] font-bold tabular-nums whitespace-nowrap">
                            {formatVnd(newMac * ing.conversionRate)}/{ing.purchaseUnit}
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="date"
                              value={line.expiryDate}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, expiryDate: e.target.value } : l))
                                )
                              }
                              className="px-2 py-1 rounded-lg border border-[#E5E0D7] bg-[#F7F5F0] text-[11.5px]"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right font-extrabold tabular-nums whitespace-nowrap">
                            {formatVnd(rowTotal)}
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
            <span className="text-[12px] text-[#665E55]">Tổng giá trị phiếu nhập: </span>
            <span className="text-xl font-extrabold text-[#1F7A5A] tabular-nums">
              {formatVnd(totalReceiptValue)}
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
                onCommitBatch(lines, receiptNote);
                void stopCamera();
                onClose();
              }}
              className="px-5 py-2.5 rounded-xl bg-[#1F7A5A] hover:bg-[#176147] disabled:bg-[#C8C0B4] text-white text-[13px] font-bold"
            >
              Xác nhận nhập tất cả ({lines.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
