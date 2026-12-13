import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/noto-sans';
import './styles/tokens.css';
import './motion/motion.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { bootPreferences } from './state/preferences';
import { bootPerfEngine } from './lib/perf';
import { installTapMotion } from './motion/tap';
import { installAndroidDownloadBridge } from './utils/android-download-bridge';
import { isExtensionRuntime, resolveAssetUrl } from './utils/assets';

bootPreferences();
bootPerfEngine();
installTapMotion();
installAndroidDownloadBridge();

if (
  import.meta.env.PROD &&
  !isExtensionRuntime() &&
  typeof __BUILD_TARGET__ !== 'undefined' &&
  __BUILD_TARGET__ === 'web' &&
  'serviceWorker' in navigator
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(resolveAssetUrl('sw.js')).catch(() => {
      // Service worker registration is best-effort
    });
  });
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Fade out instant splash after first meaningful paint (2x rAF)
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    const splash = document.getElementById('gk-splash');
    if (splash) {
      splash.style.opacity = '0';
      window.setTimeout(() => splash.remove(), 240);
    }
  });
});
