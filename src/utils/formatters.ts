export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateID(dateStr?: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function sanitizeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function buildWhatsAppUrl(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, '');
  let normalized = digits;
  if (normalized.startsWith('0')) {
    normalized = `62${normalized.slice(1)}`;
  } else if (normalized.startsWith('8')) {
    normalized = `62${normalized}`;
  }
  const base = `https://wa.me/${normalized}`;
  if (!text) return base;
  return `${base}?text=${encodeURIComponent(text)}`;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Format gambar tidak valid atau gagal dibaca.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Compresses an uploaded image in-browser via HTML5 Canvas
 * (max width 800px, JPEG quality 0.6) into a lightweight Base64 Data URL (~100KB-200KB)
 * so it can be stored directly inside a Firestore document on Spark Plan.
 */
export async function compressImageToBase64(
  file: File,
  maxWidth = 800,
  quality = 0.6
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File yang dipilih harus berupa gambar (JPG, PNG, WEBP).');
  }

  const img = await loadImageElement(file);

  const renderDataUrl = (targetMaxWidth: number, jpegQuality: number): string => {
    const scale = Math.min(1, targetMaxWidth / Math.max(img.width, 1));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung kompresi kanvas HTML5.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);
    return canvas.toDataURL('image/jpeg', jpegQuality);
  };

  let dataUrl = renderDataUrl(maxWidth, quality);

  // Guard strictly against Firestore's 1MB document limit for extra-tall images
  if (dataUrl.length > 420_000) {
    dataUrl = renderDataUrl(640, 0.5);
  }
  if (dataUrl.length > 420_000) {
    dataUrl = renderDataUrl(520, 0.45);
  }

  return dataUrl;
}
