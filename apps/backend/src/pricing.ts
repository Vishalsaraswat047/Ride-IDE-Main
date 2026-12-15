export type Region = "in" | "intl";

const GST_RATE = 0.18;

function computeTax(amountMinor: number): number {
  return Math.round(amountMinor * GST_RATE);
}

export type PlanKind =
  | "basic" | "starter" | "pro" | "power"
  | "student" | "developer" | "team" | "agency" | "enterprise";

export interface PlanPrice {
  /** Minor units: paise (INR) or cents (USD). */
  inPaise: number;
  intlMinor: number;
  currencyIn: "INR";
  currencyIntl: "USD";
  period: "project" | "seat_month" | "month" | "custom";
  minimumSeats?: number;
}

export interface Plan {
  kind: PlanKind;
  name: string;
  tagline: string;
  /** What the plan gates — project shipping (export/production) or workspace access. */
  price: PlanPrice;
  features: string[];
  /** Monthly task credits included in the plan. */
  credits?: number;
  highlight?: boolean;
}

/**
 * RIDE pricing ladder — 2026 task-based credits (mirrors packages/pricing).
 *
 *   Basic   → Free          · 100 credits / month
 *   Starter → ₹299 / $7.99  · 1,000 credits / month
 *   Pro     → ₹799 / $19.99 · 3,500 credits / month
 *   Power   → ₹1,999 / $39.99 · 10,000 credits / month
 *
 * Chat is free. Credits are charged once per task, never per model call.
 * Verified Indian students get a 30-day Power trial, then must pick a plan.
 */
export const PLANS: readonly Plan[] = [
  {
    kind: "basic",
    name: "Basic",
    tagline: "Free · chat + 100 task credits / month",
    credits: 100,
    price: { inPaise: 0, intlMinor: 0, currencyIn: "INR", currencyIntl: "USD", period: "month" },
    features: [
      "Free chat",
      "Computer control, browser and files",
      "Basic desktop automation",
      "Basic models and skills",
      "100 task credits / month",
    ],
  },
  {
    kind: "starter",
    name: "Starter",
    tagline: "₹299 / month · $7.99 intl · everyday automation",
    credits: 1000,
    price: { inPaise: 29900, intlMinor: 799, currencyIn: "INR", currencyIntl: "USD", period: "month" },
    features: [
      "Everything in Basic",
      "Everyday coding",
      "Browser tasks",
      "Email workflows",
      "Light automation",
      "1,000 task credits / month",
    ],
  },
  {
    kind: "pro",
    name: "Pro",
    tagline: "₹799 / month · $19.99 intl · most popular",
    credits: 3500,
    highlight: true,
    price: { inPaise: 79900, intlMinor: 1999, currencyIn: "INR", currencyIntl: "USD", period: "month" },
    features: [
      "Everything in Starter",
      "Advanced coding and reasoning",
      "Long-running tasks",
      "Multi-app workflows",
      "Website and app creation",
      "Advanced verification",
      "3,500 task credits / month",
    ],
  },
  {
    kind: "power",
    name: "Power",
    tagline: "₹1,999 / month · $39.99 intl · 1 month free for students",
    credits: 10000,
    price: { inPaise: 199900, intlMinor: 3999, currencyIn: "INR", currencyIntl: "USD", period: "month" },
    features: [
      "Everything in Pro",
      "High-capability models",
      "Multi-agent execution",
      "Parallel tasks",
      "Large projects and deep research",
      "Advanced computer automation",
      "10,000 task credits / month",
    ],
  },
  {
    kind: "team",
    name: "Team",
    tagline: "Shared workspace — ₹5,000–₹8,000 / month",
    credits: 10000,
    price: { inPaise: 500000, intlMinor: 29900, currencyIn: "INR", currencyIntl: "USD", period: "seat_month", minimumSeats: 1 },
    features: [
      "Everything in Power",
      "Shared workspace, skills and project memory",
      "Role-based permissions and admin console",
      "Centralized billing and usage controls",
      "Audit logs and SSO",
    ],
  },
  {
    kind: "enterprise",
    name: "Enterprise",
    tagline: "Custom pricing for large teams, universities and companies.",
    price: { inPaise: 0, intlMinor: 0, currencyIn: "INR", currencyIntl: "USD", period: "custom" },
    features: [
      "On-premise / private cloud deployment",
      "Private model infrastructure and registry",
      "SSO/SAML, SCIM, RBAC, audit trails",
      "Organization-wide policy engine",
      "Dedicated compute, SLA, security reviews",
    ],
  },
];

/**
 * Retired plan ids still referenced by product SKUs and older subscriptions.
 * They are not shown in the pricing ladder, but `priceFor` must keep working.
 */
const LEGACY_PLANS: readonly Plan[] = [
  {
    kind: "student",
    name: "Student (legacy)",
    tagline: "Retired — replaced by the 30-day Power trial.",
    credits: 10000,
    price: { inPaise: 0, intlMinor: 500, currencyIn: "INR", currencyIntl: "USD", period: "month" },
    features: ["30-day Power trial for verified Indian students"],
  },
  {
    kind: "developer",
    name: "Developer (legacy)",
    tagline: "Retired — renamed to Pro.",
    credits: 3500,
    price: { inPaise: 79900, intlMinor: 1999, currencyIn: "INR", currencyIntl: "USD", period: "month" },
    features: ["Equivalent to Pro"],
  },
  {
    kind: "agency",
    name: "Agency",
    tagline: "Multiple client workspaces, white-label, priority support.",
    credits: 10000,
    price: { inPaise: 99900, intlMinor: 2500, currencyIn: "INR", currencyIntl: "USD", period: "seat_month", minimumSeats: 1 },
    features: ["Everything in Team", "Multiple client workspaces", "White-label", "Priority support"],
  },
];

export function getPlan(kind: PlanKind): Plan {
  const plan = PLANS.find((p) => p.kind === kind) ?? LEGACY_PLANS.find((p) => p.kind === kind);
  if (!plan) throw new Error(`Unknown plan: ${kind}`);
  return plan;
}

export interface PricedPlan extends Plan {
  priceMinor: number;
  currency: "INR" | "USD";
  symbol: string;
  taxMinor: number;
  /** Human label: "₹299 / month". */
  display: string;
  /** Invoice number prefix, e.g. "₹299" / "$7.99". */
  short: string;
}

export function regionFor(req: { headers: Record<string, string | string[] | undefined>; ip?: string }): Region {
  const header = pickHeader(req.headers["x-region"] ?? req.headers["region"]);
  if (header === "intl" || header === "us" || header === "global") return "intl";
  if (process.env.RIDE_REGION === "intl") return "intl";
  return "in";
}

function pickHeader(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

export function priceFor(planKind: PlanKind, region: Region): PricedPlan {
  const plan = getPlan(planKind);
  const intl = region === "intl";
  const priceMinor = intl ? plan.price.intlMinor : plan.price.inPaise;
  const currency = intl ? plan.price.currencyIntl : plan.price.currencyIn;
  const symbol = intl ? "$" : "₹";
  const taxMinor = currency === "INR" ? computeTax(priceMinor) : Math.round(priceMinor * 0.18);
  const per =
    plan.price.period === "seat_month" ? " / seat / month" : plan.price.period === "month" ? " / month" : plan.price.period === "project" ? " / project" : "";
  const fmt = intl ? (priceMinor / 100).toFixed(priceMinor % 100 === 0 ? 0 : 2) : (priceMinor / 100).toLocaleString("en-IN");
  return {
    ...plan,
    priceMinor,
    currency,
    symbol,
    taxMinor,
    display: `${symbol}${fmt}${per}`,
    short: `${symbol}${fmt}`,
  };
}

/** Seat example table (Team plan) for docs/UI — mirrors the pricing page. */
export function teamSeatExamples(region: Region): Array<{ seats: number; label: string; total: string }> {
  const intl = region === "intl";
  const seats = [2, 3, 5, 10, 20];
  return seats.map((n) => {
    const perPaise = intl ? 29900 : 500000;
    const per = perPaise / 100;
    const total = per * n;
    const fmt = intl ? `$${total}` : `₹${total.toLocaleString("en-IN")}`;
    return { seats: n, label: fmt, total: `${fmt}/mo` };
  });
}
