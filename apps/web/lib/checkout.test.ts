import { describe, expect, it } from "vitest";
import { checkoutSchema } from "./checkout";
import { hashCheckoutInput } from "./mock-checkout-store";

const validCheckout = {
  lines: [{ sku: "DEMO-KIT-001-NAT", quantity: 1 }],
  email: "test@example.com",
  firstName: "Test",
  lastName: "Person",
  address1: "123 Example St",
  address2: "",
  city: "Los Angeles",
  state: "ca",
  postalCode: "90001",
  country: "US",
  paymentProvider: "mock",
  demoAcknowledged: true,
};

describe("mock checkout validation", () => {
  it("accepts a fictitious US checkout and normalizes state", () => {
    const result = checkoutSchema.parse(validCheckout);
    expect(result.state).toBe("CA");
  });

  it("requires explicit mock acknowledgement", () => {
    const result = checkoutSchema.safeParse({ ...validCheckout, demoAcknowledged: false });
    expect(result.success).toBe(false);
  });

  it("rejects real-card fields and unsupported countries", () => {
    const cardField = checkoutSchema.safeParse({ ...validCheckout, cardNumber: "4111111111111111" });
    expect(cardField.success).toBe(false);
    const country = checkoutSchema.safeParse({ ...validCheckout, country: "CA" });
    expect(country.success).toBe(false);
  });
});

describe("checkout request fingerprint", () => {
  it("is stable for object key order and sensitive to nested line changes", () => {
    const parsed = checkoutSchema.parse(validCheckout);
    const reversed = Object.fromEntries(Object.entries(parsed).reverse()) as typeof parsed;
    const baseline = hashCheckoutInput(parsed);
    expect(baseline).toMatch(/^[a-f0-9]{64}$/);
    expect(hashCheckoutInput(reversed)).toBe(baseline);
    expect(hashCheckoutInput({ ...parsed, lines: [{ ...parsed.lines[0], quantity: 2 }] })).not.toBe(baseline);
    expect(hashCheckoutInput({ ...parsed, lines: [{ ...parsed.lines[0], sku: "DEMO-PET-001-NAT" }] })).not.toBe(baseline);
  });
});