"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, ShieldCheck, CreditCard } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useCartStore } from "@/stores/cart";
import { formatNaira } from "@/lib/utils/format";
import { formatPhoneInput, parsePhone } from "@/lib/utils/format";
import { deliveryAddressSchema, type DeliveryAddressInput } from "@/lib/utils/validation";

// Mock delivery zones
const DELIVERY_ZONES = [
  { id: "kubwa", name: "Kubwa & Environs", fee: 150000 },
  { id: "gwarinpa", name: "Gwarinpa & Environs", fee: 200000 },
  { id: "wuse", name: "Wuse, Maitama, Asokoro", fee: 250000 },
];

interface CheckoutFormProps {
  userEmail?: string;
}

export function CheckoutForm({ userEmail }: CheckoutFormProps) {
  const router = useRouter();
  const { items, subtotal, clearCart } = useCartStore();

  const [formData, setFormData] = useState({
    deliveryName: "",
    deliveryPhone: "",
    deliveryAddress: "",
    zoneId: DELIVERY_ZONES[0].id,
  });
  const [errors, setErrors] = useState<Partial<DeliveryAddressInput>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const selectedZone = DELIVERY_ZONES.find((z) => z.id === formData.zoneId) || DELIVERY_ZONES[0];
  const subTotal = subtotal();
  const deliveryFee = selectedZone.fee;
  const total = subTotal + deliveryFee;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    if (name === "deliveryPhone") {
      setFormData((prev) => ({ ...prev, deliveryPhone: formatPhoneInput(value) }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }

    setErrors((prev) => ({ ...prev, [name]: undefined }));
    setServerError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    // Validate form (using placeholder UUID for zone validation)
    const dataToValidate = {
      ...formData,
      deliveryPhone: parsePhone(formData.deliveryPhone),
      zoneId: "00000000-0000-0000-0000-000000000000", // Placeholder for validation
    };

    const result = deliveryAddressSchema.safeParse(dataToValidate);
    if (!result.success) {
      const fieldErrors: Partial<DeliveryAddressInput> = {};
      result.error.issues.forEach((issue) => {
        const field = issue.path[0] as keyof DeliveryAddressInput;
        if (field !== "zoneId") {
          fieldErrors[field] = issue.message;
        }
      });
      setErrors(fieldErrors);
      return;
    }

    setIsLoading(true);

    // Simulate order creation and Paystack payment
    // In production, this would:
    // 1. Create order in database
    // 2. Reserve stock
    // 3. Open Paystack popup
    // 4. Handle success/failure

    try {
      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 1500));

      // Mock successful payment
      const mockOrderId = `SW-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

      // Clear cart and redirect to order tracking
      clearCart();
      router.push(`/track/${mockOrderId}?success=true`);
    } catch {
      setServerError("Payment failed. Please try again.");
      setIsLoading(false);
    }
  };

  if (items.length === 0) {
    router.push("/cart");
    return null;
  }

  return (
    <div className="container py-8">
      <div className="mb-6 flex items-center gap-4">
        <Button variant="ghost" size="icon" render={<Link href="/cart" />} nativeButton={false}>
          <ArrowLeft className="size-5" />
        </Button>
        <h1 className="text-2xl font-bold">Checkout</h1>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Delivery Form */}
          <div className="space-y-6 lg:col-span-2">
            {serverError && (
              <div className="rounded-lg bg-destructive/10 p-4 text-sm text-destructive">
                {serverError}
              </div>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Delivery Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="deliveryName" className="text-sm font-medium">
                    Recipient Name
                  </label>
                  <Input
                    id="deliveryName"
                    name="deliveryName"
                    placeholder="Full name of person receiving the order"
                    value={formData.deliveryName}
                    onChange={handleChange}
                    aria-invalid={!!errors.deliveryName}
                    disabled={isLoading}
                  />
                  {errors.deliveryName && (
                    <p className="text-sm text-destructive">{errors.deliveryName}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <label htmlFor="deliveryPhone" className="text-sm font-medium">
                    Phone Number
                  </label>
                  <Input
                    id="deliveryPhone"
                    name="deliveryPhone"
                    type="tel"
                    placeholder="0801 234 5678"
                    value={formData.deliveryPhone}
                    onChange={handleChange}
                    aria-invalid={!!errors.deliveryPhone}
                    disabled={isLoading}
                  />
                  {errors.deliveryPhone && (
                    <p className="text-sm text-destructive">{errors.deliveryPhone}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <label htmlFor="zoneId" className="text-sm font-medium">
                    Delivery Zone
                  </label>
                  <select
                    id="zoneId"
                    name="zoneId"
                    value={formData.zoneId}
                    onChange={handleChange}
                    disabled={isLoading}
                    className="w-full rounded-lg border bg-background px-3 py-2"
                  >
                    {DELIVERY_ZONES.map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        {zone.name} - {formatNaira(zone.fee)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="deliveryAddress" className="text-sm font-medium">
                    Delivery Address
                  </label>
                  <textarea
                    id="deliveryAddress"
                    name="deliveryAddress"
                    placeholder="Street address, landmark, building name..."
                    value={formData.deliveryAddress}
                    onChange={handleChange}
                    aria-invalid={!!errors.deliveryAddress}
                    disabled={isLoading}
                    rows={3}
                    className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
                  />
                  {errors.deliveryAddress && (
                    <p className="text-sm text-destructive">{errors.deliveryAddress}</p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Order Items Summary */}
            <Card>
              <CardHeader>
                <CardTitle>Order Items ({items.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {items.map((item) => (
                    <div key={item.productId} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {item.title} × {item.quantity}
                      </span>
                      <span>{formatNaira(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <Card className="sticky top-20">
              <CardHeader>
                <CardTitle>Payment Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>{formatNaira(subTotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">
                      Delivery ({selectedZone.name})
                    </span>
                    <span>{formatNaira(deliveryFee)}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between font-semibold">
                    <span>Total</span>
                    <span className="text-lg text-primary">{formatNaira(total)}</span>
                  </div>
                </div>

                <Button type="submit" className="w-full" size="lg" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 size-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <CreditCard className="mr-2 size-4" />
                      Pay {formatNaira(total)}
                    </>
                  )}
                </Button>

                <div className="rounded-lg bg-primary/5 p-3 text-center">
                  <div className="flex items-center justify-center gap-2 text-sm font-medium text-primary">
                    <ShieldCheck className="size-4" />
                    Secure Payment via Paystack
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Your payment is held in escrow until you confirm delivery
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
