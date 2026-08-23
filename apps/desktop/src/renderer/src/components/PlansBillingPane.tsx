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
} from "lucide-react";
import type { UserAccount, StudentVerifyCodeResult } from "@ride/contracts";
import { useAuth } from "../lib/hooks";
import { formatPrice, getPeriodLabel, getUserRegion, getPlanPrice, type PlanPricing, getPlanPrice as getPlanPriceFn } from "@ride/pricing";

const studentBadgeCls =
  "inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success";
const devBadgeCls =
  "inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary";
const cardHoverCls =
  "border-link/50 bg-link/5";
const cardDefaultCls =
  "border-hairline bg-canvas";

const primaryBtnCls =
  "h-7 rounded-sm bg-primary px-3 text-sm font-medium text-on-primary transition-opacity hover:opacity-85 disabled:opacity-60 ride-focus-ring";
const secondaryBtnCls =
  "h-7 rounded-sm border border-hairline bg-canvas px-3 text-sm text-body transition-colors hover:text-ink ride-focus-ring disabled:opacity-40";

function studentBadge({ verified }: { verified: boolean }) {
  return verified ? (
    <span className={studentBadgeCls}>
      <BadgeCheck className="h-3 w-3" /> Student verified
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-[10px] font-semibold text-warning">
      <ShieldAlert className="h-3 w-3" /> Not verified
    </span>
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

  // Student lookup / send code / verify code state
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
      setMsg({ kind: "ok", text: "Verification code issued for your institution email." });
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
      <div className="flex min-h-0 flex-1 items-center justify-center text-mute">
        <Loader2 className="h-4 w-4 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-hairline bg-canvas-soft">
          <Sparkles className="h-5 w-5 text-link" />
        </div>
        <div className="text-sm font-medium text-ink">Sign in to manage your plan</div>
        <p className="mx-auto max-w-xl text-[11px] leading-6 text-mute">
          Plans & Billing shows your account type, student verification and the exact pricing ladder for your account.
        </p>
      </div>
    );
  }

  const studentPlan = plans.find(p => p.id === "student");
  const developerPlan = plans.find(p => p.id === "developer");
  const teamPlan = plans.find(p => p.id === "team");
  const enterprisePlan = plans.find(p => p.id === "enterprise");

  /******************************************************************
   * ─── RIDE Plans header ─────────────────────────────────────────
   ******************************************************************/
  const plansHeader = (
    <div className="mb-8">
      <h1 className="text-4xl font-semibold tracking-[-1.5px] text-ink">RIDE Plans</h1>
      <p className="text-[11px] leading-6 text-mute">
        Build without limits. <span className="underline">Upgrade when you need more.</span>
      </p>
    </div>
  );

  /******************************************************************
   * ─── Student card ───────────────────────────────────────────────
   ******************************************************************/
  const studentCard = (
    <div className="order-1 sm:order-2 col-span-1 sm:col-span-1 md:col-span-2 lg:col-span-2 xl:col-span-2">
      <div className={`rounded-2xl border p-6 sm:p-8 lg:p-8 xl:p-10 ${studentVerified ? cardHoverCls : cardDefaultCls}`}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <GraduationCap className="h-5 w-5 text-link" />
            <span className="ml-2 text-sm font-medium text-ink">Student</span>
          </div>
          {studentVerified && (
            <span className={studentBadgeCls}>Student verified</span>
          )}
        </div>
        <div className="text-5xl font-bold text-ink mb-2">
          {studentPlan ? `${formatPrice(studentPlan)} ${getPeriodLabel(studentPlan)}` : "Free"}
        </div>
        <p className="text-sm text-mute mb-4">
          <span>{studentPlan?.description ?? "Free for verified students"}</span>
        </p>
        <p className="text-[12px] leading-relaxed text-mute mb-6">
          Create freely. Learn freely. Build without worrying about cost.
        </p>
        <div className="space-y-3">
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-success flex-shrink-0"><BadgeCheck className="h-3.5 w-3.5" /></span>
            <span className="text-[10px] text-body">
              AI coding agent, unlimited projects
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0"><BadgeCheck className="h-3.5 w-3.5" /></span>
            <span className="text-[10px] text-body">No token charges, no subscription</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0"><BadgeCheck className="h-3.5 w-3.5" /></span>
            <span className="text-[10px] text-body">Free deployment while verified</span>
          </div>
        </div>
        <div className="mt-6 pt-4 border-t border-hairline bg-canvas-soft">
          <p className="text-xs text-mute">"Tell RIDE what you want to build."</p>
        </div>
        <button
          onClick={() => setVerifyOpen((v) => !v)}
          disabled={verifyBusy}
          className={secondaryBtnCls + " w-full"}
        >
          {studentVerified ? "Manage verification" : "Verify student status"}
        </button>
      </div>
    </div>
  );
  
  /******************************************************************
   * ─── Developer card ─────────────────────────────────────────────
   ******************************************************************/
  const developerCard = (
    <div className="order-2 sm:order-1 col-span-1 sm:col-span-1 md:col-span-2 lg:col-span-2 xl:col-span-2">
      <div className={`rounded-2xl border p-6 sm:p-8 lg:p-8 xl:p-10 ${accountType === "developer" ? cardHoverCls : cardDefaultCls}`}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <Sparkles className="h-5 w-5 text-brand-ember" />
            <span className="ml-2 text-sm font-medium text-ink">Developer</span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
            MOST POWERFUL
          </span>
        </div>
        <div className="text-5xl font-bold text-ink mb-2">
          {developerPlan ? `${formatPrice(developerPlan)} ${getPeriodLabel(developerPlan)}` : "Upgrade"}
        </div>
        <p className="text-sm text-mute mb-4">
          <span>{developerPlan?.description ?? "For professional developers, creators & builders"}</span>
        </p>
        <p className="text-[12px] leading-relaxed text-mute mb-6">
          Build. Automate. Delegate. Ship.
        </p>
        <div className="space-y-3">
<div className="flex items-start gap-2">
              <span className="text-[10px] text-body flex-shrink-0">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <span className="text-[10px] text-body">
                Full FRODGE Agent
              </span>
            </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] text-body">
              Browser Agent
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] text-body">
              Computer-use Agent
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] text-body">
              Autonomous multi-step tasks
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] text-body">
              Long-running tasks
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] text-body">
              Task planning & execution
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] text-body">
              Browser research
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] text-body">
              Multi-step workflows
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] text-body">
              Self-repair workflows
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] text-body">
              Advanced project memory
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] text-body">
              Multi-tool workflows
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] text-body">
              Featured creator opportunities
            </span>
          </div>
        </div>
        <div className="mt-6 pt-4 border-t border-hairline bg-canvas-soft">
          <p className="text-xs text-mute">
            "Tell FROGDE what you want done."
          </p>
        </div>
        <button
          onClick={() => selectType("developer")}
          disabled={busy}
          className={primaryBtnCls + " w-full"}
        >
          {accountType === "developer" ? "Current plan" : developerPlan ? `Choose Developer — ${formatPrice(developerPlan)}${getPeriodLabel(developerPlan)}` : "Upgrade"}
        </button>
      </div>
    </div>
  );

  /******************************************************************
   * ─── Team card ──────────────────────────────────────────────────
   ******************************************************************/
  const teamCard = (
    <div className="order-2 sm:order-2 col-span-1 sm:col-span-1 md:col-span-2 lg:col-span-2 xl:col-span-2">
      <div className={`rounded-2xl border p-6 sm:p-8 lg:p-8 xl:p-10 ${accountType === "team" ? cardHoverCls : cardDefaultCls}`}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <Users className="h-5 w-5 text-brand-ember" />
            <span className="ml-2 text-sm font-medium text-ink">Team</span>
          </div>
          {accountType === "team" && (
            <span className={studentBadgeCls}>Team verified</span>
          )}
        </div>
        <div className="text-5xl font-bold text-ink mb-2">
          {teamPlan ? `${formatPrice(teamPlan)} ${getPeriodLabel(teamPlan)}` : "Team"}
        </div>
        <p className="text-sm text-mute mb-4">
          <span>{teamPlan?.description ?? "Shared workspace · collaboration · permissions · git"}</span>
        </p>
        <div className="space-y-3">
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0"><Users className="h-3 w-3" /></span>
            <span className="text-[10px] text-body">Shared projects & real-time collaboration</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0"><Users className="h-3 w-3" /></span>
            <span className="text-[10px] text-body">Roles, permissions & deployment approval</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[10px] text-body flex-shrink-0"><Users className="h-3 w-3" /></span>
            <span className="text-[10px] text-body">Shared AI context & git integration</span>
          </div>
        </div>
        <div className="mt-6 pt-4 border-t border-hairline bg-canvas-soft">
          <p className="text-xs text-mute">Shared workspace · collaboration · permissions · git</p>
        </div>
        <button
          onClick={() => void selectType("team")}
          disabled={busy}
          className={`${accountType === "team" ? secondaryBtnCls : primaryBtnCls} w-full`}
        >
          {accountType === "team" ? "Current plan" : teamPlan ? `Choose Team — ${formatPrice(teamPlan)}${getPeriodLabel(teamPlan)}` : "Choose Team"}
        </button>
      </div>
    </div>
  );

  /******************************************************************
   * ─── Comparison table ───────────────────────────────────────────
   ******************************************************************/
  const comparisonTable = (
    <div className="mt-8 row-gap-8 col-span-2 sm:col-span-2 lg:col-span-2 xl:col-span-2">
      <div className="text-sm font-medium text-ink border-b border-hairline pb-3">Feature</div>
      <div className="text-sm font-medium text-ink border-b border-hairline pb-3">Student</div>
      <div className="text-sm font-medium text-ink border-b border-hairline pb-3">Developer</div>
      <div className="text-sm font-medium text-ink border-b border-hairline pb-3">Team</div>

      <div className="grid grid-cols-4 gap-y-2">
        <div className="font-medium text-body">AI Coding</div>
        <div>Unlimited</div>
        <div>Unlimited</div>
        <div>Unlimited</div>
        <div className="font-medium text-body">Project Creation</div>
        <div>Unlimited</div>
        <div>Unlimited</div>
        <div>Unlimited</div>
        <div className="font-medium text-body">Websites</div>
        <div>✓</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Apps</div>
        <div>✓</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">SaaS</div>
        <div>✓</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Core FRODGE Coding</div>
        <div>✓</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Live Preview</div>
        <div>✓</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Templates</div>
        <div>✓</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Community</div>
        <div>✓</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Project Publishing</div>
        <div>✓</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Template Selling</div>
        <div>✓</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Template Revenue</div>
        <div>50%</div>
        <div>70%</div>
        <div>70%</div>
        <div className="font-medium text-body">Browser Agent</div>
        <div>—</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Computer Agent</div>
        <div>—</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Autonomous Tasks</div>
        <div>—</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Long-running Tasks</div>
        <div>—</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Browser Research</div>
        <div>—</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Multi-step Workflows</div>
        <div>—</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Self-repair Agent</div>
        <div>Basic</div>
        <div>Advanced</div>
        <div>Advanced</div>
        <div className="font-medium text-body">Advanced Memory</div>
        <div>—</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">GitHub Automation</div>
        <div>Basic</div>
        <div>Advanced</div>
        <div>Advanced</div>
        <div className="font-medium text-body">Automated Testing</div>
        <div>Basic</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Advanced Deployment</div>
        <div>—</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Developer Verification</div>
        <div>—</div>
        <div>Golden ✓</div>
        <div>Golden ✓</div>
        <div className="font-medium text-body">Creator Analytics</div>
        <div>Basic</div>
        <div>Advanced</div>
        <div>Advanced</div>
        <div className="font-medium text-body">Enhanced Discovery</div>
        <div>—</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Featured Creator</div>
        <div>—</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Commercial Use</div>
        <div>—</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Priority Model Routing</div>
        <div>—</div>
        <div>✓</div>
        <div>✓</div>
        <div className="font-medium text-body">Team Collaboration</div>
        <div>—</div>
        <div>—</div>
        <div>✓</div>
      </div>
    </div>
  );

  /******************************************************************
   * ─── Important wording ──────────────────────────────────────────
   ******************************************************************/
  const importantWording = (
    <div className="mt-8 space-y-4">
      <div className="rounded-sm border p-4 bg-canvas-soft">
        <p className="text-sm font-medium text-ink">
          <strong>Important wording for the plans page</strong>
        </p>
        <ul className="list-disc pl-5 text-[10px] text-body">
          <li>
            Don't say: "Students don't get agentic AI."
            <br />
            Instead: <span className="font-medium">Student: Unlimited AI-powered coding and creation.</span>
          </li>
          <li>
            Don't say: "Developer gets agentic AI."
            <br />
            Instead: <span className="font-medium">Developer: Full autonomous agentic automation.</span>
          </li>
        </ul>
      </div>
      <p className="text-xs text-mute">
        {studentPlan ? formatPrice(studentPlan) : "₹0"} → create anything. {developerPlan ? formatPrice(developerPlan) : "₹99"} → delegate work to FRODGE.
      </p>
    </div>
  );

  /******************************************************************
   * ─── Visual design & CTA ────────────────────────────────────────
   ******************************************************************/
  const ctaSection = (
    <div className="mt-8 flex flex-col sm:flex-row gap-4 items-center">
      <p className="text-[10px] text-mute">
        {" "}
        <strong>Student:</strong> "Tell RIDE what you want to build."
      </p>
      <p className="text-[10px] text-mute">
        {" "}
        <strong>Developer:</strong> "Tell FRODGE what you want done."
      </p>
    </div>
  );

  /******************************************************************
   * ─── Render ─────────────────────────────────────────────────────
   ******************************************************************/
  if (auth.loading) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center text-mute">
        <Loader2 className="h-4 w-4 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-hairline bg-canvas-soft">
          <Sparkles className="h-5 w-5 text-link" />
        </div>
        <div className="text-sm font-medium text-ink">Sign in to manage your plan</div>
        <p className="mx-auto max-w-xl text-[11px] leading-6 text-mute">
          Plans & Billing shows your account type, student verification and the exact pricing ladder for your account.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      {plansHeader}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-2">
        {studentCard}
        {developerCard}
        {teamCard}
      </div>
      {comparisonTable}
      {importantWording}
      {ctaSection}
    </div>
  );
}