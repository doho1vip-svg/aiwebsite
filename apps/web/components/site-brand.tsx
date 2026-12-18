import Link from "next/link";
import { siteName } from "@/lib/brand";

export function SiteBrand({ footer = false }: { footer?: boolean }) {
  return (
    <Link href="/" className={footer ? "brand brand-footer" : "brand"} aria-label={`${siteName} home`}>
      <span className="brand-mark" aria-hidden="true">p</span>
      <span className="brand-name">{siteName}</span>
    </Link>
  );
}
