// Tiện ích định dạng tiền tệ, số lượng, thời gian và tìm kiếm tiếng Việt không dấu

export function formatVnd(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return `${rounded.toLocaleString('vi-VN')}đ`;
}

function trimDecimalZeros(val: string): string {
  return val.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
}

export function formatCompactVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    const num = Math.floor(abs / 10_000_000) / 100;
    return `${sign}${trimDecimalZeros(num.toFixed(2))}Tỷ`;
  }
  if (abs >= 1_000_000) {
    const num = Math.floor(abs / 10_000) / 100;
    return `${sign}${trimDecimalZeros(num.toFixed(2))}Tr`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.floor(abs / 1_000)}K`;
  }
  return formatVnd(safe);
}

/**
 * Định dạng số nguyên VNĐ có dấu chấm phân cách hàng nghìn để điền vào ô nhập tiền (VD: 8.500.000).
 */
export function formatMoneyInput(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  return safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Lấy số nguyên VNĐ từ chuỗi ô nhập tiền chỉ gồm chữ số / dấu phân cách.
 */
export function parseMoneyInputDigits(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return 0;
  const parsed = Number(digits);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(Number.MAX_SAFE_INTEGER, Math.round(parsed));
}

/**
 * Tự thêm dấu chấm hàng nghìn khi gõ số thuần trong ô hỗ trợ viết tắt (VD: 8500000 -> 8.500.000),
 * đồng thời giữ nguyên nếu người dùng đang gõ dạng viết tắt như "8.5tr", "69k", "1,2 tỷ".
 */
export function formatLiveVietnameseMoneyText(raw: string): string {
  if (!raw) return '';
  if (/^\d[\d.\s]*$/.test(raw) && !/^\d{1,3}\.\d{0,2}$/.test(raw.trim())) {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return '';
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  return raw;
}

/**
 * Chuyển chuỗi nhập tay kiểu Việt Nam ("8.5tr", "305k", "1,2 tỷ", "8.500.000", "8500000") thành số VNĐ.
 */
export function parseVietnameseMoneyInput(raw: string): number | null {
  const cleaned = normalizeVietnamese(raw).replace(/\s+/g, '');
  if (!cleaned) return null;

  // Xử lý chuỗi có dấu chấm phân cách hàng nghìn trước (VD: 69.000, 8.500.000, 1.200.000đ)
  const groupedMatch = cleaned.match(/^([+-]?\d{1,3}(?:\.\d{3})+)(?:d|vnd)?$/);
  if (groupedMatch) {
    const n = Number(groupedMatch[1].replace(/\./g, ''));
    return Number.isFinite(n) ? Math.round(n) : null;
  }

  const unitMatch = cleaned.match(/^([+-]?\d+(?:[.,]\d+)?)(ty|t|tr|m|trieu|k|ngan|nghin|d|vnd)?$/);
  if (unitMatch) {
    const num = Number(unitMatch[1].replace(',', '.'));
    if (!Number.isFinite(num)) return null;
    const unit = unitMatch[2] || '';
    if (unit === 'ty' || unit === 't') return Math.round(num * 1_000_000_000);
    if (unit === 'tr' || unit === 'm' || unit === 'trieu') return Math.round(num * 1_000_000);
    if (unit === 'k' || unit === 'ngan' || unit === 'nghin') return Math.round(num * 1_000);
    return Math.round(num);
  }

  // Trường hợp có dấu phân cách hàng nghìn (VD: 8.500.000 hoặc 8,500,000)
  const digitsOnly = cleaned.replace(/[.,dvnđ]/g, '');
  if (/^[+-]?\d+$/.test(digitsOnly)) {
    const n = Number(digitsOnly);
    return Number.isFinite(n) ? Math.round(n) : null;
  }
  return null;
}

/**
 * Tìm kiếm từ khóa thông minh theo tên không dấu, danh mục, mô tả và mức giá (VD: "69" ra 69K, "kho" ra "Lẩu khổ qua rừng 189K").
 */
export function matchesSmartSearch(
  item: { name: string; category?: string; description?: string; price: number },
  rawQuery: string
): boolean {
  const normQ = normalizeVietnamese(rawQuery);
  if (!normQ) return true;
  const tokens = normQ.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  const price = Math.max(0, Math.round(item.price || 0));
  const priceK = price >= 1000 ? String(Math.floor(price / 1000)) : '';
  const priceKRound = price >= 1000 ? String(Math.round(price / 1000)) : '';
  const haystack = normalizeVietnamese(
    [
      item.name,
      item.category || '',
      item.description || '',
      String(price),
      priceK,
      priceK ? `${priceK}k` : '',
      priceKRound ? `${priceKRound}k` : '',
      formatCompactVnd(price),
    ].join(' ')
  );

  return tokens.every((tk) => haystack.includes(tk));
}

export function formatPercent(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0%';
  return `${value.toFixed(decimals).replace('.', ',')}%`;
}

export function formatNumber(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('vi-VN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

export function formatQty(qty: number, unit: string): string {
  return `${formatNumber(qty, qty >= 100 ? 0 : 1)} ${unit}`;
}

export function formatDualStock(
  qtyInUsage: number,
  usageUnit: string,
  purchaseUnit: string,
  conversionRate: number
): string {
  if (conversionRate <= 1 || usageUnit === purchaseUnit) {
    return formatQty(qtyInUsage, usageUnit);
  }
  const purchaseQty = qtyInUsage / conversionRate;
  return `${formatQty(qtyInUsage, usageUnit)} (${formatNumber(purchaseQty, 2)} ${purchaseUnit})`;
}

export function formatTime(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatDateShort(isoString?: string): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function minutesSince(isoString?: string): number {
  if (!isoString) return 0;
  const start = new Date(isoString).getTime();
  if (Number.isNaN(start)) return 0;
  return Math.max(0, Math.floor((Date.now() - start) / 60000));
}

export function daysUntil(isoDate?: string): number | null {
  if (!isoDate) return null;
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function normalizeVietnamese(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .trim();
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function generateOrderCode(prefix = 'HD'): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const rand = String(Math.floor(100 + Math.random() * 900));
  return `${prefix}${hh}${mm}-${rand}`;
}
