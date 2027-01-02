import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpCircle, Cloud, CloudOff, Download, Loader2, Monitor, Settings, Smartphone, UserCircle, X } from 'lucide-react';
import { User } from '@supabase/supabase-js';
import {
  AppTab,
  BuffetCostingMode,
  BuffetTierId,
  BusinessModelId,
  CartItem,
  DeliveryChannel,
  DeliveryPartnersSettings,
  FinanceEntry,
  Ingredient,
  MenuItem,
  Order,
  PaymentMethod,
  QrOrderRequest,
  StockMovement,
  StoreSettings,
  StoreState,
  TableEntity,
  UserMembership,
} from './types/fnb';
import { getAllowedBranchIds, getRolePermissions, ROLE_META } from './auth/permissions';
import {
  getCurrentAuthSession,
  resolveOrBootstrapMembership,
  signOutAuth,
  subscribeAuthState,
} from './auth/authService';
import { BUSINESS_MODEL_MAP } from './data/models';
import { DEFAULT_BRANCHES } from './data/seedData';
import {
  calcMovingAverageCost,
  calcOrderFinancials,
  calcStocktakeVariance,
  isBuffetServiceActive,
  usesBuffetPoolCosting,
} from './engine/calculations';
import { applyBuffetComboConfig, BuffetComboSavePayload } from './data/buffetPresets';
import {
  loadQrRequests,
  repository,
  subscribeQrSync,
  triggerDownload,
  updateQrRequestStatus,
} from './storage/repository';
import {
  CloudConnectionStatus,
  fetchCloudModelState,
  fetchCloudQrRequests,
  getSupabaseConfig,
  pushCloudModelState,
  schedulePushCloudModelState,
  subscribeCloudRealtime,
  updateCloudQrRequestStatus,
} from './storage/supabaseSync';
import { generateId } from './utils/format';
import { Sidebar } from './components/Layout/Sidebar';
import { OverviewView } from './components/Overview/OverviewView';
import { AnalyticsSubTab } from './components/Analytics/AnalyticsView';
import { PlaybookView } from './components/Playbook/PlaybookView';
import { ModelOnboardingModal } from './components/Layout/ModelOnboardingModal';
import { SettingsModal } from './components/Layout/SettingsModal';
import { DeliveryPartnersModal } from './components/Layout/DeliveryPartnersModal';
import { AuthOtpModal } from './components/Auth/AuthOtpModal';
import { AccountsRolesModal } from './components/Auth/AccountsRolesModal';
import { POSView } from './components/POS/POSView';
import { InventoryView } from './components/Inventory/InventoryView';
import { MenuView } from './components/Menu/MenuView';
import { AnalyticsView } from './components/Analytics/AnalyticsView';
import { ReceiptPrintModal } from './components/POS/ReceiptPrintModal';
import { CustomerQrOrderView } from './components/POS/CustomerQrOrderView';
import { BatchStockInLine } from './components/Inventory/BarcodeStockInModal';
import { BarcodeTrayOutModal } from './components/Inventory/BarcodeTrayOutModal';
import { BuffetComboConfigModal } from './components/Menu/BuffetComboConfigModal';
import { MobileConnectModal } from './components/Layout/MobileConnectModal';
import { CloudSyncModal } from './components/Layout/CloudSyncModal';
import { PwaInstallPopup } from './components/Layout/PwaInstallPopup';
import { usePwaInstall } from './pwa/installPrompt';
import { useAppUpdater } from './pwa/appUpdater';

const VIEW_MODE_KEY = 'fnb_app_view_mode';

function useIsNarrowViewport(): boolean {
  const [narrow, setNarrow] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const handler = (e: MediaQueryListEvent) => setNarrow(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return narrow;
}

export function App() {
  // Chế độ giao diện điện thoại cho khách quét QR tại bàn (?qr_order=1&model=...&table=...)
  const qrParams = useMemo(() => {
    if (typeof window === 'undefined') return null;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('qr_order') === '1') {
      const mId = (sp.get('model') || 'buffet') as BusinessModelId;
      const validModel: BusinessModelId = BUSINESS_MODEL_MAP[mId] ? mId : 'buffet';
      return {
        modelId: validModel,
        tableId: sp.get('table') || 't1',
        workspaceCode: sp.get('ws') || undefined,
      };
    }
    return null;
  }, []);

  if (qrParams) {
    return (
      <CustomerQrOrderView
        modelId={qrParams.modelId}
        tableId={qrParams.tableId}
        workspaceCode={qrParams.workspaceCode}
      />
    );
  }

  return <PosApplication />;
}

function PosApplication() {
  const initialActiveModel = repository.getActiveModelId();
  const [state, setState] = useState<StoreState>(() => {
    const modelId: BusinessModelId = initialActiveModel ?? 'buffet';
    return repository.loadModelState(modelId);
  });
  const [qrRequests, setQrRequests] = useState<QrOrderRequest[]>(() =>
    loadQrRequests(initialActiveModel ?? 'buffet')
  );
  const isNarrowViewport = useIsNarrowViewport();
  const [viewMode, setViewMode] = useState<'mobile' | 'desktop'>(() => {
    try {
      const saved = localStorage.getItem(VIEW_MODE_KEY);
      if (saved === 'desktop' || saved === 'mobile') return saved;
    } catch {
      // Bỏ qua nếu không đọc được localStorage
    }
    return 'mobile'; // Mặc định mở giao diện Mobile App để test ngay trên cả điện thoại và máy tính
  });
  const [mobileConnectOpen, setMobileConnectOpen] = useState<boolean>(false);
  const [cloudModalOpen, setCloudModalOpen] = useState<boolean>(false);
  const [cloudStatus, setCloudStatus] = useState<CloudConnectionStatus>(() =>
    getSupabaseConfig() ? 'connecting' : 'offline'
  );
  const [cloudLastSyncedAt, setCloudLastSyncedAt] = useState<string | undefined>(undefined);
  const [cloudRevision, setCloudRevision] = useState<number>(0);
  const stateRef = useRef<StoreState>(state);
  stateRef.current = state;

  const switchViewMode = (mode: 'mobile' | 'desktop') => {
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_MODE_KEY, mode);
    } catch {
      // Bỏ qua
    }
  };

  const isMobileLayout = isNarrowViewport || viewMode === 'mobile';
  const isPcPreviewFrame = !isNarrowViewport && viewMode === 'mobile';

  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [tabHistory, setTabHistory] = useState<AppTab[]>([]);
  const posBackHandlerRef = useRef<(() => boolean) | null>(null);
  const [inventorySubTab, setInventorySubTab] = useState<'stock' | 'stocktake' | 'history' | undefined>(undefined);
  const [analyticsSubTab, setAnalyticsSubTab] = useState<AnalyticsSubTab | undefined>(undefined);
  const [playbookOpen, setPlaybookOpen] = useState<boolean>(false);
  const [trayOutOpen, setTrayOutOpen] = useState<boolean>(false);
  const [buffetConfigOpen, setBuffetConfigOpen] = useState<boolean>(false);
  const [modelModalOpen, setModelModalOpen] = useState<boolean>(!initialActiveModel);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [deliveryPartnersOpen, setDeliveryPartnersOpen] = useState<boolean>(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [membership, setMembership] = useState<UserMembership | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [accountsModalOpen, setAccountsModalOpen] = useState<boolean>(false);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [globalToast, setGlobalToast] = useState<string | null>(null);
  const {
    platform: pwaPlatform,
    isInstalled: isPwaInstalled,
    canNativeInstall,
    isDismissedRecently: isInstallDismissedRecently,
    dismissAutoPopup: dismissInstallAutoPopup,
    triggerInstall: triggerNativeInstall,
  } = usePwaInstall();
  const [installPopupState, setInstallPopupState] = useState<{ open: boolean; manual: boolean }>({
    open: false,
    manual: false,
  });
  const {
    hasUpdate,
    isChecking: isCheckingUpdate,
    isUpdating: isApplyingUpdate,
    latestBuildId,
    checkForUpdate,
    applyUpdate,
  } = useAppUpdater();
  const [dismissedUpdateId, setDismissedUpdateId] = useState<string | null>(null);

  const showGlobalToast = (msg: string) => {
    setGlobalToast(msg);
    setTimeout(() => setGlobalToast(null), 3000);
  };

  // Điều hướng tab có lưu lịch sử để nút / cử chỉ vuốt Quay lại luôn về mục trước (không thoát app)
  const navigateToTab = (nextTab: AppTab) => {
    if (nextTab === activeTab) return;
    setTabHistory((prev) => [...prev.slice(-10), activeTab]);
    setActiveTab(nextTab);
    try {
      window.history.pushState({ fnbApp: true, tab: nextTab }, '');
    } catch {
      // Bỏ qua nếu trình duyệt chặn history API
    }
  };

  const activeWorkspaceCode = getSupabaseConfig()?.workspaceCode || 'quan-mac-dinh';
  const perms = useMemo(() => getRolePermissions(membership?.role), [membership?.role]);
  const allowedBranchIds = useMemo(() => getAllowedBranchIds(membership), [membership]);

  // Theo dõi phiên đăng nhập Supabase Auth (OTP qua Email)
  useEffect(() => {
    let mounted = true;
    void getCurrentAuthSession().then((session) => {
      if (!mounted) return;
      setAuthUser(session?.user ?? null);
    });
    const unsub = subscribeAuthState((_evt, session) => {
      setAuthUser(session?.user ?? null);
      if (!session?.user) {
        setMembership(null);
        setAuthError(null);
      }
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, [cloudRevision]);

  // Nạp hoặc khởi tạo quyền Quản Trị cho tài khoản OTP đầu tiên của quán
  useEffect(() => {
    if (!authUser) {
      setMembership(null);
      setAuthError(null);
      return;
    }
    let cancelled = false;
    void resolveOrBootstrapMembership(activeWorkspaceCode, authUser).then((res) => {
      if (cancelled) return;
      if (res.ok && res.membership) {
        setMembership(res.membership);
        setAuthError(null);
      } else {
        setMembership(null);
        setAuthError(res.error || 'Tài khoản chưa được cấp quyền.');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authUser, activeWorkspaceCode]);

  // Chặn người dùng đứng ở tab không thuộc quyền (VD: Nhân Viên chỉ vào Bán Hàng)
  useEffect(() => {
    if (!perms.allowedTabs.includes(activeTab)) {
      setActiveTab(perms.allowedTabs[0]);
      setTabHistory([]);
    }
  }, [perms.allowedTabs, activeTab]);

  const handleGoBack = (): boolean => {
    if (accountsModalOpen) {
      setAccountsModalOpen(false);
      return true;
    }
    if (authModalOpen) {
      setAuthModalOpen(false);
      return true;
    }
    if (buffetConfigOpen) {
      setBuffetConfigOpen(false);
      return true;
    }
    if (trayOutOpen) {
      setTrayOutOpen(false);
      return true;
    }
    if (receiptOrder) {
      setReceiptOrder(null);
      return true;
    }
    if (deliveryPartnersOpen) {
      setDeliveryPartnersOpen(false);
      return true;
    }
    if (settingsOpen) {
      setSettingsOpen(false);
      return true;
    }
    if (cloudModalOpen) {
      setCloudModalOpen(false);
      return true;
    }
    if (mobileConnectOpen) {
      setMobileConnectOpen(false);
      return true;
    }
    if (modelModalOpen) {
      setModelModalOpen(false);
      return true;
    }
    if (activeTab === 'pos' && posBackHandlerRef.current?.()) {
      return true;
    }
    if (tabHistory.length > 0) {
      const prevTab = tabHistory[tabHistory.length - 1];
      setTabHistory((prev) => prev.slice(0, -1));
      setActiveTab(prevTab);
      return true;
    }
    if (activeTab !== 'overview') {
      setActiveTab('overview');
      return true;
    }
    return false;
  };

  // Đặt chốt history để vuốt cạnh quay lại trên điện thoại luôn quay về bước trước trong FnB App
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.history.replaceState({ fnbApp: true, root: true }, '');
      window.history.pushState({ fnbApp: true, guard: true }, '');
    } catch {
      // Bỏ qua
    }
  }, []);

  const handleGoBackRef = useRef(handleGoBack);
  handleGoBackRef.current = handleGoBack;

  useEffect(() => {
    const onPopState = () => {
      const handled = handleGoBackRef.current();
      try {
        // Luôn giữ 1 lớp chốt lịch sử để người dùng không vô tình vuốt thoát app
        if (handled || window.location.pathname) {
          window.history.pushState({ fnbApp: true, guard: true }, '');
        }
      } catch {
        // Bỏ qua
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleUpdateButtonClick = () => {
    if (isApplyingUpdate) return;
    if (hasUpdate) {
      showGlobalToast('Đang cập nhật FnB App lên bản mới nhất...');
      void applyUpdate();
      return;
    }
    void checkForUpdate().then((res) => {
      if (res.hasUpdate) {
        showGlobalToast('Đã có bản cập nhật mới! Đang cập nhật...');
        void applyUpdate();
      } else if (res.offline) {
        showGlobalToast('Đang ngoại tuyến — chưa kiểm tra được bản mới.');
      } else {
        showGlobalToast('FnB App đang ở phiên bản mới nhất!');
      }
    });
  };

  // Tự động hiện popup cài đặt App sau khi mở trang (bỏ qua nếu đã cài hoặc đã chọn "Để sau" trong 24h)
  useEffect(() => {
    if (isPwaInstalled) {
      setInstallPopupState({ open: false, manual: false });
      return;
    }
    if (modelModalOpen || isInstallDismissedRecently) return;

    const timer = setTimeout(() => {
      setInstallPopupState((prev) => (prev.open ? prev : { open: true, manual: false }));
    }, 1200);
    return () => clearTimeout(timer);
  }, [isPwaInstalled, modelModalOpen, isInstallDismissedRecently]);

  // Nếu sự kiện `beforeinstallprompt` của Chrome về sau khi tải trang, hiện popup ngay để cài 1 chạm
  useEffect(() => {
    if (!canNativeInstall || isPwaInstalled || modelModalOpen || isInstallDismissedRecently) return;
    setInstallPopupState((prev) => (prev.open ? prev : { open: true, manual: false }));
  }, [canNativeInstall, isPwaInstalled, modelModalOpen, isInstallDismissedRecently]);

  const handleOpenInstallAction = () => {
    if (canNativeInstall) {
      void triggerNativeInstall().then((outcome) => {
        if (outcome === 'accepted') {
          showGlobalToast('Đang cài đặt FnB App lên màn hình chính...');
          setInstallPopupState({ open: false, manual: false });
        } else if (outcome === 'unavailable') {
          setInstallPopupState({ open: true, manual: true });
        }
      });
      return;
    }
    setInstallPopupState({ open: true, manual: true });
  };

  const handleDismissInstallPopup = () => {
    const wasManual = installPopupState.manual;
    setInstallPopupState({ open: false, manual: false });
    if (!wasManual) {
      dismissInstallAutoPopup();
    }
  };

  const model = BUSINESS_MODEL_MAP[state.modelId];

  // Lắng nghe đơn gọi món QR & đồng bộ dữ liệu thời gian thực (Local + Supabase Cloud)
  useEffect(() => {
    setQrRequests(loadQrRequests(state.modelId));
    const unsubLocal = subscribeQrSync(() => {
      if (!getSupabaseConfig()) {
        setQrRequests(loadQrRequests(state.modelId));
      }
    });

    const cfg = getSupabaseConfig();
    if (!cfg) {
      setCloudStatus('offline');
      return unsubLocal;
    }

    let alive = true;
    setCloudStatus('connecting');

    const refreshCloudQr = async () => {
      const cloudReqs = await fetchCloudQrRequests(state.modelId);
      if (alive && cloudReqs) {
        setQrRequests(cloudReqs);
      }
    };

    void (async () => {
      const fetched = await fetchCloudModelState(state.modelId);
      if (!alive) return;
      if (fetched.error) {
        setCloudStatus('error');
      } else if (fetched.state) {
        repository.saveModelState(fetched.state);
        setState(fetched.state);
        setCloudStatus('synced');
        setCloudLastSyncedAt(fetched.updatedAt || new Date().toISOString());
      } else {
        // Quán/mô hình chưa có trên Cloud -> khởi tạo từ dữ liệu máy hiện tại
        const seeded = await pushCloudModelState(stateRef.current);
        if (!alive) return;
        setCloudStatus(seeded.ok ? 'synced' : 'error');
        if (seeded.ok) {
          setCloudLastSyncedAt(seeded.updatedAt || new Date().toISOString());
        }
      }
      await refreshCloudQr();
    })();

    const unsubCloud = subscribeCloudRealtime(state.modelId, {
      onStoreState: (remoteState, updatedAt) => {
        if (!alive) return;
        repository.saveModelState(remoteState);
        setState(remoteState);
        setCloudStatus('synced');
        setCloudLastSyncedAt(updatedAt || new Date().toISOString());
      },
      onQrRequestsChanged: () => {
        void refreshCloudQr();
      },
    });

    return () => {
      alive = false;
      unsubLocal();
      unsubCloud();
    };
  }, [state.modelId, cloudRevision]);

  const updateState = (updater: (prev: StoreState) => StoreState) => {
    const next = updater(stateRef.current);
    stateRef.current = next;
    setState(next);
    repository.saveModelState(next);
    if (getSupabaseConfig()) {
      setCloudStatus('syncing');
      schedulePushCloudModelState(next, (res) => {
        if (res.ok) {
          setCloudStatus('synced');
          setCloudLastSyncedAt(res.updatedAt || new Date().toISOString());
        } else {
          setCloudStatus('error');
        }
      });
    }
  };

  const lowStockCount = useMemo(
    () => state.ingredients.filter((i) => i.currentStock <= i.minStock).length,
    [state.ingredients]
  );

  const handleSelectModel = (modelId: BusinessModelId, blank = false) => {
    repository.setActiveModelId(modelId);
    const nextState = blank
      ? repository.resetModelToSeed(modelId, true)
      : repository.loadModelState(modelId);
    setState(nextState);
    setQrRequests(loadQrRequests(modelId));
    setModelModalOpen(false);
    setActiveTab('overview');
    setTabHistory([]);
  };

  const handleSaveTableCart = (
    tableId: string,
    cart: CartItem[],
    pax: number,
    channelId: string,
    buffetMeta?: { buffetTier?: BuffetTierId; adultPax?: number; childPax?: number }
  ) => {
    updateState((prev) => ({
      ...prev,
      tables: prev.tables.map((t) => {
        if (t.id !== tableId) return t;
        if (cart.length === 0) {
          return {
            ...t,
            status: 'available',
            openedAt: undefined,
            pax: undefined,
            adultPax: undefined,
            childPax: undefined,
            buffetTier: undefined,
            cart: [],
          };
        }
        return {
          ...t,
          status: 'occupied',
          openedAt: t.openedAt || new Date().toISOString(),
          pax,
          adultPax: buffetMeta?.adultPax ?? t.adultPax,
          childPax: buffetMeta?.childPax ?? t.childPax,
          buffetTier: buffetMeta?.buffetTier ?? t.buffetTier,
          channelId,
          cart,
        };
      }),
    }));
  };

  // Duyệt đơn gọi món từ QR và tự động gộp vào bàn (kèm nâng hạng vé nếu khách yêu cầu)
  const handleAcceptQrRequest = (req: QrOrderRequest) => {
    updateState((prev) => {
      const targetTable = prev.tables.find((t) => t.id === req.tableId);
      if (!targetTable) return prev;

      let nextCart = [...targetTable.cart, ...req.items];
      let nextTier = targetTable.buffetTier;

      if (isBuffetServiceActive(prev) && req.requestUpgradeTier) {
        nextTier = req.requestUpgradeTier;
        const tierCfg = prev.buffetTiers?.find((t) => t.id === req.requestUpgradeTier);
        const adultItem = prev.menuItems.find(
          (m) => m.isBuffetPackage && m.buffetTierId === req.requestUpgradeTier && !m.isChildTicket
        );
        const childItem = prev.menuItems.find(
          (m) => m.isBuffetPackage && m.buffetTierId === req.requestUpgradeTier && m.isChildTicket
        );
        const aPax = targetTable.adultPax ?? Math.max(1, targetTable.pax ?? 2);
        const cPax = targetTable.childPax ?? 0;

        nextCart = nextCart.filter((c) => !c.isBuffetPackage);
        if (adultItem && tierCfg && aPax > 0) {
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
            buffetTierId: req.requestUpgradeTier,
            isChildTicket: false,
          });
        }
        if (childItem && tierCfg && cPax > 0) {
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
            buffetTierId: req.requestUpgradeTier,
            isChildTicket: true,
          });
        }
      }

      return {
        ...prev,
        tables: prev.tables.map((t) =>
          t.id === req.tableId
            ? {
                ...t,
                status: 'occupied',
                openedAt: t.openedAt || new Date().toISOString(),
                pax: t.pax || 2,
                buffetTier: nextTier,
                cart: nextCart,
              }
            : t
        ),
      };
    });
    const updated = updateQrRequestStatus(state.modelId, req.id, 'accepted');
    setQrRequests(updated);
    if (getSupabaseConfig()) {
      void updateCloudQrRequestStatus(req.id, 'accepted');
    }
  };

  const handleRejectQrRequest = (requestId: string) => {
    const updated = updateQrRequestStatus(state.modelId, requestId, 'rejected');
    setQrRequests(updated);
    if (getSupabaseConfig()) {
      void updateCloudQrRequestStatus(requestId, 'rejected');
    }
  };

  const handleCompleteOrder = (payload: {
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
  }): Order => {
    const ingMap = new Map(state.ingredients.map((i) => [i.id, i]));
    const menuMap = new Map(state.menuItems.map((m) => [m.id, m]));
    const fin = calcOrderFinancials(payload.items, payload.discountAmount, payload.channel, menuMap, ingMap);

    const buffetTicketCogs = payload.items
      .filter((c) => c.isBuffetPackage && usesBuffetPoolCosting(menuMap.get(c.menuItemId)))
      .reduce((s, c) => s + c.unitCogs * c.quantity, 0);
    const totalCogs = fin.totalCogs + buffetTicketCogs;
    const grossProfit = fin.finalTotal - totalCogs;
    const netContribution = fin.finalTotal - fin.commissionAmount - totalCogs;

    const nowIso = new Date().toISOString();
    const order: Order = {
      id: generateId('ord'),
      orderCode: payload.orderCode,
      queueNumber: state.nextQueueNumber,
      createdAt: nowIso,
      modelId: state.modelId,
      orderType: payload.channel.orderType,
      channelId: payload.channel.id,
      channelName: payload.channel.name,
      branchId:
        allowedBranchIds !== null
          ? allowedBranchIds[0]
          : state.settings.activeBranchId || 'cn1',
      branchName:
        state.settings.branches?.find(
          (b) =>
            b.id ===
            (allowedBranchIds !== null
              ? allowedBranchIds[0]
              : state.settings.activeBranchId || 'cn1')
        )?.name || 'Chi nhánh 1 (Trung tâm)',
      staffName: membership?.fullName || state.settings.activeStaffName || 'Thu ngân 1',
      tableId: payload.tableId,
      tableName: payload.tableName,
      pax: payload.pax,
      items: payload.items,
      subtotal: fin.subtotal,
      discountAmount: fin.discountAmount,
      finalTotal: fin.finalTotal,
      commissionPercent: fin.commissionPercent,
      commissionAmount: fin.commissionAmount,
      totalCogs,
      grossProfit,
      netContribution,
      paymentMethod: payload.paymentMethod,
      cashReceived: payload.cashReceived,
      changeAmount: payload.changeAmount,
      externalOrderCode: payload.externalOrderCode,
      note: payload.note,
      status: 'completed',
      deductions: fin.deductions,
    };

    const deductMap = new Map(fin.deductions.map((d) => [d.ingredientId, d]));
    const newMovements: StockMovement[] = fin.deductions.map((d) => ({
      id: generateId('mv'),
      createdAt: nowIso,
      ingredientId: d.ingredientId,
      ingredientName: ingMap.get(d.ingredientId)?.name || d.ingredientId,
      type: 'sale_deduct',
      qtyChange: -d.rawQty,
      unitCost: d.unitCost,
      totalValue: -d.totalCost,
      referenceCode: order.orderCode,
      note: `Xuất bán đơn ${order.orderCode} (${order.channelName})`,
    }));

    updateState((prev) => ({
      ...prev,
      orders: [order, ...prev.orders],
      ingredients: prev.ingredients.map((ing) => {
        const d = deductMap.get(ing.id);
        if (!d) return ing;
        return {
          ...ing,
          currentStock: Math.max(0, Math.round((ing.currentStock - d.rawQty) * 100) / 100),
        };
      }),
      tables: payload.tableId
        ? prev.tables.map((t) =>
            t.id === payload.tableId
              ? {
                  ...t,
                  status: 'available',
                  openedAt: undefined,
                  pax: undefined,
                  adultPax: undefined,
                  childPax: undefined,
                  buffetTier: undefined,
                  cart: [],
                }
              : t
          )
        : prev.tables,
      stockMovements: [...newMovements, ...prev.stockMovements].slice(0, 200),
      nextQueueNumber: prev.nextQueueNumber + 1,
    }));

    return order;
  };

  const handleVoidOrder = (orderId: string) => {
    const target = state.orders.find((o) => o.id === orderId);
    if (!target || target.status === 'voided') return;
    const nowIso = new Date().toISOString();
    const ingMap = new Map(state.ingredients.map((i) => [i.id, i]));
    const returnMap = new Map(target.deductions.map((d) => [d.ingredientId, d]));

    const returnMovements: StockMovement[] = target.deductions.map((d) => ({
      id: generateId('mv'),
      createdAt: nowIso,
      ingredientId: d.ingredientId,
      ingredientName: ingMap.get(d.ingredientId)?.name || d.ingredientId,
      type: 'void_return',
      qtyChange: d.rawQty,
      unitCost: d.unitCost,
      totalValue: d.totalCost,
      referenceCode: target.orderCode,
      note: `Hoàn kho do hủy đơn ${target.orderCode}`,
    }));

    updateState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status: 'voided' } : o)),
      ingredients: prev.ingredients.map((ing) => {
        const d = returnMap.get(ing.id);
        if (!d) return ing;
        return {
          ...ing,
          currentStock: Math.round((ing.currentStock + d.rawQty) * 100) / 100,
        };
      }),
      stockMovements: [...returnMovements, ...prev.stockMovements].slice(0, 200),
    }));
  };

  const handleStockIn = (payload: {
    ingredientId: string;
    purchaseQty: number;
    purchasePricePerUnit: number;
    expiryDate?: string;
    note?: string;
  }) => {
    handleBatchStockIn(
      [
        {
          ingredientId: payload.ingredientId,
          purchaseQty: payload.purchaseQty,
          purchasePricePerUnit: payload.purchasePricePerUnit,
          expiryDate: payload.expiryDate || '',
        },
      ],
      payload.note || ''
    );
  };

  // Nhập nhiều mặt hàng cùng lúc (từ quét mã vạch/QR hoặc nhập tay) & tính lại MAC
  const handleBatchStockIn = (lines: BatchStockInLine[], note: string) => {
    if (lines.length === 0) return;
    updateState((prev) => {
      let nextIngredients = [...prev.ingredients];
      const nextClosingCounts = prev.buffetClosingCounts ? { ...prev.buffetClosingCounts } : undefined;
      const newMovements: StockMovement[] = [];
      const nowIso = new Date().toISOString();

      for (const line of lines) {
        const idx = nextIngredients.findIndex((i) => i.id === line.ingredientId);
        if (idx < 0) continue;
        const target = nextIngredients[idx];
        const addedUsageQty = line.purchaseQty * target.conversionRate;
        const addedUnitCost = line.purchasePricePerUnit / target.conversionRate;
        const newMac = calcMovingAverageCost(
          target.currentStock,
          target.unitCost,
          addedUsageQty,
          addedUnitCost
        );
        const totalValue = Math.round(line.purchaseQty * line.purchasePricePerUnit);

        nextIngredients[idx] = {
          ...target,
          currentStock: Math.round((target.currentStock + addedUsageQty) * 100) / 100,
          unitCost: newMac,
          expiryDate: line.expiryDate || target.expiryDate,
        };

        // Hàng mới nhập vào kho chưa được ăn -> cộng tương ứng vào tồn cuối dự kiến để không đội giá vốn giả
        if (nextClosingCounts && nextClosingCounts[target.id] !== undefined) {
          nextClosingCounts[target.id] = Math.round((nextClosingCounts[target.id] + addedUsageQty) * 100) / 100;
        }

        newMovements.unshift({
          id: generateId('mv'),
          createdAt: nowIso,
          ingredientId: target.id,
          ingredientName: target.name,
          type: 'stock_in',
          qtyChange: addedUsageQty,
          unitCost: addedUnitCost,
          totalValue,
          note:
            note ||
            `Nhập ${line.purchaseQty} ${target.purchaseUnit} × ${line.purchasePricePerUnit.toLocaleString('vi-VN')}đ`,
        });
      }

      return {
        ...prev,
        ingredients: nextIngredients,
        buffetClosingCounts: nextClosingCounts,
        stockMovements: [...newMovements, ...prev.stockMovements].slice(0, 200),
      };
    });
  };

  const handleRecordSpoilage = (ingredientId: string, qtyInUsage: number, note: string) => {
    updateState((prev) => {
      const target = prev.ingredients.find((i) => i.id === ingredientId);
      if (!target) return prev;
      const actualDeduct = Math.min(target.currentStock, Math.max(0, qtyInUsage));
      const movement: StockMovement = {
        id: generateId('mv'),
        createdAt: new Date().toISOString(),
        ingredientId: target.id,
        ingredientName: target.name,
        type: 'spoilage',
        qtyChange: -actualDeduct,
        unitCost: target.unitCost,
        totalValue: -Math.round(actualDeduct * target.unitCost),
        note,
      };
      return {
        ...prev,
        ingredients: prev.ingredients.map((ing) =>
          ing.id === target.id
            ? { ...ing, currentStock: Math.max(0, Math.round((ing.currentStock - actualDeduct) * 100) / 100) }
            : ing
        ),
        stockMovements: [movement, ...prev.stockMovements].slice(0, 200),
      };
    });
  };

  const handleAddFinanceEntry = (entry: Omit<FinanceEntry, 'id' | 'createdAt'>) => {
    const newEntry: FinanceEntry = {
      ...entry,
      id: generateId('fe'),
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      financeEntries: [newEntry, ...(prev.financeEntries ?? [])],
    }));
    showGlobalToast(`Đã lưu khoản ${entry.type === 'income' ? 'thu' : 'chi'}!`);
  };

  const handleDeleteFinanceEntry = (id: string) => {
    updateState((prev) => ({
      ...prev,
      financeEntries: (prev.financeEntries ?? []).filter((e) => e.id !== id),
    }));
    showGlobalToast('Đã xóa khoản thu/chi.');
  };

  const handleSaveIngredient = (ingredient: Ingredient) => {
    updateState((prev) => {
      const exists = prev.ingredients.some((i) => i.id === ingredient.id);
      return {
        ...prev,
        ingredients: exists
          ? prev.ingredients.map((i) => (i.id === ingredient.id ? ingredient : i))
          : [...prev.ingredients, ingredient],
      };
    });
  };

  const handleCommitStocktake = (actualCounts: Record<string, number>, note: string) => {
    const result = calcStocktakeVariance(state.ingredients, actualCounts);
    const nowIso = new Date().toISOString();
    const record = {
      id: generateId('st'),
      createdAt: nowIso,
      note: note.trim() || 'Kiểm kê cuối ca',
      items: result.items,
      totalVarianceValue: result.totalVarianceValue,
    };

    const adjustMovements: StockMovement[] = result.items
      .filter((r) => Math.abs(r.varianceQty) > 0.01)
      .map((r) => ({
        id: generateId('mv'),
        createdAt: nowIso,
        ingredientId: r.ingredientId,
        ingredientName: r.ingredientName,
        type: 'stocktake_adjust',
        qtyChange: r.varianceQty,
        unitCost: r.unitCost,
        totalValue: r.varianceValue,
        note: `Điều chỉnh KK: ${record.note}`,
      }));

    updateState((prev) => ({
      ...prev,
      ingredients: prev.ingredients.map((ing) => {
        const val = actualCounts[ing.id];
        if (val === undefined || !Number.isFinite(val)) return ing;
        return { ...ing, currentStock: Math.max(0, Math.round(val * 100) / 100) };
      }),
      buffetClosingCounts: isBuffetServiceActive(prev) ? { ...prev.buffetClosingCounts, ...actualCounts } : prev.buffetClosingCounts,
      stocktakes: [record, ...prev.stocktakes].slice(0, 30),
      stockMovements: [...adjustMovements, ...prev.stockMovements].slice(0, 200),
    }));
  };

  const handleSaveBuffetClosing = (
    closingCounts: Record<string, number>,
    useQuickPoolB: boolean,
    allowancePerPax: number
  ) => {
    updateState((prev) => ({
      ...prev,
      buffetClosingCounts: closingCounts,
      buffetUseQuickPoolB: useQuickPoolB,
      buffetPoolBAllowancePerPax: allowancePerPax,
      ingredients: prev.ingredients.map((ing) =>
        closingCounts[ing.id] !== undefined
          ? { ...ing, currentStock: Math.max(0, Math.round(closingCounts[ing.id] * 100) / 100) }
          : ing
      ),
    }));
  };

  // Quét xuất bịch nguyên từ tủ đông ra quầy Buffet -> trừ kho & tính thẳng vào chi phí ngày
  const handleCommitTrayOut = (
    lines: { ingredientId: string; usageQty: number; packQty: number; packUnit: string }[],
    note: string
  ) => {
    if (lines.length === 0) return;
    let totalCost = 0;
    let totalPacks = 0;
    updateState((prev) => {
      const nextIngredients = [...prev.ingredients];
      const newMovements: StockMovement[] = [];
      const nowIso = new Date().toISOString();

      for (const line of lines) {
        const idx = nextIngredients.findIndex((i) => i.id === line.ingredientId);
        if (idx < 0) continue;
        const target = nextIngredients[idx];
        const cost = Math.round(line.usageQty * target.unitCost);
        totalCost += cost;
        totalPacks += line.packQty;

        nextIngredients[idx] = {
          ...target,
          currentStock: Math.max(0, Math.round((target.currentStock - line.usageQty) * 100) / 100),
        };

        newMovements.unshift({
          id: generateId('mv'),
          createdAt: nowIso,
          ingredientId: target.id,
          ingredientName: target.name,
          type: 'tray_out',
          qtyChange: -line.usageQty,
          unitCost: target.unitCost,
          totalValue: -cost,
          referenceCode: `XK${String(Math.floor(100 + Math.random() * 900))}`,
          note: note || `Xuất ${line.packQty} ${line.packUnit} ra quầy Buffet`,
        });
      }

      return {
        ...prev,
        ingredients: nextIngredients,
        stockMovements: [...newMovements, ...prev.stockMovements].slice(0, 200),
      };
    });
    showGlobalToast(`Đã xuất ${totalPacks} bịch/gói ra quầy (+${totalCost.toLocaleString('vi-VN')}đ chi phí ngày)!`);
  };

  const handleChangeBuffetCostingMode = (mode: BuffetCostingMode) => {
    updateState((prev) => ({
      ...prev,
      buffetCostingMode: mode,
      buffetService: prev.buffetService ? { ...prev.buffetService, costingMode: mode } : prev.buffetService,
    }));
  };

  const handleSaveBuffetCombo = (payload: BuffetComboSavePayload) => {
    updateState((prev) => applyBuffetComboConfig(prev, payload));
    if (payload.enabled) {
      showGlobalToast(
        `Đã bật ${payload.name} (${payload.costingMode === 'tray_issue' ? 'xuất bịch tủ đông' : 'chốt cân cuối ca'})!`
      );
    } else {
      showGlobalToast('Đã tạm tắt gói Combo Buffet (giữ nguyên dữ liệu lịch sử).');
    }
  };

  const handleGoToStocktake = () => {
    setInventorySubTab('stocktake');
    setActiveTab('inventory');
  };

  const handleSaveMenuItem = (item: MenuItem) => {
    updateState((prev) => {
      const exists = prev.menuItems.some((m) => m.id === item.id);
      return {
        ...prev,
        menuItems: exists
          ? prev.menuItems.map((m) => (m.id === item.id ? item : m))
          : [...prev.menuItems, item],
      };
    });
  };

  const handleToggleMenuActive = (itemId: string) => {
    updateState((prev) => ({
      ...prev,
      menuItems: prev.menuItems.map((m) => (m.id === itemId ? { ...m, active: !m.active } : m)),
    }));
  };

  const handleSaveSettings = (settings: StoreSettings) => {
    updateState((prev) => ({ ...prev, settings }));
  };

  const handleSaveTableConfig = (showTableMap: boolean, tables: TableEntity[]) => {
    updateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, showTableMap },
      tables,
    }));
  };

  const handleSaveDeliveryPartners = (partners: DeliveryPartnersSettings) => {
    const spTotal = Math.min(
      90,
      Math.max(0, partners.shopeefood.commissionPercent + (partners.shopeefood.merchantVoucherPercent || 0))
    );
    const grTotal = Math.min(
      90,
      Math.max(0, partners.grabfood.commissionPercent + (partners.grabfood.merchantVoucherPercent || 0))
    );
    updateState((prev) => {
      const nextChannels = [...prev.channels];
      const spIdx = nextChannels.findIndex(
        (c) => c.id === 'shopee' || c.name.toLowerCase().includes('shopee')
      );
      if (spIdx >= 0) {
        nextChannels[spIdx] = { ...nextChannels[spIdx], commissionPercent: spTotal };
      } else if (partners.shopeefood.enabled) {
        nextChannels.push({
          id: 'shopee',
          name: 'ShopeeFood',
          orderType: 'delivery',
          commissionPercent: spTotal,
          color: '#EE4D2D',
        });
      }
      const grIdx = nextChannels.findIndex(
        (c) => c.id === 'grab' || c.name.toLowerCase().includes('grab')
      );
      if (grIdx >= 0) {
        nextChannels[grIdx] = { ...nextChannels[grIdx], commissionPercent: grTotal };
      } else if (partners.grabfood.enabled) {
        nextChannels.push({
          id: 'grab',
          name: 'GrabFood',
          orderType: 'delivery',
          commissionPercent: grTotal,
          color: '#00B14F',
        });
      }
      return {
        ...prev,
        settings: { ...prev.settings, deliveryPartners: partners },
        channels: nextChannels,
      };
    });
    showGlobalToast('Đã lưu liên kết ShopeeFood & GrabFood!');
  };

  const handleExportJson = () => {
    const json = repository.exportBackupJson(state);
    triggerDownload(`fnb-app-backup-${state.modelId}.json`, json, 'application/json');
  };

  const handleImportJson = (jsonText: string) => {
    const restored = repository.importBackupJson(jsonText);
    setState(restored);
    if (getSupabaseConfig()) {
      setCloudStatus('syncing');
      schedulePushCloudModelState(restored, (res) => {
        setCloudStatus(res.ok ? 'synced' : 'error');
        if (res.ok) setCloudLastSyncedAt(res.updatedAt || new Date().toISOString());
      });
    }
  };

  const handleResetDemo = (blank: boolean) => {
    const next = repository.resetModelToSeed(state.modelId, blank);
    setState(next);
    if (getSupabaseConfig()) {
      setCloudStatus('syncing');
      schedulePushCloudModelState(next, (res) => {
        setCloudStatus(res.ok ? 'synced' : 'error');
        if (res.ok) setCloudLastSyncedAt(res.updatedAt || new Date().toISOString());
      });
    }
  };

  const handlePullFromCloud = async () => {
    setCloudStatus('syncing');
    const fetched = await fetchCloudModelState(state.modelId);
    if (fetched.error) {
      setCloudStatus('error');
      throw new Error(fetched.error);
    }
    if (!fetched.state) {
      setCloudStatus('synced');
      throw new Error('Trên Cloud chưa có dữ liệu cho mô hình này. Anh hãy bấm "Đẩy lên" trước.');
    }
    repository.saveModelState(fetched.state);
    setState(fetched.state);
    const cloudReqs = await fetchCloudQrRequests(state.modelId);
    if (cloudReqs) setQrRequests(cloudReqs);
    setCloudStatus('synced');
    setCloudLastSyncedAt(fetched.updatedAt || new Date().toISOString());
  };

  const handlePushToCloud = async () => {
    setCloudStatus('syncing');
    const res = await pushCloudModelState(stateRef.current);
    if (!res.ok) {
      setCloudStatus('error');
      throw new Error(res.error || 'Không đẩy được dữ liệu lên Cloud.');
    }
    setCloudStatus('synced');
    setCloudLastSyncedAt(res.updatedAt || new Date().toISOString());
  };

  const cloudPillCls =
    cloudStatus === 'synced'
      ? 'bg-[#E6F4EE] text-[#1F7A5A] border-[#1F7A5A]/25'
      : cloudStatus === 'syncing' || cloudStatus === 'connecting'
      ? 'bg-[#FEF4DF] text-[#9A6008] border-[#D98A16]/30'
      : cloudStatus === 'error'
      ? 'bg-[#FDEAEA] text-[#C93B3B] border-[#C93B3B]/30'
      : 'bg-white text-[#665E55] border-[#E5E0D7]';

  const cloudPillLabel =
    cloudStatus === 'synced'
      ? 'Cloud'
      : cloudStatus === 'syncing' || cloudStatus === 'connecting'
      ? 'Sync...'
      : cloudStatus === 'error'
      ? 'Lỗi Cloud'
      : 'Offline';

  const renderCloudIcon = (cls = 'w-3.5 h-3.5') =>
    cloudStatus === 'syncing' || cloudStatus === 'connecting' ? (
      <Loader2 className={`${cls} animate-spin`} />
    ) : cloudStatus === 'offline' ? (
      <CloudOff className={cls} />
    ) : (
      <Cloud className={cls} />
    );

  const tabTitles: Record<AppTab, string> = {
    overview: 'Tổng Quan',
    pos: 'Bán Hàng',
    inventory: 'Hàng Hóa',
    menu: 'Menu',
    analytics: 'Báo cáo',
  };

  const contentArea = (
    <>
      <header
        className={`sticky top-0 z-30 bg-[#F7F5F0]/95 backdrop-blur-md border-b border-[#E5E0D7] ${
          isMobileLayout ? 'px-3.5 py-2.5 pt-safe' : 'px-4 sm:px-6 py-3'
        } flex items-center justify-between gap-2 shrink-0`}
      >
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          {(activeTab !== 'overview' || tabHistory.length > 0) && (
            <button
              type="button"
              onClick={() => void handleGoBack()}
              className="p-1.5 rounded-xl bg-white border border-[#E5E0D7] text-[#1E1B18] shrink-0 active:scale-95 transition-transform"
              aria-label="Quay lại"
              title="Quay lại mục trước"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <img
            src={state.settings.storeLogoUrl || './icon-192.png'}
            alt={state.settings.storeName}
            className={`${isMobileLayout ? 'w-10 h-10' : 'w-9 h-9'} rounded-xl ring-1 ring-[#D4AF37]/55 shadow-sm shrink-0 object-cover bg-[#14110E]`}
          />
          <div className="min-w-0 flex-1">
            <h1 className="font-bold text-[16px] sm:text-[18px] leading-snug text-[#B28114] break-words">
              {state.settings.storeName}
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] text-[#665E55] leading-tight">
              <span>{tabTitles[activeTab]}</span>
              <span
                className={`inline-block w-2 h-2 rounded-full shrink-0 ${
                  cloudStatus === 'synced'
                    ? 'bg-[#1F7A5A]'
                    : cloudStatus === 'syncing' || cloudStatus === 'connecting'
                    ? 'bg-[#D4AF37] animate-pulse'
                    : cloudStatus === 'error'
                    ? 'bg-[#C93B3B]'
                    : 'bg-[#C8C0B4]'
                }`}
                title={cloudPillLabel}
              />
            </div>
          </div>
        </div>

        <div className={`flex items-center ${isMobileLayout ? 'gap-1.5' : 'gap-1.5'} shrink-0`}>
          {!isNarrowViewport && !isMobileLayout && (
            <>
              <button
                type="button"
                onClick={() => switchViewMode('mobile')}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#1E1B18] text-white text-[11.5px] font-bold hover:bg-[#D95D39] transition-colors"
              >
                <Smartphone className="w-3.5 h-3.5" />
                Xem Mobile
              </button>
              <button
                type="button"
                onClick={() => setMobileConnectOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#E6F4EE] text-[#1F7A5A] border border-[#1F7A5A]/25 text-[11.5px] font-bold hover:bg-[#d4ecdf] transition-colors"
              >
                Mở trên ĐT
              </button>
            </>
          )}
          {/* Trên điện thoại chỉ hiện nút ↑ khi thật sự có bản cập nhật mới; desktop luôn hiện */}
          {(!isMobileLayout || hasUpdate) && (
            <button
              type="button"
              onClick={handleUpdateButtonClick}
              disabled={isApplyingUpdate}
              className={`relative inline-flex items-center gap-1 ${
                isMobileLayout ? 'p-2 text-[11px]' : 'px-2.5 py-2 text-[11.5px]'
              } rounded-xl border font-bold transition-colors ${
                hasUpdate
                  ? 'bg-[#14110E] text-[#F3CF6B] border-[#D4AF37]/60 shadow-sm hover:bg-[#2A2319]'
                  : 'bg-white text-[#665E55] border-[#E5E0D7] hover:border-[#D4AF37] hover:text-[#14110E]'
              }`}
              title={hasUpdate ? 'Có bản cập nhật mới — bấm để cập nhật ngay!' : 'Kiểm tra & cập nhật FnB App'}
              aria-label={hasUpdate ? 'Có bản cập nhật mới' : 'Cập nhật ứng dụng'}
            >
              {isApplyingUpdate || isCheckingUpdate ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ArrowUpCircle className="w-3.5 h-3.5" />
              )}
              {!isMobileLayout && <span>{hasUpdate ? 'Cập nhật mới' : 'Cập nhật'}</span>}
              {hasUpdate && (
                <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F3CF6B] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#D4AF37] ring-2 ring-[#F7F5F0]" />
                </span>
              )}
            </button>
          )}
          {!isMobileLayout && !isPwaInstalled && (
            <button
              type="button"
              onClick={handleOpenInstallAction}
              className="inline-flex items-center gap-1 px-2.5 py-2 text-[11.5px] rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white font-bold transition-colors"
              title="Cài đặt FnB App lên màn hình chính"
              aria-label="Cài App"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Cài App</span>
            </button>
          )}
          {!isMobileLayout && (
            <button
              type="button"
              onClick={() => setCloudModalOpen(true)}
              className={`inline-flex items-center gap-1 px-2.5 py-2 text-[11.5px] rounded-xl border font-bold transition-colors ${cloudPillCls}`}
              title="Đồng bộ Cloud Supabase"
            >
              {renderCloudIcon('w-3.5 h-3.5')}
              <span>{cloudPillLabel}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className={
              authUser
                ? `inline-flex items-center justify-center p-2 rounded-xl border font-medium transition-colors ${
                    membership
                      ? ROLE_META[membership.role].badgeCls
                      : 'bg-white text-[#1E1B18] border-[#E5E0D7] hover:border-[#D4AF37]'
                  }`
                : `inline-flex items-center justify-center whitespace-nowrap ${
                    isMobileLayout ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-[11.5px]'
                  } rounded-xl border font-semibold transition-colors bg-white text-[#1E1B18] border-[#E5E0D7] hover:border-[#D4AF37]`
            }
            aria-label={
              authUser
                ? `Tài khoản ${authUser.email ?? ''}${membership ? ` (${ROLE_META[membership.role].shortLabel})` : ''}`
                : 'Đăng nhập'
            }
            title={
              authUser
                ? `${authUser.email ?? 'Tài khoản'}${membership ? ` — ${ROLE_META[membership.role].label}` : ''}`
                : 'Đăng nhập bằng OTP email'
            }
          >
            {authUser ? <UserCircle className="w-4 h-4 shrink-0" /> : 'Đăng nhập'}
          </button>
          {perms.canManageSettings && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className={`${
                isMobileLayout ? 'p-2' : 'inline-flex items-center gap-1.5 px-2.5 py-2 text-[11.5px] font-bold'
              } rounded-xl bg-white border border-[#E5E0D7] hover:border-[#D4AF37] text-[#1E1B18] transition-colors`}
              aria-label="Cài đặt"
              title="Cài đặt logo, tên quán & đổi mô hình"
            >
              <Settings className="w-4 h-4" />
              {!isMobileLayout && <span>Cài đặt</span>}
            </button>
          )}
        </div>
      </header>

      <div
        className={`flex-1 ${
          isPcPreviewFrame
            ? 'overflow-y-auto p-3'
            : isMobileLayout
            ? 'px-2.5 py-2.5 pb-24'
            : 'p-4 sm:p-5 max-w-[1600px] w-full mx-auto'
        }`}
      >
        {activeTab === 'overview' && (
          <OverviewView
            state={state}
            model={model}
            isMobileLayout={isMobileLayout}
            canViewProfit={perms.canViewProfit}
            allowedBranchIds={allowedBranchIds}
            onSwitchModel={(mId) => handleSelectModel(mId, false)}
            onOpenDeliveryPartners={() => setDeliveryPartnersOpen(true)}
            onOpenFinanceReport={() => {
              setAnalyticsSubTab('finance');
              navigateToTab('analytics');
            }}
            onOpenPlaybook={() => setPlaybookOpen(true)}
          />
        )}
        {activeTab === 'pos' && (
          <POSView
            state={state}
            model={model}
            qrRequests={qrRequests}
            isMobileLayout={isMobileLayout}
            canViewCost={perms.canViewCost}
            onSaveTableCart={handleSaveTableCart}
            onCompleteOrder={handleCompleteOrder}
            onAcceptQrRequest={handleAcceptQrRequest}
            onRejectQrRequest={handleRejectQrRequest}
            onOpenTrayOut={() => setTrayOutOpen(true)}
            onOpenBuffetConfig={() => setBuffetConfigOpen(true)}
            onOpenDeliveryPartners={() => setDeliveryPartnersOpen(true)}
            onSaveTableConfig={handleSaveTableConfig}
            onShowReceipt={setReceiptOrder}
            onRegisterBackHandler={(fn) => {
              posBackHandlerRef.current = fn;
            }}
          />
        )}
        {activeTab === 'inventory' && (
          <InventoryView
            state={state}
            model={model}
            initialSubTab={inventorySubTab}
            isMobileLayout={isMobileLayout}
            onStockIn={handleStockIn}
            onBatchStockIn={handleBatchStockIn}
            onOpenTrayOut={() => setTrayOutOpen(true)}
            onRecordSpoilage={handleRecordSpoilage}
            onSaveIngredient={handleSaveIngredient}
            onCommitStocktake={handleCommitStocktake}
          />
        )}
        {activeTab === 'menu' && (
          <MenuView
            state={state}
            model={model}
            isMobileLayout={isMobileLayout}
            onSaveMenuItem={handleSaveMenuItem}
            onToggleMenuActive={handleToggleMenuActive}
            onOpenBuffetConfig={() => setBuffetConfigOpen(true)}
          />
        )}
        {activeTab === 'analytics' && (
          <AnalyticsView
            state={state}
            model={model}
            initialSubTab={analyticsSubTab}
            isMobileLayout={isMobileLayout}
            canViewProfit={perms.canViewProfit}
            canVoidOrder={perms.canVoidOrder}
            allowedBranchIds={allowedBranchIds}
            onReprintOrder={setReceiptOrder}
            onVoidOrder={handleVoidOrder}
            onAddFinanceEntry={handleAddFinanceEntry}
            onDeleteFinanceEntry={handleDeleteFinanceEntry}
            onSaveBuffetClosing={handleSaveBuffetClosing}
            onChangeBuffetCostingMode={handleChangeBuffetCostingMode}
            onOpenTrayOut={() => setTrayOutOpen(true)}
            onOpenBuffetConfig={() => setBuffetConfigOpen(true)}
            onOpenDeliveryPartners={() => setDeliveryPartnersOpen(true)}
            onGoToStocktake={handleGoToStocktake}
          />
        )}
      </div>
    </>
  );

  return (
    <>
      {isPcPreviewFrame ? (
        /* Chế độ xem thử giao diện Mobile App ngay trên màn hình Máy tính */
        <div className="min-h-screen bg-[#E9E4DB] flex flex-col items-center px-3 py-3 gap-3">
          {/* Thanh điều khiển PC trên cùng */}
          <div className="w-full max-w-[900px] bg-white/95 backdrop-blur rounded-2xl border border-[#D9D2C5] px-4 py-2 flex flex-wrap items-center justify-between gap-2 shadow-sm">
            <div className="flex items-center gap-1.5 bg-[#F7F5F0] p-1 rounded-xl border border-[#E5E0D7]">
              <button
                type="button"
                onClick={() => switchViewMode('mobile')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E1B18] text-white text-[12px] font-bold"
              >
                <Smartphone className="w-3.5 h-3.5" /> Giao diện Mobile App
              </button>
              <button
                type="button"
                onClick={() => switchViewMode('desktop')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[#665E55] hover:text-[#1E1B18] text-[12px] font-bold"
              >
                <Monitor className="w-3.5 h-3.5" /> Giao diện Máy tính
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleUpdateButtonClick}
                disabled={isApplyingUpdate}
                className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[12px] font-bold transition-colors ${
                  hasUpdate
                    ? 'bg-[#14110E] text-[#F3CF6B] border-[#D4AF37]/60 shadow-sm hover:bg-[#2A2319]'
                    : 'bg-white text-[#665E55] border-[#E5E0D7] hover:border-[#D4AF37] hover:text-[#14110E]'
                }`}
              >
                {isApplyingUpdate || isCheckingUpdate ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                )}
                {hasUpdate ? 'Cập nhật mới!' : 'Cập nhật'}
                {hasUpdate && (
                  <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F3CF6B] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#D4AF37] ring-2 ring-white" />
                  </span>
                )}
              </button>
              {!isPwaInstalled && (
                <button
                  type="button"
                  onClick={handleOpenInstallAction}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#D95D39] hover:bg-[#BF4A27] text-white text-[12px] font-bold transition-colors"
                >
                  <Download className="w-3.5 h-3.5" /> Cài App
                </button>
              )}
              <button
                type="button"
                onClick={() => setCloudModalOpen(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[12px] font-bold transition-colors ${cloudPillCls}`}
              >
                {renderCloudIcon('w-3.5 h-3.5')} {cloudPillLabel}
              </button>
              <button
                type="button"
                onClick={() => setMobileConnectOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1F7A5A] hover:bg-[#176147] text-white text-[12px] font-bold transition-colors"
              >
                <Smartphone className="w-3.5 h-3.5" /> Quét QR mở trên điện thoại
              </button>
            </div>
          </div>

          {/* Khung thiết bị điện thoại 430px chuẩn Mobile App */}
          <div className="w-[430px] max-w-full h-[calc(100vh-88px)] min-h-[620px] max-h-[860px] rounded-[36px] border-[9px] border-[#1E1B18] bg-[#F7F5F0] shadow-2xl flex flex-col overflow-hidden relative">
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">{contentArea}</div>
            <Sidebar
              activeTab={activeTab}
              onSelectTab={navigateToTab}
              model={model}
              storeName={state.settings.storeName}
              storeLogoUrl={state.settings.storeLogoUrl}
              lowStockCount={lowStockCount}
              allowedTabs={perms.allowedTabs}
              canManageSettings={perms.canManageSettings}
              isMobileLayout={true}
              isPcPreviewFrame={true}
              onOpenModelSwitcher={() => setModelModalOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          </div>
        </div>
      ) : (
        /* Giao diện Điện thoại thật (toàn màn hình) hoặc Giao diện Máy tính đầy đủ */
        <div className={`min-h-[100dvh] flex ${isMobileLayout ? 'flex-col' : 'flex-row'} bg-[#F7F5F0] text-[#1E1B18]`}>
          {!isMobileLayout && (
            <Sidebar
              activeTab={activeTab}
              onSelectTab={navigateToTab}
              model={model}
              storeName={state.settings.storeName}
              storeLogoUrl={state.settings.storeLogoUrl}
              lowStockCount={lowStockCount}
              allowedTabs={perms.allowedTabs}
              canManageSettings={perms.canManageSettings}
              isMobileLayout={false}
              isPcPreviewFrame={false}
              onOpenModelSwitcher={() => setModelModalOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          <main className="flex-1 flex flex-col min-w-0">{contentArea}</main>

          {isMobileLayout && (
            <Sidebar
              activeTab={activeTab}
              onSelectTab={navigateToTab}
              model={model}
              storeName={state.settings.storeName}
              storeLogoUrl={state.settings.storeLogoUrl}
              lowStockCount={lowStockCount}
              allowedTabs={perms.allowedTabs}
              canManageSettings={perms.canManageSettings}
              isMobileLayout={true}
              isPcPreviewFrame={false}
              onOpenModelSwitcher={() => setModelModalOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}
        </div>
      )}

      <ModelOnboardingModal
        open={modelModalOpen}
        currentModelId={state.modelId}
        allowClose={true}
        isMobileLayout={isMobileLayout}
        onSelectModel={handleSelectModel}
        onClose={() => setModelModalOpen(false)}
      />

      <MobileConnectModal
        open={mobileConnectOpen}
        canNativeInstall={canNativeInstall}
        onTriggerInstall={handleOpenInstallAction}
        onClose={() => setMobileConnectOpen(false)}
      />

      <PwaInstallPopup
        open={installPopupState.open && !isPwaInstalled}
        manualMode={installPopupState.manual}
        platform={pwaPlatform}
        canNativeInstall={canNativeInstall}
        onInstallNative={triggerNativeInstall}
        onDismiss={handleDismissInstallPopup}
        onInstalledToast={showGlobalToast}
      />

      <CloudSyncModal
        open={cloudModalOpen}
        status={cloudStatus}
        lastSyncedAt={cloudLastSyncedAt}
        onConfigChanged={() => setCloudRevision((r) => r + 1)}
        onPullFromCloud={handlePullFromCloud}
        onPushToCloud={handlePushToCloud}
        onClose={() => setCloudModalOpen(false)}
      />

      <SettingsModal
        open={settingsOpen}
        settings={state.settings}
        model={model}
        onOpenModelSwitcher={() => setModelModalOpen(true)}
        onOpenDeliveryPartners={() => setDeliveryPartnersOpen(true)}
        canManageAccounts={perms.canManageAccounts}
        onOpenAccountsRoles={() =>
          perms.canManageAccounts ? setAccountsModalOpen(true) : setAuthModalOpen(true)
        }
        onOpenCloudSync={() => setCloudModalOpen(true)}
        onOpenPlaybook={() => setPlaybookOpen(true)}
        onCheckUpdate={handleUpdateButtonClick}
        onInstallApp={handleOpenInstallAction}
        isPwaInstalled={isPwaInstalled}
        hasUpdate={hasUpdate}
        cloudLabel={cloudPillLabel}
        onSave={handleSaveSettings}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onResetDemo={handleResetDemo}
        onClose={() => setSettingsOpen(false)}
      />

      {playbookOpen && (
        <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-5 overflow-y-auto">
          <div className="bg-[#F7F5F0] w-full max-w-4xl max-h-[92vh] rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto flex flex-col">
            <div className="px-4 py-3 bg-[#14110E] text-white flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h2 className="font-black text-[15.5px] text-[#F3CF6B] truncate">
                  Cẩm nang vận hành &amp; Máy tính điểm hòa vốn
                </h2>
                <p className="text-[11px] text-[#C8C0B4] truncate">
                  So sánh 10 mô hình F&amp;B &amp; dự phóng lợi nhuận
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlaybookOpen(false)}
                className="p-1.5 rounded-xl hover:bg-white/10 text-white shrink-0"
                aria-label="Đóng cẩm nang"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 sm:p-5 overflow-y-auto flex-1">
              <PlaybookView
                activeModel={model}
                isMobileLayout={isMobileLayout}
                onSwitchModel={(mId) => {
                  handleSelectModel(mId, false);
                  setPlaybookOpen(false);
                }}
              />
            </div>
          </div>
        </div>
      )}

      <AuthOtpModal
        open={authModalOpen}
        user={authUser}
        membership={membership}
        workspaceCode={activeWorkspaceCode}
        allBranches={state.settings.branches?.length ? state.settings.branches : DEFAULT_BRANCHES}
        authError={authError}
        onVerified={(u) => {
          setAuthUser(u);
          showGlobalToast('Đăng nhập OTP thành công!');
        }}
        onSignOut={() => {
          void signOutAuth().then(() => {
            setAuthUser(null);
            setMembership(null);
            setAuthError(null);
            showGlobalToast('Đã đăng xuất tài khoản.');
          });
        }}
        onOpenAccountsRoles={() => setAccountsModalOpen(true)}
        onClose={() => setAuthModalOpen(false)}
      />

      <AccountsRolesModal
        open={accountsModalOpen}
        workspaceCode={activeWorkspaceCode}
        currentEmail={authUser?.email}
        branches={state.settings.branches?.length ? state.settings.branches : DEFAULT_BRANCHES}
        onSaveBranches={(branches) =>
          updateState((prev) => ({
            ...prev,
            settings: { ...prev.settings, branches },
          }))
        }
        onClose={() => setAccountsModalOpen(false)}
      />

      <DeliveryPartnersModal
        open={deliveryPartnersOpen}
        settings={state.settings}
        channels={state.channels}
        onSave={handleSaveDeliveryPartners}
        onClose={() => setDeliveryPartnersOpen(false)}
      />

      <ReceiptPrintModal
        order={receiptOrder}
        settings={state.settings}
        onClose={() => setReceiptOrder(null)}
      />

      <BarcodeTrayOutModal
        open={trayOutOpen}
        ingredients={state.ingredients}
        onCommitTrayOut={handleCommitTrayOut}
        onClose={() => setTrayOutOpen(false)}
      />

      <BuffetComboConfigModal
        open={buffetConfigOpen}
        state={state}
        onSave={handleSaveBuffetCombo}
        onClose={() => setBuffetConfigOpen(false)}
      />

      {hasUpdate && dismissedUpdateId !== (latestBuildId || 'sw_waiting') && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[64] w-[calc(100%-24px)] max-w-[420px]">
          <div className="bg-[#14110E] text-white border border-[#D4AF37]/55 rounded-2xl shadow-2xl px-3.5 py-2.5 flex items-center gap-2.5">
            <ArrowUpCircle className="w-5 h-5 text-[#F3CF6B] shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-[12.5px] font-bold text-[#F3CF6B] leading-tight">
                Có bản cập nhật FnB App mới!
              </div>
              <div className="text-[10.5px] text-[#C8C0B4] truncate">
                Bấm để tải bản mới nhất (giữ nguyên dữ liệu quán).
              </div>
            </div>
            <button
              type="button"
              disabled={isApplyingUpdate}
              onClick={() => {
                showGlobalToast('Đang cập nhật FnB App lên bản mới nhất...');
                void applyUpdate();
              }}
              className="px-3 py-1.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-70 text-[#14110E] text-[12px] font-extrabold shrink-0 transition-colors"
            >
              {isApplyingUpdate ? 'Đang tải...' : 'Cập nhật ngay'}
            </button>
            <button
              type="button"
              onClick={() => setDismissedUpdateId(latestBuildId || 'sw_waiting')}
              aria-label="Ẩn thông báo cập nhật"
              className="p-1 rounded-lg hover:bg-white/10 text-[#C8C0B4] shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {globalToast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[60] bg-[#1E1B18] text-white px-5 py-2.5 rounded-full shadow-xl text-[13px] font-semibold whitespace-nowrap max-w-[90vw] truncate">
          {globalToast}
        </div>
      )}
    </>
  );
}

export default App;
