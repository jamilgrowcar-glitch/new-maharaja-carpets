import Image from "next/image";

/**
 * Product photo that fills its (positioned) parent box.
 * Photos are resized by Next.js for each screen size and sent as AVIF/WebP,
 * so a phone downloads a small file instead of the full upload.
 * SVG drawings are sent as they are (they are already tiny).
 */
export function ProductPhoto({
  src,
  alt,
  sizes,
  preload = false,
  className = "",
}: {
  src: string;
  alt: string;
  /** How wide the image appears, e.g. "(min-width: 768px) 25vw, 50vw" */
  sizes: string;
  preload?: boolean;
  className?: string;
}) {
  const isVector = src.endsWith(".svg") || src.startsWith("/media/");
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      preload={preload}
      loading={preload ? "eager" : "lazy"}
      unoptimized={isVector}
      className={`object-cover ${className}`}
    />
  );
}
