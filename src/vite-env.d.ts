/// <reference types="vite/client" />

export interface GhostkitAndroidBridge {
  saveFile: (fileName: string, mimeType: string, base64Data: string) => void;
  vibrate?: (ms: number) => void;
  vibrateType?: (type: string) => void;
  setTheme?: (theme: 'light' | 'dark') => void;
}

declare global {
  const __BUILD_TARGET__: 'web' | 'ext';
  interface Window {
    GhostkitAndroid?: GhostkitAndroidBridge;
  }
}
