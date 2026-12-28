import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  Clock,
  Lock,
  Minus,
  Plus,
  Send,
  ShoppingBag,
  UtensilsCrossed,
  X,
  XCircle,
} from 'lucide-react';
import {
  BuffetTierId,
  BusinessModelId,
  CartItem,
  MenuItem,
  QrOrderRequest,
  SizeOption,
  StoreState,
  ToppingOption,
} from '../../types/fnb';
import { calcItemCostBreakdown, isBuffetServiceActive, isDishUnlockedForTier } from '../../engine/calculations';
import {
  addQrRequest,
  loadQrRequests,
  repository,
  subscribeQrSync,
} from '../../storage/repository';
import {
  fetchCloudModelState,
  fetchCloudQrRequests,
  getSupabaseConfig,
  pushCloudQrRequest,
  subscribeCloudRealtime,
} from '../../storage/supabaseSync';
import { formatTime, formatVnd, generateId, minutesSince } from '../../utils/format';
import { ItemCustomizeModal } from './ItemCustomizeModal';

interface CustomerQrOrderViewProps {
  modelId: BusinessModelId;
  tableId: string;
  workspaceCode?: string; // Mã quán công khai (chỉ dùng đồng bộ Supabase, không phải secret)
  embedded?: boolean; // true khi mở mô phỏng ngay trong modal
  onClose?: () => void;
  onOrderSent?: () => void;
}

export const CustomerQrOrderView: React.FC<CustomerQrOrderViewProps> = ({
  modelId,
  tableId,
  workspaceCode,
  embedded = false,
  onClose,
  onOrderSent,
}) => {
  const [store, setStore] = useState<StoreState>(() => repository.loadModelState(modelId));
  const [requests, setRequests] = useState<QrOrderRequest[]>(() => loadQrRequests(modelId));
  const [cloudActive, setCloudActive] = useState<boolean>(() => Boolean(getSupabaseConfig(workspaceCode)));
  const [selectedCat, setSelectedCat] = useState<string>('Tất cả');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [upgradeTier, setUpgradeTier] = useState<BuffetTierId | undefined>(undefined);
  const [note, setNote] = useState('');
  const [customizeItem, setCustomizeItem] = useState<MenuItem | null>(null);
  const [sentBanner, setSentBanner] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);

  useEffect(() => {
    const refreshLocal = () => {
      setStore(repository.loadModelState(modelId));
      setRequests(loadQrRequests(modelId));
    };
    refreshLocal();
    const unsubLocal = subscribeQrSync(refreshLocal);

    const hasCloud = Boolean(getSupabaseConfig(workspaceCode));
    setCloudActive(hasCloud);
    if (!hasCloud) {
      return unsubLocal;
    }

    let alive = true;
    const refreshCloudQr = async () => {
      const cloudReqs = await fetchCloudQrRequests(modelId, workspaceCode);
      if (alive && cloudReqs) {
        setRequests(cloudReqs);
      }
    };

    void (async () => {
      const { state: cloudState } = await fetchCloudModelState(modelId, workspaceCode);
      if (alive && cloudState) {
        setStore(cloudState);
      }
      await refreshCloudQr();
    })();

    const unsubCloud = subscribeCloudRealtime(
      modelId,
      {
        onStoreState: (remoteState) => {
          if (alive) setStore(remoteState);
        },
        onQrRequestsChanged: () => {
          void refreshCloudQr();
        },
      },
      workspaceCode
    );

    return () => {
      alive = false;
      unsubLocal();
      unsubCloud();
    };
  }, [modelId, workspaceCode]);

  const table = useMemo(
    () => store.tables.find((t) => t.id === tableId),
    [store.tables, tableId]
  );
  const tableName = table?.name || (tableId === 'counter' ? 'Quầy tự phục vụ' : tableId.toUpperCase());
  const isBuffet = isBuffetServiceActive(store);
  const activeTierId = table?.buffetTier;
  const activeTier = store.buffetTiers?.find((t) => t.id === activeTierId);
  const ingMap = useMemo(() => new Map(store.ingredients.map((i) => [i.id, i])), [store.ingredients]);

  // Menu dành cho khách (ẩn mặt hàng vé Buffet người lớn/trẻ em để tránh khách tự bấm nhầm vé)
  const customerMenu = useMemo(
    () => store.menuItems.filter((m) => m.active && !m.isBuffetPackage),
    [store.menuItems]
  );

  const categories = useMemo(() => {
    const unique = Array.from(new Set(customerMenu.map((m) => m.category)));
    return ['Tất cả', ...unique];
  }, [customerMenu]);

  const filteredMenu = useMemo(() => {
    if (selectedCat === 'Tất cả') return customerMenu;
    return customerMenu.filter((m) => m.category === selectedCat);
  }, [customerMenu, selectedCat]);

  const myRequests = useMemo(
    () => requests.filter((r) => r.tableId === tableId).slice(0, 5),
    [requests, tableId]
  );

  const totalAmount = cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const totalQty = cart.reduce((s, l) => s + l.quantity, 0);

  const handleAddItem = (item: MenuItem) => {
    const needsCustom =
      Boolean(item.allowSugarIce) ||
      (item.sizes && item.sizes.length > 0) ||
      (item.toppings && item.toppings.length > 0);
    if (needsCustom) {
      setCustomizeItem(item);
      return;
    }

    const bd = calcItemCostBreakdown(item, ingMap, {
      orderType: 'dine_in',
      effectivePrice: item.price,
    });
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.menuItemId === item.id && !c.sizeId && c.selectedToppings.length === 0);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          lineId: generateId('qrline'),
          menuItemId: item.id,
          name: item.name,
          quantity: 1,
          unitPrice: item.price,
          recipeMultiplier: 1,
          selectedToppings: [],
          unitCogs: bd.totalCogs,
          isBuffetIncluded: item.isBuffetIncluded,
        },
      ];
    });
  };

  const handleAddCustom = (payload: {
    item: MenuItem;
    quantity: number;
    size?: SizeOption;
    sugarLevel?: string;
    iceLevel?: string;
    selectedToppings: ToppingOption[];
    note?: string;
    unitPrice: number;
    unitCogs: number;
  }) => {
    setCart((prev) => [
      ...prev,
      {
        lineId: generateId('qrline'),
        menuItemId: payload.item.id,
        name: payload.item.name,
        quantity: payload.quantity,
        unitPrice: payload.unitPrice,
        sizeId: payload.size?.id,
        sizeLabel: payload.size?.label,
        recipeMultiplier: payload.size?.recipeMultiplier ?? 1,
        sugarLevel: payload.sugarLevel,
        iceLevel: payload.iceLevel,
        selectedToppings: payload.selectedToppings,
        note: payload.note,
        unitCogs: payload.unitCogs,
        isBuffetIncluded: payload.item.isBuffetIncluded,
      },
    ]);
    setCustomizeItem(null);
  };

  const handleSendOrder = () => {
    if (cart.length === 0 && !upgradeTier) return;
    setSendError(null);
    const req: QrOrderRequest = {
      id: generateId('qrreq'),
      createdAt: new Date().toISOString(),
      modelId,
      tableId,
      tableName,
      items: cart,
      requestUpgradeTier: upgradeTier,
      note: note.trim() || undefined,
      status: 'pending',
    };
    const updated = addQrRequest(req);
    setRequests(updated);
    setCart([]);
    setUpgradeTier(undefined);
    setNote('');

    if (cloudActive) {
      void pushCloudQrRequest(req, workspaceCode).then((res) => {
        if (res.ok) {
          setSentBanner('Đã gửi đơn qua Cloud tới quầy thu ngân! Vui lòng chờ xác nhận.');
          setTimeout(() => setSentBanner(null), 4000);
        } else {
          setSendError(`Đã lưu tạm trên máy nhưng chưa gửi được lên Cloud (${res.error || 'mất mạng'}). Hãy báo nhân viên kiểm tra.`);
        }
      });
    } else {
      setSentBanner('Đã gửi yêu cầu xuống quầy! Vui lòng chờ nhân viên xác nhận.');
      setTimeout(() => setSentBanner(null), 4000);
    }
    onOrderSent?.();
  };

  const elapsed = table?.openedAt ? minutesSince(table.openedAt) : 0;
  const remaining = table?.buffetMinutesLimit ? Math.max(0, table.buffetMinutesLimit - elapsed) : null;

  const containerCls = embedded
    ? 'w-full max-w-[440px] max-h-[90vh] bg-[#F7F5F0] rounded-[28px] shadow-2xl border-4 border-[#1E1B18] overflow-hidden flex flex-col'
    : 'min-h-screen bg-[#F7F5F0] flex flex-col max-w-[520px] mx-auto shadow-xl';

  return (
    <div className={containerCls}>
      {/* Header điện thoại khách */}
      <div className="bg-[#1E1B18] text-white px-4 pt-4 pb-3.5 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#FFB49A]">
              {store.settings.storeName}
            </div>
            <h1 className="text-lg font-black flex items-center gap-2 mt-0.5">
              <UtensilsCrossed className="w-4 h-4 text-[#D95D39]" />
              {tableName} — Gọi món QR
            </h1>
          </div>
          {embedded && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {isBuffet && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2 text-[12px]">
            <div>
              <span className="text-[#C8C0B4]">Hạng vé: </span>
              <span className="font-extrabold text-[#6EE7B7]">
                {activeTier ? activeTier.name : 'Chưa mở vé tại quầy'}
              </span>
            </div>
            {remaining !== null && table?.status === 'occupied' && (
              <span className="inline-flex items-center gap-1 font-bold text-[#FDE68A] tabular-nums">
                <Clock className="w-3.5 h-3.5" /> Còn {remaining}p
              </span>
            )}
          </div>
        )}
      </div>

      {/* Bộ lọc danh mục */}
      <div className="bg-white border-b border-[#E5E0D7] px-3 py-2.5 flex gap-1.5 overflow-x-auto shrink-0">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCat(cat)}
            className={`px-3 py-1.5 rounded-full text-[12px] font-bold whitespace-nowrap transition-colors ${
              selectedCat === cat
                ? 'bg-[#D95D39] text-white'
                : 'bg-[#F7F5F0] text-[#665E55]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Nội dung cuộn */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 pb-6">
        {sentBanner && (
          <div className="rounded-xl bg-[#E6F4EE] border border-[#1F7A5A]/30 text-[#1F7A5A] px-3.5 py-2.5 text-[12.5px] font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{sentBanner}</span>
          </div>
        )}

        {sendError && (
          <div className="rounded-xl bg-[#FDEAEA] border border-[#C93B3B]/30 text-[#C93B3B] px-3.5 py-2.5 text-[12px] font-semibold">
            {sendError}
          </div>
        )}

        {upgradeTier && (
          <div className="rounded-xl bg-[#FEF4DF] border border-[#D98A16]/40 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12px]">
            <div className="font-bold text-[#9A6008]">
              Đang yêu cầu nâng lên{' '}
              {store.buffetTiers?.find((t) => t.id === upgradeTier)?.name}
            </div>
            <button
              type="button"
              onClick={() => setUpgradeTier(undefined)}
              className="text-[11px] font-bold text-[#C93B3B] underline"
            >
              Bỏ
            </button>
          </div>
        )}

        {/* Danh sách món */}
        <div className="space-y-2.5">
          {filteredMenu.map((item) => {
            const isLocked =
              isBuffet &&
              item.isBuffetIncluded &&
              !isDishUnlockedForTier(item.buffetTierRequired, activeTierId ?? 'standard');
            const reqTierObj = item.buffetTierRequired
              ? store.buffetTiers?.find((t) => t.id === item.buffetTierRequired)
              : undefined;
            const inCartQty = cart
              .filter((c) => c.menuItemId === item.id)
              .reduce((s, c) => s + c.quantity, 0);

            return (
              <div
                key={item.id}
                className={`bg-white rounded-2xl border p-3 flex items-center gap-3 ${
                  isLocked ? 'border-[#E5E0D7] opacity-90 bg-[#FAF8F5]' : 'border-[#E5E0D7]'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-[#F7F5F0] flex items-center justify-center text-2xl shrink-0">
                  {item.imageEmoji}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-[13.5px] text-[#1E1B18] leading-snug">{item.name}</div>
                  <div className="text-[11px] text-[#8C8276] line-clamp-1">{item.description}</div>
                  <div className="mt-1 flex items-center gap-1.5">
                    {item.isBuffetIncluded ? (
                      isLocked ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF4DF] text-[#9A6008] text-[10.5px] font-bold">
                          <Lock className="w-3 h-3" /> Cần {reqTierObj?.shortName}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-[#E6F4EE] text-[#1F7A5A] text-[10.5px] font-bold">
                          0đ • Trong gói vé
                        </span>
                      )
                    ) : (
                      <span className="font-extrabold text-[13.5px] text-[#D95D39] tabular-nums">
                        {formatVnd(item.price)}
                      </span>
                    )}
                    {inCartQty > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#1E1B18] text-white text-[10px] font-bold">
                        Đã chọn {inCartQty}
                      </span>
                    )}
                  </div>
                </div>
                {isLocked && reqTierObj ? (
                  <button
                    type="button"
                    onClick={() => setUpgradeTier(reqTierObj.id)}
                    className="px-2.5 py-1.5 rounded-xl bg-[#FEF4DF] hover:bg-[#fce7bc] text-[#9A6008] text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <ArrowUpCircle className="w-3.5 h-3.5" /> Nâng vé
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleAddItem(item)}
                    className="w-9 h-9 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white flex items-center justify-center shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Trạng thái đơn vừa gửi từ bàn này */}
        {myRequests.length > 0 && (
          <div className="pt-2 space-y-2">
            <div className="text-[12px] font-bold text-[#665E55]">Lịch sử gửi món tại bàn</div>
            {myRequests.map((req) => (
              <div
                key={req.id}
                className="bg-white rounded-xl border border-[#E5E0D7] p-3 text-[12px] space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#1E1B18]">{formatTime(req.createdAt)}</span>
                  {req.status === 'pending' ? (
                    <span className="px-2 py-0.5 rounded-full bg-[#FEF4DF] text-[#9A6008] text-[10.5px] font-bold">
                      Đang chờ quầy duyệt
                    </span>
                  ) : req.status === 'accepted' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F4EE] text-[#1F7A5A] text-[10.5px] font-bold">
                      <CheckCircle2 className="w-3 h-3" /> Bếp đang làm
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FDEAEA] text-[#C93B3B] text-[10.5px] font-bold">
                      <XCircle className="w-3 h-3" /> Đã từ chối
                    </span>
                  )}
                </div>
                <div className="text-[#665E55]">
                  {req.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  {req.requestUpgradeTier &&
                    ` • Yêu cầu nâng ${store.buffetTiers?.find((t) => t.id === req.requestUpgradeTier)?.shortName}`}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Thanh giỏ hàng gửi món dưới cùng */}
      {(cart.length > 0 || upgradeTier) && (
        <div className="bg-white border-t border-[#E5E0D7] p-3.5 space-y-2.5 shrink-0 shadow-[0_-8px_20px_rgba(0,0,0,0.06)]">
          {cart.length > 0 && (
            <div className="max-h-32 overflow-y-auto space-y-1.5">
              {cart.map((c) => (
                <div key={c.lineId} className="flex items-center justify-between text-[12px] gap-2">
                  <span className="truncate font-medium text-[#1E1B18]">
                    {c.name}
                    {c.sizeLabel ? ` (${c.sizeLabel})` : ''}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setCart((prev) =>
                          prev
                            .map((x) => (x.lineId === c.lineId ? { ...x, quantity: x.quantity - 1 } : x))
                            .filter((x) => x.quantity > 0)
                        )
                      }
                      className="w-6 h-6 rounded-md bg-[#F7F5F0] flex items-center justify-center"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-5 text-center font-bold tabular-nums">{c.quantity}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCart((prev) =>
                          prev.map((x) => (x.lineId === c.lineId ? { ...x, quantity: x.quantity + 1 } : x))
                        )
                      }
                      className="w-6 h-6 rounded-md bg-[#F7F5F0] flex items-center justify-center"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ghi chú cho bếp (VD: không cay, ít đá)..."
            className="w-full px-3 py-1.5 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] text-[12px]"
          />

          <button
            type="button"
            onClick={handleSendOrder}
            className="w-full py-3 rounded-xl bg-[#1F7A5A] hover:bg-[#176147] text-white font-bold text-[13.5px] flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            <span>
              Gửi gọi món ({totalQty} món{totalAmount > 0 ? ` • ${formatVnd(totalAmount)}` : ''})
            </span>
          </button>
        </div>
      )}

      {cart.length === 0 && !upgradeTier && (
        <div className="bg-white border-t border-[#E5E0D7] px-4 py-2.5 text-center text-[11.5px] text-[#8C8276] flex items-center justify-center gap-1.5 shrink-0">
          <ShoppingBag className="w-3.5 h-3.5" /> Chọn món phía trên để gửi xuống bếp
        </div>
      )}

      <ItemCustomizeModal
        item={customizeItem}
        orderType="dine_in"
        ingredientsMap={ingMap}
        showCostInfo={false}
        onAdd={handleAddCustom}
        onClose={() => setCustomizeItem(null)}
      />
    </div>
  );
};
