import DOMPurify from 'dompurify';

const STRICT_HTML_CONFIG = {
  USE_PROFILES: { html: true },
  FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'textarea', 'select', 'base', 'meta', 'link'],
  FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur', 'style', 'srcdoc'],
  ALLOW_DATA_ATTR: false
};

const STRICT_SVG_CONFIG = {
  USE_PROFILES: { svg: true, svgFilters: true },
  FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed', 'animate', 'set'],
  FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'href', 'xlink:href'],
  ALLOW_DATA_ATTR: false
};

export function sanitizeHtml(dirty: string): string {
  return DOMPurify.sanitize(dirty, STRICT_HTML_CONFIG) as string;
}

export function sanitizeSvg(dirty: string): string {
  return DOMPurify.sanitize(dirty, STRICT_SVG_CONFIG) as string;
}

export function escapeText(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
