import type { BillingPlan } from "@ride/contracts";

/**
 * RIDE Pricing Configuration
 * 
 * Single source of truth for all pricing across the application.
 * Both main and renderer processes should import from this module.
 */

export type Region = "in" | "intl";

export type PlanKind = "student" | "developer" | "team" | "enterprise";

export interface PlanPricing {
  id: string;
  name: string;
  price: number; // minor units (paise for INR, cents for USD)
  currency: "INR" | "USD";
  interval: "one-time" | "monthly" | "yearly";
  per: "project" | "seat" | "month" | "custom";
  description: string;
  features: readonly string[];
  contactSales?: boolean;
}

export interface RegionalPlans {
  student: PlanPricing;
  developer: PlanPricing;
  team: PlanPricing;
  enterprise: PlanPricing;
}

/**
 * India pricing (INR)
 * Student: ₹0/project (verified only)
 * Developer: ₹99/project
 * Team: ₹399/seat/month
 * Enterprise: Custom
 */
export const INDIA_PRICING: RegionalPlans = {
  student: {
    id: "student",
    name: "RIDE Student",
    price: 0,
    currency: "INR",
    interval: "one-time",
    per: "project",
    description: "₹0 — free for verified students",
    features: ["export", "deployment", "unlimited builds", "preview"],
  },
  developer: {
    id: "developer",
    name: "RIDE Developer",
    price: 9900, // ₹99 in paise
    currency: "INR",
    interval: "one-time",
    per: "project",
    description: "₹99 per project",
    features: [
      "export",
      "deployment",
      "unlimited builds",
      "preview",
      "ryzen-agent",
      "browser-agent",
      "computer-agent",
      "autonomous-development",
      "project-memory",
      "project-world-model",
      "smart-model-routing",
      "local-ai-optimization",
      "frogde-skills",
      "automations",
      "autonomous-testing",
      "advanced-git",
      "deployment-agent",
      "security-center",
      "agent-permissions",
      "developer-dashboard",
      "golden-developer",
      "better-marketplace",
      "developer-community",
      "commercial-mode",
      "professional-workspace",
      "personal-skill-library",
      "neural-cache",
      "template-studio",
      "advanced-integrations",
      "do-it-for-me",
    ],
  },
  team: {
    id: "team",
    name: "RIDE Team",
    price: 39900, // ₹399 in paise
    currency: "INR",
    interval: "monthly",
    per: "seat",
    description: "₹399 per seat / month",
    features: ["shared workspace", "collaboration", "roles & permissions", "git integration", "deployment approval"],
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    price: 0,
    currency: "INR",
    interval: "monthly",
    per: "custom",
    description: "Custom pricing",
    features: ["SSO/SAML", "custom SLAs", "dedicated infrastructure", "onboarding"],
    contactSales: true,
  },
};

/**
 * International pricing (USD)
 * Student: $2/project (verified only)
 * Developer: $3/project
 * Team: $10/seat/month
 * Enterprise: Custom
 */
export const INTERNATIONAL_PRICING: RegionalPlans = {
  student: {
    id: "student",
    name: "RIDE Student",
    price: 200, // $2 in cents
    currency: "USD",
    interval: "one-time",
    per: "project",
    description: "$2 per project",
    features: ["export", "deployment", "unlimited builds", "preview"],
  },
  developer: {
    id: "developer",
    name: "RIDE Developer",
    price: 300, // $3 in cents
    currency: "USD",
    interval: "one-time",
    per: "project",
    description: "$3 per project",
    features: [
      "export",
      "deployment",
      "unlimited builds",
      "preview",
      "ryzen-agent",
      "browser-agent",
      "computer-agent",
      "autonomous-development",
      "project-memory",
      "project-world-model",
      "smart-model-routing",
      "local-ai-optimization",
      "frogde-skills",
      "automations",
      "autonomous-testing",
      "advanced-git",
      "deployment-agent",
      "security-center",
      "agent-permissions",
      "developer-dashboard",
      "golden-developer",
      "better-marketplace",
      "developer-community",
      "commercial-mode",
      "professional-workspace",
      "personal-skill-library",
      "neural-cache",
      "template-studio",
      "advanced-integrations",
      "do-it-for-me",
    ],
  },
  team: {
    id: "team",
    name: "RIDE Team",
    price: 1000, // $10 in cents
    currency: "USD",
    interval: "monthly",
    per: "seat",
    description: "$10 per seat / month",
    features: ["shared workspace", "collaboration", "roles & permissions", "git integration", "deployment approval"],
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    price: 0,
    currency: "USD",
    interval: "monthly",
    per: "custom",
    description: "Custom pricing",
    features: ["SSO/SAML", "custom SLAs", "dedicated infrastructure", "onboarding"],
    contactSales: true,
  },
};

/**
 * Get pricing for a specific region
 */
export function getPricingForRegion(region: Region): RegionalPlans {
  return region === "in" ? INDIA_PRICING : INTERNATIONAL_PRICING;
}

/**
 * Get pricing for a specific plan in a region
 */
export function getPlanPrice(planKind: PlanKind, region: Region): PlanPricing {
  return getPricingForRegion(region)[planKind];
}

/**
 * Format price for display
 */
export function formatPrice(plan: PlanPricing): string {
  const symbol = plan.currency === "INR" ? "₹" : "$";
  const amount = plan.price / 100;
  const formatted = amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(2);
  return `${symbol}${formatted}`;
}

/**
 * Get period label for a plan
 */
export function getPeriodLabel(plan: PlanPricing): string {
  if (plan.contactSales) return "Custom";
  if (plan.per === "seat") return "/ seat / month";
  if (plan.interval === "monthly") return "/ month";
  return "/ project";
}

/**
 * Get full display string for a plan (e.g., "₹99 / project")
 */
export function getPlanDisplay(plan: PlanPricing): string {
  return `${formatPrice(plan)}${getPeriodLabel(plan)}`;
}

/**
 * Get all plans as array for pricing pages
 */
export function getAllPlans(region: Region): Array<{ kind: PlanKind } & PlanPricing> {
  const pricing = getPricingForRegion(region);
  return [
    { kind: "student", ...pricing.student },
    { kind: "developer", ...pricing.developer },
    { kind: "team", ...pricing.team },
    { kind: "enterprise", ...pricing.enterprise },
  ];
}

/**
 * Determine region from country code
 */
export function regionFromCountry(country?: string): Region {
  return country?.toUpperCase() === "IN" ? "in" : "intl";
}

/**
 * Get user's region from their account
 */
export function getUserRegion(user: { country?: string } | null | undefined): Region {
  return regionFromCountry(user?.country);
}

// Student Verification Service
export * from "./studentVerification";