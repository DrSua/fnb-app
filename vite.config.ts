import os from 'node:os';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Tự phát hiện địa chỉ IP mạng LAN (Wi-Fi/Ethernet) để tạo mã QR mở trên điện thoại thật
function detectLanIp(): string {
  try {
    const nets = os.networkInterfaces();
    const candidates: string[] = [];
    for (const [name, addrs] of Object.entries(nets)) {
      if (!addrs) continue;
      for (const addr of addrs) {
        if (addr.family === 'IPv4' && !addr.internal && !addr.address.startsWith('169.254.')) {
          if (/wi-?fi|wlan|ethernet/i.test(name)) return addr.address;
          candidates.push(addr.address);
        }
      }
    }
    return candidates[0] || '';
  } catch {
    return '';
  }
}

// Cấu hình Vite kèm React, Tailwind CSS v4, biến LAN IP và môi trường test Vitest
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  define: {
    __LAN_IP__: JSON.stringify(detectLanIp()),
  },
  test: {
    environment: 'node',
    globals: false,
  },
});
