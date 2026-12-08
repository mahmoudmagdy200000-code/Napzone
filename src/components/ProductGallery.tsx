import { useRef, useState } from 'react';
import type { KeyboardEvent, TouchEvent } from 'react';
import { ChevronLeft, ChevronRight, ImageOff } from 'lucide-react';
import './ProductGallery.css';

interface ProductGalleryProps {
  images: string[];
  productName: string;
  colorLabel?: string;
  lang: 'ar' | 'en';
}

export default function ProductGallery({ images, productName, colorLabel, lang }: ProductGalleryProps) {
  const [imageIndex, setImageIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set());
  const touchStart = useRef<{ x: number; y: number; id: number } | null>(null);
  const isArabic = lang === 'ar';
  const count = images.length;
  const activeIndex = Math.min(imageIndex, Math.max(0, count - 1));
  const currentImage = images[activeIndex];
  const caption = [productName, colorLabel].filter(Boolean).join(' — ');
  const imageLabel = (index: number) => isArabic
    ? `${caption}، الصورة ${index + 1} من ${count}`
    : `${caption}, photo ${index + 1} of ${count}`;

  const showImage = (index: number) => {
    if (count > 0) setImageIndex((index + count) % count);
  };
  const markFailed = (src: string) => {
    setFailedImages(previous => new Set(previous).add(src));
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (count < 2 || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      const isNext = isArabic ? event.key === 'ArrowLeft' : event.key === 'ArrowRight';
      showImage(activeIndex + (isNext ? 1 : -1));
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      event.stopPropagation();
      showImage(event.key === 'Home' ? 0 : count - 1);
    }
  };
  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    touchStart.current = event.touches.length === 1
      ? { x: touch.clientX, y: touch.clientY, id: touch.identifier }
      : null;
  };
  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || count < 2) return;
    const touch = Array.from(event.changedTouches).find(item => item.identifier === start.id);
    if (!touch) return;
    const horizontal = touch.clientX - start.x;
    const vertical = touch.clientY - start.y;
    if (Math.abs(horizontal) < 48 || Math.abs(horizontal) < Math.abs(vertical) * 1.5) return;
    const isNext = isArabic ? horizontal > 0 : horizontal < 0;
    showImage(activeIndex + (isNext ? 1 : -1));
  };

  return (
    <section
      className="product-gallery"
      dir={isArabic ? 'rtl' : 'ltr'}
      aria-label={isArabic ? `صور ${caption}` : `${caption} photo gallery`}
      aria-roledescription={isArabic ? 'معرض صور' : 'image gallery'}
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      <div
        className="product-gallery-stage"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => { touchStart.current = null; }}
      >
        {currentImage && !failedImages.has(currentImage) ? (
          <img
            key={currentImage}
            className="product-gallery-image"
            src={currentImage}
            alt={imageLabel(activeIndex)}
            loading="eager"
            decoding="async"
            draggable={false}
            onError={() => markFailed(currentImage)}
          />
        ) : (
          <div className="product-gallery-fallback" role="img" aria-label={caption}>
            <ImageOff size={28} strokeWidth={1.2} aria-hidden="true" />
            <strong>{productName}</strong>
            {colorLabel && <span>{colorLabel}</span>}
            <span>{isArabic ? 'الصورة غير متاحة حاليًا' : 'Photo currently unavailable'}</span>
          </div>
        )}
        {count > 1 && <>
          <button
            type="button"
            className="product-gallery-arrow product-gallery-previous"
            aria-label={isArabic ? 'الصورة السابقة' : 'Previous photo'}
            onClick={() => showImage(activeIndex - 1)}
          >
            {isArabic ? <ChevronRight size={21} aria-hidden="true" /> : <ChevronLeft size={21} aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="product-gallery-arrow product-gallery-next"
            aria-label={isArabic ? 'الصورة التالية' : 'Next photo'}
            onClick={() => showImage(activeIndex + 1)}
          >
            {isArabic ? <ChevronLeft size={21} aria-hidden="true" /> : <ChevronRight size={21} aria-hidden="true" />}
          </button>
        </>}
        {count > 0 && (
          <span
            className="product-gallery-counter"
            dir="ltr"
            aria-live="polite"
            aria-atomic="true"
            aria-label={imageLabel(activeIndex)}
          >
            {activeIndex + 1} <span aria-hidden="true">/</span> {count}
          </span>
        )}
      </div>
      {count > 1 && (
        <div className="product-gallery-thumbnails" role="group" aria-label={isArabic ? 'اختيار صورة' : 'Choose a photo'}>
          {images.map((src, index) => (
            <button
              key={`${src}-${index}`}
              type="button"
              className="product-gallery-thumbnail"
              aria-label={isArabic ? `عرض ${imageLabel(index)}` : `Show ${imageLabel(index)}`}
              aria-pressed={index === activeIndex}
              onClick={() => showImage(index)}
            >
              {failedImages.has(src)
                ? <span className="product-gallery-thumbnail-fallback" aria-hidden="true">{index + 1}</span>
                : <img src={src} alt="" loading="lazy" decoding="async" draggable={false} onError={() => markFailed(src)} />}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
