import { app } from "electron";
import type { BillingPlan } from "@ride/contracts";

export type PlanTier = "student" | "developer" | "team" | "enterprise";

export interface CapabilitySet {
  coreIde: boolean;
  fileExplorer: boolean;
  terminal: boolean;
  preview: boolean;
  templates: boolean;
  marketplace: boolean;
  marketplaceSell: boolean;
  marketplaceRevenueShare: number;
  gitBasics: boolean;
  databaseBasics: boolean;
  authBasics: boolean;
  deploymentWorkflow: boolean;
  projectSharing: boolean;
  community: boolean;
  studentChallenges: boolean;
  campus: boolean;

  frogdeCoding: boolean;
  frogdeDebugging: boolean;
  frogdeRefactoring: boolean;
  frogdeApiCreation: boolean;
  frogdeDatabaseCreation: boolean;
  frogdeUiGeneration: boolean;
  frogdeTerminalCommands: boolean;
  frogdeTesting: boolean;

  frogdeAgenticMode: boolean;
  frogdeBrowserAgent: boolean;
  frogdeComputerAgent: boolean;
  frogdeLongRunningTasks: boolean;
  frogdeAutonomousWorkflows: boolean;
  frogdeAdvancedDebugging: boolean;
  frogdeAdvancedMemory: boolean;
  frogdeSelfRepair: boolean;
  frogdeMultiStepWorkflows: boolean;
  frogdeBrowserResearch: boolean;

  githubAdvanced: boolean;
  githubImport: boolean;
  githubBranch: boolean;
  githubCommit: boolean;
  githubPush: boolean;
  githubPull: boolean;
  githubPullRequests: boolean;
  githubIssues: boolean;
  githubActions: boolean;
  githubRepositoryAnalysis: boolean;
  githubAutomatedBugFixing: boolean;
  githubPrPreparation: boolean;

  deploymentProfessional: boolean;
  deploymentEnvironmentValidation: boolean;
  deploymentHealthCheck: boolean;
  deploymentHostinger: boolean;
  deploymentAnyProvider: boolean;

  taskEngine: boolean;
  automations: boolean;
  creatorProfile: boolean;
  creatorAnalytics: boolean;
  creatorSalesDashboard: boolean;
  creatorAudienceInsights: boolean;
  creatorFeaturedEligibility: boolean;
  creatorVerification: boolean;
  creatorEnhancedDiscovery: boolean;

  commercialUse: boolean;
  priorityModelRouting: boolean;
  advancedModelRouting: boolean;
  higherConcurrency: boolean;
  largerContext: boolean;
  advancedAgentRuntime: boolean;

  permissionCenter: boolean;
}

const STUDENT_CAPABILITIES: CapabilitySet = {
  coreIde: true,
  fileExplorer: true,
  terminal: true,
  preview: true,
  templates: true,
  marketplace: true,
  marketplaceSell: true,
  marketplaceRevenueShare: 0.5,
  gitBasics: true,
  databaseBasics: true,
  authBasics: true,
  deploymentWorkflow: true,
  projectSharing: true,
  community: true,
  studentChallenges: true,
  campus: true,

  frogdeCoding: true,
  frogdeDebugging: true,
  frogdeRefactoring: true,
  frogdeApiCreation: true,
  frogdeDatabaseCreation: true,
  frogdeUiGeneration: true,
  frogdeTerminalCommands: true,
  frogdeTesting: true,

  frogdeAgenticMode: false,
  frogdeBrowserAgent: false,
  frogdeComputerAgent: false,
  frogdeLongRunningTasks: false,
  frogdeAutonomousWorkflows: false,
  frogdeAdvancedDebugging: false,
  frogdeAdvancedMemory: false,
  frogdeSelfRepair: false,
  frogdeMultiStepWorkflows: false,
  frogdeBrowserResearch: false,

  githubAdvanced: false,
  githubImport: false,
  githubBranch: false,
  githubCommit: false,
  githubPush: false,
  githubPull: false,
  githubPullRequests: false,
  githubIssues: false,
  githubActions: false,
  githubRepositoryAnalysis: false,
  githubAutomatedBugFixing: false,
  githubPrPreparation: false,

  deploymentProfessional: false,
  deploymentEnvironmentValidation: false,
  deploymentHealthCheck: false,
  deploymentHostinger: true,
  deploymentAnyProvider: false,

  taskEngine: false,
  automations: false,
  creatorProfile: true,
  creatorAnalytics: false,
  creatorSalesDashboard: false,
  creatorAudienceInsights: false,
  creatorFeaturedEligibility: false,
  creatorVerification: false,
  creatorEnhancedDiscovery: false,

  commercialUse: false,
  priorityModelRouting: false,
  advancedModelRouting: false,
  higherConcurrency: false,
  largerContext: false,
  advancedAgentRuntime: false,

  permissionCenter: false,
};

const DEVELOPER_CAPABILITIES: CapabilitySet = {
  coreIde: true,
  fileExplorer: true,
  terminal: true,
  preview: true,
  templates: true,
  marketplace: true,
  marketplaceSell: true,
  marketplaceRevenueShare: 0.7,
  gitBasics: true,
  databaseBasics: true,
  authBasics: true,
  deploymentWorkflow: true,
  projectSharing: true,
  community: true,
  studentChallenges: true,
  campus: true,

  frogdeCoding: true,
  frogdeDebugging: true,
  frogdeRefactoring: true,
  frogdeApiCreation: true,
  frogdeDatabaseCreation: true,
  frogdeUiGeneration: true,
  frogdeTerminalCommands: true,
  frogdeTesting: true,

  frogdeAgenticMode: true,
  frogdeBrowserAgent: true,
  frogdeComputerAgent: true,
  frogdeLongRunningTasks: true,
  frogdeAutonomousWorkflows: true,
  frogdeAdvancedDebugging: true,
  frogdeAdvancedMemory: true,
  frogdeSelfRepair: true,
  frogdeMultiStepWorkflows: true,
  frogdeBrowserResearch: true,

  githubAdvanced: true,
  githubImport: true,
  githubBranch: true,
  githubCommit: true,
  githubPush: true,
  githubPull: true,
  githubPullRequests: true,
  githubIssues: true,
  githubActions: true,
  githubRepositoryAnalysis: true,
  githubAutomatedBugFixing: true,
  githubPrPreparation: true,

  deploymentProfessional: true,
  deploymentEnvironmentValidation: true,
  deploymentHealthCheck: true,
  deploymentHostinger: true,
  deploymentAnyProvider: true,

  taskEngine: true,
  automations: true,
  creatorProfile: true,
  creatorAnalytics: true,
  creatorSalesDashboard: true,
  creatorAudienceInsights: true,
  creatorFeaturedEligibility: true,
  creatorVerification: true,
  creatorEnhancedDiscovery: true,

  commercialUse: true,
  priorityModelRouting: true,
  advancedModelRouting: true,
  higherConcurrency: true,
  largerContext: true,
  advancedAgentRuntime: true,

  permissionCenter: true,
};

const TEAM_CAPABILITIES: CapabilitySet = {
  ...DEVELOPER_CAPABILITIES,
  marketplaceRevenueShare: 0.7,
};

const ENTERPRISE_CAPABILITIES: CapabilitySet = {
  ...DEVELOPER_CAPABILITIES,
  marketplaceRevenueShare: 0.7,
};

export function getCapabilitiesForTier(tier: PlanTier): CapabilitySet {
  switch (tier) {
    case "student":
      return STUDENT_CAPABILITIES;
    case "developer":
      return DEVELOPER_CAPABILITIES;
    case "team":
      return TEAM_CAPABILITIES;
    case "enterprise":
      return ENTERPRISE_CAPABILITIES;
    default:
      return STUDENT_CAPABILITIES;
  }
}

export function getCapabilitiesFromBillingPlan(plan: BillingPlan): CapabilitySet {
  const tier = plan.id as PlanTier;
  return getCapabilitiesForTier(tier);
}

export function canAccess(capabilities: CapabilitySet, feature: keyof CapabilitySet): boolean {
  return capabilities[feature] === true;
}

export function getMarketplaceRevenueShare(capabilities: CapabilitySet): number {
  return capabilities.marketplaceRevenueShare;
}

export function getCapabilitiesSummary(capabilities: CapabilitySet): string[] {
  const enabled = Object.entries(capabilities)
    .filter(([, v]) => v === true)
    .map(([k]) => k);
  return enabled;
}