import type { RideTemplate } from "@ride/contracts";

export type CreatorTier = "student" | "developer" | "team" | "enterprise";

export interface CreatorProfile {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  tier: CreatorTier;
  verified: boolean;
  verificationType?: "email" | "identity" | "github" | "portfolio" | "community";
  verificationDate?: number;
  goldenTick: boolean;

  stats: {
    projects: number;
    templates: number;
    followers: number;
    following: number;
    likes: number;
    remixes: number;
    sales: number;
    revenue: number;
    rating: number;
    deployments: number;
  };

  social: {
    githubUrl?: string;
    twitterUrl?: string;
    linkedinUrl?: string;
    websiteUrl?: string;
  };

  featured: boolean;
  joinedAt: number;
  lastActiveAt: number;
}

export interface CreatorAnalytics {
  templateViews: number;
  templateSaves: number;
  templateRemixes: number;
  templateDownloads: number;
  templatePurchases: number;
  followerGrowth: number;
  conversionRate: number;
  averageRating: number;
  totalRevenue: number;
  monthlyRevenue: number;
  topTemplates: Array<{
    templateId: string;
    name: string;
    views: number;
    sales: number;
    revenue: number;
  }>;
}

export interface DiscoveryScore {
  score: number;
  factors: {
    quality: number;
    usage: number;
    reviews: number;
    saves: number;
    remixes: number;
    creatorReputation: number;
    verification: number;
  };
  boosted: boolean;
  boostMultiplier: number;
}

export function calculateDiscoveryScore(
  template: RideTemplate,
  creator: CreatorProfile,
  analytics: {
    views: number;
    saves: number;
    remixes: number;
    reviews: number;
    averageRating: number;
    deployments: number;
  }
): DiscoveryScore {
  const quality = Math.min(100, (analytics.averageRating / 5) * 100);
  const usage = Math.min(100, Math.log10(analytics.views + 1) * 20);
  const reviews = Math.min(100, Math.log10(analytics.reviews + 1) * 25);
  const saves = Math.min(100, Math.log10(analytics.saves + 1) * 20);
  const remixes = Math.min(100, Math.log10(analytics.remixes + 1) * 20);
  const creatorReputation = Math.min(100, (creator.stats.rating / 5) * 100);
  const verification = creator.verified ? (creator.goldenTick ? 100 : 50) : 0;

  const baseScore = (
    quality * 0.25 +
    usage * 0.20 +
    reviews * 0.15 +
    saves * 0.15 +
    remixes * 0.10 +
    creatorReputation * 0.10 +
    verification * 0.05
  );

  const boosted = creator.tier === "developer" || creator.tier === "team" || creator.tier === "enterprise";
  const boostMultiplier = creator.goldenTick ? 1.2 : (creator.verified ? 1.1 : 1.0);

  return {
    score: Math.round(baseScore * boostMultiplier),
    factors: {
      quality,
      usage,
      reviews,
      saves,
      remixes,
      creatorReputation,
      verification,
    },
    boosted,
    boostMultiplier,
  };
}

export function getRevenueShare(creator: CreatorProfile): { creator: number; ride: number } {
  if (creator.tier === "developer" || creator.tier === "team" || creator.tier === "enterprise") {
    return { creator: 0.7, ride: 0.3 };
  }
  return { creator: 0.5, ride: 0.5 };
}

export function canAccessAdvancedCreatorTools(creator: CreatorProfile): boolean {
  return creator.tier === "developer" || creator.tier === "team" || creator.tier === "enterprise";
}

export function getCreatorDashboardCapabilities(creator: CreatorProfile): string[] {
  const base = ["templates", "projects", "analytics", "sales"];
  if (canAccessAdvancedCreatorTools(creator)) {
    return [...base, "advanced-analytics", "audience-insights", "featured-eligibility", "sales-dashboard"];
  }
  return base;
}

export function isVerifiedDeveloper(creator: CreatorProfile): boolean {
  return creator.verified && creator.tier === "developer";
}

export function getVerificationBadge(creator: CreatorProfile): { label: string; color: string; icon: string } | null {
  if (creator.goldenTick) {
    return { label: "Verified Developer", color: "gold", icon: "🟡" };
  }
  if (creator.verified) {
    return { label: "Verified", color: "blue", icon: "✓" };
  }
  return null;
}

export function formatCreatorStats(creator: CreatorProfile): Record<string, string> {
  const formatNumber = (n: number) => {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return String(n);
  };

  return {
    projects: formatNumber(creator.stats.projects),
    templates: formatNumber(creator.stats.templates),
    followers: formatNumber(creator.stats.followers),
    following: formatNumber(creator.stats.following),
    likes: formatNumber(creator.stats.likes),
    remixes: formatNumber(creator.stats.remixes),
    sales: formatNumber(creator.stats.sales),
    revenue: `₹${formatNumber(creator.stats.revenue)}`,
    rating: creator.stats.rating.toFixed(1),
    deployments: formatNumber(creator.stats.deployments),
  };
}