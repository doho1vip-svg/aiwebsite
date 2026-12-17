import { NextResponse } from "next/server";
import { dataset } from "@/lib/catalog";

export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "northline-web",
    mode: "development-demo",
    dataset: dataset.id,
    checks: {
      catalog: "loaded",
      database: "not_configured",
      payments: "mock_only",
    },
  });
}
