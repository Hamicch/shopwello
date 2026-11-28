"use client";

import Image from "next/image";
import { useState } from "react";
import { ShoppingCart, Check, TrendingUp, Package } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useCartStore } from "@/stores/cart";
import { formatNaira } from "@/lib/utils/format";
import type { Product } from "@/types/chat";

interface ProductCardProps {
  product: Product;
  onAddToCart?: () => void;
}

export function ProductCard({ product, onAddToCart }: ProductCardProps) {
  const { addItem, getItem } = useCartStore();
  const cartItem = getItem(product.id);
  const isInCart = !!cartItem;
  const [imageBroken, setImageBroken] = useState(false);

  const handleAddToCart = () => {
    addItem({
      productId: product.id,
      title: product.title,
      price: product.price,
      imageUrl: product.imageUrl,
      stockCount: product.stockCount,
      maxQuantity: product.stockCount,
    });
    onAddToCart?.();
  };

  const stockStatus = () => {
    if (product.stockCount === 0) return { label: "Out of Stock", variant: "destructive" as const };
    if (product.stockCount <= 5) return { label: "Low Stock", variant: "secondary" as const };
    return { label: "In Stock", variant: "default" as const };
  };

  const status = stockStatus();
  const isBestSeller = product.orderCount >= 10;

  return (
    <Card className="overflow-hidden transition-shadow hover:shadow-md">
      <CardContent className="p-0">
        <div className="flex gap-3 p-3">
          {/* Product Image */}
          <div className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-muted">
            {product.imageUrl && !imageBroken ? (
              <Image
                src={product.imageUrl}
                alt={product.title}
                fill
                className="object-cover"
                sizes="80px"
                // `onError` fires for 404s, CORS failures, or any host that
                // ends up serving a non-image. We swap to the Package icon
                // instead of leaving a broken-image tile.
                onError={() => setImageBroken(true)}
              />
            ) : (
              <div className="flex size-full items-center justify-center">
                <Package className="size-8 text-muted-foreground" />
              </div>
            )}
            {isBestSeller && (
              <div className="absolute left-1 top-1">
                <Badge variant="default" className="gap-1 px-1.5 py-0.5 text-[10px]">
                  <TrendingUp className="size-2.5" />
                  Best Seller
                </Badge>
              </div>
            )}
          </div>

          {/* Product Info */}
          <div className="flex min-w-0 flex-1 flex-col justify-between">
            <div>
              <h3 className="line-clamp-1 text-sm font-medium">{product.title}</h3>
              <p className="line-clamp-1 text-xs text-muted-foreground">
                {product.description}
              </p>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold text-primary">
                  {formatNaira(product.price)}
                </span>
                <Badge
                  variant={status.variant}
                  className="text-[10px] px-1.5 py-0"
                >
                  {status.label}
                </Badge>
              </div>
            </div>
          </div>

          {/* Add to Cart */}
          <div className="flex shrink-0 items-end">
            <Button
              size="sm"
              variant={isInCart ? "secondary" : "default"}
              className="h-8 gap-1.5 px-3"
              onClick={handleAddToCart}
              disabled={product.stockCount === 0}
            >
              {isInCart ? (
                <>
                  <Check className="size-3.5" />
                  Added
                </>
              ) : (
                <>
                  <ShoppingCart className="size-3.5" />
                  Add
                </>
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
