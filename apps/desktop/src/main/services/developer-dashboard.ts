import type { RideSession } from "@ride/contracts";
import type { ProjectWorldModel } from "./frogde/world/model";
import { NeuralCache } from "./memory/cache";
import { ProjectMemoryStore } from "./memory/repair";
import { DeveloperSecurityCenter } from "./security-center";
import { SchedulerService } from "./scheduler";
import { DeploymentAgent } from "./deployment-agent";
import { AutonomousDevelopment } from "./frogde/autonomous";
import { AutonomousTesting } from "./frogde/testing";

export interface DashboardProject {
  id: string;
  name: string;
  root: string;
  type: "web" | "api" | "desktop" | "unknown";
  framework?: string;
  status: "idle" | "running" | "building" | "error";
  lastOpenedAt: number;
  totalFiles: number;
  modifiedFiles: number;
  openTabs: string[];
  activeAgent?: string;
  lastAgentActivity?: number;
  pendingAutomations: number;
  recentTests: TestSummary[];
  deploymentStatus: "none" | "building" | "live" | "error" | "rolled_back";
  securityScore: number;
}

export interface TestSummary {
  id: string;
  name: string;
  status: "pass" | "fail" | "skip" | "error";
  duration: number;
  date: number;
}

export interface AgentActivity {
  id: string;
  name: string;
  type: "frogde" | "ryzen";
  status: "idle" | "running" | "completed" | "failed";
  currentTask?: string;
  startedAt?: number;
  completedAt?: number;
  lastOutput?: string;
  progress: number;
}

export interface BuildStatus {
  id: string;
  projectId: string;
  status: "pending" | "building" | "success" | "error";
  version: number;
  startedAt?: number;
  completedAt?: number;
  url?: string;
  logs?: string;
}

export interface AutomationStatus {
  id: string;
  name: string;
  type: "scheduled" | "manual" | "on_event";
  status: "idle" | "running" | "completed" | "failed";
  lastRun?: number;
  nextRun?: number;
  successRate: number;
}

export interface CreatorAnalytics {
  projectsPublished: number;
  templatesPublished: number;
  followers: number;
  remixes: number;
  sales: number;
  earnings: number;
  conversionRate: number;
  featuredEligibility: boolean;
}

export interface DeveloperDashboard {
  userId: string;
  plan: "student" | "developer" | "team" | "enterprise";
  projects: DashboardProject[];
  agentActivity: AgentActivity[];
  recentBuilds: BuildStatus[];
  activeAutomations: AutomationStatus[];
  creatorAnalytics: CreatorAnalytics;
  securityCenter: {
    lastScan: number | null;
    score: number | null;
    issues: SecurityCategory[];
  };
  quickActions: QuickAction[];
}

export interface QuickAction {
  id: string;
  label: string;
  description: string;
  action: "start-agent" | "run-tests" | "deploy" | "analyze-security" | "create-automation" | "new-project";
  icon: string;
  requiresDeveloperPlan: boolean;
}

export class DeveloperDashboardService {
  private dashboard: DeveloperDashboard | null = null;
  private securityCenter: DeveloperSecurityCenter;
  private scheduler: SchedulerService;
  private deploymentAgent: DeploymentAgent;
  private autonomousDev: AutonomousDevelopment;
  private autonomousTest: AutonomousTesting;

  constructor() {
    this.securityCenter = new DeveloperSecurityCenter();
    this.scheduler = new SchedulerService();
    this.deploymentAgent = new DeploymentAgent();
    this.autonomousDev = new AutonomousDevelopment();
    this.autonomousTest = new AutonomousTesting();
  }

  generateDashboard(userId: string, plan: string): DeveloperDashboard {
    // Generate project list from world models and recent activity
    const projects: DashboardProject[] = this.generateProjects(plan);
    const agentActivity: AgentActivity[] = this.generateAgentActivity();
    const recentBuilds: BuildStatus[] = this.generateRecentBuilds();
    const activeAutomations: AutomationStatus[] = this.generateActiveAutomations();
    const creatorAnalytics: CreatorAnalytics = this.generateCreatorAnalytics(plan);
    const securityCenter = this.generateSecurityCenter();
    const quickActions = this.generateQuickActions(plan);

    return {
      userId,
      plan,
      projects,
      agentActivity,
      recentBuilds,
      activeAutomations,
      creatorAnalytics,
      securityCenter,
      quickActions,
    };
  }

  private generateProjects(plan: string): DashboardProject[] {
    // In a full implementation, this would query the database for user projects
    // For now, return sample data based on the plan
    const isDeveloper = plan === "developer";

    return [
      {
        id: "project-1",
        name: "My Vite React Project",
        root: "/projects/vite-react",
        type: "web",
        framework: "Vite + React",
        status: "idle",
        lastOpenedAt: Date.now() - 86400000,
        totalFiles: 47,
        modifiedFiles: 2,
        openTabs: ["src/App.tsx", "src/main.tsx", "tailwind.config.ts"],
        securityScore: 85,
      },
      {
        id: "project-2",
        name: "API Service",
        root: "/projects/api-service",
        type: "api",
        framework: "Fastify",
        status: "running",
        lastOpenedAt: Date.now() - 43200000,
        totalFiles: 23,
        modifiedFiles: 0,
        openTabs: ["src/server.ts", "src/routes.ts", "drizzle/schema.ts"],
        activeAgent: "ryzen-1",
        lastAgentActivity: Date.now() - 3600000,
        pendingAutomations: 2,
        recentTests: [
          { id: "test-1", name: "API endpoint tests", status: "pass", duration: 2340, date: Date.now() - 86400000 },
        ],
        deploymentStatus: "live",
        securityScore: 92,
      },
    ].filter(() => isDeveloper || true);
  }

  private generateAgentActivity(): AgentActivity[] {
    return [
      {
        id: "agent-1",
        name: "RYZEN Agent",
        type: "ryzen",
        status: "idle",
        progress: 0,
      },
      {
        id: "agent-2",
        name: "FROGDE Assistant",
        type: "frogde",
        status: "running",
        progress: 45,
        currentTask: "Code review",
      },
    ];
  }

  private generateRecentBuilds(): BuildStatus[] {
    return [
      {
        id: "build-1",
        projectId: "project-2",
        status: "success",
        version: 2,
        startedAt: Date.now() - 172800000,
        completedAt: Date.now() - 172700000,
        url: "https://my-api.ride.app",
        logs: "Build successful - 2.3s",
      },
    ];
  }

  private generateActiveAutomations(): AutomationStatus[] {
    return [
      {
        id: "auto-1",
        name: "Daily Dependency Check",
        type: "scheduled",
        status: "idle",
        lastRun: Date.now() - 86400000,
        nextRun: Date.now() + 86400000,
        successRate: 100,
      },
    ];
  }

  private generateCreatorAnalytics(plan: string): CreatorAnalytics {
    const isDeveloper = plan === "developer";

    return {
      projectsPublished: isDeveloper ? 12 : 3,
      templatesPublished: isDeveloper ? 8 : 2,
      followers: isDeveloper ? 156 : 23,
      remixes: isDeveloper ? 89 : 12,
      sales: isDeveloper ? 310 : 45,
      earnings: isDeveloper ? 12500 : 2800,
      conversionRate: isDeveloper ? 8.5 : 5.2,
      featuredEligibility: isDeveloper,
    };
  }

  private generateSecurityCenter(): { lastScan: number | null; score: number | null; issues: any[] } {
    // In a full implementation, this would use the DeveloperSecurityCenter to get recent scan results
    return {
      lastScan: Date.now() - 604800000, // 7 days ago
      score: 87,
      issues: [],
    };
  }

  private generateQuickActions(plan: string): QuickAction[] {
    const isDeveloper = plan === "developer";

    return [
      {
        id: "quick-1",
        label: "Start RYZEN Agent",
        description: "Give your computer a goal. RYZEN executes it.",
        action: "start-agent",
        icon: "robot",
        requiresDeveloperPlan: isDeveloper,
      },
      {
        id: "quick-2",
        label: "Run Tests",
        description: "Run the test suite for your project.",
        action: "run-tests",
        icon: "test-tube",
        requiresDeveloperPlan: isDeveloper,
      },
      {
        id: "quick-3",
        label: "Deploy",
        description: "Build and deploy your project.",
        action: "deploy",
        icon: "upload",
        requiresDeveloperPlan: isDeveloper,
      },
      {
        id: "quick-4",
        label: "Analyze Security",
        description: "Run security scan on your project.",
        action: "analyze-security",
        icon: "shield",
        requiresDeveloperPlan: isDeveloper,
      },
      {
        id: "quick-5",
        label: "Create Automation",
        description: "Set up reusable automations for your workflow.",
        action: "create-automation",
        icon: "automation",
        requiresDeveloperPlan: isDeveloper,
      },
      {
        id: "quick-6",
        label: "New Project",
        description: "Create a new project template.",
        action: "new-project",
        icon: "plus",
        requiresDeveloperPlan: false,
      },
    ].filter(a => a.requiresDeveloperPlan === isDeveloper || !a.requiresDeveloperPlan);
  }
}

export function createDeveloperDashboard(): DeveloperDashboardService {
  return new DeveloperDashboardService();
}