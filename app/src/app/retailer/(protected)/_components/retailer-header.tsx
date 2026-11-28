"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { api } from "@/lib/api/client";

export function RetailerHeader({ businessName }: { businessName: string }) {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleSignOut() {
    setIsSigningOut(true);
    await api.auth.logout();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="flex items-center justify-between border-b bg-background/80 px-6 py-4 backdrop-blur">
      <Link href="/retailer" className="inline-flex items-center gap-3">
        <Image
          src="/images/logo-dark-2.png"
          alt="ShopWello"
          width={120}
          height={32}
          className="object-contain"
          priority
        />
        <span className="hidden text-sm text-muted-foreground sm:inline">
          Seller Console
        </span>
      </Link>

      <div className="flex items-center gap-3">
        <span className="hidden text-sm text-muted-foreground md:inline">
          {businessName}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={handleSignOut}
          disabled={isSigningOut}
        >
          <LogOut className="mr-1.5 size-3.5" />
          {isSigningOut ? "Signing out…" : "Sign out"}
        </Button>
      </div>
    </header>
  );
}
