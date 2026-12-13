declare global {
  interface Window {
    GhostkitAndroid?: {
      saveFile: (fileName: string, mimeType: string, base64Data: string) => void;
    };
  }
}

function triggerNativeSave(anchor: HTMLAnchorElement): boolean {
  const bridge = window.GhostkitAndroid;
  if (!bridge) return false;
  const href = anchor.getAttribute('href') || anchor.href || '';
  const isDownload = anchor.hasAttribute('download');
  if (!isDownload || (!href.startsWith('blob:') && !href.startsWith('data:'))) {
    return false;
  }

  const fileName = anchor.getAttribute('download') || `ghostkit-${Date.now()}`;
  fetch(href)
    .then((res) => res.blob())
    .then((blob) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = String(reader.result || '');
        const commaIdx = dataUrl.indexOf(',');
        const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
        const mime = blob.type || 'application/octet-stream';
        bridge.saveFile(fileName, mime, base64);
      };
      reader.readAsDataURL(blob);
    })
    .catch(() => {
      // Ignore fallback errors
    });
  return true;
}

export function installAndroidDownloadBridge(): void {
  if (typeof window === 'undefined' || !window.GhostkitAndroid) return;

  const originalClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function patchedClick(this: HTMLAnchorElement) {
    if (triggerNativeSave(this)) return;
    originalClick.call(this);
  };

  document.addEventListener(
    'click',
    (e) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.('a[download]') as HTMLAnchorElement | null;
      if (anchor && triggerNativeSave(anchor)) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true
  );
}
