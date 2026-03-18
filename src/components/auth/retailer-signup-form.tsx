"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Eye, EyeOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { retailerSignupSchema, type RetailerSignupInput } from "@/lib/utils/validation";
import { formatPhoneInput, parsePhone } from "@/lib/utils/format";

const BUSINESS_CATEGORIES = [
  "Electronics & Gadgets",
  "Fashion & Apparel",
  "Home & Furniture",
  "Food & Groceries",
  "Health & Beauty",
  "Sports & Fitness",
  "Books & Stationery",
  "Automobiles & Parts",
  "Other",
];

export function RetailerSignupForm() {
  const router = useRouter();
  const supabase = createClient();

  const [formData, setFormData] = useState({
    contactName: "",
    businessName: "",
    email: "",
    phone: "",
    businessCategory: "",
    cacNumber: "",
    password: "",
  });
  const [errors, setErrors] = useState<Partial<RetailerSignupInput>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    if (name === "phone") {
      setFormData((prev) => ({ ...prev, phone: formatPhoneInput(value) }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
    setErrors((prev) => ({ ...prev, [name]: undefined }));
    setServerError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const dataToValidate = {
      ...formData,
      phone: parsePhone(formData.phone),
    };

    const result = retailerSignupSchema.safeParse(dataToValidate);
    if (!result.success) {
      const fieldErrors: Partial<RetailerSignupInput> = {};
      result.error.issues.forEach((issue) => {
        const field = issue.path[0] as keyof RetailerSignupInput;
        fieldErrors[field] = issue.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setIsLoading(true);

    const { error } = await supabase.auth.signUp({
      email: dataToValidate.email,
      password: dataToValidate.password,
      options: {
        data: {
          full_name: dataToValidate.contactName,
          business_name: dataToValidate.businessName,
          business_category: dataToValidate.businessCategory,
          cac_number: dataToValidate.cacNumber || null,
          phone: dataToValidate.phone,
          user_role: "retailer",
        },
        emailRedirectTo: `${window.location.origin}/auth/callback?redirect=/retailer/status`,
      },
    });

    if (error) {
      setServerError(error.message);
      setIsLoading(false);
      return;
    }

    setSubmitted(true);
    setIsLoading(false);
  };

  if (submitted) {
    return (
      <div className="space-y-4 text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-primary/10">
          <svg className="size-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold">Application submitted!</h3>
        <p className="text-sm text-muted-foreground">
          We&apos;ve sent a verification link to{" "}
          <span className="font-medium text-foreground">{formData.email}</span>.
          Once verified, your application will be reviewed within 24–48 hours.
        </p>
        <Button variant="outline" onClick={() => router.push("/retailer/status")} className="w-full">
          Check Application Status
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {serverError && (
        <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {serverError}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="contactName" className="text-sm font-medium">Contact Person</label>
          <Input
            id="contactName"
            name="contactName"
            type="text"
            placeholder="John Doe"
            value={formData.contactName}
            onChange={handleChange}
            aria-invalid={!!errors.contactName}
            disabled={isLoading}
          />
          {errors.contactName && <p className="text-sm text-destructive">{errors.contactName}</p>}
        </div>

        <div className="space-y-2">
          <label htmlFor="businessName" className="text-sm font-medium">Business Name</label>
          <Input
            id="businessName"
            name="businessName"
            type="text"
            placeholder="Acme Stores Ltd"
            value={formData.businessName}
            onChange={handleChange}
            aria-invalid={!!errors.businessName}
            disabled={isLoading}
          />
          {errors.businessName && <p className="text-sm text-destructive">{errors.businessName}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">Business Email</label>
        <Input
          id="email"
          name="email"
          type="email"
          placeholder="sales@yourbusiness.com"
          value={formData.email}
          onChange={handleChange}
          aria-invalid={!!errors.email}
          disabled={isLoading}
        />
        {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="phone" className="text-sm font-medium">Phone Number</label>
          <Input
            id="phone"
            name="phone"
            type="tel"
            placeholder="0801 234 5678"
            value={formData.phone}
            onChange={handleChange}
            aria-invalid={!!errors.phone}
            disabled={isLoading}
          />
          {errors.phone && <p className="text-sm text-destructive">{errors.phone}</p>}
        </div>

        <div className="space-y-2">
          <label htmlFor="businessCategory" className="text-sm font-medium">Business Category</label>
          <select
            id="businessCategory"
            name="businessCategory"
            value={formData.businessCategory}
            onChange={handleChange}
            disabled={isLoading}
            className="h-[var(--comp-height-md)] w-full rounded-[var(--radius-md)] border border-border bg-white px-4 text-sm cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive"
            aria-invalid={!!errors.businessCategory}
          >
            <option value="">Select category</option>
            {BUSINESS_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          {errors.businessCategory && <p className="text-sm text-destructive">{errors.businessCategory}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="cacNumber" className="text-sm font-medium">
          CAC Registration Number <span className="text-muted-foreground">(optional)</span>
        </label>
        <Input
          id="cacNumber"
          name="cacNumber"
          type="text"
          placeholder="RC123456"
          value={formData.cacNumber}
          onChange={handleChange}
          disabled={isLoading}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="password" className="text-sm font-medium">Password</label>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            placeholder="••••••••"
            value={formData.password}
            onChange={handleChange}
            aria-invalid={!!errors.password}
            disabled={isLoading}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
        <p className="text-xs text-muted-foreground">Must be at least 8 characters</p>
      </div>

      <Button type="submit" className="w-full" disabled={isLoading}>
        {isLoading ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" />
            Submitting application...
          </>
        ) : (
          "Apply to Sell on ShopWello"
        )}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Already have a seller account?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
