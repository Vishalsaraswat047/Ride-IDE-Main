import type { UserAccount } from "@ride/contracts";

/** Developer profile data for the community. */
export interface DeveloperProfile {
  id: string;
  displayName: string;
  username?: string;
  avatarUrl?: string;
  verification: "unverified" | "verified" | "pending";
  badges: string[];
  country?: string;
  bio?: string;
  website?: string;
  company?: string;
  location?: string;
  language?: string;
  yearsExperience?: number;
  projects: DeveloperProject[];
  templates: DeveloperTemplate[];
  followers: number;
  following: number;
  remixes: number;
  sales: number;
  reputationScore: number;
  lastActive: number;
  createdAt: number;
}

/** A developer project in the community. */
export interface DeveloperProject {
  id: string;
  title: string;
  description: string;
  category: "web" | "api" | "desktop" | "mobile" | "games" | "other";
  framework?: string;
  githubUrl?: string;
  demoUrl?: string;
  price?: number;
  downloads: number;
  likes: number;
  tags: string[];
  createdAt: number;
  lastUpdated: number;
}

/** A developer template in the community. */
export interface DeveloperTemplate {
  id: string;
  title: string;
  description: string;
  category: "web" | "api" | "desktop" | "mobile" | "games" | "other";
  framework?: string;
  githubUrl?: string;
  previewImage?: string;
  demoUrl?: string;
  price: number; // 0 = free
  downloads: number;
  rating: number;
  ratingCount: number;
  tags: string[];
  createdAt: number;
  lastUpdated: number;
}

/** Community challenge. */
export interface CommunityChallenge {
  id: string;
  title: string;
  description: string;
  prompt: string;
  prize?: number;
  startDate: number;
  endDate: number;
  participants: number;
  theme?: string;
  requirements?: string[];
}

/** Follower relationship. */
export interface FollowRelationship {
  followerId: string;
  followingId: string;
  createdAt: number;
  status: "active" | "blocked";
}

/** Developer community service. */
export class DeveloperCommunity {
  private profiles: Map<string, DeveloperProfile> = new Map();
  private challenges: Map<string, CommunityChallenge> = new Map();
  private followships: Map<string, FollowRelationship> = new Map();

  /** Create a new developer profile. */
  createProfile(
    userId: string,
    displayName: string,
    options: Omit<DeveloperProfile, "id" | "lastActive" | "createdAt"> = {}
  ): DeveloperProfile {
    const profile: DeveloperProfile = {
      id: `profile_${userId}`,
      displayName,
      username: options.username,
      avatarUrl: options.avatarUrl,
      verification: "unverified",
      badges: [],
      country: options.country,
      bio: options.bio,
      website: options.website,
      company: options.company,
      location: options.location,
      language: options.language,
      yearsExperience: options.yearsExperience,
      projects: [],
      templates: [],
      followers: 0,
      following: 0,
      remixes: 0,
      sales: 0,
      reputationScore: 0,
      lastActive: Date.now(),
      createdAt: Date.now(),
    };

    this.profiles.set(userId, profile);
    return profile;
  }

  /** Get a developer profile. */
  getProfile(userId: string): DeveloperProfile | null {
    return this.profiles.get(userId) ?? null;
  }

  /** Update a profile. */
  updateProfile(userId: string, updates: Partial<DeveloperProfile>): DeveloperProfile | null {
    const profile = this.profiles.get(userId);
    if (!profile) return null;

    const updated = { ...profile, ...updates, lastActive: Date.now() };
    this.profiles.set(userId, updated);
    return updated;
  }

  /** Follow another developer. */
  follow(followerId: string, followingId: string): boolean {
    if (followerId === followingId) return false;

    const key = `${followerId}_${followingId}`;
    if (this.followships.has(key)) return false;

    const relationship: FollowRelationship = {
      followerId,
      followingId,
      createdAt: Date.now(),
      status: "active",
    };

    this.followships.set(key, relationship);
    this.profiles.get(followerId)?.followers++;
    this.profiles.get(followingId)?.following++;

    return true;
  }

  /** unfollow another developer. */
  unfollow(followerId: string, followingId: string): boolean {
    const key = `${followerId}_${followingId}`;
    const relationship = this.followships.get(key);
    if (!relationship) return false;

    this.followships.delete(key);
    this.profiles.get(followerId)?.followers = Math.max(0, this.profiles.get(followerId)!.followers - 1);
    this.profiles.get(followingId)?.following = Math.max(0, this.profiles.get(followingId)!.following - 1);

    return true;
  }

  /** Get followers for a developer. */
  getFollowers(userId: string): DeveloperProfile[] {
    return Array.from(this.profiles.values())
      .filter((p) => p.following > 0 || p.id === userId)
      .sort((a, b) => b.followers - a.followers);
  }

  /** Get following for a developer. */
  getFollowing(userId: string): DeveloperProfile[] {
    return Array.from(this.profiles.values())
      .filter((p) => p.followers > 0)
      .sort((a, b) => b.following - a.following);
  }

  /** Create a project. */
  createProject(userId: string, project: Omit<DeveloperProject, "id" | "createdAt" | "lastUpdated">): DeveloperProject {
    const profile = this.profiles.get(userId);
    if (!profile) throw new Error("Profile not found");

    const newProject: DeveloperProject = {
      id: `project_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      title: project.title,
      description: project.description,
      category: project.category,
      framework: project.framework,
      githubUrl: project.githubUrl,
      demoUrl: project.demoUrl,
      price: project.price,
      downloads: 0,
      likes: 0,
      tags: project.tags,
      createdAt: Date.now(),
      lastUpdated: Date.now(),
    };

    profile.projects.push(newProject);
    newProject.lastUpdated = Date.now();
    return newProject;
  }

  /** Create a template. */
  createTemplate(userId: string, template: Omit<DeveloperTemplate, "id" | "createdAt" | "lastUpdated">): DeveloperTemplate {
    const profile = this.profiles.get(userId);
    if (!profile) throw new Error("Profile not found");

    const newTemplate: DeveloperTemplate = {
      id: `template_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      title: template.title,
      description: template.description,
      category: template.category,
      framework: template.framework,
      githubUrl: template.githubUrl,
      previewImage: template.previewImage,
      demoUrl: template.demoUrl,
      price: template.price,
      downloads: 0,
      rating: 0,
      ratingCount: 0,
      tags: template.tags,
      createdAt: Date.now(),
      lastUpdated: Date.now(),
    };

    profile.templates.push(newTemplate);
    newTemplate.lastUpdated = Date.now();
    return newTemplate;
  }

  /** Get developer stats. */
  getStats(userId: string): {
    projects: number;
    templates: number;
    followers: number;
    following: number;
    remixes: number;
    sales: number;
    reputationScore: number;
  } {
    const profile = this.profiles.get(userId);
    if (!profile) {
      return { projects: 0, templates: 0, followers: 0, following: 0, remixes: 0, sales: 0, reputationScore: 0 };
    }
    return {
      projects: profile.projects.length,
      templates: profile.templates.length,
      followers: profile.followers,
      following: profile.following,
      remixes: profile.remixes,
      sales: profile.sales,
      reputationScore: profile.reputationScore,
    };
  }

  /** Get featured developers. */
  getFeaturedDevelopers(limit: number = 10): DeveloperProfile[] {
    return Array.from(this.profiles.values())
      .filter((p) => p.verification === "verified")
      .sort((a, b) => b.reputationScore - a.reputationScore)
      .slice(0, limit);
  }

  /** Get community challenges. */
  getChallenges(): CommunityChallenge[] {
    return Array.from(this.challenges.values());
  }

  /** Create a challenge. */
  createChallenge(challenge: Omit<CommunityChallenge, "id" | "participants">): CommunityChallenge {
    const newChallenge: CommunityChallenge = {
      id: `challenge_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      title: challenge.title,
      description: challenge.description,
      prompt: challenge.prompt,
      prize: challenge.prize,
      startDate: challenge.startDate,
      endDate: challenge.endDate,
      participants: 0,
      theme: challenge.theme,
      requirements: challenge.requirements,
    };

    this.challenges.set(newChallenge.id, newChallenge);
    return newChallenge;
  }
}

export function createDeveloperCommunity(): DeveloperCommunity {
  return new DeveloperCommunity();
}