import React, { useEffect, useState } from 'react';
import { LayoutGrid, Minus, Plus, Save, Trash2, X } from 'lucide-react';
import { TableEntity } from '../../types/fnb';
import { generateId } from '../../utils/format';

interface TableMapConfigModalProps {
  open: boolean;
  showTableMap: boolean;
  tables: TableEntity[];
  onSave: (showTableMap: boolean, tables: TableEntity[]) => void;
  onClose: () => void;
}

export const TableMapConfigModal: React.FC<TableMapConfigModalProps> = ({
  open,
  showTableMap,
  tables,
  onSave,
  onClose,
}) => {
  const [enabled, setEnabled] = useState<boolean>(showTableMap);
  const [draftTables, setDraftTables] = useState<TableEntity[]>([]);

  useEffect(() => {
    if (open) {
      setEnabled(showTableMap);
      setDraftTables(tables.map((t) => ({ ...t })));
    }
  }, [open, showTableMap, tables]);

  if (!open) return null;

  const addTable = () => {
    const nextNum = draftTables.length + 1;
    const padded = String(nextNum).padStart(2, '0');
    setDraftTables((prev) => [
      ...prev,
      {
        id: generateId('tbl'),
        name: `Bàn ${padded}`,
        zone: 'Khu chính',
        seats: 4,
        status: 'available',
        cart: [],
      },
    ]);
  };

  const removeLastEmptyTable = () => {
    const idx = [...draftTables].reverse().findIndex((t) => t.status !== 'occupied');
    if (idx < 0) return;
    const targetIdx = draftTables.length - 1 - idx;
    setDraftTables((prev) => prev.filter((_, i) => i !== targetIdx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftTables.map((t, i) => ({
      ...t,
      name: t.name.trim() || `Bàn ${String(i + 1).padStart(2, '0')}`,
      zone: t.zone.trim() || 'Khu chính',
    }));
    onSave(enabled, cleaned);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[73] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-1.5 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[94vh] flex flex-col">
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#14110E] text-white flex items-start justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[#F3CF6B] flex items-center justify-center shrink-0">
              <LayoutGrid className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[16px] sm:text-lg font-semibold leading-snug text-[#F3CF6B]">
                Cài đặt sơ đồ bàn
              </h2>
              <p className="text-[11.5px] text-[#C8C0B4]">
                Bật/tắt hiển thị bàn, đổi số lượng và tên bàn theo quán
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-3 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Công tắc bật/tắt hiển thị sơ đồ bàn */}
          <div className="rounded-2xl border border-[#E5E0D7] bg-[#FAF8F5] p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[13.5px] font-semibold text-[#1E1B18]">
                Hiển thị sơ đồ bàn ở màn Bán Hàng
              </div>
              <div className="text-[11.5px] text-[#665E55] mt-0.5">
                Mô hình Buffet thu tiền trước nên <strong>nên tắt</strong> để bán vé nhanh hơn theo lượt.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEnabled((v) => !v)}
              className={`w-12 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                enabled ? 'bg-[#1F7A5A]' : 'bg-[#C8C0B4]'
              }`}
              aria-label="Bật tắt sơ đồ bàn"
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  enabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Chỉnh nhanh số lượng bàn & tên bàn */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-[13px] font-semibold text-[#1E1B18]">
                Danh sách bàn ({draftTables.length} bàn)
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={removeLastEmptyTable}
                  disabled={!draftTables.some((t) => t.status !== 'occupied')}
                  className="w-8 h-8 rounded-lg bg-[#F7F5F0] border border-[#E5E0D7] disabled:opacity-35 flex items-center justify-center"
                  title="Giảm 1 bàn trống"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-7 text-center font-semibold text-[13.5px] tabular-nums">
                  {draftTables.length}
                </span>
                <button
                  type="button"
                  onClick={addTable}
                  className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-[#14110E] text-[#F3CF6B] text-[12px] font-medium"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm bàn
                </button>
              </div>
            </div>

            {draftTables.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E5E0D7] p-5 text-center text-[12px] text-[#8C8276]">
                Chưa có bàn nào. Bấm &ldquo;+ Thêm bàn&rdquo; nếu quán có phục vụ theo bàn.
              </div>
            ) : (
              <div className="space-y-2 max-h-[42vh] overflow-y-auto pr-0.5">
                {draftTables.map((tbl, idx) => {
                  const occupied = tbl.status === 'occupied';
                  return (
                    <div
                      key={tbl.id}
                      className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] p-2.5 flex items-center gap-2"
                    >
                      <span className="w-6 text-[11px] text-[#8C8276] font-medium tabular-nums shrink-0 text-center">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={tbl.name}
                        onChange={(e) =>
                          setDraftTables((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                          )
                        }
                        placeholder="Tên bàn..."
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E0D7] text-[13px] font-medium"
                      />
                      <input
                        type="text"
                        value={tbl.zone}
                        onChange={(e) =>
                          setDraftTables((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, zone: e.target.value } : item))
                          )
                        }
                        placeholder="Khu vực"
                        className="w-24 sm:w-28 px-2 py-1.5 rounded-lg bg-white border border-[#E5E0D7] text-[12px] text-[#665E55]"
                      />
                      {occupied ? (
                        <span className="px-2 py-1 rounded-lg bg-[#FDEEE9] text-[#D95D39] text-[10px] font-semibold shrink-0">
                          Có khách
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDraftTables((prev) => prev.filter((_, i) => i !== idx))}
                          className="w-8 h-8 rounded-lg hover:bg-[#FDEAEA] text-[#C93B3B] flex items-center justify-center shrink-0"
                          aria-label={`Xóa ${tbl.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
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
              Lưu cài đặt bàn
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
