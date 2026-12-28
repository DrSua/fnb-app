import { useEffect, useState } from 'react';

// Định nghĩa sự kiện cài đặt gốc của trình duyệt Chrome / Edge (WebAPK / Desktop PWA)
export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PwaPlatform = 'standalone' | 'in_app_browser' | 'ios_safari' | 'android_chrome' | 'desktop';

const DISMISSED_KEY = 'fnb_pwa_install_dismissed_at';
const DISMISS_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 giờ không tự hiện lại nếu người dùng chọn "Để sau"

/**
 * Nhận diện môi trường đang mở app để hiển thị đúng luồng cài đặt (Chrome thật, iOS Safari, hay Zalo/FB).
 */
export function detectPwaPlatform(
  userAgent: string,
  isStandalone: boolean,
  maxTouchPoints = 0
): PwaPlatform {
  if (isStandalone) return 'standalone';
  if (/Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\/|TikTok|BytedanceWebview|musical_ly|; wv\)/i.test(userAgent)) {
    return 'in_app_browser';
  }
  if (/iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)) {
    return 'ios_safari';
  }
  if (/Android/i.test(userAgent)) {
    return 'android_chrome';
  }
  return 'desktop';
}

export function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia('(display-mode: standalone)').matches) return true;
    if (window.matchMedia('(display-mode: fullscreen)').matches) return true;
    const nav = window.navigator as Navigator & { standalone?: boolean };
    if (nav.standalone === true) return true;
    if (typeof document !== 'undefined' && document.referrer.startsWith('android-app://')) return true;
  } catch {
    // Bỏ qua nếu trình duyệt không hỗ trợ matchMedia
  }
  return false;
}

function readDismissedRecently(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    const raw = localStorage.getItem(DISMISSED_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedFlag = isRunningStandalone();
let initialized = false;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const fn of listeners) {
    fn();
  }
}

/**
 * Gắn listener sớm nhất có thể (ngay trước khi React render) để không bao giờ bỏ lỡ sự kiện `beforeinstallprompt`.
 */
export function initPwaInstallCapture(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    installedFlag = true;
    deferredPrompt = null;
    try {
      localStorage.removeItem(DISMISSED_KEY);
    } catch {
      // Bỏ qua
    }
    notifyListeners();
  });

  try {
    const mq = window.matchMedia('(display-mode: standalone)');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        installedFlag = true;
        deferredPrompt = null;
        notifyListeners();
      }
    };
    mq.addEventListener('change', onChange);
  } catch {
    // Bỏ qua
  }
}

// Tự kích hoạt ngay khi module được import ở đầu main.tsx
initPwaInstallCapture();

/**
 * Gọi popup cài đặt App gốc của Chrome (WebAPK trên Android / App window trên Desktop).
 */
export async function triggerNativePwaInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable';
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  notifyListeners();
  try {
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      installedFlag = true;
      notifyListeners();
    }
    return outcome;
  } catch {
    return 'unavailable';
  }
}

export function dismissPwaAutoPopup(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    }
  } catch {
    // Bỏ qua
  }
}

export function usePwaInstall() {
  const [, setTick] = useState(0);
  const [dismissedRecently, setDismissedRecently] = useState<boolean>(readDismissedRecently);

  useEffect(() => {
    initPwaInstallCapture();
    const listener = () => setTick((t) => t + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const isInstalled = installedFlag || isRunningStandalone();
  const platform: PwaPlatform =
    typeof navigator === 'undefined'
      ? 'desktop'
      : detectPwaPlatform(navigator.userAgent || '', isInstalled, navigator.maxTouchPoints || 0);

  return {
    platform,
    isInstalled,
    canNativeInstall: Boolean(deferredPrompt) && !isInstalled,
    isDismissedRecently: dismissedRecently,
    dismissAutoPopup: () => {
      dismissPwaAutoPopup();
      setDismissedRecently(true);
    },
    triggerInstall: triggerNativePwaInstall,
  };
}
