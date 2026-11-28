import {
  CheckCircle2,
  Clock,
  FileText,
  PauseCircle,
  XCircle,
  type LucideIcon,
} from "lucide-react";

/**
 * Single source of truth for everything the retailer console renders
 * about "where the retailer is in their lifecycle". Both `/retailer` and
 * `/retailer/status` consume this so their copy, badges, and step lists
 * cannot drift out of sync.
 *
 * Stage precedence (first match wins):
 *   1. kyc = suspended               -> suspended
 *   2. kyc = rejected OR app = rejected -> rejected
 *   3. app = approved OR kyc = verified -> approved
 *   4. app = submitted               -> submitted
 *   5. otherwise                     -> draft
 *
 * We intentionally treat "approved but kyc not yet flipped" and the
 * future "approved + catalog" / "approved + orders" cases identically
 * for MVP — product and order counts aren't wired yet.
 */

export type KycStatus =
  | "pending_review"
  | "verified"
  | "rejected"
  | "suspended";

export type ApplicationStatus =
  | "in_progress"
  | "submitted"
  | "approved"
  | "rejected";

export type RetailerStage =
  | "draft"
  | "submitted"
  | "approved"
  | "rejected"
  | "suspended";

export type StepState = "done" | "current" | "upcoming" | "blocked";

export type NextStep = { text: string; state: StepState };

export type ApplicationStep = {
  n: number;
  title: string;
  description: string;
  state: StepState;
};

export type BadgeVariant =
  | "default"
  | "secondary"
  | "destructive"
  | "outline";

export type RetailerState = {
  stage: RetailerStage;
  businessName: string;

  statusBadge: { label: string; variant: BadgeVariant; Icon: LucideIcon };

  /** Copy shown under the big welcome heading on the dashboard. */
  headerTagline: string;

  /** Application Status card on `/retailer`. */
  applicationCardCopy: string;
  applicationStepText: string;

  /** Bulleted "Next Steps" card on `/retailer`. */
  nextSteps: NextStep[];

  /** Products card on `/retailer`. */
  productsCardCopy: string;
  productsCardMeta: string;
  /** When true the dashboard should render the Products card as disabled. */
  productsLocked: boolean;

  /** Orders card on `/retailer`. */
  ordersCardCopy: string;
  ordersCardDetail: string;

  /** Header tagline used by `/retailer/status`. */
  statusPageTagline: string;

  /** 4-step list used by `/retailer/status`. */
  applicationSteps: ApplicationStep[];

  /** Rejection reason, surfaced only on `/retailer/status`. */
  rejectionReason: string | null;
};

type DeriveInput = {
  businessName: string | null | undefined;
  kycStatus: KycStatus | null | undefined;
  applicationStatus: ApplicationStatus | null | undefined;
  stepCompleted: number | null | undefined;
  rejectionReason: string | null | undefined;
};

const APPLICATION_STEP_DEFS: ReadonlyArray<Omit<ApplicationStep, "state">> = [
  {
    n: 1,
    title: "Account created",
    description: "Business details captured.",
  },
  {
    n: 2,
    title: "Documents uploaded",
    description: "Proof of identity & CAC (coming soon).",
  },
  {
    n: 3,
    title: "Bank details added",
    description: "So we can pay you out (coming soon).",
  },
  {
    n: 4,
    title: "Review complete",
    description: "KYC verified by the ShopWello team.",
  },
];

export function deriveRetailerStage(input: {
  kycStatus: KycStatus | null | undefined;
  applicationStatus: ApplicationStatus | null | undefined;
}): RetailerStage {
  const kyc = input.kycStatus ?? "pending_review";
  const app = input.applicationStatus ?? "in_progress";

  if (kyc === "suspended") return "suspended";
  if (kyc === "rejected" || app === "rejected") return "rejected";
  if (app === "approved" || kyc === "verified") return "approved";
  if (app === "submitted") return "submitted";
  return "draft";
}

export function deriveRetailerState(input: DeriveInput): RetailerState {
  const stage = deriveRetailerStage(input);
  const businessName = input.businessName?.trim() || "your store";
  const currentStep = Math.max(
    1,
    Math.min(APPLICATION_STEP_DEFS.length, input.stepCompleted ?? 1),
  );

  return {
    stage,
    businessName,
    statusBadge: buildStatusBadge(stage),
    headerTagline: buildHeaderTagline(stage),
    applicationCardCopy: buildApplicationCardCopy(stage, input.rejectionReason),
    applicationStepText: buildApplicationStepText(stage, currentStep),
    nextSteps: buildNextSteps(stage),
    productsCardCopy: buildProductsCardCopy(stage),
    productsCardMeta: buildProductsCardMeta(stage),
    productsLocked: stage !== "approved",
    ordersCardCopy: buildOrdersCardCopy(stage),
    ordersCardDetail: buildOrdersCardDetail(stage),
    statusPageTagline: buildStatusPageTagline(stage),
    applicationSteps: buildApplicationSteps(stage, currentStep),
    rejectionReason:
      stage === "rejected"
        ? input.rejectionReason?.trim() || null
        : null,
  };
}

function buildStatusBadge(stage: RetailerStage): RetailerState["statusBadge"] {
  switch (stage) {
    case "draft":
      return { label: "In Progress", variant: "secondary", Icon: FileText };
    case "submitted":
      return { label: "Under Review", variant: "secondary", Icon: Clock };
    case "approved":
      return { label: "Verified", variant: "default", Icon: CheckCircle2 };
    case "rejected":
      return { label: "Rejected", variant: "destructive", Icon: XCircle };
    case "suspended":
      return { label: "Suspended", variant: "destructive", Icon: PauseCircle };
  }
}

function buildHeaderTagline(stage: RetailerStage): string {
  switch (stage) {
    case "draft":
      return "Finish your application so we can review your store.";
    case "submitted":
      return "Your application is under review. We typically respond within 24–48 hours.";
    case "approved":
      return "Your store is live. Our team manages your catalog so you can focus on selling.";
    case "rejected":
      return "Your application was rejected. Review the feedback and update your details.";
    case "suspended":
      return "Your store has been suspended. Contact support for next steps.";
  }
}

function buildApplicationCardCopy(
  stage: RetailerStage,
  rejectionReason: string | null | undefined,
): string {
  switch (stage) {
    case "draft":
      return "In progress — complete your profile.";
    case "submitted":
      return "Submitted — awaiting review.";
    case "approved":
      return "Approved — you're all set.";
    case "rejected":
      return rejectionReason?.trim() || "Action required — see details.";
    case "suspended":
      return "Store suspended — contact support.";
  }
}

function buildApplicationStepText(
  stage: RetailerStage,
  currentStep: number,
): string {
  const total = APPLICATION_STEP_DEFS.length;
  switch (stage) {
    case "draft":
      return `Step ${currentStep} of ${total}`;
    case "submitted":
      return "Awaiting review";
    case "approved":
      return "Complete";
    case "rejected":
      return "Needs changes";
    case "suspended":
      return "Suspended";
  }
}

function buildNextSteps(stage: RetailerStage): NextStep[] {
  switch (stage) {
    case "draft":
      return [
        { text: "Complete your business details", state: "current" },
        { text: "Submit your application for review", state: "upcoming" },
        { text: "KYC approval by the ShopWello team", state: "upcoming" },
      ];
    case "submitted":
      return [
        { text: "Application submitted", state: "done" },
        { text: "KYC review in progress (1–2 business days)", state: "current" },
        { text: "We'll email you once a decision is made", state: "upcoming" },
      ];
    case "approved":
      return [
        { text: "Application approved", state: "done" },
        { text: "Our team is preparing your product catalog", state: "current" },
        { text: "Start receiving orders from shoppers", state: "upcoming" },
      ];
    case "rejected":
      return [
        { text: "Application rejected — review the reason below", state: "blocked" },
        { text: "Update your details and reapply", state: "current" },
      ];
    case "suspended":
      return [
        { text: "Account suspended by ShopWello", state: "blocked" },
        { text: "Contact support to resolve", state: "current" },
      ];
  }
}

function buildProductsCardCopy(stage: RetailerStage): string {
  switch (stage) {
    case "draft":
    case "submitted":
      return "Available once your application is approved.";
    case "approved":
      return "View what's live under your store. Our team uploads your catalog for you.";
    case "rejected":
      return "Your catalog is unavailable while your application is rejected.";
    case "suspended":
      return "Your catalog is hidden while your store is suspended.";
  }
}

function buildProductsCardMeta(stage: RetailerStage): string {
  switch (stage) {
    case "approved":
      return "Read-only catalog";
    case "draft":
    case "submitted":
      return "Unlocks after approval";
    case "rejected":
    case "suspended":
      return "Unavailable";
  }
}

function buildOrdersCardCopy(stage: RetailerStage): string {
  switch (stage) {
    case "approved":
      return "No orders yet.";
    case "draft":
    case "submitted":
      return "Available once your store is live.";
    case "rejected":
    case "suspended":
      return "Orders are paused.";
  }
}

function buildOrdersCardDetail(stage: RetailerStage): string {
  switch (stage) {
    case "approved":
      return "Orders will appear here once shoppers start buying.";
    case "draft":
    case "submitted":
      return "We'll enable orders as soon as your KYC is verified.";
    case "rejected":
      return "Resolve the issues flagged by our team to re-enable orders.";
    case "suspended":
      return "Contact support to reinstate your store.";
  }
}

function buildStatusPageTagline(stage: RetailerStage): string {
  switch (stage) {
    case "draft":
      return "Complete the remaining steps to submit your application.";
    case "submitted":
      return "Your application is under review. We'll email you when a decision is made.";
    case "approved":
      return "You're approved — your store is live and your catalog is managed by our team.";
    case "rejected":
      return "Your application needs changes before it can be approved.";
    case "suspended":
      return "Your store is suspended. Please contact support for next steps.";
  }
}

function buildApplicationSteps(
  stage: RetailerStage,
  currentStep: number,
): ApplicationStep[] {
  return APPLICATION_STEP_DEFS.map((def) => ({
    ...def,
    state: stepStateFor(stage, currentStep, def.n),
  }));
}

function stepStateFor(
  stage: RetailerStage,
  currentStep: number,
  stepN: number,
): StepState {
  if (stage === "approved" || stage === "suspended") {
    // Post-approval stages: the whole onboarding is behind the retailer.
    return "done";
  }
  if (stage === "submitted") {
    // Everything before "Review complete" is done; step 4 is in review.
    return stepN < 4 ? "done" : "current";
  }
  if (stage === "rejected") {
    // The steps the retailer managed to complete are done; the one they
    // were working on when the rejection landed is blocked.
    if (stepN < currentStep) return "done";
    if (stepN === currentStep) return "blocked";
    return "upcoming";
  }
  // draft
  if (stepN < currentStep) return "done";
  if (stepN === currentStep) return "current";
  return "upcoming";
}
