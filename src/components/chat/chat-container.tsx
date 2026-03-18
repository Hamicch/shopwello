"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Send, ShoppingCart, Loader2 } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ProductCard } from "./product-card";
import { useCartStore } from "@/stores/cart";
import { formatNaira } from "@/lib/utils/format";
import type { ChatMessage, Product } from "@/types/chat";

// Generate a unique session ID
function generateSessionId() {
  return crypto.randomUUID();
}

// Mock products for demo
const MOCK_PRODUCTS: Product[] = [
  {
    id: "1",
    title: "Samsung Galaxy A54 5G",
    description: "50MP camera, 128GB storage, Awesome Graphite",
    price: 18500000, // ₦185,000
    imageUrl: "",
    stockCount: 15,
    category: "phones",
    orderCount: 25,
    isActive: true,
  },
  {
    id: "2",
    title: "iPhone 13",
    description: "128GB, Midnight, A15 Bionic chip",
    price: 35000000, // ₦350,000
    imageUrl: "",
    stockCount: 8,
    category: "phones",
    orderCount: 42,
    isActive: true,
  },
  {
    id: "3",
    title: "Google Pixel 7a",
    description: "64MP camera, 128GB, Charcoal",
    price: 28000000, // ₦280,000
    imageUrl: "",
    stockCount: 3,
    category: "phones",
    orderCount: 12,
    isActive: true,
  },
];

export function ChatContainer() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hi! 👋 I'm your ShopWello shopping assistant. What are you looking for today? Just describe what you need in your own words.",
      createdAt: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId] = useState(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("shopwello-session-id");
      if (stored) return stored;
      const newId = generateSessionId();
      localStorage.setItem("shopwello-session-id", newId);
      return newId;
    }
    return generateSessionId();
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { itemCount, subtotal } = useCartStore();

  // Scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!input.trim() || isLoading) return;

      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: input.trim(),
        createdAt: new Date(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setInput("");
      setIsLoading(true);

      // Simulate AI response (replace with actual API call)
      setTimeout(() => {
        const assistantMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content:
            "I found some great options for you! Here are phones with excellent cameras in your budget:",
          createdAt: new Date(),
          products: MOCK_PRODUCTS,
        };
        setMessages((prev) => [...prev, assistantMessage]);
        setIsLoading(false);
      }, 1500);
    },
    [input, isLoading]
  );

  const cartCount = itemCount();

  return (
    <div className="flex h-[100dvh] flex-col bg-background">
      {/* Header */}
      <header className="flex items-center justify-between border-b px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary">
            <span className="text-sm font-bold text-primary-foreground">W</span>
          </div>
          <span className="font-semibold">ShopWello</span>
        </Link>
        <Link href="/cart">
          <Button variant="outline" size="sm" className="gap-2">
            <ShoppingCart className="size-4" />
            {cartCount > 0 && (
              <>
                <span className="hidden sm:inline">
                  {formatNaira(subtotal())}
                </span>
                <Badge variant="secondary" className="ml-1 px-1.5 py-0.5">
                  {cartCount}
                </Badge>
              </>
            )}
          </Button>
        </Link>
      </header>

      {/* Messages */}
      <ScrollArea className="flex-1 p-4" ref={scrollRef}>
        <div className="mx-auto max-w-2xl space-y-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${
                message.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-[85%] space-y-3 ${
                  message.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`rounded-2xl px-4 py-3 ${
                    message.role === "user"
                      ? "rounded-tr-sm bg-primary text-primary-foreground"
                      : "rounded-tl-sm bg-muted"
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                </div>

                {/* Product Cards */}
                {message.products && message.products.length > 0 && (
                  <div className="space-y-2">
                    {message.products.map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Loading indicator */}
          {isLoading && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-tl-sm bg-muted px-4 py-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  Searching products...
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input */}
      <div className="border-t bg-background p-4">
        <form
          onSubmit={handleSubmit}
          className="mx-auto flex max-w-2xl items-center gap-2"
        >
          <Input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe what you're looking for..."
            className="flex-1"
            disabled={isLoading}
          />
          <Button type="submit" size="icon" disabled={!input.trim() || isLoading}>
            <Send className="size-4" />
            <span className="sr-only">Send message</span>
          </Button>
        </form>
        <p className="mx-auto mt-2 max-w-2xl text-center text-xs text-muted-foreground">
          ShopWello AI helps you find products. Prices are in Nigerian Naira (₦).
        </p>
      </div>
    </div>
  );
}
