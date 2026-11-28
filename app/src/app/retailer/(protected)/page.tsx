import type { Metadata } from "next";
import Link from "next/link";
import {
	ArrowRight,
	Box,
	CheckCircle2,
	Circle,
	Clock,
	FileText,
	Lock,
	Package,
	XCircle,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

import { RetailerHeader } from "./_components/retailer-header";
import {
	deriveRetailerState,
	type ApplicationStatus,
	type KycStatus,
	type NextStep,
	type StepState,
} from "./_lib/retailer-state";

export const metadata: Metadata = {
	title: "Seller Dashboard",
	description: "Manage your ShopWello store.",
};

export default async function RetailerDashboardPage() {
	const supabase = await createClient();

	// The layout guard guarantees a retailer/admin user is authenticated, so
	// `getUser()` cannot return null here without a redirect already firing.
	const {
		data: { user },
	} = await supabase.auth.getUser();

	const { data: retailer } = await supabase
		.from("retailers")
		.select("business_name, kyc_status, category")
		.eq("id", user!.id)
		.maybeSingle();

	const { data: application } = await supabase
		.from("retailer_applications")
		.select("status, step_completed, rejection_reason, updated_at")
		.eq("retailer_id", user!.id)
		.order("created_at", { ascending: false })
		.limit(1)
		.maybeSingle();

	const state = deriveRetailerState({
		businessName: retailer?.business_name,
		kycStatus: retailer?.kyc_status as KycStatus | null | undefined,
		applicationStatus: application?.status as
			| ApplicationStatus
			| null
			| undefined,
		stepCompleted: application?.step_completed,
		rejectionReason: application?.rejection_reason,
	});

	const BadgeIcon = state.statusBadge.Icon;

	return (
		<div className='min-h-screen bg-muted/20'>
			<RetailerHeader businessName={state.businessName} />

			<main className='mx-auto max-w-5xl space-y-8 px-6 py-10'>
				<section className='space-y-3'>
					<div className='flex flex-wrap items-center gap-3'>
						<h1 className='text-3xl font-bold tracking-tight'>
							Welcome back, {state.businessName}
						</h1>
						<Badge variant={state.statusBadge.variant}>
							<BadgeIcon className='size-3' />
							{state.statusBadge.label}
						</Badge>
					</div>
					<p className='text-sm text-muted-foreground'>{state.headerTagline}</p>
				</section>

				<section className='grid gap-4 md:grid-cols-2'>
					<Link href='/retailer/status' className='group'>
						<Card className='h-full transition-colors group-hover:border-primary/40'>
							<CardHeader>
								<CardTitle className='flex items-center gap-2'>
									<FileText className='size-4 text-muted-foreground' />
									Application Status
								</CardTitle>
								<CardDescription>{state.applicationCardCopy}</CardDescription>
							</CardHeader>
							<CardContent>
								<div className='flex items-center justify-between text-sm'>
									<span className='text-muted-foreground'>
										{state.applicationStepText}
									</span>
									<span className='inline-flex items-center gap-1 font-medium text-primary'>
										View details
										<ArrowRight className='size-3.5 transition-transform group-hover:translate-x-0.5' />
									</span>
								</div>
							</CardContent>
						</Card>
					</Link>

					<Card>
						<CardHeader>
							<CardTitle className='flex items-center gap-2'>
								<Box className='size-4 text-muted-foreground' />
								Next Steps
							</CardTitle>
							<CardDescription>{nextStepsSummary(state.stage)}</CardDescription>
						</CardHeader>
						<CardContent>
							<ul className='space-y-2.5 text-sm'>
								{state.nextSteps.map((step, i) => (
									<NextStepItem key={i} step={step} />
								))}
							</ul>
						</CardContent>
					</Card>
				</section>

				<section className='grid gap-4 md:grid-cols-2'>
					<ProductsCard
						copy={state.productsCardCopy}
						meta={state.productsCardMeta}
						locked={state.productsLocked}
					/>

					<Card>
						<CardHeader>
							<CardTitle className='flex items-center gap-2'>
								<Box className='size-4 text-muted-foreground' />
								Orders
							</CardTitle>
							<CardDescription>{state.ordersCardCopy}</CardDescription>
						</CardHeader>
						<CardContent>
							<p className='text-xs text-muted-foreground'>
								{state.ordersCardDetail}
							</p>
						</CardContent>
					</Card>
				</section>
			</main>
		</div>
	);
}

function nextStepsSummary(
	stage: ReturnType<typeof deriveRetailerState>["stage"],
): string {
	switch (stage) {
		case "draft":
			return "Finish these to submit your application.";
		case "submitted":
			return "Sit tight — here's what happens next.";
		case "approved":
			return "Your store is live. Here's what to expect.";
		case "rejected":
			return "Action needed before we can approve your store.";
		case "suspended":
			return "Your account is on hold.";
	}
}

function NextStepItem({ step }: { step: NextStep }) {
	const { Icon, iconClass, textClass } = renderBulletFor(step.state);
	return (
		<li className='flex items-start gap-2'>
			<Icon className={cn("mt-0.5 size-4 shrink-0", iconClass)} />
			<span className={textClass}>{step.text}</span>
		</li>
	);
}

function renderBulletFor(stepState: StepState): {
	Icon: typeof CheckCircle2;
	iconClass: string;
	textClass: string;
} {
	switch (stepState) {
		case "done":
			return {
				Icon: CheckCircle2,
				iconClass: "text-primary",
				textClass: "text-foreground",
			};
		case "current":
			return {
				Icon: Clock,
				iconClass: "text-foreground",
				textClass: "font-medium text-foreground",
			};
		case "upcoming":
			return {
				Icon: Circle,
				iconClass: "text-muted-foreground/40",
				textClass: "text-muted-foreground",
			};
		case "blocked":
			return {
				Icon: XCircle,
				iconClass: "text-destructive",
				textClass: "font-medium text-foreground",
			};
	}
}

function ProductsCard({
	copy,
	meta,
	locked,
}: {
	copy: string;
	meta: string;
	locked: boolean;
}) {
	const inner = (
		<Card
			className={cn(
				"h-full transition-colors",
				locked ? "opacity-60" : "group-hover:border-primary/40",
			)}
		>
			<CardHeader>
				<CardTitle className='flex items-center gap-2'>
					<Package className='size-4 text-muted-foreground' />
					Products
					{locked && <Lock className='ml-0.5 size-3 text-muted-foreground' />}
				</CardTitle>
				<CardDescription>{copy}</CardDescription>
			</CardHeader>
			<CardContent>
				<div className='flex items-center justify-between text-sm'>
					<span className='text-muted-foreground'>{meta}</span>
					{locked ? (
						<span className='inline-flex items-center gap-1 font-medium text-muted-foreground'>
							Locked
						</span>
					) : (
						<span className='inline-flex items-center gap-1 font-medium text-primary'>
							View products
							<ArrowRight className='size-3.5 transition-transform group-hover:translate-x-0.5' />
						</span>
					)}
				</div>
			</CardContent>
		</Card>
	);

	if (locked) {
		return (
			<div aria-disabled='true' className='cursor-not-allowed'>
				{inner}
			</div>
		);
	}

	return (
		<Link href='/retailer/products' className='group'>
			{inner}
		</Link>
	);
}
