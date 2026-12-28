import { BusinessModelId, Ingredient, Order, StoreState } from '../types/fnb';
import { createSeedStoreState } from '../data/seedData';

const KEY_PREFIX = 'fnb_app_v1_store_';
const ACTIVE_MODEL_KEY = 'fnb_app_v1_active_model';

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
        version: '1.0',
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

// Tải file văn bản xuống máy tính người dùng (JSON / CSV)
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

/**
 * Xuất danh sách hóa đơn sang file CSV chuẩn Excel (có UTF-8 BOM để không lỗi tiếng Việt).
 */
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

/**
 * Xuất báo cáo tồn kho & giá trị tồn kho sang Excel CSV (UTF-8 BOM).
 */
export function exportInventoryToCsv(ingredients: Ingredient[], modelId: string): void {
  const headers = [
    'Mã SKU',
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
