import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";

import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Set a new password for your ShopWello account.",
};

export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2">
            <Image
              src="/images/logo-dark-2.png"
              alt="ShopWello"
              width={180}
              height={48}
              className="object-contain"
            />
          </Link>
          <h1 className="mt-6 text-2xl font-bold">Set new password</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Choose a strong password for your account
          </p>
        </div>

        <ResetPasswordForm />
      </div>
    </main>
  );
}
