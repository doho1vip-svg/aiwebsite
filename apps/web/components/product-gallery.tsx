"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ProductVisual } from "@/components/product-visual";

export function ProductGallery({ photos, productName, art, alt }: {
  photos: string[];
  productName: string;
  art: string;
  alt: string;
}) {
  const [selected, setSelected] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const thumbnail = useRef<HTMLButtonElement>(null);
  const photo = photos[selected];

  function move(by: number) {
    setSelected((current) => (current + by + photos.length) % photos.length);
  }

  useEffect(() => {
    const scroller = strip.current;
    const button = thumbnail.current;
    if (!scroller || !button) return;
    const { left, right } = scroller.getBoundingClientRect();
    const bounds = button.getBoundingClientRect();
    if (bounds.left < left) scroller.scrollLeft += bounds.left - left;
    if (bounds.right > right) scroller.scrollLeft += bounds.right - right;
  }, [selected]);

  return (
    <section
      className="pdp-gallery"
      aria-label="Product photos"
      onKeyDown={(event) => {
        if (photos.length < 2 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
        event.preventDefault();
        move(event.key === "ArrowLeft" ? -1 : 1);
      }}
    >
      <ProductVisual
        key={photo}
        art={art}
        alt={alt}
        photo={photo ? { src: photo, alt: selected === 0 ? productName : `${productName}, photo ${selected + 1}` } : undefined}
        detail
      />
      {photos.length > 1 && (
        <>
          <div className="pdp-gallery-controls">
            <button type="button" aria-label="Previous photo" onClick={() => move(-1)}>‹</button>
            <span aria-live="polite">Photo {selected + 1} of {photos.length}</span>
            <button type="button" aria-label="Next photo" onClick={() => move(1)}>›</button>
          </div>
          <div className="pdp-gallery-thumbnails" ref={strip}>
            {photos.map((url, index) => (
              <button
                key={url}
                ref={index === selected ? thumbnail : undefined}
                type="button"
                aria-label={`Show photo ${index + 1}`}
                aria-pressed={index === selected}
                onClick={() => setSelected(index)}
              >
                <Image src={url} alt="" width={72} height={58} loading="lazy" unoptimized />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
