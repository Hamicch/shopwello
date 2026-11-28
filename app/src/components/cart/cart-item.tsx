"use client";

import Image from "next/image";
import { useState } from "react";
import { Minus, Plus, Trash2, Package } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useCartStore, type CartItem as CartItemType } from "@/stores/cart";
import { formatNaira } from "@/lib/utils/format";

interface CartItemProps {
  item: CartItemType;
}

export function CartItem({ item }: CartItemProps) {
  const { updateQuantity, removeItem } = useCartStore();
  const [imageBroken, setImageBroken] = useState(false);

  const handleIncrement = () => {
    if (item.quantity < item.maxQuantity) {
      updateQuantity(item.productId, item.quantity + 1);
    }
  };

  const handleDecrement = () => {
    if (item.quantity > 1) {
      updateQuantity(item.productId, item.quantity - 1);
    } else {
      removeItem(item.productId);
    }
  };

  return (
    <div className="flex gap-4 rounded-lg border bg-card p-4">
      {/* Product Image */}
      <div className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-muted">
        {item.imageUrl && !imageBroken ? (
          <Image
            src={item.imageUrl}
            alt={item.title}
            fill
            className="object-cover"
            sizes="80px"
            onError={() => setImageBroken(true)}
          />
        ) : (
          <div className="flex size-full items-center justify-center">
            <Package className="size-8 text-muted-foreground" />
          </div>
        )}
      </div>

      {/* Item Details */}
      <div className="flex flex-1 flex-col justify-between">
        <div>
          <h3 className="font-medium">{item.title}</h3>
          <p className="text-sm text-muted-foreground">
            {formatNaira(item.price)} each
          </p>
        </div>

        <div className="flex items-center justify-between">
          {/* Quantity Controls */}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={handleDecrement}
            >
              <Minus className="size-3" />
            </Button>
            <span className="w-8 text-center font-medium">{item.quantity}</span>
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={handleIncrement}
              disabled={item.quantity >= item.maxQuantity}
            >
              <Plus className="size-3" />
            </Button>
          </div>

          {/* Line Total & Remove */}
          <div className="flex items-center gap-3">
            <span className="font-semibold text-primary">
              {formatNaira(item.price * item.quantity)}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:text-destructive"
              onClick={() => removeItem(item.productId)}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
