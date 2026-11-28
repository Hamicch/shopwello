import type { Metadata } from "next";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Package,
  Truck,
  Home,
  MessageCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { formatNaira } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Track Order",
  description: "Track your ShopWello order status.",
};

type OrderStatus = "pending" | "accepted" | "shipped" | "delivered" | "confirmed";

interface MockOrder {
  orderNumber: string;
  status: OrderStatus;
  createdAt: Date;
  acceptedAt: Date | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  confirmedAt: Date | null;
  items: { title: string; quantity: number; price: number }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  deliveryAddress: string;
  deliveryName: string;
  deliveryPhone: string;
}

// Mock order data - in production this would come from the database
const MOCK_ORDER: MockOrder = {
  orderNumber: "SW-A1B2",
  status: "shipped",
  createdAt: new Date("2024-03-15T10:30:00"),
  acceptedAt: new Date("2024-03-15T11:00:00"),
  shippedAt: new Date("2024-03-16T09:00:00"),
  deliveredAt: null,
  confirmedAt: null,
  items: [
    { title: "Samsung Galaxy A54 5G", quantity: 1, price: 18500000 },
  ],
  subtotal: 18500000,
  deliveryFee: 200000,
  total: 18700000,
  deliveryAddress: "123 Main Street, Gwarinpa, Abuja",
  deliveryName: "John Doe",
  deliveryPhone: "0801 234 5678",
};

const ORDER_STATUSES = [
  { key: "pending", label: "Order Placed", icon: Clock },
  { key: "accepted", label: "Confirmed", icon: Package },
  { key: "shipped", label: "Shipped", icon: Truck },
  { key: "delivered", label: "Delivered", icon: Home },
  { key: "confirmed", label: "Completed", icon: CheckCircle2 },
];

interface OrderTrackingPageProps {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ success?: string }>;
}

export default async function OrderTrackingPage({
  params,
  searchParams,
}: OrderTrackingPageProps) {
  const { orderId } = await params;
  const { success } = await searchParams;
  const isNewOrder = success === "true";

  // In production, fetch order from database using orderId
  const order = MOCK_ORDER;

  const currentStatusIndex = ORDER_STATUSES.findIndex(
    (s) => s.key === order.status
  );

  const getStatusColor = (index: number) => {
    if (index < currentStatusIndex) return "bg-primary text-primary-foreground";
    if (index === currentStatusIndex) return "bg-primary text-primary-foreground animate-pulse";
    return "bg-muted text-muted-foreground";
  };

  const getLineColor = (index: number) => {
    if (index < currentStatusIndex) return "bg-primary";
    return "bg-muted";
  };

  return (
    <main className="min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary">
              <span className="text-lg font-bold text-primary-foreground">W</span>
            </div>
            <span className="text-xl font-semibold tracking-tight">ShopWello</span>
          </Link>
          <Button variant="outline" size="sm" render={<Link href="/chat" />} nativeButton={false}>
            <MessageCircle className="mr-2 size-4" />
            Continue Shopping
          </Button>
        </div>
      </header>

      <div className="container py-8">
        {/* Success Banner */}
        {isNewOrder && (
          <div className="mb-6 rounded-lg bg-primary/10 p-4 text-center">
            <div className="flex items-center justify-center gap-2 text-primary">
              <CheckCircle2 className="size-5" />
              <span className="font-semibold">Order placed successfully!</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              We&apos;ve sent a confirmation email with your order details.
            </p>
          </div>
        )}

        {/* Order Header */}
        <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold">Order {order.orderNumber}</h1>
            <p className="text-sm text-muted-foreground">
              Placed on {order.createdAt.toLocaleDateString("en-NG", {
                day: "numeric",
                month: "long",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
          <Badge
            variant={
              order.status === "confirmed"
                ? "default"
                : order.status === "shipped"
                ? "secondary"
                : "outline"
            }
            className="capitalize"
          >
            {order.status.replace("_", " ")}
          </Badge>
        </div>

        <div className="grid gap-8 lg:grid-cols-3">
          {/* Order Timeline */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Order Status</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="relative">
                  {ORDER_STATUSES.map((status, index) => (
                    <div key={status.key} className="flex items-start gap-4">
                      {/* Status Icon */}
                      <div className="relative flex flex-col items-center">
                        <div
                          className={`flex size-10 items-center justify-center rounded-full ${getStatusColor(
                            index
                          )}`}
                        >
                          <status.icon className="size-5" />
                        </div>
                        {index < ORDER_STATUSES.length - 1 && (
                          <div
                            className={`h-12 w-0.5 ${getLineColor(index)}`}
                          />
                        )}
                      </div>

                      {/* Status Details */}
                      <div className="pb-8">
                        <p
                          className={`font-medium ${
                            index <= currentStatusIndex
                              ? "text-foreground"
                              : "text-muted-foreground"
                          }`}
                        >
                          {status.label}
                        </p>
                        {index <= currentStatusIndex && (
                          <p className="text-sm text-muted-foreground">
                            {index === 0 && order.createdAt && (
                              <>
                                {order.createdAt.toLocaleDateString("en-NG", {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </>
                            )}
                            {index === 1 && order.acceptedAt && (
                              <>
                                {order.acceptedAt.toLocaleDateString("en-NG", {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </>
                            )}
                            {index === 2 && order.shippedAt && (
                              <>
                                {order.shippedAt.toLocaleDateString("en-NG", {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </>
                            )}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Delivery Information */}
            <Card className="mt-6">
              <CardHeader>
                <CardTitle>Delivery Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="font-medium">{order.deliveryName}</p>
                <p className="text-sm text-muted-foreground">{order.deliveryPhone}</p>
                <p className="text-sm text-muted-foreground">{order.deliveryAddress}</p>
              </CardContent>
            </Card>
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <Card className="sticky top-20">
              <CardHeader>
                <CardTitle>Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Items */}
                <div className="space-y-2">
                  {order.items.map((item, index) => (
                    <div key={index} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {item.title} × {item.quantity}
                      </span>
                      <span>{formatNaira(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>

                <Separator />

                {/* Totals */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>{formatNaira(order.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Delivery</span>
                    <span>{formatNaira(order.deliveryFee)}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between font-semibold">
                    <span>Total</span>
                    <span className="text-primary">{formatNaira(order.total)}</span>
                  </div>
                </div>

                {/* Escrow Info */}
                <div className="rounded-lg bg-primary/5 p-3 text-center">
                  <p className="text-xs text-muted-foreground">
                    Payment held securely in escrow until you confirm delivery
                  </p>
                </div>

                {/* Confirm Delivery Button (only for shipped orders) */}
                {order.status === "shipped" && (
                  <Button className="w-full">
                    <CheckCircle2 className="mr-2 size-4" />
                    Confirm Delivery
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}
