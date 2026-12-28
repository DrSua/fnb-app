import React, { useMemo, useState } from 'react';
import {
  BellRing,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Minus,
  PackageMinus,
  Plus,
  QrCode,
  Search,
  ShoppingCart,
  Sparkles,
  Trash2,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import {
  BuffetTierId,
  BusinessModelMeta,
  CartItem,
  DeliveryChannel,
  Ingredient,
  MenuItem,
  Order,
  PaymentMethod,
  QrOrderRequest,
  StoreState,
  TableEntity,
} from '../../types/fnb';
import {
  calcItemCostBreakdown,
  calcOrderFinancials,
  isBuffetModel,
  isBuffetServiceActive,
  isDishUnlockedForTier,
} from '../../engine/calculations';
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
import { TableQrManagerModal } from './TableQrManagerModal';
import { QrRequestsModal } from './QrRequestsModal';
import { CustomerQrOrderView } from './CustomerQrOrderView';

interface POSViewProps {
  state: StoreState;
  model: BusinessModelMeta;
  qrRequests: QrOrderRequest[];
  isMobileLayout?: boolean;
  onSaveTableCart: (
    tableId: string,
    cart: CartItem[],
    pax: number,
    channelId: string,
    buffetMeta?: { buffetTier?: BuffetTierId; adultPax?: number; childPax?: number }
  ) => void;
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
  onAcceptQrRequest: (request: QrOrderRequest) => void;
  onRejectQrRequest: (requestId: string) => void;
  onOpenTrayOut: () => void;
  onOpenBuffetConfig: () => void;
  onShowReceipt: (order: Order) => void;
}

export const POSView: React.FC<POSViewProps> = ({
  state,
  model,
  qrRequests,
  isMobileLayout = false,
  onSaveTableCart,
  onCompleteOrder,
  onAcceptQrRequest,
  onRejectQrRequest,
  onOpenTrayOut,
  onOpenBuffetConfig,
  onShowReceipt,
}) => {
  const hasTables = state.tables.length > 0;
  const isPureBuffetModel = isBuffetModel(model.id);
  const isBuffet = isBuffetServiceActive(state);
  const buffetTiers = state.buffetTiers ?? [];

  const [subMode, setSubMode] = useState<'tables' | 'menu'>(hasTables ? 'tables' : 'menu');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [channelId, setChannelId] = useState<string>(state.channels[0]?.id ?? 'dine_in');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Tất cả');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [pax, setPax] = useState<number>(hasTables ? 2 : 1);
  const [adultPax, setAdultPax] = useState<number>(2);
  const [childPax, setChildPax] = useState<number>(0);
  const [activeBuffetTier, setActiveBuffetTier] = useState<BuffetTierId>('standard');
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [showCostInfo, setShowCostInfo] = useState<boolean>(true);
  const [customizeItem, setCustomizeItem] = useState<MenuItem | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState<boolean>(false);
  const [qrManagerOpen, setQrManagerOpen] = useState<boolean>(false);
  const [qrRequestsOpen, setQrRequestsOpen] = useState<boolean>(false);
  const [previewQrTableId, setPreviewQrTableId] = useState<string | null>(null);
  const [previewOrderCode, setPreviewOrderCode] = useState<string>('');
  const [mobileCartOpen, setMobileCartOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const pendingQrCount = useMemo(
    () => qrRequests.filter((r) => r.status === 'pending').length,
    [qrRequests]
  );

  // Đồng bộ khi chuyển đổi mô hình kinh doanh
  React.useEffect(() => {
    const modelHasTables = state.tables.length > 0;
    setSubMode(modelHasTables ? 'tables' : 'menu');
    setSelectedTableId(null);
    setChannelId(state.channels[0]?.id ?? 'dine_in');
    setCart([]);
    setPax(modelHasTables ? 2 : 1);
    setAdultPax(2);
    setChildPax(0);
    setActiveBuffetTier('standard');
    setDiscountAmount(0);
    setSelectedCategory('Tất cả');
    setSearch('');
  }, [state.modelId]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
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

  // Đồng bộ khi duyệt đơn QR vào bàn đang mở
  React.useEffect(() => {
    if (!selectedTableId) return;
    const latest = state.tables.find((t) => t.id === selectedTableId);
    if (latest && latest.status === 'occupied') {
      setCart(latest.cart.map((c) => ({ ...c })));
      if (latest.buffetTier) setActiveBuffetTier(latest.buffetTier);
      if (latest.adultPax !== undefined) setAdultPax(latest.adultPax);
      if (latest.childPax !== undefined) setChildPax(latest.childPax);
    }
  }, [state.tables, selectedTableId]);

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

  const rawFinancials = useMemo(
    () => calcOrderFinancials(cart, discountAmount, activeChannel, menuMap, ingredientsMap),
    [cart, discountAmount, activeChannel, menuMap, ingredientsMap]
  );

  // Hỗ trợ tính giá vốn kết hợp: món thường theo công thức BOM + vé Buffet theo ngân sách tạm tính hạng vé
  const financials = useMemo(() => {
    const buffetTicketCogs = cart
      .filter((c) => c.isBuffetPackage)
      .reduce((s, c) => s + c.unitCogs * c.quantity, 0);
    if (buffetTicketCogs === 0) return rawFinancials;
    const estCogs = rawFinancials.totalCogs + buffetTicketCogs;
    const grossProfit = rawFinancials.finalTotal - estCogs;
    const netContribution = rawFinancials.finalTotal - rawFinancials.commissionAmount - estCogs;
    return {
      ...rawFinancials,
      totalCogs: estCogs,
      grossProfit,
      netContribution,
      foodCostPercent: rawFinancials.finalTotal > 0 ? (estCogs / rawFinancials.finalTotal) * 100 : 0,
      netMarginPercent:
        rawFinancials.finalTotal > 0 ? (netContribution / rawFinancials.finalTotal) * 100 : 0,
    };
  }, [rawFinancials, cart]);

  const selectTable = (tbl: TableEntity) => {
    setSelectedTableId(tbl.id);
    setCart(tbl.cart.map((c) => ({ ...c })));
    const aPax = tbl.adultPax ?? tbl.pax ?? (tbl.seats >= 4 ? 4 : 2);
    const cPax = tbl.childPax ?? 0;
    setAdultPax(aPax);
    setChildPax(cPax);
    setPax(aPax + cPax);
    setActiveBuffetTier(tbl.buffetTier ?? 'standard');
    setChannelId(tbl.channelId ?? 'dine_in');
    setDiscountAmount(0);
    setSubMode('menu');
  };

  // Áp dụng hoặc nâng hạng vé Buffet cho bàn đang chọn
  const applyBuffetTierToCart = (tierId: BuffetTierId, aPax: number, cPax: number) => {
    const tierCfg = buffetTiers.find((t) => t.id === tierId);
    if (!tierCfg) return;
    const adultItem = state.menuItems.find(
      (m) => m.isBuffetPackage && m.buffetTierId === tierId && !m.isChildTicket
    );
    const childItem = state.menuItems.find(
      (m) => m.isBuffetPackage && m.buffetTierId === tierId && m.isChildTicket
    );

    const nextCart: CartItem[] = cart.filter((c) => !c.isBuffetPackage);
    if (adultItem && aPax > 0) {
      nextCart.unshift({
        lineId: generateId('tkt_a'),
        menuItemId: adultItem.id,
        name: adultItem.name,
        quantity: aPax,
        unitPrice: adultItem.price,
        recipeMultiplier: 1,
        selectedToppings: [],
        unitCogs: tierCfg.targetCostPerAdult,
        isBuffetPackage: true,
        buffetTierId: tierId,
        isChildTicket: false,
      });
    }
    if (childItem && cPax > 0) {
      nextCart.splice(adultItem && aPax > 0 ? 1 : 0, 0, {
        lineId: generateId('tkt_c'),
        menuItemId: childItem.id,
        name: childItem.name,
        quantity: cPax,
        unitPrice: childItem.price,
        recipeMultiplier: 1,
        selectedToppings: [],
        unitCogs: Math.round(tierCfg.targetCostPerAdult * 0.5),
        isBuffetPackage: true,
        buffetTierId: tierId,
        isChildTicket: true,
      });
    }

    setActiveBuffetTier(tierId);
    setAdultPax(aPax);
    setChildPax(cPax);
    setPax(aPax + cPax);
    setCart(nextCart);
    if (activeTable) {
      onSaveTableCart(activeTable.id, nextCart, aPax + cPax, activeChannel.id, {
        buffetTier: tierId,
        adultPax: aPax,
        childPax: cPax,
      });
    }
    showToast(`Đã áp dụng ${tierCfg.name} (${aPax} NL${cPax > 0 ? `, ${cPax} TE` : ''})`);
  };

  const quickAddOrCustomize = (item: MenuItem) => {
    // Khóa món 0đ vượt hạng vé trong mô hình Buffet Tự Chọn
    if (
      isBuffet &&
      item.isBuffetIncluded &&
      !isDishUnlockedForTier(item.buffetTierRequired, activeBuffetTier)
    ) {
      const targetTier = buffetTiers.find((t) => t.id === item.buffetTierRequired);
      if (targetTier) {
        const ok = window.confirm(
          `"${item.name}" yêu cầu ${targetTier.name}. Anh có muốn nâng hạng vé bàn này lên ${targetTier.name} ngay không?`
        );
        if (ok) {
          applyBuffetTierToCart(targetTier.id, adultPax, childPax);
        }
      }
      return;
    }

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

    let unitCogs = bd.totalCogs;
    if (isBuffet && item.isBuffetPackage && item.buffetTierId) {
      const tCfg = buffetTiers.find((t) => t.id === item.buffetTierId);
      if (tCfg) unitCogs = Math.round(tCfg.targetCostPerAdult * (item.isChildTicket ? 0.5 : 1));
    }

    setCart((prev) => {
      const idx = prev.findIndex(
        (c) => c.menuItemId === item.id && !c.sizeId && c.selectedToppings.length === 0 && !c.note
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1, unitCogs };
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
          unitCogs,
          isBuffetPackage: item.isBuffetPackage,
          isBuffetIncluded: item.isBuffetIncluded,
          buffetTierId: item.buffetTierId,
          isChildTicket: item.isChildTicket,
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
    onSaveTableCart(
      activeTable.id,
      cart,
      isBuffet ? adultPax + childPax : pax,
      activeChannel.id,
      isBuffet ? { buffetTier: activeBuffetTier, adultPax, childPax } : undefined
    );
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
      pax: isBuffet ? Math.max(1, adultPax + childPax) : pax,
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

  const totalCartItems = cart.reduce((s, l) => s + l.quantity, 0);

  const renderCartInner = (onCloseSheet?: () => void) => (
    <>
      <div className="px-4 py-3.5 bg-[#1E1B18] text-white flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-bold text-[14.5px]">
            <ShoppingCart className="w-4 h-4 text-[#FF8A65]" />
            <span className="truncate">
              {activeTable ? `${activeTable.name}` : `Đơn ${activeChannel.name}`}
            </span>
          </div>
          <div className="text-[11px] text-[#C8C0B4] mt-0.5">
            {isBuffet
              ? `Buffet ${buffetTiers.find((t) => t.id === activeBuffetTier)?.shortName || ''} • ${adultPax} NL, ${childPax} TE`
              : activeChannel.orderType === 'takeaway'
              ? 'Tự động cộng bao bì mang đi'
              : activeChannel.orderType === 'delivery'
              ? `Kênh giao hàng • Phí sàn ${activeChannel.commissionPercent}%`
              : 'Phục vụ tại quán'}
          </div>
        </div>
        <div className="flex items-center gap-1">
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
          {onCloseSheet && (
            <button
              type="button"
              onClick={onCloseSheet}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white"
              aria-label="Đóng giỏ hàng"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {hasTables && (!isBuffet || (!isPureBuffetModel && !cart.some((c) => c.isBuffetPackage))) && (
        <div className="px-4 py-2.5 bg-[#F7F5F0] border-b border-[#E5E0D7] flex items-center justify-between shrink-0">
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

      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 min-h-[140px]">
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-8 text-[#8C8276]">
            <ShoppingCart className="w-9 h-9 mb-2 opacity-40" />
            <div className="text-[13px] font-semibold">Giỏ hàng đang trống</div>
            <div className="text-[11.5px] mt-0.5">
              {hasTables && subMode === 'tables'
                ? 'Chọn một bàn để mở đơn'
                : 'Bấm vào món hoặc vé để thêm vào đơn'}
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
                  {line.unitPrice === 0 ? '0đ' : formatVnd(line.unitPrice * line.quantity)}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#8C8276] tabular-nums">
                  {line.unitPrice === 0 ? 'Trong gói vé' : `${formatVnd(line.unitPrice)}/phần`}
                  {showCostInfo && line.unitCogs > 0 && ` • Vốn ${formatVnd(line.unitCogs)}`}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateLineQty(line.lineId, -1)}
                    className="w-8 h-8 rounded-lg bg-white border border-[#E5E0D7] flex items-center justify-center hover:bg-[#FDEAEA] hover:text-[#C93B3B]"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-6 text-center font-bold text-[13px] tabular-nums">{line.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateLineQty(line.lineId, 1)}
                    className="w-8 h-8 rounded-lg bg-white border border-[#E5E0D7] flex items-center justify-center hover:bg-[#E6F4EE] hover:text-[#1F7A5A]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="p-4 border-t border-[#E5E0D7] bg-[#FAF8F5] space-y-2.5 shrink-0 pb-safe">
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
              <span className="text-[#665E55]">
                {isBuffet ? 'Vốn dự toán hạng vé' : 'Giá vốn (COGS)'}
              </span>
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
            {isBuffet && (
              <div className="text-[10px] text-[#8C8276] pt-0.5 leading-snug">
                {state.buffetCostingMode === 'tray_issue'
                  ? '* Lãi thực tế ngày tính theo tổng bịch quét xuất ra quầy trong Báo cáo.'
                  : '* Lãi thực tế 100% tính khi chốt cân cuối ca trong Báo cáo & Lãi lỗ.'}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between pt-1.5 border-t border-[#E5E0D7]">
          <span className="font-extrabold text-[14px] text-[#1E1B18]">Tổng thanh toán</span>
          <span className="font-black text-xl text-[#D95D39] tabular-nums">
            {formatVnd(financials.finalTotal)}
          </span>
        </div>

        <div className="flex gap-2 pt-1">
          {activeTable && (
            <button
              type="button"
              onClick={() => {
                handleSaveToTable();
                onCloseSheet?.();
              }}
              className="px-3.5 py-3 rounded-xl border border-[#1E1B18] text-[#1E1B18] hover:bg-[#1E1B18] hover:text-white text-[12.5px] font-bold transition-colors shrink-0"
            >
              Lưu bàn
            </button>
          )}
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => {
              onCloseSheet?.();
              openCheckout();
            }}
            className="flex-1 py-3 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] disabled:bg-[#C8C0B4] disabled:cursor-not-allowed text-white font-extrabold text-[14px] transition-colors shadow-lg shadow-[#D95D39]/20"
          >
            Thanh toán — {formatVnd(financials.finalTotal)}
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div
      className={
        isMobileLayout
          ? 'flex flex-col gap-3 pb-20'
          : 'flex flex-col min-[960px]:flex-row gap-4 h-full min-h-[calc(100vh-110px)]'
      }
    >
      {/* Cột trái: Sơ đồ bàn hoặc Thực đơn */}
      <div className="flex-1 flex flex-col min-w-0 space-y-2.5">
        {/* Thanh điều khiển kênh bán, QR gọi món & chế độ xem */}
        <div
          className={`bg-white rounded-2xl border border-[#E5E0D7] ${
            isMobileLayout
              ? 'p-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar'
              : 'p-3 flex flex-wrap items-center justify-between gap-2.5'
          }`}
        >
          <div className={isMobileLayout ? 'flex items-center gap-1.5 shrink-0' : 'flex flex-wrap items-center gap-1.5'}>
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
                  className={`px-3 py-1.5 rounded-xl text-[12px] font-bold border transition-all flex items-center gap-1.5 whitespace-nowrap ${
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

          <div className={isMobileLayout ? 'flex items-center gap-1.5 shrink-0' : 'flex flex-wrap items-center gap-2'}>
            {/* Nút Combo Buffet (bật/tắt & tùy chỉnh ngay trên mọi mô hình) + Xuất quầy */}
            <button
              type="button"
              onClick={onOpenBuffetConfig}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11.5px] font-bold transition-colors whitespace-nowrap ${
                isBuffet
                  ? 'bg-[#14110E] text-[#F3CF6B] border border-[#D4AF37]/50 hover:bg-[#2A2319]'
                  : 'bg-[#FAF6EA] text-[#7D4D06] border border-[#D4AF37]/40 hover:bg-[#FCF5DE]'
              }`}
              title="Bật / cấu hình gói dịch vụ Combo Buffet"
            >
              <Sparkles className="w-3.5 h-3.5" /> Combo Buffet
            </button>
            {isBuffet && (
              <button
                type="button"
                onClick={onOpenTrayOut}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11.5px] font-bold bg-[#D95D39] hover:bg-[#BF4A27] text-white transition-colors whitespace-nowrap"
                title="Quét mã xuất bịch nguyên từ tủ đông ra quầy Buffet"
              >
                <PackageMinus className="w-3.5 h-3.5" /> Xuất quầy
              </button>
            )}
            {/* Nút QR Gọi món & Thông báo đơn QR mới */}
            <button
              type="button"
              onClick={() => setQrManagerOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11.5px] font-bold bg-[#1E1B18] hover:bg-[#D95D39] text-white transition-colors whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5" /> QR Gọi món
            </button>
            <button
              type="button"
              onClick={() => setQrRequestsOpen(true)}
              className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11.5px] font-bold border transition-colors whitespace-nowrap ${
                pendingQrCount > 0
                  ? 'bg-[#FDEAEA] text-[#C93B3B] border-[#C93B3B]/40 animate-pulse'
                  : 'bg-[#F7F5F0] text-[#665E55] border-[#E5E0D7] hover:bg-[#EFECE6]'
              }`}
            >
              <BellRing className="w-3.5 h-3.5" />
              Đơn QR ({pendingQrCount})
            </button>

            {!hasTables && (
              <span className="px-2.5 py-1 rounded-lg bg-[#FDEEE9] text-[#D95D39] text-[11.5px] font-bold tabular-nums whitespace-nowrap">
                Số chờ: #{String(state.nextQueueNumber).padStart(3, '0')}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowCostInfo((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border transition-colors whitespace-nowrap ${
                showCostInfo
                  ? 'bg-[#E6F4EE] text-[#1F7A5A] border-[#1F7A5A]/30'
                  : 'bg-[#F7F5F0] text-[#665E55] border-[#E5E0D7]'
              }`}
              title="Bật/tắt hiển thị giá vốn cho chủ quán hoặc thu ngân"
            >
              {showCostInfo ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {showCostInfo ? 'Hiện giá vốn' : 'Ẩn giá vốn'}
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
                  Bấm vào bàn để mở bàn mới, chọn hạng vé Buffet, hoặc thêm món cho bàn đang phục vụ.
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11.5px] font-medium text-[#665E55]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1F7A5A]" /> Trống
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D95D39]" /> Đang phục vụ
                </span>
                {isBuffet && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D98A16]" /> Sắp hết giờ
                  </span>
                )}
              </div>
            </div>

            <div className={isMobileLayout ? 'grid grid-cols-2 gap-2.5' : 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3'}>
              {state.tables.map((tbl) => {
                const occupied = tbl.status === 'occupied';
                const elapsed = occupied ? minutesSince(tbl.openedAt) : 0;
                const buffetNearLimit =
                  occupied && tbl.buffetMinutesLimit && elapsed >= tbl.buffetMinutesLimit - 20;
                const runningTotal = tbl.cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
                const tTier = tbl.buffetTier
                  ? buffetTiers.find((t) => t.id === tbl.buffetTier)
                  : undefined;

                return (
                  <button
                    key={tbl.id}
                    type="button"
                    onClick={() => selectTable(tbl)}
                    className={`rounded-2xl border p-4 text-left transition-all hover:shadow-md hover:-translate-y-0.5 flex flex-col justify-between min-h-[140px] ${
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
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold text-white whitespace-nowrap ${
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
                        {tTier && (
                          <span
                            className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold text-white"
                            style={{ backgroundColor: tTier.color }}
                          >
                            {tTier.shortName}
                          </span>
                        )}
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
            {/* Thanh chọn / nâng hạng vé Buffet Tự Chọn */}
            {isBuffet && buffetTiers.length > 0 && (
              <div className="bg-white rounded-2xl border-2 border-[#D95D39]/25 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[12.5px] font-extrabold text-[#1E1B18]">
                    Hạng vé bàn {activeTable?.name || '(chưa gắn bàn)'} — Mở khóa món 0đ theo vé
                  </div>
                  <div className="flex items-center gap-3 text-[12px]">
                    <div className="flex items-center gap-1">
                      <span className="font-semibold text-[#665E55]">NL:</span>
                      <button
                        type="button"
                        onClick={() => setAdultPax((p) => Math.max(0, p - 1))}
                        className="w-6 h-6 rounded-md bg-[#F7F5F0] border border-[#E5E0D7] font-bold"
                      >
                        −
                      </button>
                      <span className="w-5 text-center font-extrabold tabular-nums">{adultPax}</span>
                      <button
                        type="button"
                        onClick={() => setAdultPax((p) => p + 1)}
                        className="w-6 h-6 rounded-md bg-[#F7F5F0] border border-[#E5E0D7] font-bold"
                      >
                        +
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="font-semibold text-[#665E55]">TE:</span>
                      <button
                        type="button"
                        onClick={() => setChildPax((p) => Math.max(0, p - 1))}
                        className="w-6 h-6 rounded-md bg-[#F7F5F0] border border-[#E5E0D7] font-bold"
                      >
                        −
                      </button>
                      <span className="w-5 text-center font-extrabold tabular-nums">{childPax}</span>
                      <button
                        type="button"
                        onClick={() => setChildPax((p) => p + 1)}
                        className="w-6 h-6 rounded-md bg-[#F7F5F0] border border-[#E5E0D7] font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {buffetTiers.map((tier) => {
                    const isCurrent = activeBuffetTier === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => applyBuffetTierToCart(tier.id, Math.max(1, adultPax), childPax)}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          isCurrent
                            ? 'text-white border-transparent shadow-sm'
                            : 'bg-[#FAF8F5] text-[#1E1B18] border-[#E5E0D7] hover:border-[#D95D39]'
                        }`}
                        style={isCurrent ? { backgroundColor: tier.color } : undefined}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-extrabold text-[12.5px]">{tier.shortName}</span>
                          <span className="text-[11px] font-bold tabular-nums opacity-95">
                            {formatVnd(tier.adultPrice)}
                          </span>
                        </div>
                        <div className={`text-[10.5px] mt-0.5 line-clamp-1 ${isCurrent ? 'text-white/90' : 'text-[#665E55]'}`}>
                          TE: {formatVnd(tier.childPrice)} • {isCurrent ? 'Đang áp dụng' : 'Bấm chọn / nâng vé'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8C8276] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm món nhanh (gõ không dấu được)..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-[#E5E0D7] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#D95D39]/30"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl text-[12px] font-bold whitespace-nowrap border transition-colors ${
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
              <div className={isMobileLayout ? 'grid grid-cols-2 gap-2.5' : 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 overflow-y-auto pr-0.5'}>
                {filteredItems.map((item) => {
                  const bd = calcItemCostBreakdown(item, ingredientsMap, {
                    orderType: activeChannel.orderType,
                    effectivePrice: item.price,
                  });
                  const estItemCogs =
                    isBuffet && item.isBuffetPackage && item.buffetTierId
                      ? Math.round(
                          (buffetTiers.find((t) => t.id === item.buffetTierId)?.targetCostPerAdult ?? 0) *
                            (item.isChildTicket ? 0.5 : 1)
                        )
                      : bd.totalCogs;
                  const fc = item.price > 0 ? (estItemCogs / item.price) * 100 : 0;
                  const isLocked =
                    isBuffet &&
                    item.isBuffetIncluded &&
                    !isDishUnlockedForTier(item.buffetTierRequired, activeBuffetTier);
                  const reqTier = item.buffetTierRequired
                    ? buffetTiers.find((t) => t.id === item.buffetTierRequired)
                    : undefined;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => quickAddOrCustomize(item)}
                      className={`group rounded-2xl border p-3.5 text-left transition-all flex flex-col justify-between ${
                        isLocked
                          ? 'bg-[#FAF8F5] border-dashed border-[#D98A16]/60 opacity-85 hover:opacity-100'
                          : 'bg-white border-[#E5E0D7] hover:border-[#D95D39] hover:shadow-md'
                      }`}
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
                              title={`Giá vốn dự tính: ${formatVnd(estItemCogs)}`}
                            >
                              {isBuffet && item.isBuffetPackage ? 'DT' : 'FC'} {formatPercent(fc, 0)}
                            </span>
                          )}
                          {item.isBuffetIncluded &&
                            (isLocked ? (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FEF4DF] text-[#9A6008]">
                                <Lock className="w-3 h-3" /> {reqTier?.shortName}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F4EE] text-[#1F7A5A]">
                                Trong gói
                              </span>
                            ))}
                        </div>
                        <div className="font-bold text-[13.5px] text-[#1E1B18] leading-snug line-clamp-2">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[#8C8276] mt-0.5 line-clamp-1">
                          {item.category}
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-[#F2EFE9] flex items-center justify-between">
                        <span className="font-extrabold text-[14.5px] text-[#D95D39] tabular-nums">
                          {item.price === 0 ? '0đ' : formatVnd(item.price)}
                        </span>
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                            isLocked
                              ? 'bg-[#FEF4DF] text-[#9A6008]'
                              : 'bg-[#F7F5F0] group-hover:bg-[#D95D39] group-hover:text-white text-[#1E1B18]'
                          }`}
                        >
                          {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Plus className="w-4 h-4" />}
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

      {/* Cột phải Desktop: Giỏ hàng cố định bên cạnh */}
      {!isMobileLayout && (
        <aside className="w-full min-[960px]:w-[320px] xl:w-[356px] shrink-0 bg-white rounded-2xl border border-[#E5E0D7] flex flex-col overflow-hidden min-[960px]:sticky min-[960px]:top-[76px] min-[960px]:max-h-[calc(100vh-96px)]">
          {renderCartInner()}
        </aside>
      )}

      {/* Thanh giỏ hàng nổi cho giao diện Mobile App */}
      {isMobileLayout && (cart.length > 0 || activeTable) && (
        <div className="sticky bottom-2 z-30 pt-1">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="w-full rounded-2xl bg-[#1E1B18] text-white px-4 py-3 shadow-2xl border border-white/10 flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#D95D39] text-white font-extrabold text-[13px] flex items-center justify-center tabular-nums shrink-0">
                {totalCartItems}
              </span>
              <div className="text-left min-w-0">
                <div className="text-[12.5px] font-bold truncate">
                  {activeTable ? activeTable.name : activeChannel.name}
                </div>
                <div className="text-[10.5px] text-[#C8C0B4]">Chạm để xem &amp; thanh toán</div>
              </div>
            </div>
            <div className="font-extrabold text-[15px] text-[#FFB49A] tabular-nums shrink-0">
              {formatVnd(financials.finalTotal)} →
            </div>
          </button>
        </div>
      )}

      {/* Sheet giỏ hàng trượt lên trên Mobile App */}
      {isMobileLayout && mobileCartOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
          onClick={() => setMobileCartOpen(false)}
        >
          <div
            className="w-full max-w-[440px] max-h-[86vh] bg-white rounded-t-3xl overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderCartInner(() => setMobileCartOpen(false))}
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#1E1B18] text-white px-5 py-2.5 rounded-full shadow-xl text-[13px] font-semibold">
          {toast}
        </div>
      )}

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

      <TableQrManagerModal
        open={qrManagerOpen}
        storeName={state.settings.storeName}
        modelId={state.modelId}
        tables={state.tables}
        onPreviewCustomer={(tId) => {
          setQrManagerOpen(false);
          setPreviewQrTableId(tId);
        }}
        onClose={() => setQrManagerOpen(false)}
      />

      <QrRequestsModal
        open={qrRequestsOpen}
        requests={qrRequests}
        buffetTiers={state.buffetTiers}
        onAccept={(req) => {
          onAcceptQrRequest(req);
          showToast(`Đã duyệt đơn QR từ ${req.tableName}!`);
        }}
        onReject={(reqId) => {
          onRejectQrRequest(reqId);
          showToast('Đã từ chối yêu cầu QR');
        }}
        onClose={() => setQrRequestsOpen(false)}
      />

      {previewQrTableId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3">
          <CustomerQrOrderView
            modelId={state.modelId}
            tableId={previewQrTableId}
            embedded={true}
            onClose={() => setPreviewQrTableId(null)}
            onOrderSent={() => showToast('Đã nhận đơn QR mới từ điện thoại khách!')}
          />
        </div>
      )}
    </div>
  );
};
