"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { CartLineInput } from "@/lib/cart";

const STORAGE_KEY = "northline.demo.cart.v1";
const MAX_QTY = 10;

type CartContextValue = {
  lines: CartLineInput[];
  count: number;
  hydrated: boolean;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (sku: string, quantity?: number) => void;
  updateQuantity: (sku: string, quantity: number) => void;
  removeItem: (sku: string) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLineInput[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as CartLineInput[];
        if (Array.isArray(parsed)) {
          setLines(
            parsed
              .filter((line) => typeof line.sku === "string" && Number.isInteger(line.quantity))
              .map((line) => ({ sku: line.sku, quantity: Math.min(MAX_QTY, Math.max(1, line.quantity)) })),
          );
        }
      }
    } catch {
      // Ignore malformed or unavailable local storage; the demo cart starts empty.
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Cart remains usable for this page session if storage is unavailable.
    }
  }, [lines, hydrated]);

  const value = useMemo<CartContextValue>(() => {
    const count = lines.reduce((sum, line) => sum + line.quantity, 0);
    return {
      lines,
      count,
      hydrated,
      isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      addItem: (sku, quantity = 1) => {
        setLines((current) => {
          const existing = current.find((line) => line.sku === sku);
          if (existing) {
            return current.map((line) =>
              line.sku === sku ? { ...line, quantity: Math.min(MAX_QTY, line.quantity + quantity) } : line,
            );
          }
          return [...current, { sku, quantity: Math.min(MAX_QTY, Math.max(1, quantity)) }];
        });
        setIsOpen(true);
      },
      updateQuantity: (sku, quantity) => {
        if (quantity < 1) {
          setLines((current) => current.filter((line) => line.sku !== sku));
          return;
        }
        setLines((current) =>
          current.map((line) => (line.sku === sku ? { ...line, quantity: Math.min(MAX_QTY, quantity) } : line)),
        );
      },
      removeItem: (sku) => setLines((current) => current.filter((line) => line.sku !== sku)),
      clearCart: () => setLines([]),
    };
  }, [lines, hydrated, isOpen]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider");
  return context;
}
