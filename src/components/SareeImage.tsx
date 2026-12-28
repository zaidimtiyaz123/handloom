import React, { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';

/**
 * Sample a tiny offscreen canvas to detect completely blank/solid-black images.
 * Dark sarees (e.g. Obsidian Black) keep bright studio backdrops and zari highlights,
 * so checking low mean AND low standard deviation only catches truly blank/black frames.
 */
export function isImageElementSolidBlack(img: HTMLImageElement): boolean {
  try {
    if (!img.naturalWidth || !img.naturalHeight) return true;
    const size = 24;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    let sum = 0;
    let sumSq = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 10) continue; // ignore fully transparent pixels
      const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
      sum += lum;
      sumSq += lum * lum;
      count += 1;
    }
    if (count === 0) return true;
    const mean = sum / count;
    const variance = Math.max(0, sumSq / count - mean * mean);
    const std = Math.sqrt(variance);
    return mean < 8 && std < 5;
  } catch {
    // If canvas is tainted by cross-origin headers, don't falsely reject a valid loaded image.
    return false;
  }
}

export function isCrossOriginHttpUrl(url: string): boolean {
  if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
  if (typeof window === 'undefined') return false;
  try {
    return new URL(url).origin !== window.location.origin;
  } catch {
    return false;
  }
}

export function checkImageUrlValidAndNotBlack(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (!url || typeof url !== 'string' || !url.trim()) {
      resolve(false);
      return;
    }
    const img = new Image();
    if (isCrossOriginHttpUrl(url)) {
      img.crossOrigin = 'anonymous';
    }
    const timer = setTimeout(() => resolve(false), 12000);
    img.onload = () => {
      clearTimeout(timer);
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        resolve(false);
        return;
      }
      resolve(!isImageElementSolidBlack(img));
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };
    img.src = url;
  });
}

interface SareeImageProps {
  src?: string | null;
  alt: string;
  designName?: string;
  colorHex?: string;
  className?: string;
  style?: React.CSSProperties;
  loading?: 'eager' | 'lazy';
  compact?: boolean;
  referrerPolicy?: React.HTMLAttributeReferrerPolicy;
  onBroken?: () => void;
}

export const SareeImage: React.FC<SareeImageProps> = ({
  src,
  alt,
  designName,
  colorHex,
  className = 'w-full h-full object-cover',
  style,
  loading = 'eager',
  compact = false,
  referrerPolicy,
  onBroken,
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(src ? 'loading' : 'error');

  useEffect(() => {
    if (!src || !src.trim()) {
      setStatus('error');
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.getAttribute('src') === src) {
      if (el.naturalWidth <= 0 || el.naturalHeight <= 0 || isImageElementSolidBlack(el)) {
        setStatus('error');
        if (onBroken) onBroken();
      } else {
        setStatus('loaded');
      }
      return;
    }
    setStatus('loading');
  }, [src, onBroken]);

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.naturalWidth <= 0 || img.naturalHeight <= 0 || isImageElementSolidBlack(img)) {
      setStatus('error');
      if (onBroken) onBroken();
      return;
    }
    setStatus('loaded');
  };

  const handleError = () => {
    setStatus('error');
    if (onBroken) onBroken();
  };

  const label = designName || alt || 'Handloom Saree Design';

  if (status === 'error' || !src) {
    if (compact) {
      return (
        <div
          className={`flex items-center justify-center bg-[#EFE6D8] text-[#7A6656] border border-[#E4D3B0] ${className}`}
          style={style}
          title={`${label} — preview unavailable`}
        >
          <ImageOff className="w-4 h-4 text-[#C9A24B]" />
        </div>
      );
    }

    return (
      <div
        className={`flex flex-col items-center justify-center text-center p-4 bg-gradient-to-b from-[#FAF5EE] to-[#EFE6D8] dark:from-[#2A1A1C] dark:to-[#1F1416] text-[#4A1020] dark:text-[#F5EBDD] ${className}`}
        style={style}
        role="img"
        aria-label={`${label} — image unavailable`}
      >
        <div className="w-11 h-11 rounded-2xl bg-[#4A1020]/10 dark:bg-[#C9A24B]/15 border border-[#C9A24B]/40 flex items-center justify-center mb-2.5">
          <ImageOff className="w-5 h-5 text-[#C9A24B]" />
        </div>
        <p className="font-serif text-xs sm:text-sm font-bold leading-snug line-clamp-2 max-w-[200px]">
          {label}
        </p>
        <div className="flex items-center space-x-1.5 mt-1.5">
          {colorHex && (
            <span
              className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
              style={{ backgroundColor: colorHex }}
            />
          )}
          <span className="text-[11px] text-[#7A6656] dark:text-[#CBB6A5]">
            Preview unavailable
          </span>
        </div>
      </div>
    );
  }

  const isPositioned = /\b(absolute|fixed|sticky)\b/.test(className);

  return (
    <div className={`${isPositioned ? '' : 'relative '}overflow-hidden ${className}`} style={style}>
      {status === 'loading' && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#EFE6D8] dark:bg-[#2A1A1C] animate-pulse flex items-center justify-center"
        >
          {!compact && (
            <span className="text-[11px] font-medium text-[#7A6656] dark:text-[#CBB6A5] px-2 text-center truncate max-w-[85%]">
              Loading {label}...
            </span>
          )}
        </div>
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={loading}
        referrerPolicy={referrerPolicy}
        onLoad={handleLoad}
        onError={handleError}
        className={`w-full h-full ${className.includes('object-contain') ? 'object-contain' : 'object-cover'} transition-opacity duration-200 ${
          status === 'loaded' ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
