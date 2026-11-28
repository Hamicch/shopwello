import type { Metadata } from "next";
import Link from "next/link";
import {
	ArrowLeft,
	CheckCircle2,
	Circle,
	Clock,
	PauseCircle,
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

import { RetailerHeader } from "../_components/retailer-header";
import {
	deriveRetailerState,
	type ApplicationStatus,
	type ApplicationStep,
	type KycStatus,
	type RetailerStage,
	type StepState,
} from "../_lib/retailer-state";

export const metadata: Metadata = {
	title: "Application Status",
	description: "Track your ShopWello seller application.",
};

export default async function RetailerStatusPage() {
	const supabase = await createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();

	const { data: retailer } = await supabase
		.from("retailers")
		.select("business_name, kyc_status")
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
	const progressCopy = progressSubtitleFor(state.stage, state.applicationSteps);

	return (
		<div className='min-h-screen bg-muted/20'>
			<RetailerHeader businessName={state.businessName} />

			<main className='mx-auto max-w-3xl space-y-8 px-6 py-10'>
				<div>
					<Link
						href='/retailer'
						className='inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground'
					>
						<ArrowLeft className='size-3.5' />
						Back to dashboard
					</Link>
					<div className='mt-3 flex flex-wrap items-center gap-3'>
						<h1 className='text-3xl font-bold tracking-tight'>
							Application Status
						</h1>
						<Badge variant={state.statusBadge.variant}>
							<BadgeIcon className='size-3' />
							{state.statusBadge.label}
						</Badge>
					</div>
					<p className='mt-2 text-sm text-muted-foreground'>
						{state.statusPageTagline}
					</p>
				</div>

				{state.stage === "rejected" && (
					<Card className='border-destructive/30 bg-destructive/5'>
						<CardHeader>
							<CardTitle className='flex items-center gap-2 text-destructive'>
								<XCircle className='size-4' />
								Reason for rejection
							</CardTitle>
						</CardHeader>
						<CardContent>
							<p className='text-sm'>
								{state.rejectionReason ||
									"Our team flagged one or more items on your application. Please reach out to support for the full details."}
							</p>
						</CardContent>
					</Card>
				)}

				{state.stage === "suspended" && (
					<Card className='border-destructive/30 bg-destructive/5'>
						<CardHeader>
							<CardTitle className='flex items-center gap-2 text-destructive'>
								<PauseCircle className='size-4' />
								Store suspended
							</CardTitle>
						</CardHeader>
						<CardContent>
							<p className='text-sm'>
								Your store is temporarily hidden from shoppers and orders are
								paused. Contact support to resolve the issue and have your store
								reinstated.
							</p>
						</CardContent>
					</Card>
				)}

				<Card>
					<CardHeader>
						<CardTitle>Progress</CardTitle>
						<CardDescription>{progressCopy}</CardDescription>
					</CardHeader>
					<CardContent>
						<ol className='space-y-4'>
							{state.applicationSteps.map((step) => (
								<ApplicationStepRow key={step.n} step={step} />
							))}
						</ol>
					</CardContent>
				</Card>
			</main>
		</div>
	);
}

function ApplicationStepRow({ step }: { step: ApplicationStep }) {
	const { Icon, iconClass, titleClass, descriptionClass } = renderStepStyle(
		step.state,
	);

	return (
		<li className='flex items-start gap-3'>
			<Icon className={cn("mt-0.5 size-5 shrink-0", iconClass)} />
			<div>
				<p className={titleClass}>{step.title}</p>
				<p className={descriptionClass}>{step.description}</p>
			</div>
		</li>
	);
}

function renderStepStyle(stepState: StepState): {
	Icon: typeof CheckCircle2;
	iconClass: string;
	titleClass: string;
	descriptionClass: string;
} {
	switch (stepState) {
		case "done":
			return {
				Icon: CheckCircle2,
				iconClass: "text-primary",
				titleClass: "font-medium text-foreground",
				descriptionClass: "text-xs text-muted-foreground",
			};
		case "current":
			return {
				Icon: Clock,
				iconClass: "text-foreground",
				titleClass: "font-medium text-foreground",
				descriptionClass: "text-xs text-muted-foreground",
			};
		case "upcoming":
			return {
				Icon: Circle,
				iconClass: "text-muted-foreground/40",
				titleClass: "font-medium text-muted-foreground",
				descriptionClass: "text-xs text-muted-foreground",
			};
		case "blocked":
			return {
				Icon: XCircle,
				iconClass: "text-destructive",
				titleClass: "font-medium text-foreground",
				descriptionClass: "text-xs text-destructive",
			};
	}
}

function progressSubtitleFor(
	stage: RetailerStage,
	steps: ApplicationStep[],
): string {
	const total = steps.length;
	switch (stage) {
		case "draft": {
			const current = steps.find((s) => s.state === "current");
			return current
				? `Step ${current.n} of ${total} — ${current.title}`
				: `Step 1 of ${total}`;
		}
		case "submitted":
			return `All ${total} steps captured — awaiting KYC review.`;
		case "approved":
			return `All ${total} steps complete.`;
		case "rejected": {
			const blocked = steps.find((s) => s.state === "blocked");
			return blocked
				? `Blocked at step ${blocked.n} of ${total} — ${blocked.title}`
				: "Action required.";
		}
		case "suspended":
			return "Your store is suspended.";
	}
}
