import { PricingTier, AccessLevel, DEFAULT_ACCESS_LEVELS } from "../specs/types";

export class AccessControl {
  private userTier: PricingTier;

  constructor(tier: PricingTier = "basic") {
    this.userTier = tier;
  }

  getAccessLevel(): AccessLevel {
    return DEFAULT_ACCESS_LEVELS[this.userTier];
  }

  canRunFrodgeBenchmark(): boolean {
    const access = this.getAccessLevel();
    return access.frodge.enabled;
  }

  canRunRyzenBenchmark(): boolean {
    const access = this.getAccessLevel();
    return access.ryzen.enabled;
  }

  canRunCombinedBenchmark(): boolean {
    const access = this.getAccessLevel();
    return access.frodge.enabled && access.ryzen.enabled && access.both;
  }

  getFrodgePromptLimit(): number {
    const access = this.getAccessLevel();
    return access.frodge.promptLimit || 0;
  }

  getRyzenTrialDays(): number {
    const access = this.getAccessLevel();
    return access.ryzen.trialDays || 0;
  }

  hasFrodgeFeature(feature: string): boolean {
    const access = this.getAccessLevel();
    return access.frodge.features.includes(feature);
  }

  hasRyzenFeature(feature: string): boolean {
    const access = this.getAccessLevel();
    return access.ryzen.features.includes(feature);
  }

  hasRyzenAdvancedFeatures(): boolean {
    const access = this.getAccessLevel();
    return access.ryzen.advancedFeatures;
  }

  canRunBenchmark(category: string): boolean {
    const access = this.getAccessLevel();
    
    // FROGDE categories
    const frodgeCategories = [
      "code-generation",
      "repository-engineering", 
      "debugging",
      "swe-bench",
      "coding-languages",
      "full-stack",
      "agentic-coding"
    ];
    
    // RYZEN categories
    const ryzenCategories = [
      "browser-navigation",
      "web-research",
      "multi-step-browser",
      "computer-use",
      "error-recovery",
      "long-horizon",
      "human-intervention"
    ];

    if (frodgeCategories.includes(category)) {
      return access.frodge.enabled;
    }
    
    if (ryzenCategories.includes(category)) {
      return access.ryzen.enabled;
    }
    
    return false;
  }

  getRemainingPrompts(): number {
    const access = this.getAccessLevel();
    if (access.frodge.unlimited) return -1;
    return access.frodge.promptLimit || 0;
  }

  getRemainingTrialDays(): number {
    const access = this.getAccessLevel();
    if (access.ryzen.trialDays < 0) return -1;
    return access.ryzen.trialDays || 0;
  }

  setTier(tier: string): void {
    if (Object.keys(DEFAULT_ACCESS_LEVELS).includes(tier)) {
      this.userTier = tier as any;
    }
  }

  getTier(): string {
    return this.userTier;
  }
}

export function createAccessControl(tier: string = "basic"): AccessControl {
  return new AccessControl(tier as any);
}

export const PRICING_TIERS = {
  basic: {
    name: "Basic",
    price: 0,
    description: "Free tier for individual users",
    frodge: { prompts: 20, unlimited: false },
    ryzen: { trialDays: 7, unlimited: false },
    features: ["Basic FROGDE coding", "7-day RYZEN trial"]
  },
  student: {
    name: "Student",
    price: 0,
    description: "Free for verified students",
    frodge: { prompts: -1, unlimited: true },
    ryzen: { trialDays: 7, unlimited: false },
    features: ["Unlimited FROGDE", "7-day RYZEN trial", "Educational resources"]
  },
  developer: {
    name: "Developer",
    price: 29,
    currency: "USD/month",
    description: "For professional developers",
    frodge: { prompts: -1, unlimited: true },
    ryzen: { trialDays: -1, unlimited: true, advanced: true },
    features: ["Unlimited FROGDE", "Unlimited RYZEN", "Advanced RYZEN features", "Priority support"]
  },
  team: {
    name: "Team",
    price: 99,
    currency: "USD/month",
    description: "For development teams",
    frodge: { prompts: -1, unlimited: true },
    ryzen: { trialDays: -1, unlimited: true, advanced: true },
    features: ["Everything in Developer", "Team collaboration", "Shared contexts", "Admin controls"]
  },
  enterprise: {
    name: "Enterprise",
    price: 299,
    currency: "USD/month",
    description: "For large organizations",
    frodge: { prompts: -1, unlimited: true },
    ryzen: { trialDays: -1, unlimited: true, advanced: true },
    features: ["Everything in Team", "Custom models", "On-premise", "SLA", "Dedicated support"]
  }
};

export function getPricingTier(tier: string) {
  return PRICING_TIERS[tier as keyof typeof PRICING_TIERS];
}

export function getAllPricingTiers() {
  return Object.values(PRICING_TIERS);
}