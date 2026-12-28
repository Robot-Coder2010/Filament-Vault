import { useRef, useState } from 'react';
import { Camera, Crosshair, ImagePlus, X } from 'lucide-react';

interface ColorFromPhotoPickerProps {
  currentHex: string;
  onPickColor: (hex: string) => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vault-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vault-surface)]';

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function sampleRegionAverage(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radius: number,
  width: number,
  height: number,
): string {
  const x0 = Math.max(0, Math.floor(centerX - radius));
  const y0 = Math.max(0, Math.floor(centerY - radius));
  const w = Math.max(1, Math.min(width - x0, Math.floor(radius * 2)));
  const h = Math.max(1, Math.min(height - y0, Math.floor(radius * 2)));
  const data = ctx.getImageData(x0, y0, w, h).data;

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 128) continue;
    rSum += data[i];
    gSum += data[i + 1];
    bSum += data[i + 2];
    count += 1;
  }

  if (count === 0) return '#627485';
  return rgbToHex(rSum / count, gSum / count, bSum / count);
}

export function ColorFromPhotoPicker({
  currentHex,
  onPickColor,
}: ColorFromPhotoPickerProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [photoSrc, setPhotoSrc] = useState<string | null>(null);
  const [reticle, setReticle] = useState<{ xPct: number; yPct: number } | null>(null);
  const [error, setError] = useState('');

  const handleFileSelected = (file: File | undefined) => {
    if (!file) return;
    setError('');

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) {
        setError('Could not read image.');
        return;
      }

      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const maxDim = 360;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);

        const autoHex = sampleRegionAverage(
          ctx,
          w / 2,
          h / 2,
          Math.max(4, Math.min(w, h) * 0.08),
          w,
          h,
        );
        setPhotoSrc(dataUrl);
        setReticle({ xPct: 50, yPct: 50 });
        onPickColor(autoHex);
      };
      img.onerror = () => {
        setError('Unsupported image format. Use JPEG or PNG.');
      };
      img.src = dataUrl;
    };
    reader.onerror = () => {
      setError('Failed to open image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleCanvasTap = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const sampledHex = sampleRegionAverage(
      ctx,
      relX * canvas.width,
      relY * canvas.height,
      4,
      canvas.width,
      canvas.height,
    );
    setReticle({ xPct: relX * 100, yPct: relY * 100 });
    onPickColor(sampledHex);
  };

  const clearPhoto = () => {
    setPhotoSrc(null);
    setReticle(null);
    setError('');
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  return (
    <div className="mt-3 border-t border-b border-[var(--vault-border)] py-3">
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFileSelected(e.target.files?.[0])}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFileSelected(e.target.files?.[0])}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--vault-ink)]">
            Sample color from photo
          </p>
          <p className="text-[11px] text-[var(--vault-secondary)]">
            {photoSrc ? 'Tap the photo to adjust the sampled color.' : 'Use camera or gallery image.'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-3 text-xs font-medium text-[var(--vault-ink)] transition-colors hover:bg-[var(--vault-subtle)] ${FOCUS_RING}`}
          >
            <Camera className="h-3.5 w-3.5 text-[var(--vault-accent)]" />
            <span>{photoSrc ? 'Retake' : 'Take photo'}</span>
          </button>

          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            title="Upload from gallery"
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-2.5 text-xs font-medium text-[var(--vault-ink)] transition-colors hover:bg-[var(--vault-subtle)] ${FOCUS_RING}`}
          >
            <ImagePlus className="h-3.5 w-3.5 text-[var(--vault-secondary)]" />
            <span className="hidden sm:inline">Upload</span>
          </button>

          {photoSrc && (
            <button
              type="button"
              onClick={clearPhoto}
              aria-label="Remove photo"
              className={`flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--vault-border-strong)] text-[var(--vault-secondary)] hover:text-[var(--vault-danger)] ${FOCUS_RING}`}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className={photoSrc ? 'relative mt-3 overflow-hidden rounded-lg border border-[var(--vault-border)] bg-[var(--vault-band-alt)]' : 'hidden'}>
        <canvas
          ref={canvasRef}
          onClick={handleCanvasTap}
          className="block max-h-52 w-full cursor-crosshair object-contain"
          aria-label="Tap to sample filament color from photo"
        />
        {reticle && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${reticle.xPct}%`, top: `${reticle.yPct}%` }}
          >
            <div
              className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white shadow"
              style={{ backgroundColor: currentHex }}
            >
              <Crosshair className="h-3 w-3 text-white" />
            </div>
          </div>
        )}
        <div className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-1.5 rounded-md bg-[var(--vault-band-alt)]/90 px-2 py-1 font-mono text-[11px] text-[var(--vault-band-alt-ink)]">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm border border-white/40"
            style={{ backgroundColor: currentHex }}
          />
          <span>{currentHex}</span>
        </div>
      </div>

      {error && (
        <p className="mt-2 text-xs font-medium text-[var(--vault-danger)]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
