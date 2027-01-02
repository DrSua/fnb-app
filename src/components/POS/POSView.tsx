import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  Bike,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutGrid,
  Link2,
  Lock,
  Minus,
  PackageMinus,
  Plus,
  QrCode,
  ScanBarcode,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Trash2,
  Users,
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
  findIngredientByCode,
  isBuffetModel,
  isBuffetServiceActive,
  isDishUnlockedForTier,
  usesBuffetPoolCosting,
} from '../../engine/calculations';
import {
  formatCompactVnd,
  formatPercent,
  generateId,
  generateOrderCode,
  matchesSmartSearch,
  minutesSince,
} from '../../utils/format';
import { ItemCustomizeModal } from './ItemCustomizeModal';
import { MoneyInput } from '../common/MoneyInput';
import { MenuItemThumb } from '../common/MenuItemThumb';
import { CheckoutModal } from './CheckoutModal';
import { TableQrManagerModal } from './TableQrManagerModal';
import { TableMapConfigModal } from './TableMapConfigModal';
import { QrRequestsModal } from './QrRequestsModal';
import { CustomerQrOrderView } from './CustomerQrOrderView';

interface POSViewProps {
  state: StoreState;
  model: BusinessModelMeta;
  qrRequests: QrOrderRequest[];
  isMobileLayout?: boolean;
  canViewCost?: boolean;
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
    externalOrderCode?: string;
    note?: string;
  }) => Order;
  onAcceptQrRequest: (request: QrOrderRequest) => void;
  onRejectQrRequest: (requestId: string) => void;
  onOpenTrayOut: () => void;
  onOpenBuffetConfig: () => void;
  onOpenDeliveryPartners: () => void;
  onSaveTableConfig: (showTableMap: boolean, tables: TableEntity[]) => void;
  onShowReceipt: (order: Order) => void;
  onRegisterBackHandler?: (handler: (() => boolean) | null) => void;
}

function getChannelIcon(ch: DeliveryChannel) {
  const n = ch.name.toLowerCase();
  if (n.includes('shopee')) return ShoppingBag;
  if (n.includes('grab') || ch.orderType === 'delivery') return Bike;
  return Store;
}

export const POSView: React.FC<POSViewProps> = ({
  state,
  model,
  qrRequests,
  isMobileLayout = false,
  canViewCost = true,
  onSaveTableCart,
  onCompleteOrder,
  onAcceptQrRequest,
  onRejectQrRequest,
  onOpenTrayOut,
  onOpenBuffetConfig,
  onOpenDeliveryPartners,
  onSaveTableConfig,
  onShowReceipt,
  onRegisterBackHandler,
}) => {
  const isPureBuffetModel = isBuffetModel(model.id);
  const showTableMap =
    state.settings.showTableMap !== undefined
      ? state.settings.showTableMap
      : !isPureBuffetModel && state.tables.length > 0;
  const hasTables = showTableMap && state.tables.length > 0;
  const isBuffet = isBuffetServiceActive(state);
  const buffetTiers = state.buffetTiers ?? [];

  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [channelId, setChannelId] = useState<string>(state.channels[0]?.id ?? 'dine_in');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Tất cả');
  const [fullMenuOpen, setFullMenuOpen] = useState<boolean>(false);
  const [pickingTableForSave, setPickingTableForSave] = useState<boolean>(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [pax, setPax] = useState<number>(hasTables ? 2 : 1);
  const [adultPax, setAdultPax] = useState<number>(2);
  const [childPax, setChildPax] = useState<number>(0);
  const [activeBuffetTier, setActiveBuffetTier] = useState<BuffetTierId>('standard');
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [showCostInfo, setShowCostInfo] = useState<boolean>(true);
  const effectiveShowCost = canViewCost && showCostInfo;
  const [customizeItem, setCustomizeItem] = useState<MenuItem | null>(null);
  const [lockedPrompt, setLockedPrompt] = useState<{ item: MenuItem; tierId: BuffetTierId; tierName: string } | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState<boolean>(false);
  const [qrManagerOpen, setQrManagerOpen] = useState<boolean>(false);
  const [qrRequestsOpen, setQrRequestsOpen] = useState<boolean>(false);
  const [tableConfigOpen, setTableConfigOpen] = useState<boolean>(false);
  const [toolsOpen, setToolsOpen] = useState<boolean>(false);
  const [previewQrTableId, setPreviewQrTableId] = useState<string | null>(null);
  const [previewOrderCode, setPreviewOrderCode] = useState<string>('');
  const [mobileCartOpen, setMobileCartOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const pendingQrCount = useMemo(
    () => qrRequests.filter((r) => r.status === 'pending').length,
    [qrRequests]
  );

  // Chỉ reset khi người dùng chuyển mô hình kinh doanh khác
  useEffect(() => {
    const defaultShow =
      state.settings.showTableMap !== undefined
        ? state.settings.showTableMap
        : !isBuffetModel(state.modelId) && state.tables.length > 0;
    const modelHasTables = defaultShow && state.tables.length > 0;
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
    setFullMenuOpen(false);
    setPickingTableForSave(false);
    setLockedPrompt(null);
  }, [state.modelId]);

  useEffect(() => {
    if (!hasTables && selectedTableId) {
      setSelectedTableId(null);
      setPickingTableForSave(false);
    }
  }, [hasTables, selectedTableId]);

  // Đăng ký xử lý nút Back / vuốt quay lại trong màn Bán Hàng (không bị thoát app!)
  useEffect(() => {
    if (!onRegisterBackHandler) return;
    onRegisterBackHandler(() => {
      if (tableConfigOpen) {
        setTableConfigOpen(false);
        return true;
      }
      if (previewQrTableId) {
        setPreviewQrTableId(null);
        return true;
      }
      if (qrRequestsOpen) {
        setQrRequestsOpen(false);
        return true;
      }
      if (qrManagerOpen) {
        setQrManagerOpen(false);
        return true;
      }
      if (checkoutOpen) {
        setCheckoutOpen(false);
        return true;
      }
      if (customizeItem) {
        setCustomizeItem(null);
        return true;
      }
      if (mobileCartOpen) {
        setMobileCartOpen(false);
        return true;
      }
      if (pickingTableForSave) {
        setPickingTableForSave(false);
        return true;
      }
      if (search.trim()) {
        setSearch('');
        return true;
      }
      if (selectedTableId) {
        setSelectedTableId(null);
        return true;
      }
      return false;
    });
    return () => onRegisterBackHandler(null);
  }, [
    onRegisterBackHandler,
    previewQrTableId,
    qrRequestsOpen,
    qrManagerOpen,
    checkoutOpen,
    customizeItem,
    mobileCartOpen,
    pickingTableForSave,
    search,
    selectedTableId,
  ]);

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

  // Kênh bán ưu tiên trên thanh icon đầu trang: Bán tại quán, ShopeeFood, GrabFood (+ kênh khác nếu có)
  const displayChannels = useMemo(() => {
    const score = (c: DeliveryChannel) => {
      const n = c.name.toLowerCase();
      if (c.orderType === 'dine_in' || n.includes('tại quán')) return 0;
      if (n.includes('shopee')) return 1;
      if (n.includes('grab')) return 2;
      if (c.orderType === 'takeaway') return 3;
      return 4;
    };
    return [...state.channels].sort((a, b) => score(a) - score(b));
  }, [state.channels]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(state.menuItems.filter((m) => m.active).map((m) => m.category)));
    return ['Tất cả', ...unique];
  }, [state.menuItems]);

  // 3 sản phẩm chủ lực hiển thị ngang có nút − / + ngay dưới ô tìm kiếm
  const flagshipItems = useMemo(() => {
    const active = state.menuItems.filter((m) => m.active && !m.isBuffetIncluded);
    if (isBuffet) {
      const adultTickets = active.filter((m) => m.isBuffetPackage && !m.isChildTicket);
      const childTickets = active.filter((m) => m.isBuffetPackage && m.isChildTicket);
      const nonTickets = active.filter((m) => !m.isBuffetPackage);
      return [...adultTickets, ...childTickets, ...nonTickets].slice(0, 3);
    }
    return active.slice(0, 3);
  }, [state.menuItems, isBuffet]);

  const filteredItems = useMemo(() => {
    return state.menuItems.filter((item) => {
      if (!item.active) return false;
      if (selectedCategory !== 'Tất cả' && item.category !== selectedCategory) return false;
      return matchesSmartSearch(item, search);
    });
  }, [state.menuItems, selectedCategory, search]);

  const rawFinancials = useMemo(
    () => calcOrderFinancials(cart, discountAmount, activeChannel, menuMap, ingredientsMap),
    [cart, discountAmount, activeChannel, menuMap, ingredientsMap]
  );

  // Giá vốn kết hợp: món đã cài BOM tính bình thường, chỉ vé Buffet chưa có BOM mới tính theo ngân sách tạm tính hạng vé
  const financials = useMemo(() => {
    const buffetTicketCogs = cart
      .filter((c) => c.isBuffetPackage && usesBuffetPoolCosting(menuMap.get(c.menuItemId)))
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
  }, [rawFinancials, cart, menuMap]);

  const totalCartItems = cart.reduce((s, l) => s + l.quantity, 0);

  // Helper duy nhất cập nhật giỏ hàng & tự động lưu vào bàn đang chọn (SỬA TRIỆT ĐỂ lỗi bấm + trong bàn không ăn!)
  const commitCart = (
    nextCart: CartItem[],
    meta?: { tableId?: string | null; paxVal?: number; tier?: BuffetTierId; aPax?: number; cPax?: number }
  ) => {
    setCart(nextCart);
    const targetTableId = meta?.tableId !== undefined ? meta.tableId : selectedTableId;
    if (!targetTableId) return;

    const ticketAdult = nextCart.filter((c) => c.isBuffetPackage && !c.isChildTicket).reduce((s, c) => s + c.quantity, 0);
    const ticketChild = nextCart.filter((c) => c.isBuffetPackage && c.isChildTicket).reduce((s, c) => s + c.quantity, 0);
    const nextAPax = meta?.aPax ?? (ticketAdult > 0 ? ticketAdult : adultPax);
    const nextCPax = meta?.cPax ?? (ticketChild > 0 ? ticketChild : childPax);
    const nextPax = meta?.paxVal ?? Math.max(1, ticketAdult + ticketChild > 0 ? ticketAdult + ticketChild : pax);
    const nextTier =
      meta?.tier ??
      nextCart.find((c) => c.isBuffetPackage && c.buffetTierId)?.buffetTierId ??
      activeBuffetTier;

    if (ticketAdult + ticketChild > 0) {
      setAdultPax(nextAPax);
      setChildPax(nextCPax);
      setPax(nextPax);
      setActiveBuffetTier(nextTier);
    }

    onSaveTableCart(targetTableId, nextCart, nextPax, activeChannel.id, {
      buffetTier: isBuffet ? nextTier : undefined,
      adultPax: isBuffet ? nextAPax : undefined,
      childPax: isBuffet ? nextCPax : undefined,
    });
  };

  const getItemUnitCogs = (item: MenuItem): number => {
    if (isBuffet && usesBuffetPoolCosting(item) && item.buffetTierId) {
      const tCfg = buffetTiers.find((t) => t.id === item.buffetTierId);
      if (tCfg) return Math.round(tCfg.targetCostPerAdult * (item.isChildTicket ? 0.5 : 1));
    }
    const bd = calcItemCostBreakdown(item, ingredientsMap, {
      orderType: activeChannel.orderType,
      effectivePrice: item.price,
    });
    return bd.totalCogs;
  };

  const getQtyInCart = (menuItemId: string): number =>
    cart.filter((c) => c.menuItemId === menuItemId).reduce((s, c) => s + c.quantity, 0);

  const selectTable = (tbl: TableEntity) => {
    // Nếu đang ở chế độ "Lưu vào bàn" sau khi chọn sẵn vé/món ngoài bàn -> gộp giỏ vào bàn đó ngay!
    if (pickingTableForSave && cart.length > 0) {
      const merged = [...tbl.cart.map((c) => ({ ...c })), ...cart];
      const aPax = merged.filter((c) => c.isBuffetPackage && !c.isChildTicket).reduce((s, c) => s + c.quantity, 0) || tbl.adultPax || pax;
      const cPax = merged.filter((c) => c.isBuffetPackage && c.isChildTicket).reduce((s, c) => s + c.quantity, 0) || tbl.childPax || 0;
      const nextPax = Math.max(1, aPax + cPax);
      setSelectedTableId(tbl.id);
      setPickingTableForSave(false);
      commitCart(merged, { tableId: tbl.id, paxVal: nextPax, aPax, cPax });
      showToast(`Đã lưu ${totalCartItems} món vào ${tbl.name}!`);
      return;
    }

    setSelectedTableId(tbl.id);
    setPickingTableForSave(false);
    setCart(tbl.cart.map((c) => ({ ...c })));
    const aPax = tbl.adultPax ?? tbl.pax ?? 2;
    const cPax = tbl.childPax ?? 0;
    setAdultPax(aPax);
    setChildPax(cPax);
    setPax(Math.max(1, tbl.pax ?? aPax + cPax));
    setActiveBuffetTier(tbl.buffetTier ?? 'standard');
    setChannelId(tbl.channelId ?? 'dine_in');
    setDiscountAmount(0);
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
    setPax(Math.max(1, aPax + cPax));
    setLockedPrompt(null);
    commitCart(nextCart, { tier: tierId, aPax, cPax, paxVal: Math.max(1, aPax + cPax) });
    showToast(`Đã áp dụng ${tierCfg.name}`);
  };

  // Tăng nhanh 1 sản phẩm/vé trực tiếp (hoạt động cả khi đã chọn bàn lẫn chưa chọn bàn!)
  const handleIncrementItem = (item: MenuItem, skipCustomize = false) => {
    if (
      isBuffet &&
      item.isBuffetIncluded &&
      !isDishUnlockedForTier(item.buffetTierRequired, activeBuffetTier)
    ) {
      const targetTier = buffetTiers.find((t) => t.id === item.buffetTierRequired);
      if (targetTier) {
        setLockedPrompt({ item, tierId: targetTier.id, tierName: targetTier.name });
      }
      return;
    }

    if (!skipCustomize) {
      const needsCustom =
        Boolean(item.allowSugarIce) ||
        (item.sizes && item.sizes.length > 0) ||
        (item.toppings && item.toppings.length > 0);
      if (needsCustom) {
        setCustomizeItem(item);
        return;
      }
    }

    const unitCogs = getItemUnitCogs(item);
    const asBuffetPkg = usesBuffetPoolCosting(item);
    const idx = cart.findIndex(
      (c) => c.menuItemId === item.id && !c.sizeId && c.selectedToppings.length === 0 && !c.note
    );
    let nextCart: CartItem[];
    if (idx >= 0) {
      nextCart = [...cart];
      nextCart[idx] = { ...nextCart[idx], quantity: nextCart[idx].quantity + 1, unitCogs };
    } else {
      nextCart = [
        ...cart,
        {
          lineId: generateId('line'),
          menuItemId: item.id,
          name: item.name,
          quantity: 1,
          unitPrice: item.price,
          recipeMultiplier: 1,
          selectedToppings: [],
          unitCogs,
          isBuffetPackage: asBuffetPkg,
          isBuffetIncluded: item.isBuffetIncluded,
          buffetTierId: asBuffetPkg ? item.buffetTierId : undefined,
          isChildTicket: asBuffetPkg ? item.isChildTicket : undefined,
        },
      ];
    }
    commitCart(nextCart);
  };

  // Giảm nhanh 1 sản phẩm/vé trực tiếp
  const handleDecrementItem = (menuItemId: string) => {
    const idx = [...cart].reverse().findIndex((c) => c.menuItemId === menuItemId);
    if (idx < 0) return;
    const realIdx = cart.length - 1 - idx;
    const line = cart[realIdx];
    const nextCart =
      line.quantity <= 1
        ? cart.filter((_, i) => i !== realIdx)
        : cart.map((c, i) => (i === realIdx ? { ...c, quantity: c.quantity - 1 } : c));
    commitCart(nextCart);
  };

  const updateLineQty = (lineId: string, delta: number) => {
    const nextCart = cart
      .map((l) => (l.lineId === lineId ? { ...l, quantity: l.quantity + delta } : l))
      .filter((l) => l.quantity > 0);
    commitCart(nextCart);
  };

  const handleSaveToTable = () => {
    if (!activeTable) {
      if (hasTables) {
        setPickingTableForSave(true);
        showToast('Chạm vào 1 bàn bên dưới để lưu đơn!');
      }
      return;
    }
    commitCart(cart);
    showToast(`Đã lưu đơn vào ${activeTable.name}`);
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
    externalOrderCode?: string;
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
      externalOrderCode: payload.externalOrderCode,
      note: payload.note,
    });
    setCheckoutOpen(false);
    setCart([]);
    setDiscountAmount(0);
    setSelectedTableId(null);
    setPickingTableForSave(false);
    onShowReceipt(order);
    showToast(`Đã thanh toán ${order.orderCode} & trừ kho!`);
  };

  const handleBarcodeIconClick = () => {
    // Nếu ô tìm kiếm đang chứa mã vạch nguyên liệu thì mở nhanh xuất quầy
    if (search.trim()) {
      const ing = findIngredientByCode(state.ingredients, search.trim());
      if (ing) {
        showToast(`Tìm thấy kho: ${ing.name} — đang mở quét xuất quầy`);
        onOpenTrayOut();
        return;
      }
    }
    onOpenTrayOut();
  };

  const isFoodCostHealthy = (fc: number) => {
    if (fc <= model.benchmarkMax) return 'text-[#1F7A5A] bg-[#E6F4EE]';
    if (fc <= model.benchmarkMax + 5) return 'text-[#9A6008] bg-[#FEF4DF]';
    return 'text-[#C93B3B] bg-[#FDEAEA]';
  };

  const renderCartInner = (onCloseSheet?: () => void) => (
    <>
      <div className="px-4 py-3 bg-[#14110E] text-white flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-extrabold text-[14.5px]">
            <ShoppingCart className="w-4 h-4 text-[#F3CF6B]" />
            <span className="truncate">
              {activeTable ? activeTable.name : `Đơn ${activeChannel.name}`}
            </span>
          </div>
          <div className="text-[11px] text-[#C8C0B4] mt-0.5">
            {isBuffet && (isPureBuffetModel || cart.some((c) => c.isBuffetPackage))
              ? `${buffetTiers.find((t) => t.id === activeBuffetTier)?.shortName || 'Buffet'} • ${adultPax} NL, ${childPax} TE`
              : activeChannel.orderType === 'delivery'
              ? `Phí sàn ${activeChannel.commissionPercent}%`
              : 'Phục vụ tại quán'}
          </div>
        </div>
        <div className="flex items-center gap-1">
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => {
                commitCart([]);
                setDiscountAmount(0);
              }}
              className="p-1.5 rounded-lg hover:bg-white/10 text-[#C8C0B4] hover:text-white"
              title="Xóa giỏ hàng"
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
        <div className="px-4 py-2 bg-[#F7F5F0] border-b border-[#E5E0D7] flex items-center justify-between shrink-0">
          <span className="text-[12px] font-bold text-[#1E1B18] inline-flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#D95D39]" /> Số khách (Pax)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPax((p) => Math.max(1, p - 1))}
              className="w-7 h-7 rounded-lg bg-white border border-[#E5E0D7] flex items-center justify-center font-bold"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-6 text-center font-extrabold text-[13.5px] tabular-nums">{pax}</span>
            <button
              type="button"
              onClick={() => setPax((p) => p + 1)}
              className="w-7 h-7 rounded-lg bg-white border border-[#E5E0D7] flex items-center justify-center font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[120px]">
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-8 text-[#8C8276]">
            <ShoppingCart className="w-8 h-8 mb-2 opacity-40" />
            <div className="text-[13px] font-bold">Chưa có món trong đơn</div>
            <div className="text-[11px] mt-0.5">Bấm + trên dòng gợi ý hoặc chọn bàn bên dưới</div>
          </div>
        ) : (
          cart.map((line) => (
            <div key={line.lineId} className="p-2.5 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-[12.5px] text-[#1E1B18] leading-snug">{line.name}</div>
                  {line.sizeLabel && <div className="text-[10.5px] text-[#665E55]">Size {line.sizeLabel}</div>}
                </div>
                <div className="font-extrabold text-[13px] text-[#1E1B18] tabular-nums shrink-0">
                  {formatCompactVnd(line.unitPrice * line.quantity)}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#8C8276] tabular-nums">
                  {line.unitPrice === 0 ? '0đ' : `${formatCompactVnd(line.unitPrice)} / món`}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateLineQty(line.lineId, -1)}
                    className="w-7 h-7 rounded-lg bg-white border border-[#E5E0D7] flex items-center justify-center"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-5 text-center font-extrabold text-[12.5px] tabular-nums">{line.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateLineQty(line.lineId, 1)}
                    className="w-7 h-7 rounded-lg bg-[#14110E] text-[#F3CF6B] flex items-center justify-center"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="p-3.5 border-t border-[#E5E0D7] bg-[#FAF8F5] space-y-2 shrink-0 pb-safe">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-[#665E55]">Tạm tính</span>
          <span className="font-bold tabular-nums">{formatCompactVnd(financials.subtotal)}</span>
        </div>
        <div className="flex items-center justify-between gap-2 text-[12px]">
          <span className="text-[#665E55]">Giảm giá (đ)</span>
          <MoneyInput
            min={0}
            max={financials.subtotal}
            value={discountAmount}
            onChange={setDiscountAmount}
            className="w-28 px-2 py-1 rounded-lg border border-[#E5E0D7] bg-white text-right text-[12px] font-bold tabular-nums"
          />
        </div>
        {financials.commissionAmount > 0 && (
          <div className="flex items-center justify-between text-[11.5px] text-[#C93B3B]">
            <span>Phí sàn {activeChannel.name}</span>
            <span className="font-bold tabular-nums">−{formatCompactVnd(financials.commissionAmount)}</span>
          </div>
        )}
        {effectiveShowCost && cart.length > 0 && (
          <div className="flex items-center justify-between text-[11.5px] bg-white border border-[#E5E0D7] rounded-xl px-2.5 py-1.5 tabular-nums">
            <span className="text-[#665E55]">Vốn / Lãi</span>
            <span className="font-bold">
              {formatCompactVnd(financials.totalCogs)} /{' '}
              <span className={financials.netContribution >= 0 ? 'text-[#1F7A5A]' : 'text-[#C93B3B]'}>
                {formatCompactVnd(financials.netContribution)}
              </span>
            </span>
          </div>
        )}
        <div className="flex items-center justify-between pt-1.5 border-t border-[#E5E0D7]">
          <span className="font-extrabold text-[13.5px] text-[#1E1B18]">Tổng tiền</span>
          <span className="font-black text-xl text-[#D95D39] tabular-nums">
            {formatCompactVnd(financials.finalTotal)}
          </span>
        </div>
        <div className="flex gap-2">
          {hasTables && (
            <button
              type="button"
              disabled={cart.length === 0 && !activeTable}
              onClick={() => {
                handleSaveToTable();
                onCloseSheet?.();
              }}
              className="px-3 py-2.5 rounded-xl border border-[#14110E] text-[#14110E] text-[12px] font-extrabold disabled:opacity-40 shrink-0"
            >
              {activeTable ? 'Lưu bàn' : 'Chọn bàn lưu'}
            </button>
          )}
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => {
              onCloseSheet?.();
              openCheckout();
            }}
            className="flex-1 py-2.5 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] disabled:bg-[#C8C0B4] text-white font-extrabold text-[13.5px] shadow-md shadow-[#D95D39]/20"
          >
            Thanh toán ngay
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div
      className={
        isMobileLayout
          ? 'flex flex-col gap-2.5 pb-20'
          : 'flex flex-col min-[960px]:flex-row gap-4 h-full min-h-[calc(100vh-110px)]'
      }
    >
      {/* Cột trái */}
      <div className="flex-1 flex flex-col min-w-0 space-y-2.5">
        {/* 1. Thanh icon kênh bán trên cùng: Bán tại quán, ShopeeFood, GrabFood */}
        <div className="grid grid-cols-3 gap-2">
          {displayChannels.slice(0, 3).map((ch) => {
            const Icon = getChannelIcon(ch);
            const active = ch.id === activeChannel.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setChannelId(ch.id);
                  if (ch.orderType !== 'dine_in') setSelectedTableId(null);
                }}
                className={`rounded-2xl border px-2 py-2.5 flex flex-col items-center justify-center gap-1 transition-all ${
                  active
                    ? 'text-white border-transparent shadow-md'
                    : 'bg-white text-[#1E1B18] border-[#E5E0D7] hover:border-[#D4AF37]'
                }`}
                style={active ? { backgroundColor: ch.color } : undefined}
              >
                <div className="flex items-center gap-1">
                  <Icon className="w-4 h-4 shrink-0" />
                  {ch.commissionPercent > 0 && (
                    <span className={`text-[10px] font-bold ${active ? 'text-white/90' : 'text-[#C93B3B]'}`}>
                      -{ch.commissionPercent}%
                    </span>
                  )}
                </div>
                <span className="text-[11.5px] font-extrabold leading-tight truncate max-w-full">
                  {ch.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Thanh mở nhanh & sửa phí sàn khi chọn ShopeeFood / GrabFood */}
        {activeChannel.orderType === 'delivery' && (
          <div className="rounded-2xl bg-[#FCF5DE] border border-[#D4AF37]/45 px-3 py-2 flex items-center justify-between gap-2 text-[11.5px]">
            <span className="text-[#4A433C] min-w-0 truncate">
              <strong className="text-[#14110E]">{activeChannel.name}</strong> • Phí sàn{' '}
              <strong className="text-[#C93B3B] tabular-nums">-{activeChannel.commissionPercent}%</strong>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={
                  activeChannel.name.toLowerCase().includes('shopee')
                    ? state.settings.deliveryPartners?.shopeefood?.storeUrl?.trim() || 'https://partner.shopeefood.vn'
                    : state.settings.deliveryPartners?.grabfood?.storeUrl?.trim() || 'https://merchant.grab.com'
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-[#E5E0D7] text-[#1E1B18] font-medium"
              >
                <ExternalLink className="w-3 h-3" /> Mở app sàn
              </a>
              <button
                type="button"
                onClick={onOpenDeliveryPartners}
                className="px-2 py-1 rounded-lg bg-[#14110E] text-[#F3CF6B] font-medium"
              >
                Sửa phí
              </button>
            </div>
          </div>
        )}

        {/* Hàng công cụ gọn: chỉ giữ nút hay bấm + 1 menu Tiện ích */}
        <div className="relative">
          <div className="flex items-center gap-1.5">
            {isBuffet && (
              <button
                type="button"
                onClick={onOpenTrayOut}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12px] font-bold bg-[#D95D39] text-white whitespace-nowrap shrink-0"
              >
                <PackageMinus className="w-4 h-4" /> Xuất quầy
              </button>
            )}
            {pendingQrCount > 0 && (
              <button
                type="button"
                onClick={() => setQrRequestsOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12px] font-bold bg-[#FDEAEA] text-[#C93B3B] border border-[#C93B3B]/40 animate-pulse whitespace-nowrap shrink-0"
              >
                <BellRing className="w-4 h-4" /> Đơn QR ({pendingQrCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => setToolsOpen((v) => !v)}
              className={`ml-auto inline-flex items-center gap-1 px-3 py-2 rounded-xl text-[12px] font-bold border whitespace-nowrap shrink-0 transition-colors ${
                toolsOpen
                  ? 'bg-[#14110E] text-[#F3CF6B] border-[#14110E]'
                  : 'bg-white text-[#1E1B18] border-[#E5E0D7] hover:border-[#D4AF37]'
              }`}
            >
              Tiện ích {toolsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {toolsOpen && (
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 bg-white rounded-2xl border border-[#E5E0D7] p-2 shadow-sm">
              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  setTableConfigOpen(true);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[11.5px] font-bold border ${
                  showTableMap
                    ? 'bg-[#E6F4EE] text-[#1F7A5A] border-[#1F7A5A]/30'
                    : 'bg-[#FAF8F5] text-[#665E55] border-[#E5E0D7]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 shrink-0" /> Sơ đồ bàn: {showTableMap ? 'Bật' : 'Tắt'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  onOpenBuffetConfig();
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[11.5px] font-bold border ${
                  isBuffet
                    ? 'bg-[#14110E] text-[#F3CF6B] border-[#D4AF37]/50'
                    : 'bg-[#FAF6EA] text-[#7D4D06] border-[#D4AF37]/40'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" /> Combo Buffet
              </button>
              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  setQrManagerOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[11.5px] font-bold bg-[#FAF8F5] border border-[#E5E0D7] text-[#1E1B18]"
              >
                <QrCode className="w-3.5 h-3.5 shrink-0" /> Mã QR bàn
              </button>
              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  setQrRequestsOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[11.5px] font-bold bg-[#FAF8F5] border border-[#E5E0D7] text-[#1E1B18]"
              >
                <BellRing className="w-3.5 h-3.5 shrink-0" /> Đơn QR ({pendingQrCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  onOpenDeliveryPartners();
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[11.5px] font-bold bg-[#FAF8F5] border border-[#E5E0D7] text-[#7D4D06]"
              >
                <Link2 className="w-3.5 h-3.5 shrink-0" /> Liên kết App
              </button>
              {canViewCost && (
                <button
                  type="button"
                  onClick={() => {
                    setShowCostInfo((v) => !v);
                    setToolsOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[11.5px] font-bold border ${
                    showCostInfo
                      ? 'bg-[#E6F4EE] text-[#1F7A5A] border-[#1F7A5A]/30'
                      : 'bg-[#FAF8F5] text-[#665E55] border-[#E5E0D7]'
                  }`}
                >
                  {showCostInfo ? <Eye className="w-3.5 h-3.5 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
                  {showCostInfo ? 'Đang hiện vốn' : 'Đang ẩn vốn'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* 2. Ô tìm kiếm từ khóa thông minh + nút quét mã vạch bên trong */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#8C8276] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm thông minh (VD: 69 ra Buffet 69K, kho ra Lẩu khổ qua)..."
            className="w-full pl-10 pr-20 py-2.5 rounded-2xl bg-white border border-[#E5E0D7] text-[13px] font-medium focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#D4AF37] shadow-sm"
          />
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="p-1.5 rounded-xl text-[#8C8276] hover:bg-[#F7F5F0]"
                aria-label="Xóa tìm kiếm"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleBarcodeIconClick}
              className="p-1.5 rounded-xl bg-[#F7F5F0] hover:bg-[#14110E] hover:text-[#F3CF6B] text-[#1E1B18] transition-colors"
              title="Quét mã vạch / xuất kho nhanh"
              aria-label="Quét mã vạch"
            >
              <ScanBarcode className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Kết quả tìm kiếm tức thì (hiện ngay dưới ô tìm kiếm khi đang gõ) */}
        {search.trim() !== '' && (
          <div className="bg-white rounded-2xl border border-[#D4AF37]/50 divide-y divide-[#F2EFE9] shadow-sm overflow-hidden">
            {filteredItems.length === 0 ? (
              <div className="px-4 py-3 text-[12px] text-[#8C8276]">
                Không tìm thấy món khớp "{search}".
              </div>
            ) : (
              filteredItems.slice(0, 6).map((item) => {
                const qty = getQtyInCart(item.id);
                return (
                  <div key={item.id} className="px-3 py-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MenuItemThumb item={item} className="w-9 h-9 rounded-xl bg-[#F7F5F0] text-lg" />
                      <div className="min-w-0">
                        <div className="font-bold text-[13px] text-[#1E1B18] truncate">{item.name}</div>
                        <div className="text-[11px] font-extrabold text-[#D95D39] tabular-nums">
                          {item.price === 0 ? '0đ' : formatCompactVnd(item.price)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {qty > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDecrementItem(item.id)}
                            className="w-8 h-8 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] flex items-center justify-center"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-5 text-center font-black text-[13px] tabular-nums">{qty}</span>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleIncrementItem(item)}
                        className="w-8 h-8 rounded-xl bg-[#14110E] text-[#F3CF6B] flex items-center justify-center"
                        aria-label={`Thêm ${item.name}`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Banner nâng hạng vé không dùng popup chặn trình duyệt */}
        {lockedPrompt && (
          <div className="rounded-2xl bg-[#FEF4DF] border border-[#D98A16]/40 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12px]">
            <span className="font-semibold text-[#7D4D06]">
              <strong>{lockedPrompt.item.name}</strong> cần <strong>{lockedPrompt.tierName}</strong>.
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => applyBuffetTierToCart(lockedPrompt.tierId, Math.max(1, adultPax), childPax)}
                className="px-2.5 py-1 rounded-lg bg-[#D95D39] text-white text-[11px] font-bold"
              >
                Nâng vé
              </button>
              <button
                type="button"
                onClick={() => setLockedPrompt(null)}
                className="p-1 text-[#7D4D06]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Thanh trạng thái khi đang chọn bàn */}
        {activeTable && (
          <div className="rounded-2xl bg-[#14110E] text-white border border-[#D4AF37]/45 px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setSelectedTableId(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 shrink-0"
                aria-label="Quay lại sơ đồ bàn"
              >
                <ArrowLeft className="w-4 h-4 text-[#F3CF6B]" />
              </button>
              <div className="min-w-0">
                <div className="font-extrabold text-[13px] text-[#F3CF6B] truncate">
                  Đang gọi món: {activeTable.name}
                </div>
                <div className="text-[10.5px] text-[#C8C0B4] tabular-nums">
                  {totalCartItems} món • {formatCompactVnd(financials.finalTotal)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={openCheckout}
              disabled={cart.length === 0}
              className="px-3 py-1.5 rounded-xl bg-[#D95D39] disabled:bg-white/15 text-white text-[11.5px] font-extrabold shrink-0"
            >
              Thanh toán
            </button>
          </div>
        )}

        {/* 3. Ba dòng gợi ý sản phẩm chủ lực (chữ & nút − / + lớn dễ bấm giờ cao điểm) */}
        {flagshipItems.length > 0 && (
          <div className="bg-white rounded-2xl border border-[#E5E0D7] divide-y divide-[#F2EFE9] shadow-sm overflow-hidden">
            {flagshipItems.map((item) => {
              const qty = getQtyInCart(item.id);
              return (
                <div key={item.id} className="px-3 py-3 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MenuItemThumb item={item} className="w-11 h-11 rounded-xl bg-[#FCF5DE] border border-[#D4AF37]/30 text-xl" />
                    <div className="min-w-0">
                      <div className="font-bold text-[15px] text-[#1E1B18] leading-snug line-clamp-2">
                        {item.name}
                      </div>
                      <div className="text-[14px] font-black text-[#D95D39] tabular-nums mt-0.5">
                        {formatCompactVnd(item.price)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={qty === 0}
                      onClick={() => handleDecrementItem(item.id)}
                      className="w-11 h-11 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] disabled:opacity-35 flex items-center justify-center font-bold active:scale-95 transition-transform"
                      aria-label={`Giảm ${item.name}`}
                    >
                      <Minus className="w-5 h-5" />
                    </button>
                    <span className="w-7 text-center font-black text-[16px] text-[#1E1B18] tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleIncrementItem(item)}
                      className="w-11 h-11 rounded-xl bg-[#14110E] text-[#F3CF6B] flex items-center justify-center font-bold active:scale-95 transition-transform"
                      aria-label={`Thêm ${item.name}`}
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Thanh hành động chính to rõ ngay dưới 3 dòng chủ lực */}
        {cart.length > 0 && (
          <div className="grid grid-cols-12 gap-2">
            <button
              type="button"
              onClick={openCheckout}
              className="col-span-8 py-3.5 px-3 rounded-2xl bg-[#D95D39] hover:bg-[#BF4A27] text-white text-[15px] font-black shadow-md shadow-[#D95D39]/25 active:scale-[0.99] transition-all"
            >
              Thanh toán ({formatCompactVnd(financials.finalTotal)})
            </button>
            {hasTables ? (
              <button
                type="button"
                onClick={handleSaveToTable}
                className="col-span-4 py-3.5 px-2 rounded-2xl bg-[#14110E] text-[#F3CF6B] border border-[#D4AF37]/45 text-[12.5px] font-bold"
              >
                {activeTable ? `Lưu ${activeTable.name}` : 'Lưu bàn'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMobileCartOpen(true)}
                className="col-span-4 py-3.5 px-2 rounded-2xl bg-[#14110E] text-[#F3CF6B] text-[13px] font-bold"
              >
                Đơn ({totalCartItems})
              </button>
            )}
          </div>
        )}

        {/* 4. Sơ đồ bàn thu gọn (nhỏ gọn, hiển thị nhiều bàn cùng lúc) */}
        {hasTables && (
          <div
            className={`bg-white rounded-2xl border p-3 space-y-2.5 ${
              pickingTableForSave ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/30' : 'border-[#E5E0D7]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-[12.5px] font-black text-[#1E1B18]">
                {pickingTableForSave
                  ? 'Chọn 1 bàn để lưu đơn này:'
                  : `Sơ đồ bàn (${state.tables.filter((t) => t.status === 'occupied').length}/${state.tables.length})`}
              </div>
              <div className="flex items-center gap-2 text-[10px] font-bold text-[#665E55]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#1F7A5A]" /> Trống
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#D95D39]" /> Có khách
                </span>
                <button
                  type="button"
                  onClick={() => setTableConfigOpen(true)}
                  className="px-2 py-0.5 rounded-lg bg-[#F7F5F0] border border-[#E5E0D7] text-[#1E1B18] text-[10.5px] font-medium"
                >
                  Cài bàn
                </button>
              </div>
            </div>

            <div className={isMobileLayout ? 'grid grid-cols-3 gap-1.5' : 'grid grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2'}>
              {state.tables.map((tbl) => {
                const occupied = tbl.status === 'occupied';
                const isSelected = tbl.id === selectedTableId;
                const elapsed = occupied ? minutesSince(tbl.openedAt) : 0;
                const nearLimit =
                  occupied && tbl.buffetMinutesLimit && elapsed >= tbl.buffetMinutesLimit - 20;
                const runningTotal = tbl.cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0);

                return (
                  <button
                    key={tbl.id}
                    type="button"
                    onClick={() => selectTable(tbl)}
                    className={`rounded-xl border p-2 text-left transition-all flex flex-col justify-between min-h-[68px] active:scale-[0.98] ${
                      isSelected
                        ? 'bg-[#14110E] text-white border-[#D4AF37] ring-2 ring-[#D4AF37]/40'
                        : !occupied
                        ? 'bg-[#F7F5F0]/70 border-[#E5E0D7] hover:border-[#1F7A5A]'
                        : nearLimit
                        ? 'bg-[#FEF4DF] border-[#D98A16]'
                        : 'bg-[#FDEEE9] border-[#D95D39]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className={`font-black text-[12px] truncate ${isSelected ? 'text-[#F3CF6B]' : 'text-[#1E1B18]'}`}>
                        {tbl.name}
                      </span>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          !occupied ? 'bg-[#1F7A5A]' : nearLimit ? 'bg-[#C87F0E]' : 'bg-[#D95D39]'
                        }`}
                      />
                    </div>

                    {occupied ? (
                      <div className="mt-1 space-y-0.5">
                        <div className={`font-black text-[12px] tabular-nums ${isSelected ? 'text-white' : 'text-[#1E1B18]'}`}>
                          {formatCompactVnd(runningTotal)}
                        </div>
                        <div className={`flex items-center justify-between text-[9.5px] tabular-nums ${isSelected ? 'text-[#C8C0B4]' : 'text-[#665E55]'}`}>
                          <span className="inline-flex items-center gap-0.5">
                            <Users className="w-2.5 h-2.5" /> {tbl.pax || 1}
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5" /> {elapsed}p
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className={`text-[10px] font-bold ${isSelected ? 'text-[#F3CF6B]' : 'text-[#1F7A5A]'}`}>
                        + Mở bàn
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 5. Toàn bộ thực đơn (mặc định thu gọn, bấm mũi tên hoặc gõ tìm kiếm để mở) */}
        <div className="bg-white rounded-2xl border border-[#E5E0D7] overflow-hidden">
          <button
            type="button"
            onClick={() => setFullMenuOpen((v) => !v)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-black text-[#1E1B18] bg-[#FAF8F5] hover:bg-[#F3EFE8] transition-colors"
            aria-expanded={fullMenuOpen || search.trim().length > 0}
          >
            <span>Toàn bộ thực đơn ({filteredItems.length} món)</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#665E55]">
              {fullMenuOpen || search.trim().length > 0 ? 'Thu gọn' : 'Mở xem'}
              {fullMenuOpen || search.trim().length > 0 ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>

          {(fullMenuOpen || search.trim().length > 0) && (
            <div className="p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap border transition-colors ${
                      selectedCategory === cat
                        ? 'bg-[#14110E] text-[#F3CF6B] border-[#14110E]'
                        : 'bg-white text-[#665E55] border-[#E5E0D7]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className={isMobileLayout ? 'flex flex-col gap-2' : 'grid grid-cols-1 xl:grid-cols-2 gap-2'}>
                {filteredItems.map((item) => {
                  const estItemCogs = getItemUnitCogs(item);
                  const fc = item.price > 0 ? (estItemCogs / item.price) * 100 : 0;
                  const isLocked =
                    isBuffet &&
                    item.isBuffetIncluded &&
                    !isDishUnlockedForTier(item.buffetTierRequired, activeBuffetTier);
                  const qty = getQtyInCart(item.id);

                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-2.5 flex items-center justify-between gap-2.5 transition-colors ${
                        isLocked
                          ? 'bg-[#FAF8F5] border-dashed border-[#D98A16]/60'
                          : qty > 0
                          ? 'bg-[#FCF5DE]/60 border-[#D4AF37]'
                          : 'bg-white border-[#E5E0D7] hover:border-[#D4AF37]/60'
                      }`}
                    >
                      <MenuItemThumb item={item} className="w-10 h-10 rounded-xl bg-[#F7F5F0] text-xl" />

                      <div className="flex-1 min-w-0">
                        <div className="font-extrabold text-[13px] text-[#1E1B18] leading-snug line-clamp-2">
                          {item.name}
                        </div>
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 mt-0.5">
                          <span className="font-black text-[12.5px] text-[#D95D39] tabular-nums">
                            {item.price === 0 ? '0đ' : formatCompactVnd(item.price)}
                          </span>
                          <span className="text-[11px] font-medium text-[#8C8276] truncate">
                            {item.category}
                          </span>
                          {effectiveShowCost && item.price > 0 && (
                            <span className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-bold tabular-nums ${isFoodCostHealthy(fc)}`}>
                              FC {formatPercent(fc, 0)}
                            </span>
                          )}
                          {item.isBuffetIncluded && isLocked && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-[#FEF4DF] text-[#9A6008]">
                              <Lock className="w-2.5 h-2.5" /> Khóa
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {qty > 0 && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleDecrementItem(item.id)}
                              className="w-8 h-8 rounded-xl bg-white border border-[#E5E0D7] flex items-center justify-center active:scale-95 transition-transform"
                              aria-label={`Giảm ${item.name}`}
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-5 text-center font-black text-[13px] tabular-nums">{qty}</span>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleIncrementItem(item)}
                          className={`w-8 h-8 rounded-xl flex items-center justify-center active:scale-95 transition-transform ${
                            isLocked
                              ? 'bg-[#FEF4DF] text-[#9A6008]'
                              : 'bg-[#14110E] text-[#F3CF6B]'
                          }`}
                          aria-label={`Thêm ${item.name}`}
                        >
                          {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Plus className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cột phải Desktop */}
      {!isMobileLayout && (
        <aside className="w-full min-[960px]:w-[320px] xl:w-[350px] shrink-0 bg-white rounded-2xl border border-[#E5E0D7] flex flex-col overflow-hidden min-[960px]:sticky min-[960px]:top-[76px] min-[960px]:max-h-[calc(100vh-96px)]">
          {renderCartInner()}
        </aside>
      )}

      {/* Thanh giỏ hàng nổi Mobile (chỉ hiện khi mở thực đơn hoặc có bàn để tránh trùng nút Thanh toán phía trên) */}
      {isMobileLayout && (cart.length > 0 || activeTable) && (fullMenuOpen || hasTables) && (
        <div className="sticky bottom-2 z-30 pt-1">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="w-full rounded-2xl bg-[#14110E] text-white px-4 py-2.5 shadow-2xl border border-[#D4AF37]/40 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#D4AF37] text-[#14110E] font-black text-[13px] flex items-center justify-center tabular-nums shrink-0">
                {totalCartItems}
              </span>
              <div className="text-left min-w-0">
                <div className="text-[12.5px] font-bold truncate">
                  {activeTable ? activeTable.name : activeChannel.name}
                </div>
                <div className="text-[10.5px] text-[#C8C0B4]">Xem giỏ &amp; thanh toán</div>
              </div>
            </div>
            <div className="font-black text-[15px] text-[#F3CF6B] tabular-nums shrink-0">
              {formatCompactVnd(financials.finalTotal)} →
            </div>
          </button>
        </div>
      )}

      {/* Sheet giỏ hàng Mobile */}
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
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#14110E] text-[#F3CF6B] border border-[#D4AF37]/45 px-4 py-2 rounded-full shadow-xl text-[12.5px] font-bold whitespace-nowrap max-w-[90vw] truncate">
          {toast}
        </div>
      )}

      <ItemCustomizeModal
        item={customizeItem}
        orderType={activeChannel.orderType}
        ingredientsMap={ingredientsMap}
        showCostInfo={effectiveShowCost}
        onClose={() => setCustomizeItem(null)}
        onAdd={(payload) => {
          const nextCart: CartItem[] = [
            ...cart,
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
              isBuffetPackage: usesBuffetPoolCosting(payload.item),
              buffetTierId: usesBuffetPoolCosting(payload.item) ? payload.item.buffetTierId : undefined,
              isChildTicket: usesBuffetPoolCosting(payload.item) ? payload.item.isChildTicket : undefined,
            },
          ];
          commitCart(nextCart);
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
          if (req.tableId === selectedTableId) {
            setCart((prev) => [...prev, ...req.items]);
          }
          showToast(`Đã duyệt đơn QR từ ${req.tableName}!`);
        }}
        onReject={(reqId) => {
          onRejectQrRequest(reqId);
          showToast('Đã từ chối yêu cầu QR');
        }}
        onClose={() => setQrRequestsOpen(false)}
      />

      <TableMapConfigModal
        open={tableConfigOpen}
        showTableMap={showTableMap}
        tables={state.tables}
        onSave={(nextShow, nextTables) => {
          onSaveTableConfig(nextShow, nextTables);
          showToast(nextShow ? `Đã bật sơ đồ (${nextTables.length} bàn)` : 'Đã ẩn sơ đồ bàn');
        }}
        onClose={() => setTableConfigOpen(false)}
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
