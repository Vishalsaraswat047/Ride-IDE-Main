/**
 * Student Verification Service
 * 
 * Abstraction for student verification with proper state management.
 * This can be connected to a real provider later.
 */

export type StudentVerificationState = 
  | "unverified" 
  | "verification_pending" 
  | "verified" 
  | "verification_failed";

export interface StudentVerificationResult {
  state: StudentVerificationState;
  institutionName?: string | null;
  institutionCountry?: string | null;
  verifiedAt?: number | null;
  expiresAt?: number | null;
  error?: string | null;
}

export interface StudentVerificationConfig {
  // For development/testing - can be replaced with real provider
  testMode?: boolean;
  testVerificationDelay?: number;
  testInstitutionDomains?: string[];
}

class StudentVerificationService {
  private config: StudentVerificationConfig;
  private currentState: StudentVerificationState = "unverified";
  private institutionInfo: { name: string; country: string } | null = null;
  private verificationExpiry: number | null = null;
  private error: string | null = null;

  constructor(config: StudentVerificationConfig = {}) {
    this.config = {
      testMode: true, // Default to test mode for development
      testVerificationDelay: 1000,
      testInstitutionDomains: [".edu", ".ac.in", ".edu.in"],
      ...config,
    };
  }

  /**
   * Get current verification state
   */
  getState(): StudentVerificationResult {
    return {
      state: this.currentState,
      institutionName: this.institutionInfo?.name,
      institutionCountry: this.institutionInfo?.country,
      verifiedAt: this.verificationExpiry ? this.verificationExpiry - 365 * 24 * 60 * 60 * 1000 : undefined,
      expiresAt: this.verificationExpiry,
      error: this.error,
    };
  }

  /**
   * Check if user is currently verified
   */
  isVerified(): boolean {
    if (this.currentState !== "verified") return false;
    if (!this.verificationExpiry) return false;
    return this.verificationExpiry > Date.now();
  }

  /**
   * Look up institution by email domain
   * Returns institution info if domain is recognized
   */
  async lookupInstitution(email: string): Promise<{ name: string; country: string } | null> {
    const domain = email.toLowerCase().split("@")[1];
    if (!domain) return null;

    // Check against configured test domains
    const domains = this.config.testInstitutionDomains ?? [];
    const matchedDomain = domains.find(d => 
      domain.endsWith(d) || domain.includes(d.replace(".", ""))
    );

    if (!matchedDomain) return null;

    // Determine country from domain
    let country = "US";
    if (domain.endsWith(".ac.in") || domain.endsWith(".edu.in")) {
      country = "IN";
    } else if (domain.endsWith(".edu")) {
      country = "US";
    }

    // Extract institution name from domain
    const nameParts = domain.split(".");
    const firstPart = nameParts[0] ?? "University";
    const institutionName = firstPart.charAt(0).toUpperCase() + firstPart.slice(1) + " University";

    return { name: institutionName, country };
  }

  /**
   * Send verification code to institution email
   * In test mode, returns a dev code immediately
   */
  async sendVerificationCode(email: string): Promise<{ ok: boolean; devCode?: string; error?: string; institution?: { name: string; country: string } }> {
    const institution = await this.lookupInstitution(email);
    if (!institution) {
      return { 
        ok: false, 
        error: "This email domain is not a verified institution. Contact support to register your institution." 
      };
    }

    this.institutionInfo = institution;
    this.currentState = "verification_pending";
    this.error = null;

    if (this.config.testMode) {
      // In test mode, generate a simple dev code
      const devCode = "123456";
      return { ok: true, devCode, institution };
    }

    // Real implementation would send email/SMS here
    return { ok: true, institution };
  }

  /**
   * Verify the code entered by user
   */
  async verifyCode(email: string, code: string): Promise<{ ok: boolean; error?: string }> {
    if (this.currentState !== "verification_pending") {
      return { ok: false, error: "No verification in progress. Please request a new code." };
    }

    if (this.config.testMode) {
      // In test mode, accept any 6-digit code
      if (code.length >= 4 && /^\d+$/.test(code)) {
        this.currentState = "verified";
        this.verificationExpiry = Date.now() + 365 * 24 * 60 * 60 * 1000; // 1 year
        this.error = null;
        return { ok: true };
      }
      return { ok: false, error: "Invalid code. Please try again." };
    }

    // Real implementation would verify against backend
    return { ok: false, error: "Verification not implemented. Enable testMode for development." };
  }

  /**
   * Revoke verification (user wants to switch plans)
   */
  revokeVerification(): void {
    this.currentState = "unverified";
    this.institutionInfo = null;
    this.verificationExpiry = null;
    this.error = null;
  }

  /**
   * Set verification state directly (for loading persisted state)
   */
  restoreState(state: StudentVerificationResult): void {
    this.currentState = state.state;
    this.institutionInfo = state.institutionName ? { name: state.institutionName, country: state.institutionCountry || "US" } : null;
    this.verificationExpiry = state.expiresAt || null;
    this.error = state.error || null;
  }

  /**
   * Update configuration (e.g., disable test mode for production)
   */
  setConfig(config: Partial<StudentVerificationConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get configuration
   */
  getConfig(): StudentVerificationConfig {
    return { ...this.config };
  }
}

// Export singleton instance
export const studentVerificationService = new StudentVerificationService({
  testMode: true,
  testVerificationDelay: 1000,
  testInstitutionDomains: [".edu", ".ac.in", ".edu.in", ".edu.au", ".ac.uk"],
});