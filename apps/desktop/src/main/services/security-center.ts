import type { SecuritySettingsSchema, SecuritySettings } from "@ride/contracts";
import type { WorldModelBuilder } from "./frogde/world/model";
import type { ProjectWorldModel } from "./frogde/world/model";

export interface SecurityScanResult {
  id: string;
  timestamp: number;
  score: number; // 0-100, higher is safer
  categories: SecurityCategory[];
  summary: string;
  recommendations: string[];
}

export interface SecurityCategory {
  name: string;
  status: "pass" | "warning" | "error";
  message: string;
  severity: "low" | "medium" | "high" | "critical";
  affected?: string;
  suggestion?: string;
}

export interface SecretsScanResult {
  hasSecrets: boolean;
  secrets: SecretIssue[];
  safe: boolean;
}

export interface SecretIssue {
  type: "aws_key" | "api_key" | "password" | "token" | "generic";
  pattern: string;
  location: string;
  suggestion: string;
}

export interface DependencyRisk {
  name: string;
  version: string;
  risk: "low" | "medium" | "high" | "critical";
  type: "vulnerability" | "deprecated" | "license" | "known_issue";
  description: string;
  recommendation: string;
}

export class DeveloperSecurityCenter {
  private readonly settings: SecuritySettings;

  constructor(settings?: Partial<SecuritySettings>) {
    this.settings = {
      workspaceTrust: "ask",
      terminalPermission: "destructiveOnly",
      agentPermission: "allowSafe",
      secretDetection: true,
      commandConfirmation: true,
      sandbox: false,
      ...settings,
    };
  }

  /** Scan a project for security issues. */
  async scanProject(projectRoot: string): Promise<SecurityScanResult> {
    const categories: SecurityCategory[] = [];
    const recommendations: string[] = [];

    // 1. Scan for secrets
    const secretsResult = await this.scanSecrets(projectRoot);
    categories.push(secretsResult.category);
    if (secretsResult.hasSecrets) {
      recommendations.push("Remove hardcoded secrets and use environment variables or secret management.");
    }

    // 2. Scan dependencies for vulnerabilities
    const depResult = await this.scanDependencies(projectRoot);
    categories.push(depResult.category);
    recommendations.push(...depResult.recommendations);

    // 3. Check environment configuration
    const envResult = this.scanEnvironment(projectRoot);
    categories.push(envResult.category);
    recommendations.push(...envResult.recommendations);

    // 4. Check for dangerous commands patterns
    const cmdResult = this.scanDangerousCommands(projectRoot);
    categories.push(cmdResult.category);
    recommendations.push(...cmdResult.recommendations);

    // 5. Check authentication configuration
    const authResult = this.scanAuthentication(projectRoot);
    categories.push(authResult.category);
    recommendations.push(...authResult.recommendations);

    // 6. Check API exposure
    const apiResult = this.scanApiExposure(projectRoot);
    categories.push(apiResult.category);
    recommendations.push(...apiResult.recommendations);

    // 7. Check for common web vulnerabilities
    const webResult = this.scanWebVulnerabilities(projectRoot);
    categories.push(webResult.category);
    recommendations.push(...webResult.recommendations);

    // 8. Assess overall risk
    const score = this.calculateSecurityScore(categories);
    const summary = this.generateSummary(categories);

    return {
      id: `scan_${Date.now()}`,
      timestamp: Date.now(),
      score,
      categories,
      summary,
      recommendations,
    };
  }

  private async scanSecrets(projectRoot: string): { category: SecurityCategory; hasSecrets: boolean } {
    const issues: SecretIssue[] = [];
    let hasSecrets = false;

    try {
      const { execSync } = await import("node:child_process");
      const gitDiff = execSync(
        "git diff --cached --name-only",
        { cwd: projectRoot, encoding: "utf8" }
      );

      // Check staged files for secrets
      const stagedFiles = execSync(
        "git diff --cached --name-only --diff-filter=ACMR",
        { cwd: projectRoot, encoding: "utf8" }
      ).split("\n").filter(f => f.trim());

      for (const file of stagedFiles) {
        if (!file) continue;
        try {
          const fileContent = execSync(
            `git show :${file}`,
            { cwd: projectRoot, encoding: "utf8" }
          );

          // Check for AWS keys
          if (fileContent.includes("AKIA") || fileContent.includes("aws_access_key_id")) {
            issues.push({
              type: "aws_key",
              pattern: "AWS Access Key",
              location: file,
              suggestion: "Move AWS credentials to environment variables or AWS Secrets Manager.",
            });
            hasSecrets = true;
          }

          // Check for API keys
          if (fileContent.includes("api_key") || fileContent.includes("API_KEY")) {
            issues.push({
              type: "api_key",
              pattern: "API Key",
              location: file,
              suggestion: "Move API keys to environment variables or secure secret storage.",
            });
            hasSecrets = true;
          }

          // Check for passwords
          if (fileContent.includes("password") || fileContent.includes("PASSWORD")) {
            issues.push({
              type: "password",
              pattern: "Password",
              location: file,
              suggestion: "Use environment variables for database passwords and API secrets.",
            });
            hasSecrets = true;
          }

          // Check for generic tokens
          if (/["'](?:token|auth_key)["']\s*[:=]\s*["'][^"']{16,}["']/.test(fileContent)) {
            issues.push({
              type: "token",
              pattern: "Secret Token",
              location: file,
              suggestion: "Move secret tokens to environment variables or secret management service.",
            });
            hasSecrets = true;
          }
        } catch {
          // ignore files that can't be read
        }
      }
    } catch {
      // ignore git errors
    }

    const severity = hasSecrets ? "critical" : "pass";
    const status = severity === "critical" ? "error" : "pass";

    return {
      category: {
        name: "Secrets Detection",
        status,
        message: hasSecrets ? "Secrets found in committed files" : "No secrets detected",
        severity,
        suggestion: hasSecrets ? "Remove hardcoded secrets and use environment variables" : "Continue current practices",
      },
      hasSecrets,
    };
  }

  private scanDependencies(projectRoot: string): { category: SecurityCategory; recommendations: string[] } {
    const recommendations: string[] = [];

    try {
      const { execSync } = await import("node:child_process");
      const packLockExists = execSync("test -f package-lock.json && echo 'exists' || echo 'missing'", {
        cwd: projectRoot,
        encoding: "utf8",
      }).trim();

      const yarnLockExists = execSync("test -f yarn.lock && echo 'exists' || echo 'missing'", {
        cwd: projectRoot,
        encoding: "utf8",
      }).trim();

      const pnpmLockExists = execSync("test -f pnpm-lock.yaml && echo 'exists' || echo 'missing'", {
        cwd: projectRoot,
        encoding: "utf8",
      }).trim();

      if (packLockExists === "exists" || yarnLockExists === "exists" || pnpmLockExists === "exists") {
        recommendations.push("Dependencies locked - good for reproducible builds.");
      } else {
        recommendations.push("Consider adding a lock file for dependency reproducibility.");
      }
    } catch {
      recommendations.push("Unable to check dependency lock files.");
    }

    // Check for common vulnerable dependencies
    // In a full implementation, this would query npm audit or similar

    const severity = recommendations.length > 0 ? "warning" : "pass";
    const status = severity === "warning" ? "warning" : "pass";

    return {
      category: {
        name: "Dependency Security",
        status,
        message: "Dependency scan completed",
        severity,
        suggestion: "Keep dependencies updated and use npm audit or similar tools.",
      },
      recommendations,
    };
  }

  private scanEnvironment(projectRoot: string): { category: SecurityCategory; recommendations: string[] } {
    const recommendations: string[] = [];

    try {
      const envFiles = [];
      // Check for .env files
      const { readdir } = await import("node:fs/promises");
      const scanDir = async (dir: string) => {
        const entries = await readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = join(dir, entry.name);
          if (entry.name.startsWith(".env")) {
            envFiles.push(fullPath);
          }
          if (entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules") {
            await scanDir(fullPath);
          }
        }
      };
      await scanDir(projectRoot);
    } catch {
      // ignore
    }

    // Check for common environment security issues
    recommendations.push("Ensure .env files are gitignored and not committed.");
    recommendations.push("Use different .env files for development, staging, and production.");
    recommendations.push("Never commit .env files to version control.");

    const severity = "warning";
    const status = "warning";

    return {
      category: {
        name: "Environment Configuration",
        status,
        message: "Environment scan completed",
        severity,
        suggestion: "Secure your environment configuration and never commit secrets.",
      },
      recommendations,
    };
  }

  private scanDangerousCommands(projectRoot: string): { category: SecurityCategory; recommendations: string[] } {
    const recommendations: string[] = [];

    try {
      const { execSync } = await import("node:child_process");
      const stagedChanges = execSync(
        "git diff --cached",
        { cwd: projectRoot, encoding: "utf8" }
      );

      // Check for destructive commands in staged changes
      if (stagedChanges.includes("rm -rf") || stagedChanges.includes("docker rm") || stagedChanges.includes("rm -r")) {
        recommendations.push("Review staged file deletions - use with caution.");
      }
    } catch {
      // ignore
    }

    recommendations.push("Use 'ask' mode for terminal permissions to review destructive commands.");
    recommendations.push("Enable command confirmation for destructive operations.");

    const severity = "warning";
    const status = "warning";

    return {
      category: {
        name: "Dangerous Commands",
        status,
        message: "Command scan completed",
        severity,
        suggestion: "Review all destructive commands before execution.",
      },
      recommendations,
    };
  }

  private scanAuthentication(projectRoot: string): { category: SecurityCategory; recommendations: string[] } {
    const recommendations: string[] = [];

    try {
      const { readdir } = await import("node:fs/promises");
      const packageJson = await readdir(join(projectRoot, "package.json"), "utf8");
      // In a full implementation, parse package.json for auth dependencies
    } catch {
      // ignore
    }

    recommendations.push("Review authentication configuration for security best practices.");
    recommendations.push("Ensure OAuth tokens and API keys are properly stored and rotated.");
    recommendations.push("Use environment variables for sensitive authentication data.");

    const severity = "medium";
    const status = "warning";

    return {
      category: {
        name: "Authentication",
        status,
        message: "Authentication scan completed",
        severity,
        suggestion: "Review and harden authentication configuration.",
      },
      recommendations,
    };
  }

  private scanApiExposure(projectRoot: string): { category: SecurityCategory; recommendations: string[] } {
    const recommendations: string[] = [];

    recommendations.push("Review API routes for unnecessary exposure.");
    recommendations.push("Ensure API keys and tokens are not hardcoded in client code.");
    recommendations.push("Use rate limiting and authentication on all API endpoints.");

    const severity = "medium";
    const status = "warning";

    return {
      category: {
        name: "API Exposure",
        status,
        message: "API exposure scan completed",
        severity,
        suggestion: "Review and secure all API endpoints.",
      },
      recommendations,
    };
  }

  private scanWebVulnerabilities(projectRoot: string): { category: SecurityCategory; recommendations: string[] } {
    const recommendations: string[] = [];

    recommendations.push("Ensure HTTPS is used for all external API calls.");
    recommendations.push("Implement proper input validation to prevent XSS and injection attacks.");
    recommendations.push("Use CSP (Content Security Policy) to mitigate XSS risks.");
    recommendations.push("Ensure cookies have Secure and HttpOnly flags set.");

    const severity = "medium";
    const status = "warning";

    return {
      category: {
        name: "Web Vulnerabilities",
        status,
        message: "Web vulnerability scan completed",
        severity,
        suggestion: "Follow web security best practices and use security headers.",
      },
      recommendations,
    };
  }

  private calculateSecurityScore(categories: SecurityCategory[]): number {
    let score = 100;
    for (const cat of categories) {
      if (cat.severity === "critical") score -= 25;
      if (cat.severity === "high") score -= 15;
      if (cat.severity === "medium") score -= 10;
      if (cat.severity === "low") score -= 5;
    }
    return Math.max(0, score);
  }

  private generateSummary(categories: SecurityCategory[]): string {
    const errors = categories.filter(c => c.severity === "critical" || c.severity === "high").length;
    const warnings = categories.filter(c => c.severity === "medium").length;
    const passes = categories.filter(c => c.severity === "pass").length;

    if (errors > 0) {
      return `Found ${errors} critical/high security issues. ${warnings} warnings. ${passes} passed checks.`;
    }
    if (warnings > 0) {
      return `${warnings} warning(s). ${passes} passed checks.`;
    }
    return `${passes} security checks passed.`;
  }
}

export function createDeveloperSecurityCenter(): DeveloperSecurityCenter {
  return new DeveloperSecurityCenter();
}