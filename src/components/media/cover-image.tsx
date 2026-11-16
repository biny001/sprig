"use client";

import Image, { type ImageProps } from "next/image";
import { useCallback, useState } from "react";

/**
 * next/image for covers and thumbnails that degrades quietly: if the photo fails to load (slow host, deleted
 * upload), it unmounts and the frame's muted background shows instead of the browser's broken-image icon.
 * The ref check also catches images that failed before hydration, when onError was not attached yet.
 */
export function CoverImage({ onError, alt, ...props }: ImageProps) {
  const [failed, setFailed] = useState(false);
  const ref = useCallback((img: HTMLImageElement | null) => {
    if (img && img.complete && img.naturalWidth === 0 && img.currentSrc) setFailed(true);
  }, []);

  if (failed) return null;
  return (
    <Image
      {...props}
      alt={alt}
      ref={ref}
      onError={(e) => {
        setFailed(true);
        onError?.(e);
      }}
    />
  );
}
