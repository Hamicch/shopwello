import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { CheckCircle2, ShieldCheck, TrendingUp, Users } from "lucide-react";

import { RetailerSignupForm } from "@/components/auth/retailer-signup-form";

export const metadata: Metadata = {
  title: "Sell on ShopWello",
  description: "Apply to become a verified seller on ShopWello and reach thousands of buyers.",
};

const SELLER_BENEFITS = [
  {
    icon: Users,
    title: "Reach More Buyers",
    description: "Connect with thousands of shoppers actively looking for products like yours.",
  },
  {
    icon: ShieldCheck,
    title: "Secure Payments",
    description: "Get paid reliably through our escrow system. No more payment disputes.",
  },
  {
    icon: TrendingUp,
    title: "Grow Your Business",
    description: "Access sales analytics and insights to make smarter business decisions.",
  },
  {
    icon: CheckCircle2,
    title: "Verified Seller Badge",
    description: "Build trust with buyers through our KYC-verified seller programme.",
  },
];

export default function RetailerSignupPage() {
  return (
    <main className="min-h-screen lg:grid lg:grid-cols-2">
      {/* Left panel — benefits */}
      <div className="hidden flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex">
        <Link href="/">
          <Image
            src="/images/logo-dark-2.png"
            alt="ShopWello"
            width={140}
            height={40}
            className="object-contain brightness-0 invert"
          />
        </Link>

        <div className="space-y-8">
          <div>
            <h1 className="text-3xl font-bold leading-tight">
              Start selling to thousands of Nigerian shoppers
            </h1>
            <p className="mt-3 text-primary-foreground/80">
              Join ShopWello&apos;s growing network of verified sellers and grow your business with AI-powered commerce.
            </p>
          </div>

          <ul className="space-y-5">
            {SELLER_BENEFITS.map((benefit) => (
              <li key={benefit.title} className="flex items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/15">
                  <benefit.icon className="size-5" />
                </div>
                <div>
                  <p className="font-semibold">{benefit.title}</p>
                  <p className="text-sm text-primary-foreground/70">{benefit.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-primary-foreground/60">
          &copy; {new Date().getFullYear()} ShopWello. All rights reserved.
        </p>
      </div>

      {/* Right panel — form */}
      <div className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg space-y-6">
          {/* Mobile logo */}
          <div className="flex justify-center lg:hidden">
            <Link href="/">
              <Image
                src="/images/logo-dark-2.png"
                alt="ShopWello"
                width={140}
                height={40}
                className="object-contain"
              />
            </Link>
          </div>

          <div>
            <h2 className="text-2xl font-bold">Create your seller account</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Fill in your details below. Applications are reviewed within 24–48 hours.
            </p>
          </div>

          <RetailerSignupForm />

          <p className="text-center text-xs text-muted-foreground">
            Looking to shop instead?{" "}
            <Link href="/signup" className="font-medium text-primary hover:underline">
              Create a buyer account
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
