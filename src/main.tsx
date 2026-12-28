import './pwa/installPrompt';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { registerAppServiceWorker } from './pwa/appUpdater';

// Đăng ký Service Worker có kiểm soát cập nhật 1 chạm ở bản production
registerAppServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
