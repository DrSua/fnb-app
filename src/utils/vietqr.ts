import { StoreSettings } from '../types/fnb';

// Danh sách ngân hàng phổ biến tại Việt Nam dùng cho VietQR miễn phí
export const VIETNAM_BANKS = [
  { bin: '970436', name: 'Vietcombank (VCB)' },
  { bin: '970415', name: 'VietinBank (CTG)' },
  { bin: '970418', name: 'BIDV' },
  { bin: '970407', name: 'Techcombank (TCB)' },
  { bin: '970422', name: 'MB Bank' },
  { bin: '970416', name: 'ACB' },
  { bin: '970432', name: 'VPBank' },
  { bin: '970423', name: 'TPBank' },
  { bin: '970403', name: 'Sacombank' },
  { bin: '970405', name: 'Agribank' },
];

/**
 * Tạo đường dẫn mã QR VietQR miễn phí (chuẩn Napas247).
 * Khách quét bằng app ngân hàng sẽ tự điền đúng số tiền và nội dung đơn.
 */
export function buildVietQrUrl(
  settings: StoreSettings,
  amount: number,
  addInfo: string,
  template: 'compact2' | 'compact' | 'qr_only' = 'compact2'
): string | null {
  const cleanAcc = settings.bankAccountNo.replace(/\s+/g, '');
  if (!settings.bankBin || !cleanAcc) return null;
  const rounded = Math.max(0, Math.round(amount));
  const encodedInfo = encodeURIComponent(addInfo.slice(0, 50));
  const encodedName = encodeURIComponent(settings.bankAccountName);
  return `https://img.vietqr.io/image/${settings.bankBin}-${cleanAcc}-${template}.png?amount=${rounded}&addInfo=${encodedInfo}&accountName=${encodedName}`;
}
