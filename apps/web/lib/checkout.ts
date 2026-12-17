import { z } from "zod";
import { MAX_QUANTITY } from "@/lib/cart";

export const checkoutSchema = z
  .object({
    lines: z
      .array(
        z.object({
          sku: z.string().min(3).max(80),
          quantity: z.number().int().min(1).max(MAX_QUANTITY),
        }),
      )
      .min(1)
      .max(50),
    email: z.string().trim().email().max(254),
    firstName: z.string().trim().min(1).max(60),
    lastName: z.string().trim().min(1).max(60),
    address1: z.string().trim().min(3).max(120),
    address2: z.string().trim().max(120).optional().default(""),
    city: z.string().trim().min(2).max(80),
    state: z
      .string()
      .trim()
      .length(2)
      .transform((value) => value.toUpperCase()),
    postalCode: z.string().trim().regex(/^\d{5}(-\d{4})?$/, "Use a valid US ZIP code"),
    country: z.literal("US"),
    paymentProvider: z.literal("mock"),
    demoAcknowledged: z.literal(true),
    attribution: z
      .object({
        utmSource: z.string().max(120).optional(),
        utmMedium: z.string().max(120).optional(),
        campaign: z.string().max(120).optional(),
        referrer: z.string().max(500).optional(),
      })
      .optional(),
  })
  .strict();

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export type DobaSimulation = {
  mode: "mock";
  items: { item_number: string; quantity: number; ship_from: "US" }[];
  stages: string[];
};

export type MockCheckoutResult = {
  order_number: string;
  mode: "mock";
  amounts: { subtotal: string; shipping: null; tax: null; total: null; currency: string };
  payment_status: "not_charged";
  fulfillment_status: "not_submitted";
  persistence: "memory_only";
  doba_simulation?: DobaSimulation;
};
