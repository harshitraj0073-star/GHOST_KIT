export interface AiFileSuggestion {
  slug: string;
  label: string;
  reason: string;
  recommended?: boolean;
}

export interface AiFileAnalysis {
  summary: string;
  aiTip: string;
  isMulti: boolean;
  suggestions: AiFileSuggestion[];
}

let pendingMultiFiles: { files: File[]; targetSlug?: string } | null = null;

export function setPendingMultiFiles(files: File[], targetSlug?: string): void {
  pendingMultiFiles = { files: [...files], targetSlug };
}

export function consumePendingMultiFiles(slug: string): File[] | null {
  if (!pendingMultiFiles) return null;
  if (pendingMultiFiles.targetSlug && pendingMultiFiles.targetSlug !== slug) {
    return null;
  }
  const files = pendingMultiFiles.files;
  pendingMultiFiles = null;
  return files;
}

const AI_INTENT_RULES: Array<{ patterns: string[]; slugs: string[]; expanded: string }> = [
  {
    patterns: ['img to pdf', 'image to pdf', 'pic to pdf', 'photo to pdf', 'photos to pdf', 'make pdf', 'create pdf', 'jpg to pdf', 'png to pdf'],
    slugs: ['images-to-pdf', 'text-to-pdf', 'docx-to-pdf', 'markdown-to-pdf'],
    expanded: 'images to pdf converter'
  },
  {
    patterns: ['shrink pdf', 'smaller pdf', 'compress pdf', 'reduce pdf', 'whatsapp pdf'],
    slugs: ['pdf-compress', 'pdf-flatten'],
    expanded: 'pdf compress'
  },
  {
    patterns: ['join pdf', 'combine pdf', 'merge pdf', 'add pdf'],
    slugs: ['pdf-merge', 'pdf-organize'],
    expanded: 'pdf merge'
  },
  {
    patterns: ['cut pdf', 'split pdf', 'extract page', 'separate pdf'],
    slugs: ['pdf-split', 'pdf-organize'],
    expanded: 'pdf split'
  },
  {
    patterns: ['sign pdf', 'signature', 'autograph'],
    slugs: ['pdf-sign', 'signature-extractor'],
    expanded: 'pdf sign'
  },
  {
    patterns: ['lock pdf', 'password pdf', 'protect pdf', 'unlock pdf'],
    slugs: ['pdf-protect', 'pdf-unlock', 'pdf-change-password'],
    expanded: 'pdf password protect'
  },
  {
    patterns: ['shrink photo', 'shrink pic', 'shrink img', 'smaller photo', 'smaller image', 'compress photo', 'whatsapp photo'],
    slugs: ['image-compress', 'batch-compress', 'image-resize'],
    expanded: 'image compress resize'
  },
  {
    patterns: ['crop photo', 'resize photo', 'cut photo', 'pic', 'photo', 'img'],
    slugs: ['image-crop', 'image-resize', 'image-compress', 'images-to-pdf'],
    expanded: 'image'
  },
  {
    patterns: ['make qr', 'qr code', 'scan qr', 'wifi qr'],
    slugs: ['qr-generator', 'qr-scanner', 'wifi-qr'],
    expanded: 'qr generator scanner'
  },
  {
    patterns: ['zip', 'unzip', 'archive', 'bundle', 'pack files'],
    slugs: ['zip-create', 'zip-extract', 'zip-browser'],
    expanded: 'zip'
  },
  {
    patterns: ['lock file', 'encrypt', 'secret', 'password', 'hide phone', 'hide info'],
    slugs: ['file-encrypt', 'password-generator', 'pii-redactor'],
    expanded: 'encrypt password redact'
  },
  {
    patterns: ['cut audio', 'trim audio', 'cut video', 'compress video', 'gif'],
    slugs: ['audio-trim', 'video-compress', 'video-to-gif'],
    expanded: 'audio video trim compress'
  },
  {
    patterns: ['bill', 'invoice', 'receipt', 'emi', 'loan', 'sip'],
    slugs: ['invoice-generator', 'receipt-generator', 'emi-calculator'],
    expanded: 'invoice emi calculator'
  }
];

export function expandAiQuery(rawQuery: string): {
  boostedSlugs: string[];
  expandedQuery: string;
  matchedIntent: boolean;
} {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return { boostedSlugs: [], expandedQuery: '', matchedIntent: false };

  const boosted = new Set<string>();
  const extraTokens: string[] = [];

  for (const rule of AI_INTENT_RULES) {
    if (rule.patterns.some((p) => q.includes(p) || p.includes(q) && q.length >= 3)) {
      for (const s of rule.slugs) boosted.add(s);
      extraTokens.push(rule.expanded);
    }
  }

  // Simple word synonyms
  const normalized = q
    .replace(/\bimgs?\b/g, 'images')
    .replace(/\bpics?\b/g, 'images')
    .replace(/\bphotos?\b/g, 'images')
    .replace(/\bshrink\b/g, 'compress')
    .replace(/\bsmaller\b/g, 'compress')
    .replace(/\bjoin\b/g, 'merge')
    .replace(/\bcombine\b/g, 'merge')
    .replace(/\bcut\b/g, 'split trim')
    .replace(/\block\b/g, 'protect encrypt');

  return {
    boostedSlugs: [...boosted],
    expandedQuery: extraTokens.length > 0 ? `${normalized} ${extraTokens[0]}` : normalized,
    matchedIntent: boosted.size > 0 || normalized !== q
  };
}

function classifyFile(file: File): 'image' | 'pdf' | 'audio' | 'video' | 'zip' | 'text' | 'other' {
  const type = (file.type || '').toLowerCase();
  const name = file.name.toLowerCase();
  if (type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif|svg|ico)$/.test(name)) return 'image';
  if (type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac)$/.test(name)) return 'audio';
  if (type.startsWith('video/') || /\.(mp4|webm|mov|mkv)$/.test(name)) return 'video';
  if (type.includes('zip') || name.endsWith('.zip')) return 'zip';
  if (type.startsWith('text/') || /\.(txt|md|json|csv|xml|yaml|yml|html|css|js|ts)$/.test(name)) return 'text';
  return 'other';
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function analyzeSelectedFiles(files: File[]): AiFileAnalysis {
  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
  const sizeLabel = formatSize(totalBytes);
  const counts = { image: 0, pdf: 0, audio: 0, video: 0, zip: 0, text: 0, other: 0 };
  for (const f of files) counts[classifyFile(f)]++;

  if (files.length > 1) {
    // Multi-file smart suggestions
    if (counts.image === files.length) {
      return {
        summary: `${files.length} Photos selected · ${sizeLabel}`,
        aiTip:
          totalBytes > 4 * 1024 * 1024
            ? '✦ AI Tip: Large photos detected — Photos to PDF will auto-optimize page fit & size.'
            : '✦ AI Tip: Ready to combine all photos into one clean PDF or ZIP.',
        isMulti: true,
        suggestions: [
          { slug: 'images-to-pdf', label: 'Photos to PDF', reason: `Combine all ${files.length} photos into 1 PDF (AI Auto-Fit)`, recommended: true },
          { slug: 'batch-compress', label: 'Shrink All Photos', reason: 'Make all photos smaller for easy sharing' },
          { slug: 'zip-create', label: 'Make ZIP File', reason: `Pack all ${files.length} photos into one ZIP` }
        ]
      };
    }

    if (counts.pdf === files.length) {
      return {
        summary: `${files.length} PDFs selected · ${sizeLabel}`,
        aiTip: '✦ AI Tip: Join all PDFs into a single document in seconds, 100% offline.',
        isMulti: true,
        suggestions: [
          { slug: 'pdf-merge', label: 'Join PDFs (Merge)', reason: `Combine all ${files.length} PDFs into 1 file`, recommended: true },
          { slug: 'zip-create', label: 'Make ZIP File', reason: `Pack all ${files.length} PDFs into one ZIP` }
        ]
      };
    }

    const suggestions: AiFileSuggestion[] = [
      { slug: 'zip-create', label: 'Make ZIP File', reason: `Pack all ${files.length} files into one ZIP`, recommended: true }
    ];
    if (counts.image > 0) {
      suggestions.push({ slug: 'images-to-pdf', label: 'Photos to PDF', reason: `Turn the ${counts.image} photo(s) into a PDF` });
    }
    if (counts.pdf > 0) {
      suggestions.push({ slug: 'pdf-merge', label: 'Join PDFs', reason: `Combine the ${counts.pdf} PDF(s)` });
    }

    return {
      summary: `${files.length} Mixed Files · ${sizeLabel}`,
      aiTip: '✦ AI Tip: Mixed file types detected — pack them into a ZIP or process by type.',
      isMulti: true,
      suggestions
    };
  }

  // Single-file smart suggestions
  const file = files[0];
  const kind = classifyFile(file);

  if (kind === 'image') {
    return {
      summary: `1 Photo · ${sizeLabel}`,
      aiTip:
        totalBytes > 2 * 1024 * 1024
          ? '✦ AI Tip: Large photo — Shrink Photo can cut size up to 80% for WhatsApp.'
          : '✦ AI Tip: Turn into a PDF, crop, shrink, or remove GPS location.',
      isMulti: false,
      suggestions: [
        { slug: 'images-to-pdf', label: 'Photo to PDF', reason: 'Convert this photo into a clean PDF (AI Auto-Fit)', recommended: true },
        { slug: 'image-compress', label: 'Shrink Photo', reason: 'Reduce file size without losing clarity', recommended: totalBytes > 2 * 1024 * 1024 },
        { slug: 'image-crop', label: 'Crop Photo', reason: 'Trim edges or change aspect ratio' },
        { slug: 'image-resize', label: 'Resize Photo', reason: 'Change width & height' },
        { slug: 'exif-remover', label: 'Remove Location (EXIF)', reason: 'Strip GPS & camera details before sharing' }
      ]
    };
  }

  if (kind === 'pdf') {
    return {
      summary: `1 PDF · ${sizeLabel}`,
      aiTip:
        totalBytes > 3 * 1024 * 1024
          ? '✦ AI Tip: Large PDF detected — Shrink PDF is recommended first.'
          : '✦ AI Tip: Shrink, sign, split pages, or lock this PDF with a password.',
      isMulti: false,
      suggestions: [
        { slug: 'pdf-compress', label: 'Shrink PDF', reason: 'Make this PDF smaller for sharing', recommended: true },
        { slug: 'pdf-sign', label: 'Sign PDF', reason: 'Add your signature with your finger' },
        { slug: 'pdf-split', label: 'Split Pages', reason: 'Extract or separate specific pages' },
        { slug: 'pdf-protect', label: 'Lock PDF', reason: 'Add password protection' },
        { slug: 'pdf-to-images', label: 'PDF to Photos', reason: 'Save pages as JPG/PNG images' }
      ]
    };
  }

  if (kind === 'audio') {
    return {
      summary: `1 Audio File · ${sizeLabel}`,
      aiTip: '✦ AI Tip: Trim, change speed/pitch, or normalize volume right on your phone.',
      isMulti: false,
      suggestions: [
        { slug: 'audio-trim', label: 'Trim Audio', reason: 'Cut start or end of your audio', recommended: true },
        { slug: 'audio-speed', label: 'Change Speed', reason: 'Speed up or slow down audio' },
        { slug: 'zip-create', label: 'Make ZIP File', reason: 'Pack into a ZIP archive' }
      ]
    };
  }

  return {
    summary: `${file.name} · ${sizeLabel}`,
    aiTip: '✦ AI Tip: Choose a quick tool below or pack into a ZIP file.',
    isMulti: false,
    suggestions: [
      { slug: 'zip-create', label: 'Make ZIP File', reason: 'Compress into a ZIP file', recommended: true },
      { slug: 'file-encrypt', label: 'Lock File (AES-256)', reason: 'Encrypt with a password locally' }
    ]
  };
}
