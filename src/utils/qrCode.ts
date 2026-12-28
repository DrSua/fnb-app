import QRCode from 'qrcode';
import { BusinessModelId } from '../types/fnb';

/**
 * Tạo ảnh mã QR dạng Data URL (offline 100%, không cần gọi dịch vụ ngoài).
 */
export async function generateQrDataUrl(text: string, width = 220): Promise<string> {
  return QRCode.toDataURL(text, {
    width,
    margin: 1,
    color: {
      dark: '#1E1B18',
      light: '#FFFFFF',
    },
  });
}

/**
 * Tạo đường dẫn đặt món QR cho từng bàn (hỗ trợ cả mở thử trên máy tính lẫn quét bằng điện thoại cùng Wi-Fi).
 */
export function buildTableQrUrl(
  baseUrl: string,
  modelId: BusinessModelId,
  tableId: string
): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const params = new URLSearchParams({
    qr_order: '1',
    model: modelId,
    table: tableId,
  });
  return `${cleanBase}/?${params.toString()}`;
}

/**
 * Phát tiếng "tít" ngắn bằng Web Audio khi quét thành công mã vạch (không cần file âm thanh ngoài).
 */
export function playScanBeep(success = true): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = success ? 880 : 280;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.09 : 0.18));
  } catch {
    // Bỏ qua nếu trình duyệt chặn âm thanh tự động
  }
}

/**
 * Tự sinh mã vạch nội bộ chuẩn 12 số (tiền tố 200 cho hàng nội bộ cửa hàng).
 */
export function generateInternalBarcode(): string {
  const rand = String(Math.floor(100000000 + Math.random() * 900000000));
  return `200${rand}`;
}
