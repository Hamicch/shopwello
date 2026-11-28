"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingBag, ArrowLeft, MessageCircle, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { CartItem } from "./cart-item";
import { useCartStore } from "@/stores/cart";
import { formatNaira } from "@/lib/utils/format";
import { createClient } from "@/lib/supabase/client";
import {
	getZones,
	postCheckoutOrders,
	postPaystackInitialize,
	type ZoneDto,
} from "@/lib/api/python";

const FALLBACK_ZONES: ZoneDto[] = [
	{
		id: "a0000001-0000-4000-8000-000000000001",
		name: "Kubwa & Environs",
		areas: [],
		baseFee: 150000,
		adjacentFee: 250000,
		crossFee: 400000,
	},
	{
		id: "a0000001-0000-4000-8000-000000000002",
		name: "Gwarinpa & Environs",
		areas: [],
		baseFee: 150000,
		adjacentFee: 250000,
		crossFee: 400000,
	},
	{
		id: "a0000001-0000-4000-8000-000000000003",
		name: "Wuse, Maitama, Asokoro",
		areas: [],
		baseFee: 150000,
		adjacentFee: 250000,
		crossFee: 400000,
	},
];

export function CartPageContent() {
	const router = useRouter();
	const { items, subtotal, clearCart } = useCartStore();
	const subTotal = subtotal();
	const [zones, setZones] = useState<ZoneDto[]>(FALLBACK_ZONES);
	const [zoneId, setZoneId] = useState(FALLBACK_ZONES[0].id);
	const [zonesLoading, setZonesLoading] = useState(true);
	const [checkoutLoading, setCheckoutLoading] = useState(false);

	useEffect(() => {
		let cancelled = false;
		async function loadZones() {
			const supabase = createClient();
			const {
				data: { session },
			} = await supabase.auth.getSession();
			if (!session || !process.env.NEXT_PUBLIC_PYTHON_API_URL) {
				setZonesLoading(false);
				return;
			}
			try {
				const { zones: z } = await getZones(session.access_token);
				if (!cancelled && z?.length) {
					setZones(z);
					setZoneId(z[0].id);
				}
			} catch {
				/* keep FALLBACK_ZONES when API unavailable */
			} finally {
				if (!cancelled) setZonesLoading(false);
			}
		}
		loadZones();
		return () => {
			cancelled = true;
		};
	}, []);

	const selectedZone = zones.find((z) => z.id === zoneId) ?? zones[0];
	const deliveryFee = selectedZone?.baseFee ?? 0;
	const total = subTotal + deliveryFee;

	const handleCheckout = useCallback(async () => {
		if (items.length === 0) return;
		setCheckoutLoading(true);
		try {
			const supabase = createClient();
			const {
				data: { session },
			} = await supabase.auth.getSession();
			if (!session) {
				router.push("/login?redirect=/cart");
				return;
			}
			const {
				data: { user },
			} = await supabase.auth.getUser();
			const meta = user?.user_metadata as Record<string, string> | undefined;
			const co = await postCheckoutOrders(session.access_token, {
				items: items.map((i) => ({
					product_id: i.productId,
					quantity: i.quantity,
				})),
				zone_id: zoneId,
				delivery_address: meta?.default_address ?? "Abuja FCT",
				delivery_phone: meta?.phone ?? "",
				delivery_name: meta?.full_name ?? user?.email ?? "ShopWello buyer",
			});
			const pay = await postPaystackInitialize(session.access_token, {
				reference: co.paystackReference,
				amount_kobo: co.amountKobo,
				email: user?.email ?? "",
				metadata: co.metadata as Record<string, unknown>,
			});
			if (pay.authorizationUrl) {
				window.location.href = pay.authorizationUrl;
			}
		} catch (e) {
			console.error(e);
			alert(
				e instanceof Error
					? e.message
					: "Checkout failed. Ensure the Python API and Paystack keys are configured.",
			);
		} finally {
			setCheckoutLoading(false);
		}
	}, [items, router, zoneId]);

	if (items.length === 0) {
		return (
			<div className='container flex min-h-[60vh] flex-col items-center justify-center gap-4 py-12'>
				<div className='flex size-20 items-center justify-center rounded-full bg-muted'>
					<ShoppingBag className='size-10 text-muted-foreground' />
				</div>
				<h2 className='text-xl font-semibold'>Your cart is empty</h2>
				<p className='text-center text-muted-foreground'>
					Start a conversation to find products you&apos;ll love
				</p>
				<Button render={<Link href='/chat' />} nativeButton={false}>
					<MessageCircle className='mr-2 size-4' />
					Start Shopping
				</Button>
			</div>
		);
	}

	return (
		<div className='container py-8'>
			<div className='mb-6 flex items-center justify-between'>
				<div className='flex items-center gap-4'>
					<Button
						variant='ghost'
						size='icon'
						render={<Link href='/chat' />}
						nativeButton={false}
					>
						<ArrowLeft className='size-5' />
					</Button>
					<h1 className='text-2xl font-bold'>Your Cart</h1>
				</div>
				{items.length > 0 && (
					<Button
						variant='ghost'
						size='sm'
						className='text-muted-foreground'
						onClick={clearCart}
					>
						Clear Cart
					</Button>
				)}
			</div>

			<div className='grid gap-8 lg:grid-cols-3'>
				<div className='space-y-4 lg:col-span-2'>
					{items.map((item) => (
						<CartItem key={item.productId} item={item} />
					))}
				</div>

				<div className='lg:col-span-1'>
					<Card className='sticky top-20'>
						<CardHeader>
							<CardTitle>Order Summary</CardTitle>
						</CardHeader>
						<CardContent className='space-y-4'>
							<div>
								<label className='mb-2 block text-sm font-medium'>
									Delivery Zone
								</label>
								<select
									className='w-full rounded-lg border bg-background px-3 py-2 text-sm'
									value={zoneId}
									onChange={(e) => setZoneId(e.target.value)}
									disabled={zonesLoading}
								>
									{zones.map((zone) => (
										<option key={zone.id} value={zone.id}>
											{zone.name} — {formatNaira(zone.baseFee)}
										</option>
									))}
								</select>
							</div>

							<Separator />

							<div className='space-y-2'>
								<div className='flex justify-between text-sm'>
									<span className='text-muted-foreground'>
										Subtotal ({items.length}{" "}
										{items.length === 1 ? "item" : "items"})
									</span>
									<span>{formatNaira(subTotal)}</span>
								</div>
								<div className='flex justify-between text-sm'>
									<span className='text-muted-foreground'>Delivery</span>
									<span>{formatNaira(deliveryFee)}</span>
								</div>
								<Separator />
								<div className='flex justify-between font-semibold'>
									<span>Total</span>
									<span className='text-lg text-primary'>
										{formatNaira(total)}
									</span>
								</div>
							</div>
						</CardContent>
						<CardFooter className="flex-col gap-3">
							<Button
								className='w-full'
								size='lg'
								disabled
							>
								Checkout — Coming Soon
							</Button>
							<p className="text-xs text-center text-muted-foreground">
								Payment is not yet enabled. We&apos;ll notify you when it&apos;s live.
							</p>
						</CardFooter>
					</Card>
				</div>
			</div>
		</div>
	);
}
