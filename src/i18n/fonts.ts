import type { LocaleCode } from '../types/tool';

const loadedFonts = new Set<string>();

export async function loadLocaleFont(locale: LocaleCode): Promise<void> {
  if (typeof document === 'undefined') return;
  let scriptKey: string | null = null;
  if (locale === 'hi' || locale === 'mr' || locale === 'bho' || locale === 'mai') {
    scriptKey = 'devanagari';
  } else if (locale === 'gu') {
    scriptKey = 'gujarati';
  } else if (locale === 'pa') {
    scriptKey = 'gurmukhi';
  } else if (locale === 'ml') {
    scriptKey = 'malayalam';
  } else if (locale === 'or') {
    scriptKey = 'oriya';
  } else if (locale === 'bn' || locale === 'as') {
    scriptKey = 'bengali';
  }

  if (!scriptKey || loadedFonts.has(scriptKey)) return;
  loadedFonts.add(scriptKey);

  try {
    switch (scriptKey) {
      case 'devanagari':
        await Promise.all([
          import('@fontsource/noto-sans-devanagari/400.css'),
          import('@fontsource/noto-sans-devanagari/700.css')
        ]);
        break;
      case 'gujarati':
        await Promise.all([
          import('@fontsource/noto-sans-gujarati/400.css'),
          import('@fontsource/noto-sans-gujarati/700.css')
        ]);
        break;
      case 'gurmukhi':
        await Promise.all([
          import('@fontsource/noto-sans-gurmukhi/400.css'),
          import('@fontsource/noto-sans-gurmukhi/700.css')
        ]);
        break;
      case 'malayalam':
        await Promise.all([
          import('@fontsource/noto-sans-malayalam/400.css'),
          import('@fontsource/noto-sans-malayalam/700.css')
        ]);
        break;
      case 'oriya':
        await Promise.all([
          import('@fontsource/noto-sans-oriya/400.css'),
          import('@fontsource/noto-sans-oriya/700.css')
        ]);
        break;
      case 'bengali':
        await Promise.all([
          import('@fontsource/noto-sans-bengali/400.css'),
          import('@fontsource/noto-sans-bengali/700.css')
        ]);
        break;
    }
  } catch {
    // Fallback to system font if dynamic CSS chunk fails
  }
}
