import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CheckoutForm } from "@/components/checkout/checkout-form";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Checkout",
	description: "Complete your order with secure payment.",
};

export default async function CheckoutPage() {
	const supabase = await createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();

	// Redirect to login if not authenticated
	if (!user) {
		redirect("/login?redirect=/checkout");
	}

	return (
		<main className='min-h-screen'>
			{/* Header */}
			<header className='sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60'>
				<div className='container flex h-16 items-center justify-between'>
					<Link href='/' className='flex items-center gap-2'>
						<div className='flex size-9 items-center justify-center rounded-lg bg-primary'>
							<span className='text-lg font-bold text-primary-foreground'>
								W
							</span>
						</div>
						<span className='text-xl font-semibold tracking-tight'>
							ShopWello
						</span>
					</Link>
				</div>
			</header>

			<CheckoutForm userEmail={user.email} />
		</main>
	);
}
