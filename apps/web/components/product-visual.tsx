"use client";

import Image from "next/image";
import { useState } from "react";
import { ProductArt } from "@/components/product-art";

export function ProductVisual({ art, alt, photo, detail = false }: {
  art: string;
  alt: string;
  photo?: { src: string; alt: string };
  detail?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();

  if (photo && photo.src !== failedSrc) {
    return (
      <Image
        src={photo.src}
        alt={photo.alt}
        width={800}
        height={640}
        className="supplier-product-photo"
        loading={detail ? "eager" : "lazy"}
        unoptimized
        onError={() => setFailedSrc(photo.src)}
      />
    );
  }

  return (
    <>
      <ProductArt art={art} alt={alt} />
      {detail && <p className="pdp-gallery-note">
        {photo ? "Supplier photo is temporarily unavailable." : "Supplier photo pending review."}
      </p>}
    </>
  );
}
