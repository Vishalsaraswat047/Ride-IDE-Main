import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Check,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  Minus,
  Plus,
  ShieldAlert,
  Sparkles,
  Users,
  X,
  Globe,
  Brain,
  Zap,
  MousePointerClick,
  Shield,
  Crown,
  ArrowRight,
  CreditCard,
  Star,
  Heart,
  Download,
  Upload,
  Settings,
  ChevronRight,
  CheckCircle,
  AlertCircle,
  Info,
} from "lucide-react";
import type { UserAccount, StudentVerifyCodeResult } from "@ride/contracts";
import { useAuth } from "../lib/hooks";
import { formatPrice, getPeriodLabel, getUserRegion, getPlanPrice, type PlanPricing } from "@ride/pricing";

const studentBadgeCls =
  "inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success";
const devBadgeCls =
  "inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary";
const cardHoverCls =
  "border-link/50 bg-link/5 shadow-lg";
const cardDefaultCls =
  "border-hairline bg-canvas hover:border-primary/30 transition-all duration-200";

const primaryBtnCls =
  "h-10 rounded-lg bg-primary px-4 text-sm font-medium text-on-primary transition-all hover:opacity-90 hover:scale-[1.02] disabled:opacity-60 ride-focus-ring";
const secondaryBtnCls =
  "h-10 rounded-lg border border-hairline bg-canvas px-4 text-sm text-body transition-all hover:bg-canvas-soft hover:text-ink ride-focus-ring disabled:opacity-40";
const outlineBtnCls =
  "h-10 rounded-lg border border-hairline bg-transparent px-4 text-sm text-body transition-all hover:bg-canvas-soft ride-focus-ring";

function studentBadge({ verified }: { verified: boolean }) {
  return verified ? (
    <span className={studentBadgeCls}>
      <BadgeCheck className="h-3 w-3" /> Student Verified
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-[10px] font-semibold text-warning">
      <ShieldAlert className="h-3 w-3" /> Verify Status
    </span>
  );
}

function PlanCard({ 
  plan, 
  isCurrent, 
  isRecommended, 
  onSelect, 
  badge,
  icon: Icon,
  accentColor,
  features,
  price,
  period,
  description,
  ctaText,
  ctaVariant = "primary"
}: {
  plan: string;
  isCurrent: boolean;
  isRecommended: boolean;
  onSelect: () => void;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
  features: string[];
  price: string;
  period: string;
  description: string;
  ctaText: string;
  ctaVariant?: "primary" | "secondary" | "outline";
}) {
  const btnClass = ctaVariant === "primary" ? primaryBtnCls : ctaVariant === "secondary" ? secondaryBtnCls : outlineBtnCls;
  
  return (
    <div className={`relative group flex flex-col h-full rounded-2xl p-6 sm:p-8 transition-all duration-300 ${isCurrent ? cardHoverCls : cardDefaultCls} ${isRecommended ? "ring-2 ring-primary/50" : ""}`}>
      {isRecommended && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
            <Star className="h-3 w-3" /> RECOMMENDED
          </span>
        </div>
      )}
      
      {badge && (
        <div className="absolute -top-3 right-4">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-warning/10 text-warning border border-warning/20">
            {badge}
          </span>
        </div>
      )}

      <div className="mb-6">
        <div className="flex items-center gap-3 mb-4">
          <div className={`p-3 rounded-xl bg-${accentColor}/10 border border-${accentColor}/20`}>
            <Icon className={`h-6 w-6 text-${accentColor}`} />
          </div>
          <div>
            <h3 className="font-mono text-lg font-bold text-ink">{plan}</h3>
            {isCurrent && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-success/10 text-success mt-1">
                <CheckCircle className="h-3 w-3" /> Current Plan
              </span>
            )}
          </div>
        </div>
        
        <div className="flex items-baseline gap-2 mb-2">
          <span className="text-4xl font-bold text-ink">{price}</span>
          <span className="text-muted-foreground text-sm">{period}</span>
        </div>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>

      <ul className="flex-1 space-y-3 mb-6" role="list">
        {features.map((feature, i) => (
          <li key={i} className="flex items-start gap-3 text-sm text-body">
            <span className={`flex-shrink-0 mt-0.5 h-5 w-5 rounded-full bg-${accentColor}/10 flex items-center justify-center`}>
              <Check className={`h-3 w-3 text-${accentColor}`} />
            </span>
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <button
        onClick={onSelect}
        disabled={isCurrent}
        className={`${btnClass} w-full ${isCurrent ? "cursor-default opacity-70" : ""}`}
      >
        {isCurrent ? (
          <>
            <CheckCircle className="h-4 w-4 mr-2" /> Current Plan
          </>
        ) : (
          <>
            {ctaText}
            <ChevronRight className="h-4 w-4 ml-2 transition-transform group-hover:translate-x-1" />
          </>
        )}
      </button>
    </div>
  );
}

function FeatureRow({ feature, student, developer, team, accentColor }: { 
  feature: string; 
  student: string; 
  developer: string; 
  team: string;
  accentColor: string;
}) {
  return (
    <div className="grid grid-cols-4 gap-4 py-3 px-4 border-b border-hairline/50 last:border-0 hover:bg-primary/5 transition-colors">
      <div className="font-medium text-body pr-4">{feature}</div>
      <div className="text-sm text-muted-foreground text-center">{student}</div>
      <div className="text-sm text-body text-center font-medium text-primary">{developer}</div>
      <div className="text-sm text-muted-foreground text-center">{team}</div>
    </div>
  );
}

function FeatureSection({ title, features, accentColor }: { 
  title: string; 
  features: { feature: string; student: string; developer: string; team: string }[];
  accentColor: string;
}) {
  return (
    <div className="rounded-xl border border-hairline overflow-hidden">
      <div className="px-4 py-3 bg-canvas-soft/50 border-b border-hairline">
        <h4 className="font-mono text-sm font-medium text-ink">{title}</h4>
      </div>
      <div className="grid grid-cols-4 gap-x-4">
        <div className="col-span-1 hidden md:block">
          <div className="px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider bg-canvas-soft/50 border-b border-hairline">Feature</div>
          {features.map((f) => (
            <div key={f.feature} className="px-4 py-3 text-sm text-body border-b border-hairline/50 last:border-0">{f.feature}</div>
          ))}
        </div>
        <div className="col-span-1">
          <div className="px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider bg-canvas-soft/50 border-b border-hairline text-center">Student</div>
          {features.map((f) => (
            <div key={f.feature} className="px-4 py-3 text-sm text-muted-foreground text-center border-b border-hairline/50 last:border-0">{f.student}</div>
          ))}
        </div>
        <div className="col-span-1">
          <div className="px-4 py-3 text-xs font-medium text-primary uppercase tracking-wider bg-primary/5 border-b border-hairline text-center">Developer</div>
          {features.map((f) => (
            <div key={f.feature} className="px-4 py-3 text-sm text-body font-medium text-primary text-center border-b border-hairline/50 last:border-0">{f.developer}</div>
          ))}
        </div>
        <div className="col-span-1">
          <div className="px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider bg-canvas-soft/50 border-b border-hairline text-center">Team</div>
          {features.map((f) => (
            <div key={f.feature} className="px-4 py-3 text-sm text-muted-foreground text-center border-b border-hairline/50 last:border-0">{f.team}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PlansBillingPane() {
  const auth = useAuth();
  const [plans, setPlans] = useState<PlanPricing[]>([]);
  const [seats, setSeats] = useState(5);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Student verification flow
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [instEmail, setInstEmail] = useState("");
  const [instHint, setInstHint] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [accountType, setAccountType] = useState<string | null>(null);

  useEffect(() => {
    void window.ride.auth.listPlans().then((billingPlans) => {
      const converted = billingPlans.map((b) => ({
        id: b.id,
        name: b.name,
        price: b.price,
        currency: b.currency as "INR" | "USD",
        interval: b.interval as PlanPricing["interval"],
        per: (b.per as PlanPricing["per"]) ?? "project",
        description: b.description,
        features: b.features ?? [],
        contactSales: b.contactSales,
      }));
      setPlans(converted);
    }).catch(() => setPlans([]));
  }, []);

  const user: UserAccount | null = auth.user;
  const isIndia = (user?.country ?? "IN").toUpperCase() === "IN";
  const studentVerified =
    Boolean(user?.studentVerified && user?.studentVerificationExpiry && user.studentVerificationExpiry > Date.now());
  const studentExpiry = user?.studentVerificationExpiry && studentVerified ? user.studentVerificationExpiry : null;
  const metadata = user?.metadata ?? {};

  const userCountry = user?.country ?? "IN";

  const [lookupHint, setLookupHint] = useState<string | null>(null);
  const [sendCodeHint, setSendCodeHint] = useState<string | null>(null);

  useEffect(() => {
    void window.ride.auth.getCurrentPlanName().then((r) => {
      if (r) setAccountType(r);
    });
  }, []);

  const selectType = async (type: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await window.ride.auth.setAccountType(type);
      auth.refresh();
      setMsg({ kind: "ok", text: `Account type set to ${type}.` });
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };

  const lookupEmail = async (email: string) => {
    const r = await window.ride.auth.studentLookup(email);
    if (!r.institution) {
      setLookupHint(
        "This domain isn't in the verified-institution database. Email support@ride.app to register your institution.",
      );
      return;
    }
    setLookupHint(`${r.institution.name} (${r.institution.country}) is a verified institution.`);
  };

  const sendCode = async () => {
    setVerifyBusy(true);
    setMsg(null);
    try {
      const r = await window.ride.auth.studentSendCode(instEmail);
      if (!r.ok) throw new Error(r.error ?? "Could not send code");
      setSendCodeHint(r.institution ? `${r.institution.name} is a verified institution.` : null);
      setMsg({ kind: "ok", text: "Verification code sent to your institution email." });
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setVerifyBusy(false);
    }
  };

  const verifyCode = async () => {
    setVerifyBusy(true);
    setMsg(null);
    try {
      const r = await window.ride.auth.studentVerifyCode(instEmail, otp);
      if (!r.ok) throw new Error(r.error ?? "Verification failed");
      if (r.user) auth.refresh();
      setMsg({ kind: "ok", text: "Student verification active for 12 months — you're on the ₹0 student plan." });
      setVerifyOpen(false);
      setOtp("");
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setVerifyBusy(false);
    }
  };

  const revoke = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await auth.revokeStudentVerification();
      auth.refresh();
      setMsg({ kind: "ok", text: "Student verification revoked. Pricing returned to the developer tier — projects are untouched." });
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };

  if (auth.loading) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
          <Sparkles className="h-8 w-8 text-primary" />
        </div>
        <div className="text-lg font-semibold text-ink">Sign in to manage your plan</div>
        <p className="mx-auto max-w-xl text-sm leading-relaxed text-muted-foreground">
          Plans & Billing shows your account type, student verification, and the exact pricing for your region.
        </p>
        <button 
          onClick={() => window.ride.auth.login({ email: "", password: "" })}
          className={primaryBtnCls}
        >
          <ArrowRight className="h-4 w-4 mr-2" /> Sign In
        </button>
      </div>
    );
  }

  const studentPlan = plans.find(p => p.id === "student");
  const developerPlan = plans.find(p => p.id === "developer");
  const teamPlan = plans.find(p => p.id === "team");
  const enterprisePlan = plans.find(p => p.id === "enterprise");

  const studentPrice = studentPlan ? `${formatPrice(studentPlan)} ${getPeriodLabel(studentPlan)}` : "Free";
  const developerPrice = developerPlan ? `${formatPrice(developerPlan)} ${getPeriodLabel(developerPlan)}` : "₹99/project";
  const teamPrice = teamPlan ? `${formatPrice(teamPlan)} ${getPeriodLabel(teamPlan)}` : "Contact sales";

  const coreFeatures = [
    { feature: "AI Coding Agent", student: "Unlimited", developer: "Unlimited", team: "Unlimited" },
    { feature: "Project Creation", student: "Unlimited", developer: "Unlimited", team: "Unlimited" },
    { feature: "Code Editor & Terminal", student: "Full", developer: "Full", team: "Full" },
    { feature: "Live Preview", student: "Full", developer: "Full", team: "Full" },
    { feature: "Templates & Marketplace", student: "Full", developer: "Full", team: "Full" },
    { feature: "Git Integration", student: "Full", developer: "Full", team: "Full" },
    { feature: "Community Access", student: "Full", developer: "Full", team: "Full" },
  ];

  const aiFeatures = [
    { feature: "FRODGE Agent (Coding)", student: "Unlimited", developer: "Unlimited", team: "Unlimited" },
    { feature: "RYZEN Agent (Autonomous)", student: "7-day trial", developer: "Full", team: "Full" },
    { feature: "Browser Agent", student: "Trial only", developer: "Full", team: "Full" },
    { feature: "Computer-use Agent", student: "Trial only", developer: "Full", team: "Full" },
    { feature: "Autonomous Multi-step Tasks", student: "Trial only", developer: "Full", team: "Full" },
    { feature: "Long-running Tasks", student: "—", developer: "Full", team: "Full" },
    { feature: "Task Planning & Execution", student: "Trial only", developer: "Full", team: "Full" },
    { feature: "Self-repair Workflows", student: "Basic", developer: "Advanced", team: "Advanced" },
    { feature: "Advanced Project Memory", student: "—", developer: "Full", team: "Full" },
    { feature: "Priority Model Routing", student: "—", developer: "Full", team: "Full" },
  ];

  const deploymentFeatures = [
    { feature: "Hostinger Deployment", student: "Free", developer: "Free", team: "Free" },
    { feature: "Any Provider (AWS, Vercel, etc.)", student: "—", developer: "Full", team: "Full" },
    { feature: "Custom Domains", student: "—", developer: "Full", team: "Full" },
    { feature: "SSL Certificates", student: "—", developer: "Full", team: "Full" },
    { feature: "Preview Deployments", student: "—", developer: "Full", team: "Full" },
  ];

  const teamFeatures = [
    { feature: "Shared Workspaces", student: "—", developer: "—", team: "Full" },
    { feature: "Real-time Collaboration", student: "—", developer: "—", team: "Full" },
    { feature: "Roles & Permissions", student: "—", developer: "—", team: "Full" },
    { feature: "Shared AI Context", student: "—", developer: "—", team: "Full" },
    { feature: "Team Billing", student: "—", developer: "—", team: "Full" },
    { feature: "SSO & Audit Logs", student: "—", developer: "—", team: "Enterprise" },
  ];

  const creatorFeatures = [
    { feature: "Template Revenue Share", student: "50%", developer: "70%", team: "70%" },
    { feature: "Creator Analytics", student: "Basic", developer: "Advanced", team: "Advanced" },
    { feature: "Enhanced Discovery", student: "—", developer: "Full", team: "Full" },
    { feature: "Featured Creator Program", student: "—", developer: "Eligible", team: "Eligible" },
    { feature: "Developer Verification", student: "—", developer: "Golden ✓", team: "Golden ✓" },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-xl bg-primary/10">
            <CreditCard className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-ink">Plans & Billing</h1>
            <p className="text-sm text-muted-foreground">Choose the plan that fits your workflow. Upgrade anytime.</p>
          </div>
        </div>
        
        {/* Current Plan Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-canvas-soft/50 border border-hairline">
          <span className="text-sm font-medium text-ink">Current Plan:</span>
          <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
            accountType === "student" ? "bg-blue-100 text-blue-700" :
            accountType === "developer" ? "bg-primary/10 text-primary" :
            accountType === "team" ? "bg-purple-100 text-purple-700" :
            "bg-gray-100 text-gray-700"
          }`}>
            {accountType?.toUpperCase() || "BASIC"}
          </span>
          {studentVerified && studentExpiry && (
            <span className="px-2 py-1 rounded-full text-xs font-medium bg-warning/10 text-warning">
              <Info className="h-3 w-3 mr-1" />
              Trial ends: {new Date(studentExpiry).toLocaleDateString()}
            </span>
          )}
        </div>
      </div>

      {/* Notification */}
      {msg && (
        <div className={`mb-6 flex items-center gap-3 p-4 rounded-xl border ${msg.kind === "ok" ? "bg-success/10 border-success/20 text-success" : "bg-error/10 border-error/20 text-error"}`}>
          <span className={msg.kind === "ok" ? "text-success" : "text-error"}>
            {msg.kind === "ok" ? <CheckCircle className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
          </span>
          <span className="text-sm">{msg.text}</span>
          <button onClick={() => setMsg(null)} className="ml-auto text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Plan Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3 mb-10">
        {/* Student Plan */}
        <PlanCard
          plan="Student"
          isCurrent={accountType === "student"}
          isRecommended={!accountType || accountType === "basic"}
          onSelect={() => setVerifyOpen(true)}
          badge="Free for students"
          icon={GraduationCap}
          accentColor="blue"
          features={[
            "Unlimited FRODGE coding agent",
            "7-day RYZEN trial (Browser + Computer)",
            "Unlimited projects & templates",
            "Free Hostinger deployment",
            "Student community & challenges",
            "50% template revenue share",
          ]}
          price={studentPrice.split(" ")[0]}
          period={studentPrice.split(" ").slice(1).join(" ")}
          description="Free for verified students. Build without limits."
          ctaText={studentVerified ? "Manage Verification" : "Verify Student Status"}
          ctaVariant="secondary"
        />

        {/* Developer Plan */}
        <PlanCard
          plan="Developer"
          isCurrent={accountType === "developer"}
          isRecommended={accountType !== "student" && accountType !== "team"}
          onSelect={() => selectType("developer")}
          badge="Most Popular"
          icon={Brain}
          accentColor="amber"
          features={[
            "Unlimited FRODGE + RYZEN agents",
            "Browser Agent & Computer-use Agent",
            "Autonomous multi-step workflows",
            "Long-running tasks & self-repair",
            "Deploy anywhere (AWS, Vercel, etc.)",
            "70% template revenue + Golden badge",
            "Priority support & model routing",
          ]}
          price={developerPrice.split(" ")[0]}
          period={developerPrice.split(" ").slice(1).join(" ")}
          description="For professional developers who want full AI automation."
          ctaText={accountType === "developer" ? "Current Plan" : `Upgrade to Developer`}
          ctaVariant="primary"
        />

        {/* Team Plan */}
        <PlanCard
          plan="Team"
          isCurrent={accountType === "team"}
          isRecommended={false}
          onSelect={() => selectType("team")}
          badge="For teams"
          icon={Users}
          accentColor="purple"
          features={[
            "Everything in Developer",
            "Shared workspaces & real-time collab",
            "Roles, permissions & audit logs",
            "Shared AI context & team billing",
            "SSO & advanced security",
            "Dedicated support",
          ]}
          price={teamPrice.split(" ")[0]}
          period={teamPrice.split(" ").slice(1).join(" ")}
          description="For teams building together with shared AI context."
          ctaText={accountType === "team" ? "Current Plan" : "Contact Sales"}
          ctaVariant="outline"
        />
      </div>

      {/* Feature Comparison Tables */}
      <div className="space-y-8 mb-10">
        <FeatureSection 
          title="Core IDE Features" 
          features={coreFeatures} 
          accentColor="blue" 
        />
        <FeatureSection 
          title="AI Agents & Automation" 
          features={aiFeatures} 
          accentColor="amber" 
        />
        <FeatureSection 
          title="Deployment & Hosting" 
          features={deploymentFeatures} 
          accentColor="green" 
        />
        <FeatureSection 
          title="Team & Collaboration" 
          features={teamFeatures} 
          accentColor="purple" 
        />
        <FeatureSection 
          title="Creator & Marketplace" 
          features={creatorFeatures} 
          accentColor="pink" 
        />
      </div>

      {/* Student Verification Modal */}
      {verifyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl border border-hairline bg-canvas p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-mono text-xl font-bold text-ink">Student Verification</h2>
              <button onClick={() => setVerifyOpen(false)} className="p-2 rounded-lg hover:bg-canvas-soft">
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>

            {studentVerified ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 p-4 rounded-xl bg-success/10 border border-success/20">
                  <BadgeCheck className="h-6 w-6 text-success" />
                  <div>
                    <p className="font-medium text-success">Verified Student</p>
                    <p className="text-sm text-muted-foreground">
                      Active until {studentExpiry ? new Date(studentExpiry).toLocaleDateString() : "—"}
                    </p>
                  </div>
                </div>
                <button onClick={revoke} className={outlineBtnCls + " w-full"}>
                  Revoke Verification
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Verify your student status with your university email to get the Student plan free for 12 months.
                </p>
                
                <div className="space-y-3">
                  <input
                    type="email"
                    placeholder="your@university.edu"
                    value={instEmail}
                    onChange={(e) => setInstEmail(e.target.value)}
                    className="w-full h-10 rounded-lg border border-hairline bg-canvas px-4 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                  {lookupHint && (
                    <p className="text-sm text-blue-600 bg-blue-50 p-2 rounded-lg">{lookupHint}</p>
                  )}
                  <div className="flex gap-2">
                    <button 
                      onClick={() => lookupEmail(instEmail)} 
                      className={outlineBtnCls + " flex-1"}
                    >
                      Check Institution
                    </button>
                    <button 
                      onClick={sendCode} 
                      disabled={verifyBusy || !instEmail}
                      className={primaryBtnCls + " flex-1"}
                    >
                      {verifyBusy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : "Send Code"}
                    </button>
                  </div>
                </div>

                {sendCodeHint && (
                  <div className="space-y-3 pt-4 border-t border-hairline">
                    <p className="text-sm text-muted-foreground">Enter the 6-digit code sent to your email:</p>
                    <input
                      type="text"
                      placeholder="123456"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      maxLength={6}
                      className="w-full h-10 rounded-lg border border-hairline bg-canvas px-4 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary text-center tracking-widest text-lg"
                    />
                    <button 
                      onClick={verifyCode} 
                      disabled={verifyBusy || otp.length !== 6}
                      className={primaryBtnCls + " w-full"}
                    >
                      {verifyBusy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : "Verify Code"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="mt-10 pt-8 border-t border-hairline">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-muted-foreground">
          <div>
            <h4 className="font-medium text-ink mb-2">Billing</h4>
            <p>Charged per project. Cancel anytime. No refunds for partial periods.</p>
          </div>
          <div>
            <h4 className="font-medium text-ink mb-2">Student Plan</h4>
            <p>Free for verified students. Requires university email verification. 12-month duration.</p>
          </div>
          <div>
            <h4 className="font-medium text-ink mb-2">Support</h4>
            <p>Email: billing@ride.app | Discord: discord.gg/ride</p>
          </div>
        </div>
      </div>
    </div>
  );
}