import { useEffect, useState } from 'react';

export interface AppVersionCheckResult {
  hasUpdate: boolean;
  latestBuildId?: string;
  offline?: boolean;
}

const POLL_INTERVAL_MS = 60 * 1000; // Tự kiểm tra bản mới mỗi 60 giây
const FOREGROUND_THROTTLE_MS = 15 * 1000; // Tránh kiểm tra dồn dập khi chuyển tab

export function getCurrentBuildId(): string {
  try {
    if (typeof __APP_BUILD_ID__ !== 'undefined' && __APP_BUILD_ID__) {
      return __APP_BUILD_ID__;
    }
  } catch {
    // Bỏ qua trong môi trường Node test không có define của Vite
  }
  return 'dev';
}

/**
 * So sánh mã build hiện tại với phản hồi từ `./version.json`.
 */
export function isRemoteVersionNewer(
  currentBuildId: string,
  remotePayload: unknown
): { hasUpdate: boolean; latestBuildId?: string } {
  if (!remotePayload || typeof remotePayload !== 'object') {
    return { hasUpdate: false };
  }
  const rawBuildId = (remotePayload as { buildId?: unknown }).buildId;
  if (typeof rawBuildId !== 'string') {
    return { hasUpdate: false };
  }
  const cur = currentBuildId.trim();
  const remote = rawBuildId.trim();
  if (!remote) return { hasUpdate: false };
  return {
    hasUpdate: Boolean(cur && remote && cur !== remote),
    latestBuildId: remote,
  };
}

let swRegistration: ServiceWorkerRegistration | null = null;
let hasUpdateState = false;
let latestBuildIdState: string | undefined;
let isCheckingState = false;
let isUpdatingState = false;
let awaitingReload = false;
let reloading = false;
let lastCheckAt = 0;
let autoPollingStarted = false;
let swRegistered = false;

const subscribers = new Set<() => void>();

function notify(): void {
  for (const fn of subscribers) {
    fn();
  }
}

function markUpdateAvailable(buildId?: string): void {
  let changed = false;
  if (!hasUpdateState) {
    hasUpdateState = true;
    changed = true;
  }
  if (buildId && buildId !== latestBuildIdState) {
    latestBuildIdState = buildId;
    changed = true;
  }
  if (changed) notify();
}

/**
 * Đăng ký Service Worker có kiểm soát để phát hiện bản mới và áp dụng khi người dùng bấm Cập nhật.
 */
export function registerAppServiceWorker(): void {
  if (swRegistered || typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  swRegistered = true;

  const doRegister = () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((reg) => {
        swRegistration = reg;
        if (reg.waiting && navigator.serviceWorker.controller) {
          markUpdateAvailable(latestBuildIdState || 'sw_waiting');
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              markUpdateAvailable(latestBuildIdState || 'sw_waiting');
            }
          });
        });
      })
      .catch(() => {
        // Bỏ qua nếu trình duyệt chặn Service Worker
      });

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!reloading && awaitingReload) {
        reloading = true;
        window.location.reload();
      }
    });
  };

  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}

/**
 * Kiểm tra thủ công hoặc tự động xem máy chủ đã có phiên bản build mới hay chưa.
 */
export async function checkForAppUpdate(): Promise<AppVersionCheckResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { hasUpdate: hasUpdateState, latestBuildId: latestBuildIdState, offline: true };
  }
  if (isCheckingState) {
    return { hasUpdate: hasUpdateState, latestBuildId: latestBuildIdState };
  }

  isCheckingState = true;
  lastCheckAt = Date.now();
  notify();

  try {
    void swRegistration?.update().catch(() => {});

    if (swRegistration?.waiting && typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
      markUpdateAvailable(latestBuildIdState || 'sw_waiting');
    }

    const res = await fetch(`./version.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data: unknown = await res.json();
      const cmp = isRemoteVersionNewer(getCurrentBuildId(), data);
      if (cmp.hasUpdate) {
        markUpdateAvailable(cmp.latestBuildId);
      }
    }
  } catch {
    // Mất mạng tạm thời hoặc không đọc được version.json — giữ nguyên trạng thái cũ
  } finally {
    isCheckingState = false;
    notify();
  }

  return { hasUpdate: hasUpdateState, latestBuildId: latestBuildIdState };
}

/**
 * Xóa cache cũ, kích hoạt Service Worker mới (nếu có) và tải lại ứng dụng ngay lập tức.
 */
export async function applyAppUpdate(): Promise<void> {
  if (isUpdatingState || typeof window === 'undefined') return;
  isUpdatingState = true;
  awaitingReload = true;
  notify();

  try {
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // Bỏ qua nếu không truy cập được Cache Storage
  }

  if (swRegistration?.waiting) {
    swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
    setTimeout(() => {
      if (!reloading) {
        reloading = true;
        window.location.reload();
      }
    }, 600);
    return;
  }

  reloading = true;
  window.location.reload();
}

function startAutoPolling(): void {
  if (autoPollingStarted || typeof window === 'undefined') return;
  autoPollingStarted = true;

  // Kiểm tra nhẹ sau khi mở app 4 giây
  setTimeout(() => {
    void checkForAppUpdate();
  }, 4000);

  // Định kỳ 60 giây kiểm tra bản mới
  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void checkForAppUpdate();
    }
  }, POLL_INTERVAL_MS);

  const onForeground = () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastCheckAt >= FOREGROUND_THROTTLE_MS) {
      void checkForAppUpdate();
    }
  };
  document.addEventListener('visibilitychange', onForeground);
  window.addEventListener('focus', onForeground);
}

export function useAppUpdater() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const listener = () => setTick((t) => t + 1);
    subscribers.add(listener);
    startAutoPolling();
    return () => {
      subscribers.delete(listener);
    };
  }, []);

  return {
    currentBuildId: getCurrentBuildId(),
    latestBuildId: latestBuildIdState,
    hasUpdate: hasUpdateState,
    isChecking: isCheckingState,
    isUpdating: isUpdatingState,
    checkForUpdate: checkForAppUpdate,
    applyUpdate: applyAppUpdate,
  };
}
