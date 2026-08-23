import { 
  Crown, 
  Shield, 
  Zap, 
  MousePointerClick, 
  Crown as CrownIcon,
  Settings, 
  ArrowRight, 
  CheckCircle, 
  AlertCircle, 
  Clock, 
  Zap as ZapIcon,
  MousePointerClick as MouseIcon,
  Shield as ShieldIcon,
  Crown as CrownIcon2,
  ExternalLink,
  ArrowUpRight,
  Info,
  AlertTriangle,
  Globe,
  Server
} from "lucide-react";
import { useState, useEffect } from "react";
import { useAuth } from "../lib/hooks";
import { formatPrice, getPeriodLabel, getUserRegion, getPricingForRegion } from "@ride/pricing";

type PlanType = "basic" | "student" | "developer";

interface PlanDashboardProps {
  onUpgradeClick?: () => void;
  onPlanClick?: (plan: "basic" | "student" | "developer") => void;
}

interface UserPlanInfo {
  plan: "basic" | "student" | "developer";
  frodgeUsed: number;
  frodgeLimit: number;
  ryzenTrialEnds?: number; // timestamp
  isDeveloperVerified: boolean;
  ryzenActive: boolean;
  deploymentHostinger: boolean;
  deploymentAnyProvider: boolean;
}

export function PlanDashboard({ onUpgradeClick, onPlanClick }: PlanDashboardProps) {
  const auth = useAuth();
  const [planInfo, setPlanInfo] = useState<UserPlanInfo | null>(null);
  const [ryzenTimeLeft, setRyzenTimeLeft] = useState<string>("");
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  useEffect(() => {
    // In production, fetch from API
    // For now, derive from auth state
    const plan = (auth.user?.accountType as "basic" | "student" | "developer") || "basic";
    const isVerified = auth.user?.studentVerified || false;
    const trialEnds = auth.user?.studentVerificationExpiry;
    
    // Deployment capabilities based on plan
    const deploymentHostinger = plan !== "developer" || plan === "developer"; // Basic, Student, Developer all have Hostinger
    const deploymentAnyProvider = plan === "developer"; // Only Developer can deploy anywhere
    
    setPlanInfo({
      plan,
      frodgeUsed: Math.floor(Math.random() * 25), // Demo
      frodgeLimit: plan === "basic" ? 25 : 999,
      ryzenTrialEnds: trialEnds,
      isDeveloperVerified: plan === "developer" && true, // Demo
      ryzenActive: plan === "developer" || !!(plan === "student" && trialEnds && trialEnds > Date.now()),
      deploymentHostinger: plan === "basic" || plan === "student" || plan === "developer",
      deploymentAnyProvider: plan === "developer",
    });
  }, []);

  // Update RYZEN trial timer
  useEffect(() => {
    if (!planInfo?.ryzenTrialEnds) return;
    const interval = setInterval(() => {
      const now = Date.now();
      const diff = planInfo.ryzenTrialEnds! - now;
      if (diff <= 0) {
        setRyzenTimeLeft("Expired");
        clearInterval(interval);
      } else {
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        setRyzenTimeLeft(`${days}d ${hours}h ${minutes}m`);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [planInfo]);

  if (!planInfo) return null;

  const isBasic = planInfo.plan === "basic";
  const isStudent = planInfo.plan === "student";
  const isDeveloper = planInfo.plan === "developer";

  const planColors = {
    basic: { bg: "bg-canvas-soft", text: "text-mute", border: "border-hairline", icon: ZapIcon },
    student: { bg: "bg-blue-500/10", text: "text-blue-600", border: "border-blue-500/30", icon: ShieldIcon },
    developer: { bg: "bg-primary/10", text: "text-primary", border: "border-primary/30", icon: CrownIcon2 },
  };

  const colors = planColors[planInfo.plan];

  const Icon = colors.icon;

  return (
    <div className="space-y-4">
      {/* Plan Status Bar */}
      <div className={`flex items-center gap-3 rounded-xl border p-4 ${colors.bg} ${colors.border}`}>
        <div className={`flex items-center gap-2 p-2 rounded-lg ${colors.bg} ${colors.text}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`font-mono font-bold text-sm ${colors.text}`}>{planInfo.plan.toUpperCase()}</span>
            {planInfo.plan === "student" && planInfo.ryzenTrialEnds && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-warning/10 text-warning">
                {ryzenTimeLeft === "Expired" ? "Trial Ended" : `${ryzenTimeLeft} left`}
              </span>
            )}
            {planInfo.plan === "developer" && planInfo.isDeveloperVerified && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-yellow-100 text-yellow-700 flex items-center gap-1">
                <CrownIcon className="h-2.5 w-2.5" /> Golden Developer
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-mute">
            {planInfo.plan === "basic" && "FRODGE: 20–30 prompts/day • RYZEN: Not included"}
            {planInfo.plan === "student" && `FRODGE: Unlimited* • RYZEN: ${ryzenTimeLeft === "Expired" ? "Trial ended" : `Trial: ${ryzenTimeLeft}`}`}
            {planInfo.plan === "developer" && "FRODGE: Unlimited • RYZEN: Active • Browser & Computer Agent"}
          </p>
        </div>
        <button
          onClick={() => setShowUpgradeModal(true)}
          className="flex h-8 items-center gap-1.5 px-3 text-xs font-medium text-primary hover:underline ride-focus-ring"
        >
          Change plan
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>

      {/* FRODGE Usage Bar */}
      <div className="rounded-xl border border-hairline bg-canvas-soft/50 p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <ZapIcon className="h-4 w-4 text-primary" />
            <span className="font-mono text-sm font-medium text-ink">FRODGE Usage</span>
          </div>
          <span className="text-sm font-mono text-ink">
            {planInfo.plan === "basic" 
              ? `${planInfo.frodgeUsed} / ${planInfo.frodgeLimit} prompts today`
              : "Unlimited (fair use)"
            }
          </span>
        </div>
        <div className="h-2 rounded-full bg-canvas overflow-hidden">
          <div 
            className="h-full rounded-full bg-primary transition-all duration-300" 
            style={{ width: `${planInfo.plan === "basic" ? (planInfo.frodgeUsed / planInfo.frodgeLimit) * 100 : 100}%` }}
          />
        </div>
        {planInfo.plan === "basic" && (
          <p className="mt-2 text-[11px] text-mute text-center">
            Resets daily at midnight. Upgrade for unlimited FRODGE.
          </p>
        )}
      </div>

      {/* RYZEN Status */}
      <div className="rounded-xl border border-hairline bg-canvas-soft/50 p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            {planInfo.ryzenActive ? (
              <ZapIcon className="h-4 w-4 text-primary animate-pulse" />
            ) : (
              <ZapIcon className="h-4 w-4 text-mute" />
            )}
            <span className="font-mono text-sm font-medium text-ink">RYZEN Agent</span>
          </div>
          <span className={`text-sm font-medium ${planInfo.ryzenActive ? "text-success" : "text-mute"}`}>
            {planInfo.ryzenActive ? "Active" : "Locked"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setShowUpgradeModal(true)}
            disabled={planInfo.ryzenActive}
            className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-all ${
              planInfo.ryzenActive 
                ? "border-success/30 bg-success/5 cursor-default" 
                : "border-hairline bg-canvas hover:border-primary/50 cursor-pointer"
            }`}
          >
            <MouseIcon className={`h-5 w-5 ${planInfo.ryzenActive ? "text-success" : "text-primary"}`} />
            <span className="text-[11px] font-medium text-center">
              {planInfo.ryzenActive ? "Browser Agent: Active" : "Browser Agent"}
            </span>
            <span className="text-[10px] text-mute text-center">
              {planInfo.ryzenActive ? "Web automation enabled" : "Locked on Basic/Student"}
            </span>
          </button>
          <button
            onClick={() => setShowUpgradeModal(true)}
            disabled={planInfo.ryzenActive}
            className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-all ${
              planInfo.ryzenActive 
                ? "border-success/30 bg-success/5 cursor-default" 
                : "border-hairline bg-canvas hover:border-primary/50 cursor-pointer"
            }`}
          >
            <MousePointerClick className={`h-5 w-5 ${planInfo.ryzenActive ? "text-success" : "text-primary"}`} />
            <span className="text-[11px] font-medium text-center">
              {planInfo.ryzenActive ? "Computer Agent: Active" : "Computer Agent"}
            </span>
            <span className="text-[10px] text-mute text-center">
              {planInfo.ryzenActive ? "OS automation enabled" : "Locked on Basic/Student"}
            </span>
          </button>
        </div>
      </div>

      {/* Deployment Status */}
      <div className="rounded-xl border border-hairline bg-canvas-soft/50 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-primary" />
            <span className="font-mono text-sm font-medium text-ink">Deployment</span>
          </div>
          <span className={`text-sm font-medium ${planInfo.deploymentAnyProvider ? "text-success" : planInfo.deploymentHostinger ? "text-primary" : "text-mute"}`}>
            {planInfo.deploymentAnyProvider ? "Any Provider" : planInfo.deploymentHostinger ? "Hostinger Only" : "Not Available"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setShowUpgradeModal(true)}
            disabled={planInfo.deploymentHostinger}
            className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-all ${
              planInfo.deploymentHostinger
                ? "border-success/30 bg-success/5 cursor-default"
                : "border-hairline bg-canvas hover:border-primary/50 cursor-pointer"
            }`}
          >
            <Server className={`h-5 w-5 ${planInfo.deploymentHostinger ? "text-success" : "text-primary"}`} />
            <span className="text-[11px] font-medium text-center">
              {planInfo.deploymentHostinger ? "Hostinger: Active" : "Hostinger"}
            </span>
            <span className="text-[10px] text-mute text-center">
              {planInfo.deploymentHostinger ? "Deploy to Hostinger enabled" : "Locked on this plan"}
            </span>
          </button>
          <button
            onClick={() => setShowUpgradeModal(true)}
            disabled={planInfo.deploymentAnyProvider}
            className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-all ${
              planInfo.deploymentAnyProvider
                ? "border-success/30 bg-success/5 cursor-default"
                : "border-hairline bg-canvas hover:border-primary/50 cursor-pointer"
            }`}
          >
            <Globe className={`h-5 w-5 ${planInfo.deploymentAnyProvider ? "text-success" : "text-primary"}`} />
            <span className="text-[11px] font-medium text-center">
              {planInfo.deploymentAnyProvider ? "Any Provider: Active" : "Any Provider"}
            </span>
            <span className="text-[10px] text-mute text-center">
              {planInfo.deploymentAnyProvider ? "Deploy anywhere enabled" : planInfo.plan === "developer" ? "Configure providers in settings" : "Requires Developer plan"}
            </span>
          </button>
        </div>
      </div>

      {/* Developer Verification Status */}
      {planInfo.plan === "developer" && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
          <div className="flex items-center gap-2 mb-2">
            <CrownIcon className="h-4 w-4 text-primary" />
            <span className="font-mono text-sm font-medium text-primary">Developer Verification</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="flex items-center gap-1 text-success">
              <ShieldIcon className="h-3.5 w-3.5" /> Verified
            </span>
            <span className="flex items-center gap-1 text-primary">
              <CrownIcon className="h-3.5 w-3.5" /> Golden Developer
            </span>
          </div>
          <p className="mt-2 text-[11px] text-mute">
            Verified developers get Golden badge, 70/30 marketplace revenue, and priority support.
          </p>
        </div>
      )}

      {/* Upgrade Modal */}
      {showUpgradeModal && (
        <UpgradeModal 
          currentPlan={planInfo.plan} 
          onClose={() => setShowUpgradeModal(false)} 
          onSelectPlan={onPlanClick}
        />
      )}
    </div>
  );
}

function UpgradeModal({ 
  currentPlan, 
  onClose, 
  onSelectPlan 
}: { 
  currentPlan: "basic" | "student" | "developer";
  onClose: () => void;
  onSelectPlan?: (plan: "basic" | "student" | "developer") => void;
}) {
  const auth = useAuth();
  const region = getUserRegion(auth.user);
  const pricing = getPricingForRegion(region);

  const studentPriceStr = pricing.student.price === 0 ? "Free" : formatPrice(pricing.student);
  const studentPeriodStr = pricing.student.price === 0 ? "/verified" : "/project";

  const developerPriceStr = formatPrice(pricing.developer);
  const developerPeriodStr = getPeriodLabel(pricing.developer);

  const plans = [
    { id: "basic" as const, name: "BASIC", price: "Free", period: "/forever", features: ["RIDE IDE", "FRODGE: 25/day", "Basic AI"], cta: "Current" },
    { id: "student" as const, name: "STUDENT", price: studentPriceStr, period: studentPeriodStr, features: ["Everything in Basic", "FRODGE: Unlimited*", "RYZEN 7-day trial"], cta: currentPlan === "student" ? "Current" : "Verify" },
    { id: "developer" as const, name: "DEVELOPER", price: developerPriceStr, period: developerPeriodStr, features: ["Everything in Student", "Full RYZEN", "Full FRODGE", "70/30 revenue"], cta: currentPlan === "developer" ? "Current" : "Upgrade" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-xl rounded-xl border border-hairline bg-canvas p-6 shadow-level-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-mono text-lg font-bold text-ink">Change Your Plan</h2>
          <button onClick={onClose} className="ml-auto h-7 w-7 rounded-md border border-hairline bg-canvas flex items-center justify-center text-mute hover:text-body ride-focus-ring">✕</button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
          {plans.map((plan) => (
            <div
              key={plan.id}
              onClick={() => { if (onSelectPlan) onSelectPlan(plan.id); onClose(); }}
              className={`relative cursor-pointer rounded-xl border p-4 transition-all ${
                plan.id === currentPlan
                  ? "border-primary/50 bg-primary/5 ring-1 ring-primary/20"
                  : "border-hairline bg-canvas-soft/50 hover:border-primary/50"
              }`}
            >
              {plan.id === currentPlan && (
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/10 text-primary">
                  Current
                </div>
              )}
              <h3 className="font-mono text-sm font-bold text-ink">{plan.name}</h3>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-lg font-bold text-ink">{plan.price}</span>
                <span className="text-mute text-xs">{plan.period}</span>
              </div>
              <ul className="mt-3 space-y-1.5 text-sm text-body">
                {plan.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="h-3.5 w-3.5 flex-shrink-0 mt-0.5">✓</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <button
                onClick={(e) => { e.stopPropagation(); if (onSelectPlan) onSelectPlan(plan.id); onClose(); }}
                className={`mt-4 w-full h-8 rounded-md font-medium text-xs transition-all ${
                  plan.id === currentPlan
                    ? "bg-canvas-soft text-ink border border-hairline cursor-default"
                    : "bg-primary text-on-primary hover:opacity-90"
                }`}
                disabled={plan.id === currentPlan}
              >
                {plan.cta}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}