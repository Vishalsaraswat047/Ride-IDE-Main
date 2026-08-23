import { ArrowRight, Check, Crown, Lock, MousePointerClick, Shield, Sparkles, Zap, ExternalLink, Globe, Server } from "lucide-react";
import { useState } from "react";
import { formatPrice, getPeriodLabel, getUserRegion, getPricingForRegion } from "@ride/pricing";
import { useAuth } from "../lib/hooks";

type PlanType = "basic" | "student" | "developer";

interface PlanFeatures {
  name: string;
  price: string;
  pricePeriod: string;
  description: string;
  features: string[];
  ctaText: string;
  ctaVariant: "primary" | "secondary" | "ghost";
  highlight?: boolean;
  badge?: string;
}

interface PlanSelectionProps {
  onSelect: (plan: PlanType) => void;
}

export function PlanSelection({ onSelect }: PlanSelectionProps) {
  const [hovered, setHovered] = useState<PlanType | null>(null);
  const auth = useAuth();
  const region = getUserRegion(auth.user);
  const pricing = getPricingForRegion(region);

  const studentPriceStr = pricing.student.price === 0 ? "Free" : formatPrice(pricing.student);
  const studentPeriodStr = pricing.student.price === 0 ? "/verified students" : "/project";

  const developerPriceStr = formatPrice(pricing.developer);
  const developerPeriodStr = getPeriodLabel(pricing.developer);

  const dynamicPlans: Record<PlanType, PlanFeatures> = {
    basic: {
      name: "BASIC",
      price: "Free",
      pricePeriod: "/forever",
      description: "For anyone trying RIDE",
      features: [
        "RIDE IDE",
        "Project creation",
        "Code editor",
        "Terminal",
        "Preview",
        "Basic development tools",
        "FRODGE: 20–30 prompts/day",
        "Community access",
        "Basic AI features",
        "Deployment: Hostinger only",
      ],
      ctaText: "Continue with Basic",
      ctaVariant: "secondary",
    },
    student: {
      name: "STUDENT",
      price: studentPriceStr,
      pricePeriod: studentPeriodStr,
      description: "Free for verified students",
      features: [
        "Everything in Basic",
        "FRODGE: free/unlimited under fair use",
        "Advanced student features",
        "Student community",
        "Student creator benefits",
        "RYZEN: 7-day trial",
        "Browser Agent during trial",
        "Computer-use during trial",
        "Deployment: Hostinger only",
      ],
      ctaText: "Verify as Student",
      ctaVariant: "primary",
      badge: "7-day RYZEN trial",
    },
    developer: {
      name: "DEVELOPER",
      price: developerPriceStr,
      pricePeriod: developerPeriodStr,
      description: "Professional AI development",
      features: [
        "Everything in Basic",
        "Full FRODGE",
        "Full RYZEN",
        "Browser Agent",
        "Computer Agent",
        "Advanced browser automation",
        "Advanced agent capabilities",
        "Developer verification",
        "Golden Developer badge",
        "Higher template reach",
        "70/30 template revenue share",
        "Deployment: Any provider (AWS, Vercel, Netlify, etc.)",
      ],
      ctaText: "Continue as Developer",
      ctaVariant: "primary",
      highlight: true,
    },
  };

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto bg-canvas p-6">
      <div className="w-full max-w-5xl mx-auto">
        <div className="mb-8 text-center">
          <h1 className="font-mono text-xl font-bold text-ink">Choose your RIDE experience</h1>
          <p className="mt-2 text-mute max-w-2xl mx-auto">
            All plans start with the same core IDE. Unlock more AI power as you grow.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-5xl mx-auto">
          {Object.entries(dynamicPlans).map(([key, plan]) => (
            <PlanCard
              key={key}
              plan={plan}
              planKey={key as PlanType}
              isHovered={hovered === key}
              onHover={() => setHovered(key as PlanType)}
              onLeave={() => setHovered(null)}
              onSelect={() => onSelect(key as PlanType)}
            />
          ))}
        </div>

        <div className="mt-8 text-center text-sm text-mute">
          <p>All plans include the core RIDE IDE: editor, terminal, preview, git, templates, and marketplace.</p>
          <p className="mt-1">Switch plans anytime from the dashboard. No lock-in.</p>
        </div>
      </div>
    </div>
  );
}

function PlanCard({ plan, planKey, isHovered, onHover, onLeave, onSelect }: {
  plan: PlanFeatures;
  planKey: PlanType;
  isHovered: boolean;
  onHover: () => void;
  onLeave: () => void;
  onSelect: () => void;
}) {
  const isStudent = planKey === "student";
  const isDeveloper = planKey === "developer";

  return (
    <div
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      className={`relative flex flex-col h-full rounded-xl border transition-all duration-200 ${
        plan.highlight
          ? "border-primary/50 bg-primary/5 shadow-[0_0_0_1px_rgb(59,130,246)]"
          : "border-hairline bg-canvas-soft/50"
      } ${isHovered ? "shadow-level-3" : "shadow-level-1"} ${isDeveloper && "ring-1 ring-primary/20"}`}
    >
      {plan.badge && (
        <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-semibold text-on-primary bg-primary">
          {plan.badge}
        </div>
      )}

      <div className="p-6 flex flex-col h-full">
        <div className="mb-4">
          <h3 className="font-mono text-lg font-bold text-ink">{plan.name}</h3>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-bold text-ink">{plan.price}</span>
            <span className="text-mute text-sm">{plan.pricePeriod}</span>
          </div>
        </div>

        <p className="text-sm text-mute mb-5">{plan.description}</p>

        <ul className="flex-1 space-y-2.5 mb-5" role="list">
          {plan.features.map((feature, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm text-body">
              <Check className="h-4 w-4 text-success flex-shrink-0 mt-0.5" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>

        <button
          onClick={onSelect}
          className={`w-full h-10 rounded-md font-medium text-sm transition-all ride-focus-ring ${
            plan.ctaVariant === "primary"
              ? "bg-primary text-on-primary hover:opacity-90"
              : plan.ctaVariant === "secondary"
              ? "bg-canvas-soft text-ink hover:bg-canvas-soft-2 border border-hairline"
              : "text-link hover:underline"
          }`}
        >
          {plan.ctaText}
          <ArrowRight className="h-3.5 w-3.5 ml-1" />
        </button>

        {isStudent && (
          <div className="mt-3 pt-3 border-t border-hairline">
            <p className="text-[11px] text-mute text-center">
              <ExternalLink className="h-3 w-3 inline" /> Verify your student status to unlock the Student plan and get a 7-day RYZEN trial.
            </p>
          </div>
        )}

        {isDeveloper && (
          <div className="mt-3 pt-3 border-t border-hairline">
            <div className="flex items-center justify-center gap-2 text-[11px] text-mute mb-2">
              <Shield className="h-3 w-3" /> Developer verification available
            </div>
            <p className="text-[10px] text-center text-mute">
              Unlock Golden Developer badge, 70/30 marketplace revenue, and advanced features.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}