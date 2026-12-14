import { BarcodeFormat, BrowserMultiFormatReader } from '@zxing/browser';

const ZXING_HINT_POSSIBLE_FORMATS = 2;
const ZXING_HINT_TRY_HARDER = 3;

export type CameraCapabilityMode = 'live' | 'capture-only';

export interface CameraCapabilityInfo {
  mode: CameraCapabilityMode;
  reason: 'supported' | 'insecure-lan-http' | 'no-media-devices';
  headline: string;
  description: string;
}

export function normalizeScannedBarcode(raw: string): string {
  return String(raw || '')
    .replace(/[\u200B-\u200D\uFEFF\r\n\t]/g, '')
    .trim();
}

export function detectCameraCapability(env?: {
  isSecureContext?: boolean;
  hasMediaDevices?: boolean;
  hasGetUserMedia?: boolean;
  protocol?: string;
  hostname?: string;
}): CameraCapabilityInfo {
  const isBrowser = typeof window !== 'undefined' && typeof navigator !== 'undefined';
  const isSecureContext =
    env?.isSecureContext ?? (isBrowser ? Boolean(window.isSecureContext) : false);
  const hasMediaDevices =
    env?.hasMediaDevices ?? (isBrowser ? Boolean(navigator.mediaDevices) : false);
  const hasGetUserMedia =
    env?.hasGetUserMedia ??
    (isBrowser ? typeof navigator.mediaDevices?.getUserMedia === 'function' : false);
  const protocol = env?.protocol ?? (isBrowser ? window.location.protocol : 'http:');
  const hostname = env?.hostname ?? (isBrowser ? window.location.hostname : '');

  if (hasMediaDevices && hasGetUserMedia) {
    return {
      mode: 'live',
      reason: 'supported',
      headline: 'Canlı kamera ve fotoğraf ile barkod okuma hazır',
      description: 'Kamerayı barkoda tutun veya aşağıdan fotoğraf çekerek okutun.',
    };
  }

  const isLocalhost =
    hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';

  if (!isSecureContext && protocol === 'http:' && !isLocalhost) {
    return {
      mode: 'capture-only',
      reason: 'insecure-lan-http',
      headline: 'Telefon Kamerası ile Barkod Çek & Oku (Wi-Fi Modu)',
      description:
        'Dükkan içi http:// adresi üzerinden canlı video önizlemesini tarayıcı güvenlik kuralı kısıtlar. Aşağıdaki butona basarak telefon kamerasını doğrudan açıp barkod fotoğrafı çekebilirsiniz.',
    };
  }

  return {
    mode: 'capture-only',
    reason: 'no-media-devices',
    headline: 'Fotoğraf Çekerek Barkod Okut',
    description:
      'Bu tarayıcıda canlı kamera akışı kapalı. Aşağıdaki butonla cihaz kamerasından fotoğraf çekip barkodu otomatik okutabilirsiniz.',
  };
}

export function mapCameraErrorToTurkish(
  errNameOrMessage: string,
  isSecureContext = true
): string {
  const normalized = String(errNameOrMessage || '').toLowerCase();

  if (
    normalized.includes('notallowed') ||
    normalized.includes('permission') ||
    normalized.includes('denied')
  ) {
    return 'Kamera izni verilmedi. Tarayıcı adres çubuğundaki kilit/kamera simgesinden kamera izni verin veya aşağıdaki "Kamera ile Çek & Oku" butonunu kullanın.';
  }

  if (normalized.includes('notfound') || normalized.includes('devicesnotfound')) {
    return 'Bu cihazda kullanılabilir arka/ön kamera bulunamadı. Fotoğraf seçerek veya manuel yazarak devam edebilirsiniz.';
  }

  if (
    normalized.includes('notreadable') ||
    normalized.includes('trackstart') ||
    normalized.includes('in use')
  ) {
    return 'Kamera şu anda başka bir uygulama tarafından kullanılıyor. Diğer uygulamayı kapatıp tekrar deneyin veya fotoğraf çekin.';
  }

  if (normalized.includes('security') || !isSecureContext) {
    return 'Tarayıcı güvenlik kuralı nedeniyle canlı kamera yalnızca HTTPS veya localhost adresinde açılır. "Telefon Kamerası ile Çek & Oku" butonunu kullanabilirsiniz.';
  }

  return 'Canlı kamera başlatılamadı. Aşağıdaki "Telefon Kamerası ile Çek & Oku" butonunu veya manuel barkod girişini kullanabilirsiniz.';
}

function createBarcodeReader(): BrowserMultiFormatReader {
  const hints = new Map<number, unknown>();
  hints.set(ZXING_HINT_TRY_HARDER, true);
  hints.set(ZXING_HINT_POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
    BarcodeFormat.CODE_93,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.ITF,
    BarcodeFormat.QR_CODE,
    BarcodeFormat.DATA_MATRIX,
  ]);
  return new BrowserMultiFormatReader(hints);
}

export async function requestBackCameraStream(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    const err = new Error('NO_GET_USER_MEDIA');
    err.name = 'SecurityError';
    throw err;
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });
  } catch (err) {
    const name = (err as { name?: string })?.name || '';
    if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError' || name === 'NotFoundError') {
      return await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
    }
    throw err;
  }
}

export function startLiveBarcodeScan(
  stream: MediaStream,
  video: HTMLVideoElement,
  onDetected: (code: string) => void
): () => void {
  let stopped = false;
  let controls: { stop: () => void } | null = null;
  let timer: number | null = null;

  video.srcObject = stream;
  void video.play().catch(() => {
    // autoplay fallback handled by muted + playsInline
  });

  const emitCode = (raw: string) => {
    if (stopped) return;
    const clean = normalizeScannedBarcode(raw);
    if (!clean) return;
    stopped = true;
    cleanup();
    onDetected(clean);
  };

  const cleanup = () => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
    try {
      controls?.stop();
    } catch {
      // ignore
    }
    controls = null;
  };

  try {
    const reader = createBarcodeReader();
    void reader
      .decodeFromStream(stream, video, (result) => {
        if (stopped || !result) return;
        emitCode(result.getText());
      })
      .then((ctrl) => {
        if (stopped) {
          ctrl.stop();
          return;
        }
        controls = ctrl;
      })
      .catch(() => {
        // native BarcodeDetector fallback below may still succeed
      });
  } catch {
    // ignore ZXing init error and rely on native fallback if available
  }

  const BarcodeDetectorCtor = (window as unknown as {
    BarcodeDetector?: new (opts: { formats: string[] }) => {
      detect: (src: HTMLVideoElement | HTMLCanvasElement) => Promise<Array<{ rawValue: string }>>;
    };
  }).BarcodeDetector;

  if (BarcodeDetectorCtor) {
    const detector = new BarcodeDetectorCtor({
      formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'qr_code'],
    });
    const tick = async () => {
      if (stopped) return;
      try {
        if (video.readyState >= 2) {
          const codes = await detector.detect(video);
          if (codes.length > 0 && codes[0].rawValue) {
            emitCode(codes[0].rawValue);
            return;
          }
        }
      } catch {
        // ignore single frame error
      }
      if (!stopped) {
        timer = window.setTimeout(() => void tick(), 350);
      }
    };
    timer = window.setTimeout(() => void tick(), 400);
  }

  return () => {
    stopped = true;
    cleanup();
  };
}

function loadFileToImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Görsel dosyası yüklenemedi.'));
    };
    img.src = url;
  });
}

function drawCanvasForDecode(
  img: HTMLImageElement,
  maxDim: number,
  rotateDeg: 0 | 90
): HTMLCanvasElement {
  const naturalW = img.naturalWidth || img.width || 800;
  const naturalH = img.naturalHeight || img.height || 600;
  const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
  const w = Math.max(1, Math.round(naturalW * scale));
  const h = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = rotateDeg === 90 ? h : w;
  canvas.height = rotateDeg === 90 ? w : h;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (rotateDeg === 90) {
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
  } else {
    ctx.drawImage(img, 0, 0, w, h);
  }
  return canvas;
}

export async function decodeBarcodeFromFile(file: File): Promise<string | null> {
  const img = await loadFileToImage(file);
  const reader = createBarcodeReader();

  const BarcodeDetectorCtor = (window as unknown as {
    BarcodeDetector?: new (opts: { formats: string[] }) => {
      detect: (src: HTMLCanvasElement) => Promise<Array<{ rawValue: string }>>;
    };
  }).BarcodeDetector;
  const detector = BarcodeDetectorCtor
    ? new BarcodeDetectorCtor({
        formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'qr_code'],
      })
    : null;

  const attempts: Array<{ maxDim: number; rotate: 0 | 90 }> = [
    { maxDim: 1600, rotate: 0 },
    { maxDim: 1600, rotate: 90 },
    { maxDim: 900, rotate: 0 },
    { maxDim: 900, rotate: 90 },
  ];

  for (const attempt of attempts) {
    const canvas = drawCanvasForDecode(img, attempt.maxDim, attempt.rotate);
    try {
      const result = reader.decodeFromCanvas(canvas);
      const clean = normalizeScannedBarcode(result.getText());
      if (clean) return clean;
    } catch {
      // try native detector or next orientation
    }

    if (detector) {
      try {
        const codes = await detector.detect(canvas);
        if (codes.length > 0 && codes[0].rawValue) {
          const clean = normalizeScannedBarcode(codes[0].rawValue);
          if (clean) return clean;
        }
      } catch {
        // continue
      }
    }
  }

  return null;
}

export async function resizeImageFileToDataUrl(file: File, maxDimension = 1280): Promise<string> {
  const img = await loadFileToImage(file);
  const naturalW = img.naturalWidth || img.width || 1024;
  const naturalH = img.naturalHeight || img.height || 768;
  const scale = Math.min(1, maxDimension / Math.max(naturalW, naturalH));
  const w = Math.max(320, Math.round(naturalW * scale));
  const h = Math.max(240, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Fotoğraf işlenemedi.');
  }
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.82);
}
