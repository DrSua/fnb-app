import React, { useMemo, useState } from 'react';
import {
  Clock,
  Eye,
  EyeOff,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react';
import {
  BusinessModelMeta,
  CartItem,
  DeliveryChannel,
  Ingredient,
  MenuItem,
  Order,
  PaymentMethod,
  StoreState,
  TableEntity,
} from '../../types/fnb';
import { calcItemCostBreakdown, calcOrderFinancials } from '../../engine/calculations';
import {
  formatPercent,
  formatVnd,
  generateId,
  generateOrderCode,
  minutesSince,
  normalizeVietnamese,
} from '../../utils/format';
import { ItemCustomizeModal } from './ItemCustomizeModal';
import { CheckoutModal } from './CheckoutModal';

interface POSViewProps {
  state: StoreState;
  model: BusinessModelMeta;
  onSaveTableCart: (tableId: string, cart: CartItem[], pax: number, channelId: string) => void;
  onCompleteOrder: (payload: {
    orderCode: string;
    channel: DeliveryChannel;
    tableId?: string;
    tableName?: string;
    pax: number;
    items: CartItem[];
    discountAmount: number;
    paymentMethod: PaymentMethod;
    cashReceived?: number;
    changeAmount?: number;
    note?: string;
  }) => Order;
  onShowReceipt: (order: Order) => void;
}

export const POSView: React.FC<POSViewProps> = ({
  state,
  model,
  onSaveTableCart,
  onCompleteOrder,
  onShowReceipt,
}) => {
  const hasTables = state.tables.length > 0;
  const [subMode, setSubMode] = useState<'tables' | 'menu'>(hasTables ? 'tables' : 'menu');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [channelId, setChannelId] = useState<string>(state.channels[0]?.id ?? 'dine_in');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Tất cả');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [pax, setPax] = useState<number>(hasTables ? 2 : 1);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [showCostInfo, setShowCostInfo] = useState<boolean>(true);
  const [customizeItem, setCustomizeItem] = useState<MenuItem | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState<boolean>(false);
  const [previewOrderCode, setPreviewOrderCode] = useState<string>('');
  const [toast, setToast] = useState<string | null>(null);

  // Đồng bộ khi chuyển đổi mô hình kinh doanh
  React.useEffect(() => {
    const modelHasTables = state.tables.length > 0;
    setSubMode(modelHasTables ? 'tables' : 'menu');
    setSelectedTableId(null);
    setChannelId(state.channels[0]?.id ?? 'dine_in');
    setCart([]);
    setPax(modelHasTables ? 2 : 1);
    setDiscountAmount(0);
    setSelectedCategory('Tất cả');
    setSearch('');
  }, [state.modelId]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const ingredientsMap = useMemo(
    () => new Map<string, Ingredient>(state.ingredients.map((i) => [i.id, i])),
    [state.ingredients]
  );
  const menuMap = useMemo(
    () => new Map<string, MenuItem>(state.menuItems.map((m) => [m.id, m])),
    [state.menuItems]
  );
  const activeChannel = useMemo(
    () => state.channels.find((c) => c.id === channelId) ?? state.channels[0],
    [state.channels, channelId]
  );
  const activeTable = useMemo<TableEntity | undefined>(
    () => state.tables.find((t) => t.id === selectedTableId),
    [state.tables, selectedTableId]
  );

  const categories = useMemo(() => {
    const unique = Array.from(new Set(state.menuItems.filter((m) => m.active).map((m) => m.category)));
    return ['Tất cả', ...unique];
  }, [state.menuItems]);

  const filteredItems = useMemo(() => {
    const q = normalizeVietnamese(search);
    return state.menuItems.filter((item) => {
      if (!item.active) return false;
      if (selectedCategory !== 'Tất cả' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        normalizeVietnamese(item.name).includes(q) ||
        normalizeVietnamese(item.category).includes(q)
      );
    });
  }, [state.menuItems, selectedCategory, search]);

  const financials = useMemo(
    () => calcOrderFinancials(cart, discountAmount, activeChannel, menuMap, ingredientsMap),
    [cart, discountAmount, activeChannel, menuMap, ingredientsMap]
  );

  const selectTable = (tbl: TableEntity) => {
    setSelectedTableId(tbl.id);
    setCart(tbl.cart.map((c) => ({ ...c })));
    setPax(tbl.pax ?? (tbl.seats >= 4 ? 4 : 2));
    setChannelId(tbl.channelId ?? 'dine_in');
    setDiscountAmount(0);
    setSubMode('menu');
  };

  const quickAddOrCustomize = (item: MenuItem) => {
    const needsCustom =
      Boolean(item.allowSugarIce) ||
      (item.sizes && item.sizes.length > 0) ||
      (item.toppings && item.toppings.length > 0);
    if (needsCustom) {
      setCustomizeItem(item);
      return;
    }

    const bd = calcItemCostBreakdown(item, ingredientsMap, {
      orderType: activeChannel.orderType,
      effectivePrice: item.price,
    });
    setCart((prev) => {
      const idx = prev.findIndex(
        (c) => c.menuItemId === item.id && !c.sizeId && c.selectedToppings.length === 0 && !c.note
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1, unitCogs: bd.totalCogs };
        return next;
      }
      return [
        ...prev,
        {
          lineId: generateId('line'),
          menuItemId: item.id,
          name: item.name,
          quantity: 1,
          unitPrice: item.price,
          recipeMultiplier: 1,
          selectedToppings: [],
          unitCogs: bd.totalCogs,
          isBuffetPackage: item.isBuffetPackage,
        },
      ];
    });
  };

  const updateLineQty = (lineId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((line) => (line.lineId === lineId ? { ...line, quantity: line.quantity + delta } : line))
        .filter((line) => line.quantity > 0)
    );
  };

  const handleSaveToTable = () => {
    if (!activeTable) return;
    onSaveTableCart(activeTable.id, cart, pax, activeChannel.id);
    showToast(`Đã lưu đơn vào ${activeTable.name}`);
    setSubMode('tables');
  };

  const openCheckout = () => {
    if (cart.length === 0) return;
    setPreviewOrderCode(generateOrderCode('HD'));
    setCheckoutOpen(true);
  };

  const handleCheckoutConfirm = (payload: {
    paymentMethod: PaymentMethod;
    cashReceived?: number;
    changeAmount?: number;
    note?: string;
  }) => {
    const order = onCompleteOrder({
      orderCode: previewOrderCode,
      channel: activeChannel,
      tableId: activeTable?.id,
      tableName: activeTable?.name,
      pax,
      items: cart,
      discountAmount,
      paymentMethod: payload.paymentMethod,
      cashReceived: payload.cashReceived,
      changeAmount: payload.changeAmount,
      note: payload.note,
    });
    setCheckoutOpen(false);
    setCart([]);
    setDiscountAmount(0);
    setSelectedTableId(null);
    if (hasTables) setSubMode('tables');
    onShowReceipt(order);
    showToast(`Đã thanh toán ${order.orderCode} & tự động trừ kho!`);
  };

  const isFoodCostHealthy = (fc: number) => {
    if (fc <= model.benchmarkMax) return 'text-[#1F7A5A] bg-[#E6F4EE]';
    if (fc <= model.benchmarkMax + 5) return 'text-[#9A6008] bg-[#FEF4DF]';
    return 'text-[#C93B3B] bg-[#FDEAEA]';
  };

  return (
    <div className="flex flex-col min-[960px]:flex-row gap-4 h-full min-h-[calc(100vh-110px)]">
      {/* Cột trái: Sơ đồ bàn hoặc Thực đơn */}
      <div className="flex-1 flex flex-col min-w-0 space-y-3">
        {/* Thanh điều khiển kênh bán & chế độ xem */}
        <div className="bg-white rounded-2xl border border-[#E5E0D7] p-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {hasTables && (
              <div className="inline-flex items-center bg-[#F7F5F0] p-1 rounded-xl border border-[#E5E0D7] mr-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setSubMode('tables')}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-bold whitespace-nowrap transition-colors ${
                    subMode === 'tables' ? 'bg-[#1E1B18] text-white' : 'text-[#665E55] hover:text-[#1E1B18]'
                  }`}
                >
                  Sơ đồ bàn ({state.tables.filter((t) => t.status === 'occupied').length}/{state.tables.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSubMode('menu')}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-bold whitespace-nowrap transition-colors ${
                    subMode === 'menu' ? 'bg-[#1E1B18] text-white' : 'text-[#665E55] hover:text-[#1E1B18]'
                  }`}
                >
                  Gọi món
                </button>
              </div>
            )}

            {/* Kênh bán hàng */}
            {state.channels.map((ch) => {
              const active = ch.id === activeChannel.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setChannelId(ch.id);
                    if (ch.orderType !== 'dine_in') setSelectedTableId(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[12px] font-bold border transition-all flex items-center gap-1.5 ${
                    active
                      ? 'text-white border-transparent shadow-sm'
                      : 'bg-white text-[#665E55] border-[#E5E0D7] hover:bg-[#F7F5F0]'
                  }`}
                  style={active ? { backgroundColor: ch.color } : undefined}
                >
                  <span>{ch.name}</span>
                  {ch.commissionPercent > 0 && (
                    <span className={`text-[10.5px] ${active ? 'opacity-90' : 'text-[#C93B3B]'}`}>
                      -{ch.commissionPercent}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {!hasTables && (
              <span className="px-2.5 py-1 rounded-lg bg-[#FDEEE9] text-[#D95D39] text-[11.5px] font-bold tabular-nums">
                Số chờ kế tiếp: #{String(state.nextQueueNumber).padStart(3, '0')}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowCostInfo((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border transition-colors ${
                showCostInfo
                  ? 'bg-[#E6F4EE] text-[#1F7A5A] border-[#1F7A5A]/30'
                  : 'bg-[#F7F5F0] text-[#665E55] border-[#E5E0D7]'
              }`}
              title="Bật/tắt hiển thị giá vốn cho chủ quán hoặc thu ngân"
            >
              {showCostInfo ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {showCostInfo ? 'Đang hiện giá vốn' : 'Ẩn giá vốn'}
            </button>
          </div>
        </div>

        {/* Sơ đồ bàn */}
        {hasTables && subMode === 'tables' ? (
          <div className="bg-white rounded-2xl border border-[#E5E0D7] p-5 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-bold text-[16px] text-[#1E1B18]">
                  Sơ đồ bàn — {model.shortName}
                </h2>
                <p className="text-[12px] text-[#665E55]">
                  Bấm vào bàn để mở bàn mới hoặc thêm món cho bàn đang phục vụ.
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11.5px] font-medium text-[#665E55]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1F7A5A]" /> Trống
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D95D39]" /> Đang phục vụ
                </span>
                {model.id === 'buffet' && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D98A16]" /> Sắp hết giờ
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {state.tables.map((tbl) => {
                const occupied = tbl.status === 'occupied';
                const elapsed = occupied ? minutesSince(tbl.openedAt) : 0;
                const buffetNearLimit =
                  occupied && tbl.buffetMinutesLimit && elapsed >= tbl.buffetMinutesLimit - 20;
                const runningTotal = tbl.cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0);

                return (
                  <button
                    key={tbl.id}
                    type="button"
                    onClick={() => selectTable(tbl)}
                    className={`rounded-2xl border p-4 text-left transition-all hover:shadow-md hover:-translate-y-0.5 flex flex-col justify-between min-h-[132px] ${
                      !occupied
                        ? 'bg-[#F7F5F0]/60 border-[#E5E0D7] hover:border-[#1F7A5A]'
                        : buffetNearLimit
                        ? 'bg-[#FEF4DF] border-[#D98A16]'
                        : 'bg-[#FDEEE9] border-[#D95D39]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-extrabold text-[15px] text-[#1E1B18]">{tbl.name}</div>
                        <div className="text-[11px] text-[#665E55]">
                          {tbl.zone} • {tbl.seats} ghế
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold text-white ${
                          !occupied
                            ? 'bg-[#1F7A5A]'
                            : buffetNearLimit
                            ? 'bg-[#C87F0E]'
                            : 'bg-[#D95D39]'
                        }`}
                      >
                        {!occupied ? 'Trống' : buffetNearLimit ? 'Sắp hết giờ' : 'Có khách'}
                      </span>
                    </div>

                    {occupied ? (
                      <div className="mt-3 pt-2.5 border-t border-black/10 space-y-1">
                        <div className="flex items-center justify-between text-[11.5px] text-[#665E55]">
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5" /> {tbl.pax || 1} khách
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3.5 h-3.5" /> {elapsed}p
                            {tbl.buffetMinutesLimit ? `/${tbl.buffetMinutesLimit}p` : ''}
                          </span>
                        </div>
                        <div className="font-extrabold text-[14.5px] text-[#1E1B18] tabular-nums">
                          {formatVnd(runningTotal)}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 text-[11.5px] font-semibold text-[#1F7A5A]">
                        + Bấm để mở bàn
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* Lưới thực đơn */
          <div className="flex-1 flex flex-col space-y-3 min-h-0">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8C8276] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm món nhanh (gõ không dấu được, VD: tra sua, bo my)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E5E0D7] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#D95D39]/30"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-2 rounded-xl text-[12px] font-bold whitespace-nowrap border transition-colors ${
                      selectedCategory === cat
                        ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                        : 'bg-white text-[#665E55] border-[#E5E0D7] hover:bg-[#EFECE6]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E5E0D7] p-12 text-center flex-1 flex flex-col items-center justify-center">
                <Utensils className="w-10 h-10 text-[#C8C0B4] mb-3" />
                <div className="font-bold text-[#1E1B18]">Chưa có món ăn phù hợp</div>
                <p className="text-[12.5px] text-[#665E55] mt-1">
                  Thử tìm từ khóa khác hoặc thêm món mới trong mục Thực đơn &amp; Giá vốn.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 overflow-y-auto pr-0.5">
                {filteredItems.map((item) => {
                  const bd = calcItemCostBreakdown(item, ingredientsMap, {
                    orderType: activeChannel.orderType,
                    effectivePrice: item.price,
                  });
                  const fc = item.price > 0 ? (bd.totalCogs / item.price) * 100 : 0;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => quickAddOrCustomize(item)}
                      className="group rounded-2xl bg-white border border-[#E5E0D7] hover:border-[#D95D39] hover:shadow-md p-3.5 text-left transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2.5">
                          <div className="w-11 h-11 rounded-xl bg-[#F7F5F0] group-hover:bg-[#FDEEE9] flex items-center justify-center text-2xl transition-colors">
                            {item.imageEmoji}
                          </div>
                          {showCostInfo && item.price > 0 && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${isFoodCostHealthy(
                                fc
                              )}`}
                              title={`Giá vốn: ${formatVnd(bd.totalCogs)}`}
                            >
                              FC {formatPercent(fc, 0)}
                            </span>
                          )}
                          {item.isBuffetIncluded && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFECE6] text-[#665E55]">
                              Trong gói
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-[13.5px] text-[#1E1B18] leading-snug line-clamp-2">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[#8C8276] mt-0.5 line-clamp-1">
                          {item.category}
                          {item.sizes && item.sizes.length > 0 ? ' • Có chọn Size/Topping' : ''}
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-[#F2EFE9] flex items-center justify-between">
                        <span className="font-extrabold text-[14.5px] text-[#D95D39] tabular-nums">
                          {item.price === 0 ? '0đ' : formatVnd(item.price)}
                        </span>
                        <span className="w-7 h-7 rounded-lg bg-[#F7F5F0] group-hover:bg-[#D95D39] group-hover:text-white flex items-center justify-center text-[#1E1B18] transition-colors">
                          <Plus className="w-4 h-4" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cột phải: Giỏ hàng / Bill đang chọn */}
      <aside className="w-full min-[960px]:w-[320px] xl:w-[356px] shrink-0 bg-white rounded-2xl border border-[#E5E0D7] flex flex-col overflow-hidden min-[960px]:sticky min-[960px]:top-[76px] min-[960px]:max-h-[calc(100vh-96px)]">
        {/* Header giỏ hàng */}
        <div className="px-4 py-3.5 bg-[#1E1B18] text-white flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-bold text-[14.5px]">
              <ShoppingCart className="w-4 h-4 text-[#FF8A65]" />
              <span className="truncate">
                {activeTable ? `${activeTable.name}` : `Đơn ${activeChannel.name}`}
              </span>
            </div>
            <div className="text-[11px] text-[#C8C0B4] mt-0.5">
              {activeChannel.orderType === 'takeaway'
                ? 'Tự động cộng bao bì mang đi'
                : activeChannel.orderType === 'delivery'
                ? `Kênh giao hàng • Phí sàn ${activeChannel.commissionPercent}%`
                : 'Phục vụ tại quán'}
            </div>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCart([]);
                setDiscountAmount(0);
              }}
              className="p-1.5 rounded-lg hover:bg-white/10 text-[#C8C0B4] hover:text-white"
              title="Xóa hết giỏ hàng"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Bộ đếm số khách (Pax) — cực quan trọng cho Buffet & Lẩu */}
        {(model.id === 'buffet' || hasTables) && (
          <div className="px-4 py-2.5 bg-[#F7F5F0] border-b border-[#E5E0D7] flex items-center justify-between">
            <span className="text-[12px] font-semibold text-[#1E1B18] inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#D95D39]" /> Số khách (Pax)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPax((p) => Math.max(1, p - 1))}
                className="w-7 h-7 rounded-lg bg-white border border-[#E5E0D7] flex items-center justify-center font-bold hover:bg-[#EFECE6]"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-6 text-center font-extrabold text-[13.5px] tabular-nums">{pax}</span>
              <button
                type="button"
                onClick={() => setPax((p) => p + 1)}
                className="w-7 h-7 rounded-lg bg-white border border-[#E5E0D7] flex items-center justify-center font-bold hover:bg-[#EFECE6]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Danh sách món trong giỏ */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 min-h-[160px]">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-8 text-[#8C8276]">
              <ShoppingCart className="w-9 h-9 mb-2 opacity-40" />
              <div className="text-[13px] font-semibold">Giỏ hàng đang trống</div>
              <div className="text-[11.5px] mt-0.5">
                {hasTables && subMode === 'tables'
                  ? 'Chọn một bàn ở bên trái để mở đơn'
                  : 'Bấm vào món ăn bên trái để thêm vào đơn'}
              </div>
            </div>
          ) : (
            cart.map((line) => (
              <div
                key={line.lineId}
                className="p-2.5 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-[13px] text-[#1E1B18] leading-snug">
                      {line.name}
                      {line.sizeLabel ? ` (${line.sizeLabel})` : ''}
                    </div>
                    {(line.sugarLevel || line.iceLevel || line.selectedToppings.length > 0 || line.note) && (
                      <div className="text-[11px] text-[#665E55] mt-0.5">
                        {line.sugarLevel && `Đường ${line.sugarLevel}`}
                        {line.iceLevel && ` • Đá ${line.iceLevel}`}
                        {line.selectedToppings.length > 0 &&
                          ` • +${line.selectedToppings.map((t) => t.name).join(', ')}`}
                        {line.note && ` • ${line.note}`}
                      </div>
                    )}
                  </div>
                  <div className="font-extrabold text-[13px] text-[#1E1B18] tabular-nums shrink-0">
                    {formatVnd(line.unitPrice * line.quantity)}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[#8C8276] tabular-nums">
                    {formatVnd(line.unitPrice)}/phần
                    {showCostInfo && ` • Vốn ${formatVnd(line.unitCogs)}`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateLineQty(line.lineId, -1)}
                      className="w-7 h-7 rounded-lg bg-white border border-[#E5E0D7] flex items-center justify-center hover:bg-[#FDEAEA] hover:text-[#C93B3B]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center font-bold text-[13px] tabular-nums">{line.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateLineQty(line.lineId, 1)}
                      className="w-7 h-7 rounded-lg bg-white border border-[#E5E0D7] flex items-center justify-center hover:bg-[#E6F4EE] hover:text-[#1F7A5A]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Tổng tiền & Phân tích giá vốn trực tiếp */}
        <div className="p-4 border-t border-[#E5E0D7] bg-[#FAF8F5] space-y-2.5">
          <div className="flex items-center justify-between text-[12.5px]">
            <span className="text-[#665E55]">Tạm tính</span>
            <span className="font-semibold tabular-nums">{formatVnd(financials.subtotal)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[12.5px]">
            <span className="text-[#665E55]">Giảm giá (đ)</span>
            <input
              type="number"
              min={0}
              max={financials.subtotal}
              step={5000}
              value={discountAmount}
              onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value) || 0))}
              className="w-28 px-2.5 py-1 rounded-lg border border-[#E5E0D7] bg-white text-right text-[12.5px] font-semibold tabular-nums"
            />
          </div>

          {financials.commissionAmount > 0 && (
            <div className="flex items-center justify-between text-[12px] text-[#C93B3B]">
              <span>Phí sàn {activeChannel.name} ({financials.commissionPercent}%)</span>
              <span className="font-semibold tabular-nums">−{formatVnd(financials.commissionAmount)}</span>
            </div>
          )}

          {showCostInfo && cart.length > 0 && (
            <div className="p-2.5 rounded-xl bg-white border border-[#E5E0D7] space-y-1 text-[11.5px]">
              <div className="flex justify-between">
                <span className="text-[#665E55]">Giá vốn (COGS)</span>
                <span className="font-semibold tabular-nums">
                  {formatVnd(financials.totalCogs)} ({formatPercent(financials.foodCostPercent)})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#665E55] font-semibold">
                  {financials.commissionAmount > 0 ? 'Lãi ròng sau phí sàn' : 'Lãi gộp ước tính'}
                </span>
                <span
                  className={`font-extrabold tabular-nums ${
                    financials.netContribution >= 0 ? 'text-[#1F7A5A]' : 'text-[#C93B3B]'
                  }`}
                >
                  {formatVnd(financials.netContribution)} ({formatPercent(financials.netMarginPercent)})
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-1.5 border-t border-[#E5E0D7]">
            <span className="font-bold text-[14px] text-[#1E1B18]">Tổng thanh toán</span>
            <span className="font-extrabold text-xl text-[#D95D39] tabular-nums">
              {formatVnd(financials.finalTotal)}
            </span>
          </div>

          <div className="flex gap-2 pt-1">
            {activeTable && (
              <button
                type="button"
                onClick={handleSaveToTable}
                className="px-3.5 py-3 rounded-xl border border-[#1E1B18] text-[#1E1B18] hover:bg-[#1E1B18] hover:text-white text-[12.5px] font-bold transition-colors shrink-0"
              >
                Lưu bàn
              </button>
            )}
            <button
              type="button"
              disabled={cart.length === 0}
              onClick={openCheckout}
              className="flex-1 py-3 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] disabled:bg-[#C8C0B4] disabled:cursor-not-allowed text-white font-bold text-[14px] transition-colors shadow-lg shadow-[#D95D39]/20"
            >
              Thanh toán — {formatVnd(financials.finalTotal)}
            </button>
          </div>
        </div>
      </aside>

      {/* Thông báo toast nhanh */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#1E1B18] text-white px-5 py-2.5 rounded-full shadow-xl text-[13px] font-semibold">
          {toast}
        </div>
      )}

      {/* Modal tùy chỉnh món (Trà sữa, Cafe...) */}
      <ItemCustomizeModal
        item={customizeItem}
        orderType={activeChannel.orderType}
        ingredientsMap={ingredientsMap}
        showCostInfo={showCostInfo}
        onClose={() => setCustomizeItem(null)}
        onAdd={(payload) => {
          setCart((prev) => [
            ...prev,
            {
              lineId: generateId('line'),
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
              isBuffetPackage: payload.item.isBuffetPackage,
            },
          ]);
          setCustomizeItem(null);
        }}
      />

      {/* Modal thanh toán */}
      <CheckoutModal
        open={checkoutOpen}
        financials={financials}
        channel={activeChannel}
        tableName={activeTable?.name}
        settings={state.settings}
        previewOrderCode={previewOrderCode}
        onConfirm={handleCheckoutConfirm}
        onClose={() => setCheckoutOpen(false)}
      />
    </div>
  );
};
