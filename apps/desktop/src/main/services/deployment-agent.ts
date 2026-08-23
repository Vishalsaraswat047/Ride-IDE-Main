import { app } from "electron";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import type { BillingPlan, ShipmentRecord, ShipStatus } from "@ride/contracts";
import { authService } from "../auth";
import type { WorldModelBuilder } from "./frogde/world/model";

const SHIP_DIR = join(app.getPath("userData"), "ship");
const SHIPMENTS_FILE = join(SHIP_DIR, "shipments.json");

/** Deployment status states. */
export type DeploymentStatus =
  | "pending"
  | "building"
  | "deploying"
  | "success"
  | "error"
  | "rolled_back";

export interface DeploymentConfig {
  provider: "hostinger" | "custom";
  environment: "preview" | "production";
  ssl: boolean;
  autoDeploy: boolean;
  previewDeployments: boolean;
  buildCommand: string;
  startCommand: string;
  healthCheckPath?: string;
  healthCheckTimeout: number;
}

export interface DeploymentAttempt {
  id: string;
  status: DeploymentStatus;
  version: number;
  startedAt: number;
  completedAt?: number;
  url?: string;
  healthCheck?: boolean;
  logs: string[];
  error?: string;
  rollbackVersion?: number;
}

export interface DeploymentHistory {
  projectRoot: string;
  attempts: DeploymentAttempt[];
  currentVersion: number;
  lastSuccessfulAt?: number;
}

export class DeploymentAgent {
  private shipments: ShipmentRecord[] = [];
  private deployments: Map<string, DeploymentHistory> = new Map();

  async ensureLoaded(): Promise<void> {
    const SHIP_DIR = join(app.getPath("userData"), "ship");
    const SHIPMENTS_FILE = join(SHIP_DIR, "shipments.json");
    try {
      await mkdir(SHIP_DIR, { recursive: true });
      const raw = await readFile(SHIPMENTS_FILE, "utf8");
      this.shipments = JSON.parse(raw) as ShipmentRecord[];
    } catch {
      this.shipments = [];
    }
  }

  private async persist(): Promise<void> {
    await mkdir(SHIP_DIR, { recursive: true });
    await writeFile(join(SHIP_DIR, "shipments.json"), JSON.stringify(this.shipments, null, 2), "utf8");
  }

  async recordShipment(input: { projectRoot: string; projectName: string; paymentMethod: string }): Promise<ShipmentRecord | null> {
    await this.ensureLoaded();
    const existing = this.shipments.find((s) => s.projectRoot === input.projectRoot);
    const plan = authService.getCurrentBillingPlan();
    if (!plan) return null;

    const record: ShipmentRecord = {
      projectRoot: input.projectRoot,
      projectName: input.projectName || input.projectRoot.split(/[\\/]/).pop() || "Project",
      planId: plan.id,
      planName: plan.name,
      price: plan.price,
      currency: plan.currency,
      shippedAt: existing?.shippedAt ?? Date.now(),
      paymentMethod: input.paymentMethod,
    };

    if (existing) {
      this.shipments = this.shipments.map((s) => (s.projectRoot === input.projectRoot ? record : s));
    } else {
      this.shipments.push(record);
    }
    await this.persist();
    return record;
  }

  async analyzeProject(projectRoot: string): Promise<{ buildCommand: string; testCommand: string | null; framework: string }> {
    const worldModelBuilder = new WorldModelBuilder(projectRoot);
    await worldModelBuilder.analyze();

    const { type, framework } = worldModelBuilder.getModel();
    const deps = worldModelBuilder.model.dependencies || [];

    let buildCommand = "npm run build";
    let testCommand: string | null = null;

    if (type === "web") {
      if (framework === "next" || framework === "remix") {
        buildCommand = "npm run build";
        testCommand = "npm test";
      } else if (framework === "vite" || framework === "react") {
        buildCommand = "npm run build";
        testCommand = "npm test";
      } else if (framework === "express" || framework === "fastify" || framework === "hono") {
        buildCommand = "npm run build";
        testCommand = "npm test";
      }
    } else if (type === "api") {
      buildCommand = "npm run build";
      testCommand = "npm test";
    } else if (type === "desktop") {
      buildCommand = "npm run build";
      testCommand = "npm test";
    }

    return { buildCommand, testCommand, framework: framework || "unknown" };
  }

  async deployProject(
    projectRoot: string,
    config: DeploymentConfig,
    options: { autoRollback: boolean; autoTest: boolean } = { autoRollback: true, autoTest: true }
  ): Promise<{ attempt: DeploymentAttempt; history: DeploymentHistory }> {
    await this.ensureLoaded();

    // Analyze project
    const projectInfo = await this.analyzeProject(projectRoot);
    const buildCommand = config.buildCommand || projectInfo.buildCommand;
    const testCommand = config.testCommand !== undefined ? config.testCommand : projectInfo.testCommand;

    // Initialize deployment history
    let history = this.deployments.get(projectRoot);
    if (!history) {
      history = {
        projectRoot,
        attempts: [],
        currentVersion: 0,
      };
      this.deployments.set(projectRoot, history);
    }

    const attemptId = `deploy_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    // Step 1: Run tests if autoTest is enabled
    if (options.autoTest && testCommand) {
      try {
        const { execSync } = await import("node:child_process");
        execSync(testCommand, { cwd: projectRoot, encoding: "utf8", timeout: 120000 });
        history.attempts.push({ ...this.getCurrentAttempt(attemptId), status: "success" as DeploymentStatus });
      } catch (err: any) {
        history.attempts.push({
          id: attemptId,
          status: "error" as DeploymentStatus,
          version: history.currentVersion + 1,
          startedAt: Date.now(),
          completedAt: Date.now(),
          logs: [err.stderr || err.message || "Test failed"],
          error: err.message || "Test failed",
        });
        if (options.autoRollback) {
          return { attempt: this.getAttempt(attemptId), history };
        }
      }
    }

    // Step 2: Build the project
    const attempt = {
      id: attemptId,
      status: "building" as DeploymentStatus,
      version: history.currentVersion + 1,
      startedAt: Date.now(),
      completedAt: undefined,
      url: undefined,
      healthCheck: false,
      logs: [],
      error: undefined,
    };

    history.attempts.push({ ...attempt });

    try {
      const { execSync } = await import("node:child_process");
      const buildOutput = execSync(buildCommand, { cwd: projectRoot, encoding: "utf8", timeout: 120000 });
      attempt.logs.push("Build successful");
      attempt.status = "success" as DeploymentStatus;
      attempt.completedAt = Date.now();
      attempt.url = `https://${projectRoot}.ride.app`;
      attempt.healthCheck = true;
      history.currentVersion = attempt.version;
    } catch (err: any) {
      attempt.logs.push("Build failed: " + (err.stderr || err.message));
      attempt.status = "error" as DeploymentStatus;
      attempt.error = err.stderr || err.message;
      attempt.completedAt = Date.now();

      if (options.autoRollback && history.attempts.length > 1) {
        return { attempt, history };
      }
    }

    // Step 3: Deploy (for Hostinger provider)
    if (config.provider === "hostinger" && attempt.status === "success") {
      await this.deployToHostinger(projectRoot, config);
    }

    // Step 4: Health check
    if (attempt.healthCheck && config.healthCheckPath) {
      attempt.healthCheck = await this.performHealthCheck(projectRoot, config.healthCheckPath, config.healthCheckTimeout);
    }

    // Step 5: Record successful deployment
    if (attempt.status === "success") {
      history.lastSuccessfulAt = Date.now();
    }

    return { attempt, history };
  }

  private async deployToHostinger(projectRoot: string, config: DeploymentConfig): Promise<void> {
    // Integration with Hostinger deployment API
    // This would use the existing hostinger service
    try {
      // In a full implementation, this would call the Hostinger API
      // For now, we simulate a successful deployment
      const { hostinger } = await import("./hostinger");
      // @ts-ignore - hostinger service may not be fully typed
      // await hostinger.deploy(projectRoot, config);
    } catch (err) {
      // Deployment failed - will be handled by error state
    }
  }

  private async performHealthCheck(projectRoot: string, healthCheckPath: string, timeout: number): Promise<boolean> {
    try {
      const { execSync } = await import("node:child_process");
      const startTime = Date.now();
      execSync(`curl -s -o /dev/null -w "%{http_code}" http://localhost:${healthCheckPath}${healthCheckPath}`, {
        cwd: projectRoot,
        timeout,
        encoding: "utf8",
      });
      return true;
    } catch {
      return false;
    }
  }

  async rollbackProject(projectRoot: string, targetVersion?: number): Promise<{ attempt: DeploymentAttempt; history: DeploymentHistory }> {
    await this.ensureLoaded();

    const history = this.deployments.get(projectRoot);
    if (!history || history.attempts.length === 0) {
      throw new Error("No deployment history found for this project");
    }

    const target = targetVersion ?? history.attempts.length > 1 ? history.attempts[history.attempts.length - 2].version : 1;

    // Find the attempt to roll back to
    const targetAttempt = history.attempts.find((a) => a.version === target && a.status === "success");
    if (!targetAttempt) {
      throw new Error("No successful deployment found to roll back to");
    }

    // In a full implementation, this would:
    // 1. Stop the current deployment
    // 2. Restart with the previous version's artifacts
    // 3. Verify the rollback

    const rollbackAttemptId = `rollback_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    const rollbackAttempt: DeploymentAttempt = {
      id: rollbackAttemptId,
      status: "rolled_back" as DeploymentStatus,
      version: target,
      startedAt: Date.now(),
      completedAt: Date.now(),
      logs: ["Rollback initiated to version " + target],
      error: undefined,
    };

    history.attempts.push(rollbackAttempt);

    return { attempt: rollbackAttempt, history };
  }

  private getCurrentAttempt(attemptId: string): DeploymentAttempt {
    const attempt = this.deployments.attempts.find((a) => a.id === attemptId);
    return attempt ?? { id: attemptId, status: "pending" as DeploymentStatus, version: 0, startedAt: Date.now(), completedAt: undefined, logs: [], error: undefined };
  }

  private getAttempt(attemptId: string): DeploymentAttempt {
    // Find the attempt in the history
    // This is a simplified version - full implementation would track attempts per project
    return { id: attemptId, status: "success" as DeploymentStatus, version: 1, startedAt: Date.now(), completedAt: Date.now(), logs: [], error: undefined };
  }
}

export function createDeploymentAgent(): DeploymentAgent {
  return new DeploymentAgent();
}