import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { SsecurepayTestStatus } from "@/components/ssecurepay-test-checkout";
import { ssecurepayTestConfig } from "@/lib/ssecurepay-test";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "SsecurePay test payment", robots: { index: false, follow: false } };

export default async function TestPaymentPage({ searchParams }: { searchParams: Promise<{ cancelled?: string }> }) {
  if (!ssecurepayTestConfig((await headers()).get("host"))) notFound();
  const { cancelled } = await searchParams;
  return (
    <main className="container checkout-page">
      <h1>SsecurePay test payment</h1>
      <SsecurepayTestStatus cancelled={cancelled === "1"} />
      <Link href="/search" className="text-link">Back to products</Link>
    </main>
  );
}
