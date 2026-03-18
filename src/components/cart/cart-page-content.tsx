"use client";

import Link from "next/link";
import { ShoppingBag, ArrowLeft, MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { CartItem } from "./cart-item";
import { useCartStore } from "@/stores/cart";
import { formatNaira } from "@/lib/utils/format";

// Mock delivery zones
const DELIVERY_ZONES = [
  { id: "kubwa", name: "Kubwa & Environs", fee: 150000 }, // ₦1,500
  { id: "gwarinpa", name: "Gwarinpa & Environs", fee: 200000 }, // ₦2,000
  { id: "wuse", name: "Wuse, Maitama, Asokoro", fee: 250000 }, // ₦2,500
];

export function CartPageContent() {
  const { items, subtotal, clearCart } = useCartStore();
  const subTotal = subtotal();

  // For now, use default zone
  const selectedZone = DELIVERY_ZONES[0];
  const deliveryFee = selectedZone.fee;
  const total = subTotal + deliveryFee;

  if (items.length === 0) {
    return (
      <div className="container flex min-h-[60vh] flex-col items-center justify-center gap-4 py-12">
        <div className="flex size-20 items-center justify-center rounded-full bg-muted">
          <ShoppingBag className="size-10 text-muted-foreground" />
        </div>
        <h2 className="text-xl font-semibold">Your cart is empty</h2>
        <p className="text-center text-muted-foreground">
          Start a conversation to find products you&apos;ll love
        </p>
        <Button render={<Link href="/chat" />} nativeButton={false}>
          <MessageCircle className="mr-2 size-4" />
          Start Shopping
        </Button>
      </div>
    );
  }

  return (
    <div className="container py-8">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" render={<Link href="/chat" />} nativeButton={false}>
            <ArrowLeft className="size-5" />
          </Button>
          <h1 className="text-2xl font-bold">Your Cart</h1>
        </div>
        {items.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={clearCart}
          >
            Clear Cart
          </Button>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Cart Items */}
        <div className="space-y-4 lg:col-span-2">
          {items.map((item) => (
            <CartItem key={item.productId} item={item} />
          ))}
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-1">
          <Card className="sticky top-20">
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Delivery Zone */}
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Delivery Zone
                </label>
                <select className="w-full rounded-lg border bg-background px-3 py-2 text-sm">
                  {DELIVERY_ZONES.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name} - {formatNaira(zone.fee)}
                    </option>
                  ))}
                </select>
              </div>

              <Separator />

              {/* Totals */}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    Subtotal ({items.length} {items.length === 1 ? "item" : "items"})
                  </span>
                  <span>{formatNaira(subTotal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Delivery</span>
                  <span>{formatNaira(deliveryFee)}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-semibold">
                  <span>Total</span>
                  <span className="text-lg text-primary">{formatNaira(total)}</span>
                </div>
              </div>
            </CardContent>
            <CardFooter>
              <Button render={<Link href="/checkout" />} nativeButton={false} className="w-full" size="lg">
                Proceed to Checkout
              </Button>
            </CardFooter>
          </Card>

          {/* Trust Badge */}
          <div className="mt-4 rounded-lg border bg-primary/5 p-4 text-center">
            <p className="text-sm font-medium text-primary">
              🔒 Secure Checkout
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Your payment is protected with escrow
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
