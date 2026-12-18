import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CartProvider } from "@/components/cart-provider";
import { CartDrawer } from "@/components/cart-drawer";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { JsonLd, organizationSchema, websiteSchema } from "@/lib/json-ld";
import { absoluteUrl, robotsMetadata, siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.name} — Everyday goods, clearly described`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  robots: robotsMetadata(),
  alternates: { canonical: absoluteUrl("/") },
  openGraph: {
    type: "website",
    locale: siteConfig.locale,
    siteName: siteConfig.name,
    title: `${siteConfig.name} — Everyday goods, clearly described`,
    description: siteConfig.description,
    url: absoluteUrl("/"),
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#173f35",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const impactVerification = { name: "impact-site-verification", value: "5e316e2f-04cb-4042-8db5-16789187c418" };
  return (
    <html lang="en">
      <head>
        <meta {...impactVerification} />
      </head>
      <body>
        <a className="skip-link" href="#main-content">Skip to main content</a>
        <div className="preview-bar">
          <div className="container preview-bar-inner">
            <p><strong>Development preview</strong> · Test prices · Mock checkout only</p>
            <a href="/about">What this means</a>
          </div>
        </div>
        <CartProvider>
          <SiteHeader />
          <main id="main-content">{children}</main>
          <SiteFooter />
          <CartDrawer />
        </CartProvider>
        <JsonLd data={[organizationSchema(), websiteSchema()]} />
      </body>
    </html>
  );
}
