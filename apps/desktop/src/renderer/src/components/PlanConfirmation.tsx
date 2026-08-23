import { ArrowLeft, ArrowRight, Check, Crown, Lock, MousePointerClick, Shield, Sparkles, Zap, ExternalLink, AlertCircle } from "lucide-react";
import { useState } from "react";
import { formatPrice, getPeriodLabel, getUserRegion, getPricingForRegion } from "@ride/pricing";
import { useAuth } from "../lib/hooks";

type PlanType = "basic" | "student" | "developer";

interface PlanConfirmationProps {
  plan: PlanType;
  onConfirm: () => void;
  onBack: () => void;
}

export function PlanConfirmation({ plan, onConfirm, onBack }: PlanConfirmationProps) {
  const [agreed, setAgreed] = useState(false);
  const auth = useAuth();
  const region = getUserRegion(auth.user);
  const pricing = getPricingForRegion(region);

  const studentPriceStr = pricing.student.price === 0 ? "Free" : formatPrice(pricing.student);
  const studentPeriodStr = pricing.student.price === 0 ? "/verified students" : "/project";

  const developerPriceStr = formatPrice(pricing.developer);
  const developerPeriodStr = getPeriodLabel(pricing.developer);

  const planDetails: Record<PlanType, {
    name: string;
    price: string;
    period: string;
    features: string[];
    badge?: string;
    ctaText: string;
    description: string;
    warning?: string;
  }> = {
    basic: {
      name: "BASIC",
      price: "Free",
      period: "/forever",
      features: [
        "RIDE IDE with editor, terminal, preview",
        "Project creation & templates",
        "Git integration & marketplace",
        "FRODGE: 20–30 prompts/day",
        "Community access",
        "Deployment: Hostinger only",
      ],
      ctaText: "Start with Basic",
      description: "Perfect for trying RIDE and learning the basics.",
    },
    student: {
      name: "STUDENT",
      price: studentPriceStr,
      period: studentPeriodStr,
      badge: "7-day RYZEN trial included",
      features: [
        "Everything in Basic",
        "FRODGE: unlimited under fair use",
        "RYZEN: 7-day trial (Browser + Computer Agent)",
        "Student community & challenges",
        "Student creator benefits",
        "Deployment: Hostinger only",
      ],
      ctaText: "Verify as Student",
      description: `Free for verified students. 7-day RYZEN trial included.`,
      warning: "Requires university email or student ID verification.",
    },
    developer: {
      name: "DEVELOPER",
      price: developerPriceStr,
      period: developerPeriodStr,
      badge: "Full RYZEN + Any Provider Deployment",
      features: [
        "Everything in Basic & Student",
        "Full FRODGE (unlimited)",
        "Full RYZEN (Browser + Computer Agent)",
        "Advanced browser automation",
        "Computer-use capabilities",
        "Developer verification & Golden badge",
        "70/30 template revenue share",
        "Advanced agent capabilities",
        "Deployment: Any provider (AWS, Vercel, Netlify, etc.)",
      ],
      ctaText: "Continue as Developer",
      description: `Full RIDE + full RYZEN + deploy anywhere for professional development.`,
      warning: `One-time charge of ${developerPriceStr} per project. Cancel anytime.`,
    },
  };

  const details = planDetails[plan];

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto bg-canvas p-6">
      <div className="w-full max-w-md mx-auto">
        <div className="mb-6 text-center">
          <button onClick={onBack} className="mb-4 flex h-7 items-center gap-1.5 text-[11px] text-mute hover:text-body ride-focus-ring">
            <ArrowLeft className="h-3 w-3" /> Back to plans
          </button>
          <div className="mb-4">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${details.badge ? "bg-primary/10 text-primary" : "bg-canvas-soft text-mute"}`}>
              {details.badge || "Standard plan"}
            </span>
            <h1 className="font-mono text-xl font-bold text-ink">{details.name}</h1>
            <div className="mt-2 flex items-baseline gap-1">
              <span className="text-2xl font-bold text-ink">{details.price}</span>
              <span className="text-mute text-sm">{details.period}</span>
            </div>
          </div>
          <p className="text-sm text-mute">{details.description}</p>

          <div className="mt-5 rounded-lg border border-hairline bg-canvas-soft/50 p-4">
            <h3 className="font-mono text-sm font-medium text-ink mb-3">What's included:</h3>
            <ul className="space-y-2" role="list">
              {details.features.map((feature, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-body">
                  <Check className="h-4 w-4 text-success flex-shrink-0 mt-0.5" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          {details.warning && (
            <div className="mt-4 rounded-lg border border-warning/30 bg-warning/10 p-3 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-warning flex-shrink-0 mt-0.5" />
              <span className="text-sm text-warning">{details.warning}</span>
            </div>
          )}

          <div className="mt-6 space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-hairline text-primary focus:ring-primary/20"
              />
              <span className="text-sm text-body">
                I understand this will set my plan to <strong>{details.name}</strong>.
              </span>
            </label>

            <button
              onClick={onConfirm}
              disabled={!agreed}
              className="w-full h-10 rounded-md bg-primary text-on-primary font-medium text-sm transition-opacity hover:opacity-90 disabled:opacity-40 ride-focus-ring"
            >
              {details.ctaText}
              <ArrowRight className="h-3.5 w-3.5 ml-1" />
            </button>
          </div>

          <p className="mt-4 text-center text-[11px] text-mute">
            You can change your plan anytime from the dashboard. No lock-in.
          </p>
        </div>
      </div>
    </div>
  );
}