import { BusinessModelId, Ingredient, Order, QrOrderRequest, StoreState } from '../types/fnb';
import { createSeedStoreState } from '../data/seedData';

// Nâng lên v4 để nạp thêm mô hình Buffet Viên Chiên / Lẩu Viên (69K–79K) & cơ chế quét xuất bịch ra quầy
const KEY_PREFIX = 'fnb_app_v4_store_';
const ACTIVE_MODEL_KEY = 'fnb_app_v4_active_model';
const QR_REQ_PREFIX = 'fnb_app_v4_qr_requests_';
const QR_CHANNEL_NAME = 'fnb_app_qr_sync_v4';
const LOCAL_SYNC_EVENT = 'fnb_qr_local_sync';

// Giao diện Repository giúp dễ dàng chuyển từ LocalStorage (0đ) sang Supabase khi thương mại hóa
export interface DataRepository {
  getActiveModelId(): BusinessModelId | null;
  setActiveModelId(modelId: BusinessModelId): void;
  loadModelState(modelId: BusinessModelId): StoreState;
  saveModelState(state: StoreState): void;
  resetModelToSeed(modelId: BusinessModelId, blank?: boolean): StoreState;
  exportBackupJson(state: StoreState): string;
  importBackupJson(json: string): StoreState;
}

class LocalStorageRepository implements DataRepository {
  getActiveModelId(): BusinessModelId | null {
    try {
      const value = localStorage.getItem(ACTIVE_MODEL_KEY) as BusinessModelId | null;
      return value || null;
    } catch {
      return null;
    }
  }

  setActiveModelId(modelId: BusinessModelId): void {
    try {
      localStorage.setItem(ACTIVE_MODEL_KEY, modelId);
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }

  loadModelState(modelId: BusinessModelId): StoreState {
    try {
      const raw = localStorage.getItem(`${KEY_PREFIX}${modelId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as StoreState;
        if (parsed && parsed.modelId === modelId && Array.isArray(parsed.ingredients)) {
          return parsed;
        }
      }
    } catch {
      // Nếu dữ liệu lỗi thì khôi phục dữ liệu mẫu
    }
    const seed = createSeedStoreState(modelId, false);
    this.saveModelState(seed);
    return seed;
  }

  saveModelState(state: StoreState): void {
    try {
      localStorage.setItem(`${KEY_PREFIX}${state.modelId}`, JSON.stringify(state));
      // Thông báo các tab QR khách đang mở cập nhật hạng vé / giỏ bàn ngay
      broadcastQrUpdate();
    } catch {
      // Bỏ qua nếu bộ nhớ đầy
    }
  }

  resetModelToSeed(modelId: BusinessModelId, blank = false): StoreState {
    const fresh = createSeedStoreState(modelId, blank);
    this.saveModelState(fresh);
    return fresh;
  }

  exportBackupJson(state: StoreState): string {
    return JSON.stringify(
      {
        app: 'F&B App',
        version: '2.0',
        exportedAt: new Date().toISOString(),
        data: state,
      },
      null,
      2
    );
  }

  importBackupJson(json: string): StoreState {
    const parsed = JSON.parse(json) as { data?: StoreState } | StoreState;
    const candidate = 'data' in parsed && parsed.data ? parsed.data : (parsed as StoreState);
    if (!candidate || !candidate.modelId || !Array.isArray(candidate.menuItems) || !Array.isArray(candidate.ingredients)) {
      throw new Error('File sao lưu không đúng định dạng F&B App.');
    }
    this.saveModelState(candidate);
    this.setActiveModelId(candidate.modelId);
    return candidate;
  }
}

export const repository: DataRepository = new LocalStorageRepository();

// ================= Đồng bộ gọi món QR thời gian thực giữa các tab =================

let sharedChannel: BroadcastChannel | null = null;
function getBroadcastChannel(): BroadcastChannel | null {
  try {
    if (typeof BroadcastChannel === 'undefined') return null;
    if (!sharedChannel) {
      sharedChannel = new BroadcastChannel(QR_CHANNEL_NAME);
    }
    return sharedChannel;
  } catch {
    return null;
  }
}

export function broadcastQrUpdate(): void {
  try {
    getBroadcastChannel()?.postMessage({ type: 'sync', ts: Date.now() });
    // Phát sự kiện nội bộ để Simulator QR & POS trong CÙNG 1 tab cập nhật ngay lập tức
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(LOCAL_SYNC_EVENT));
    }
  } catch {
    // Bỏ qua nếu không hỗ trợ
  }
}

export function loadQrRequests(modelId: BusinessModelId): QrOrderRequest[] {
  try {
    const raw = localStorage.getItem(`${QR_REQ_PREFIX}${modelId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as QrOrderRequest[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveQrRequests(modelId: BusinessModelId, requests: QrOrderRequest[]): void {
  try {
    localStorage.setItem(`${QR_REQ_PREFIX}${modelId}`, JSON.stringify(requests.slice(0, 80)));
    broadcastQrUpdate();
  } catch {
    // Bỏ qua
  }
}

export function addQrRequest(req: QrOrderRequest): QrOrderRequest[] {
  const current = loadQrRequests(req.modelId);
  const next = [req, ...current];
  saveQrRequests(req.modelId, next);
  return next;
}

export function updateQrRequestStatus(
  modelId: BusinessModelId,
  requestId: string,
  status: 'accepted' | 'rejected'
): QrOrderRequest[] {
  const current = loadQrRequests(modelId);
  const next = current.map((r) => (r.id === requestId ? { ...r, status } : r));
  saveQrRequests(modelId, next);
  return next;
}

export function subscribeQrSync(onUpdate: () => void): () => void {
  const handleStorage = (e: StorageEvent) => {
    if (!e.key || e.key.startsWith(QR_REQ_PREFIX) || e.key.startsWith(KEY_PREFIX)) {
      onUpdate();
    }
  };
  const ch = getBroadcastChannel();
  const handleMessage = () => onUpdate();

  window.addEventListener('storage', handleStorage);
  window.addEventListener(LOCAL_SYNC_EVENT, handleMessage);
  ch?.addEventListener('message', handleMessage);

  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(LOCAL_SYNC_EVENT, handleMessage);
    ch?.removeEventListener('message', handleMessage);
  };
}

// ================= Tải file CSV / JSON =================

export function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportOrdersToCsv(orders: Order[], modelId: string): void {
  const headers = [
    'Mã đơn',
    'Thời gian',
    'Kênh bán',
    'Bàn / Số chờ',
    'Số khách',
    'Tạm tính (đ)',
    'Giảm giá (đ)',
    'Thực thu (đ)',
    'Phí sàn (đ)',
    'Giá vốn COGS (đ)',
    'Lợi nhuận gộp (đ)',
    'Lãi ròng sau phí sàn (đ)',
    'Thanh toán',
    'Trạng thái',
  ];
  const rows = orders.map((o) => [
    o.orderCode,
    new Date(o.createdAt).toLocaleString('vi-VN'),
    o.channelName,
    o.tableName || (o.queueNumber ? `#${o.queueNumber}` : ''),
    o.pax,
    o.subtotal,
    o.discountAmount,
    o.finalTotal,
    o.commissionAmount,
    o.totalCogs,
    o.grossProfit,
    o.netContribution,
    o.paymentMethod === 'cash' ? 'Tiền mặt' : o.paymentMethod === 'vietqr' ? 'VietQR' : 'Thẻ/Ví',
    o.status === 'completed' ? 'Hoàn thành' : 'Đã hủy',
  ]);
  const csv =
    '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join('\r\n');
  triggerDownload(`fnb-don-hang-${modelId}.csv`, csv, 'text/csv;charset=utf-8;');
}

export function exportInventoryToCsv(ingredients: Ingredient[], modelId: string): void {
  const headers = [
    'Mã SKU',
    'Mã vạch (Barcode)',
    'Tên nguyên liệu',
    'Nhóm',
    'Tồn kho (ĐV sử dụng)',
    'ĐV sử dụng',
    'ĐV nhập',
    'Tỷ lệ quy đổi',
    'Giá vốn MAC (đ/ĐV dùng)',
    'Tỷ lệ thu hồi Yield (%)',
    'Giá trị tồn (đ)',
    'Hạn dùng',
  ];
  const rows = ingredients.map((ing) => [
    ing.sku,
    ing.barcode || '',
    ing.name,
    ing.category,
    Math.round(ing.currentStock * 100) / 100,
    ing.usageUnit,
    ing.purchaseUnit,
    ing.conversionRate,
    Math.round(ing.unitCost * 100) / 100,
    ing.yieldPercent,
    Math.round(ing.currentStock * ing.unitCost),
    ing.expiryDate || '',
  ]);
  const csv =
    '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join('\r\n');
  triggerDownload(`fnb-ton-kho-${modelId}.csv`, csv, 'text/csv;charset=utf-8;');
}
