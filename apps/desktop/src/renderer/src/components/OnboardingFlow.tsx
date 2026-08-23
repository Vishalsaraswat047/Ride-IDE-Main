import { useState, useEffect } from "react";
import { useAuth } from "../lib/hooks";
import { OnboardingWelcome, OnboardingAuthComplete } from "./OnboardingWelcome";
import { PlanSelection } from "./PlanSelection";
import { PlanConfirmation } from "./PlanConfirmation";
import { StudentVerification } from "./StudentVerification";
import { DeveloperPayment } from "./DeveloperPayment";
import { LoadingScreen } from "./LoadingScreen";

type OnboardingStage = 
  | "welcome" 
  | "auth" 
  | "select-plan" 
  | "confirm-plan" 
  | "verify-student" 
  | "developer-payment" 
  | "loading"
  | "complete";

interface OnboardingFlowProps {
  onComplete: () => void;
}

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const auth = useAuth();
  const [stage, setStage] = useState<OnboardingStage>("welcome");
  const [selectedPlan, setSelectedPlan] = useState<"basic" | "student" | "developer" | null>(null);
  const [user, setUser] = useState<{ id: string; email: string; plan: string } | null>(null);

  useEffect(() => {
    if (auth.user) {
      setUser({ id: auth.user.id, email: auth.user.email, plan: auth.user.accountType || "basic" });
    }
  }, [auth.user]);

  const handleWelcomeComplete = () => {
    if (user) {
      // Already authenticated, go to plan selection
      setStage("select-plan");
    } else {
      setStage("auth");
    }
  };

  const handleAuthComplete = () => {
    setStage("select-plan");
  };

  const handlePlanSelect = (plan: "basic" | "student" | "developer") => {
    setSelectedPlan(plan);
    if (plan === "student") {
      setStage("verify-student");
    } else if (plan === "developer") {
      setStage("developer-payment");
    } else {
      setStage("confirm-plan");
    }
  };

  const handleConfirmPlan = () => {
    // Save plan and complete onboarding
    // In production, call API to set plan
    setStage("loading");
    setTimeout(() => { setStage("complete"); onComplete(); }, 500);
  };

  const handleStudentVerified = () => {
    setStage("confirm-plan");
  };

  const handleDeveloperPaymentComplete = () => {
    setStage("confirm-plan");
  };

  const handleBackFromPlanSelection = () => {
    if (user) setStage("welcome");
    else setStage("welcome");
  };

  const handleBackFromConfirmation = () => {
    if (selectedPlan === "student") setStage("verify-student");
    else if (selectedPlan === "developer") setStage("developer-payment");
    else setStage("select-plan");
  };

  if (stage === "welcome") {
    return <OnboardingWelcome onComplete={handleWelcomeComplete} onSkip={onComplete} />;
  }
  if (stage === "auth") {
    return <OnboardingAuthComplete onDone={handleAuthComplete} />;
  }
  if (stage === "select-plan") {
    return <PlanSelection onSelect={handlePlanSelect} />;
  }
  if (stage === "confirm-plan") {
    return <PlanConfirmation plan={selectedPlan!} onConfirm={handleConfirmPlan} onBack={handleBackFromConfirmation} />;
  }
  if (stage === "verify-student") {
    return <StudentVerification onComplete={handleStudentVerified} onBack={() => setStage("select-plan")} />;
  }
  if (stage === "developer-payment") {
    return <DeveloperPayment onComplete={handleDeveloperPaymentComplete} onBack={() => setStage("select-plan")} />;
  }
  if (stage === "loading") {
    return <LoadingScreen message="Setting up your plan…" />;
  }
  if (stage === "complete") {
    return <LoadingScreen message="Opening RIDE…" />;
  }
  return <LoadingScreen message="Loading…" />;
}