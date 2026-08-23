import { useAuth } from "../lib/hooks";
import { OnboardingFlow } from "./OnboardingFlow";
import { LoadingScreen } from "./LoadingScreen";

export function OnboardingView({ onComplete }: { onComplete: () => void }) {
  const auth = useAuth();

  if (auth.loading) {
    return <LoadingScreen message="Loading your workspace…" />;
  }

  return <OnboardingFlow onComplete={onComplete} />;
}
