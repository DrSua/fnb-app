import os from 'node:os';
import { defineConfig, type Plugin } from 'vitest/config';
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

// Tạo mã phiên bản duy nhất cho mỗi lần build để app tự phát hiện khi có bản cập nhật mới
const ghSha = (process.env.GITHUB_SHA || '').slice(0, 7);
const buildStamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
const APP_BUILD_ID = ghSha ? `${buildStamp}-${ghSha}` : buildStamp;
const APP_BUILT_AT = new Date().toISOString();

function versionJsonPlugin(): Plugin {
  const payload = JSON.stringify({ buildId: APP_BUILD_ID, builtAt: APP_BUILT_AT }, null, 2);
  return {
    name: 'fnb-version-json',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: payload,
      });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const cleanUrl = (req.url || '').split('?')[0];
        if (cleanUrl === '/version.json') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(payload);
          return;
        }
        next();
      });
    },
  };
}

// Cấu hình Vite kèm React, Tailwind CSS v4, biến LAN IP, version.json và môi trường test Vitest
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), versionJsonPlugin()],
  define: {
    __LAN_IP__: JSON.stringify(detectLanIp()),
    __APP_BUILD_ID__: JSON.stringify(APP_BUILD_ID),
  },
  test: {
    environment: 'node',
    globals: false,
  },
});
