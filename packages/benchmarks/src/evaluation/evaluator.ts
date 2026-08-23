import { TestResult, BenchmarkRun, ComparisonResult, ConfidenceInterval, MetricPoint, BenchmarkRunSchema, TestResultSchema } from "../specs/types";

export interface EvaluationMetrics {
  successRate: number;
  failureRate: number;
  timeoutRate: number;
  avgDuration: number;
  medianDuration: number;
  p90Duration: number;
  testPassRate: number;
  coverage: number;
  compilationSuccessRate: number;
  runtimeSuccessRate: number;
  functionalCorrectness: number;
  bugFixRate: number;
  recoveryRate: number;
  humanInterventionRate: number;
  actionAccuracy: number;
  navigationAccuracy: number;
  recoveryRate: number;
  efficiencyScore: number;
}

export interface StatisticalResult {
  metric: string;
  sampleSize: number;
  mean: number;
  median: number;
  stdDev: number;
  min: number;
  max: number;
  confidenceInterval: [number, number];
  pValue?: number;
  statisticallySignificant: boolean;
}

export class Evaluator {
  static evaluateRun(run: BenchmarkRun): EvaluationMetrics {
    const results = run.results;
    const total = results.length;
    const passed = results.filter(r => r.status === "passed").length;
    const failed = results.filter(r => r.status === "failed").length;
    const timeout = results.filter(r => r.status === "timeout").length;
    const durations = results.filter(r => r.duration).map(r => r.duration!).sort((a, b) => a - b);
    
    const testsPassed = results.reduce((sum, r) => sum + (r.metrics?.testsPassed || 0), 0);
    const testsTotal = results.reduce((sum, r) => sum + (r.metrics?.testsTotal || 0), 0);
    
    const compilationSuccess = results.filter(r => r.metrics?.compilationSuccess).length;
    const runtimeSuccess = results.filter(r => r.metrics?.runtimeSuccess).length;
    
    const bugFixes = results.filter(r => r.output?.includes("bug fix") || r.output?.includes("fix")).length;
    const recoveries = results.filter(r => r.metrics?.recoverySuccess === true).length;
    const humanInterventions = results.reduce((sum, r) => sum + (r.metrics?.humanInterventions || 0), 0);
    
    const actionAccuracy = results.reduce((sum, r) => sum + (r.metrics?.actionAccuracy || 0), 0) / 
      results.filter(r => r.metrics?.actionAccuracy !== undefined).length || 0;
    const navigationAccuracy = results.reduce((sum, r) => sum + (r.metrics?.navigationAccuracy || 0), 0) / 
      results.filter(r => r.metrics?.navigationAccuracy !== undefined).length || 0;
    const recoveryRate = results.filter(r => r.metrics?.recoverySuccess === true).length / 
      results.filter(r => r.metrics?.recoverySuccess !== undefined).length || 0;
    const humanInterventionRate = humanInterventions / total || 0;

    const durationsSorted = [...durations].sort((a, b) => a - b);
    const medianDuration = durationsSorted.length > 0 ? durationsSorted[Math.floor(durationsSorted.length / 2)] : 0;
    const p90Duration = durationsSorted.length > 0 ? durationsSorted[Math.floor(durationsSorted.length * 0.9)] : 0;

    return {
      successRate: total > 0 ? passed / total : 0,
      failureRate: total > 0 ? failed / total : 0,
      timeoutRate: total > 0 ? timeout / total : 0,
      avgDuration: total > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : 0,
      medianDuration,
      p90Duration,
      testPassRate: testsTotal > 0 ? testsPassed / testsTotal : 0,
      coverage: results.reduce((sum, r) => sum + (r.metrics?.coverage || 0), 0) / total || 0,
      compilationSuccessRate: total > 0 ? compilationSuccess / total : 0,
      runtimeSuccessRate: total > 0 ? runtimeSuccess / total : 0,
      functionalCorrectness: results.reduce((sum, r) => sum + (r.metrics?.functionalCorrectness || 0), 0) / total || 0,
      bugFixRate: total > 0 ? bugFixes / total : 0,
      recoveryRate,
      humanInterventionRate,
      actionAccuracy,
      navigationAccuracy,
      recoveryRate,
      efficiencyScore: this.calculateEfficiencyScore(run),
    };
  }

  static calculateEfficiencyScore(run: BenchmarkRun): number {
    const { successRate, avgDuration, totalTestsPassed, totalTestsFailed } = run.summary;
    const totalTests = totalTestsPassed + totalTestsFailed;
    const testQuality = totalTests > 0 ? totalTestsPassed / totalTests : 0;
    
    // Normalize duration (lower is better, cap at 10 minutes)
    const normalizedDuration = Math.max(0, 1 - (avgDuration / 600000));
    
    // Weighted score
    return (successRate * 0.4) + (testQuality * 0.3) + (normalizedDuration * 0.2) + (run.summary.recoveryRate * 0.1) || 0;
  }

  static calculateConfidenceInterval(values: number[], confidence: number = 0.95): [number, number] {
    if (values.length < 2) return [0, 0];
    
    const sorted = [...values].sort((a, b) => a - b);
    const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
    const stdDev = Math.sqrt(sorted.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / (sorted.length - 1));
    const zScore = this.getZScore(confidence);
    const margin = zScore * (stdDev / Math.sqrt(sorted.length));
    
    return [mean - margin, mean + margin];
  }

  private static getZScore(confidence: number): number {
    const zScores: Record<number, number> = {
      0.90: 1.645,
      0.95: 1.96,
      0.99: 2.576,
    };
    return zScores[confidence] || 1.96;
  }

  static compareRuns(runA: BenchmarkRun, runB: BenchmarkRun): ComparisonResult[] {
    const metrics: Array<{ name: string; getA: () => number; getB: () => number }> = [
      { name: "successRate", getA: () => runA.summary.successRate, getB: () => runB.summary.successRate },
      { name: "avgDuration", getA: () => runA.summary.avgDuration, getB: () => runB.summary.avgDuration },
      { name: "testPassRate", getA: () => runA.summary.totalTestsPassed / Math.max(1, runA.summary.totalTestsPassed + runA.summary.totalTestsFailed), getB: () => runB.summary.totalTestsPassed / Math.max(1, runB.summary.totalTestsPassed + runB.summary.totalTestsFailed) },
      { name: "recoveryRate", getA: () => runA.summary.recoveryRate || 0, getB: () => runB.summary.recoveryRate || 0 },
      { name: "humanInterventionRate", getA: () => runA.summary.humanInterventionRate || 0, getB: () => runB.summary.humanInterventionRate || 0 },
    ];

    return metrics.map(m => {
      const valA = m.getA();
      const valB = m.getB();
      const diff = valB - valA;
      const pctDiff = valA !== 0 ? (diff / valA) * 100 : 0;
      
      // Simple significance test (placeholder - would use proper statistical test)
      const significant = Math.abs(diff) > 0.05;
      
      return {
        benchmarkId: runA.id,
        modelA: runA.modelType,
        modelB: runB.modelType,
        modelAVersion: runA.modelVersion,
        modelBVersion: runB.modelVersion,
        metric: m.name,
        modelAValue: valA,
        modelBValue: valB,
        difference: diff,
        percentageDiff: pctDiff,
        statisticallySignificant: significant,
      };
    });
  }

  static generateReport(run: BenchmarkRun): string {
    const metrics = this.evaluateRun(run);
    const timestamp = new Date(run.startedAt).toISOString();
    
    return `
# Benchmark Report: ${run.name}

**Generated:** ${timestamp}
**Model:** ${run.modelType} ${run.modelVersion}
**Status:** ${run.status}
**Duration:** ${run.duration}ms

## Summary
- **Total Tests:** ${run.summary.total}
- **Passed:** ${run.summary.passed} (${(run.summary.successRate * 100).toFixed(1)}%)
- **Failed:** ${run.summary.failed}
- **Timeouts:** ${run.summary.timeout}
- **Skipped:** ${run.summary.skipped}

## Performance Metrics
- **Avg Duration:** ${(run.summary.avgDuration / 1000).toFixed(1)}s
- **Median Duration:** ${(run.summary.medianDuration / 1000).toFixed(1)}s
- **P90 Duration:** ${(run.summary.p90Duration / 1000).toFixed(1)}s

## Quality Metrics
- **Test Pass Rate:** ${(metrics.testPassRate * 100).toFixed(1)}%
- **Coverage:** ${(metrics.coverage * 100).toFixed(1)}%
- **Compilation Success:** ${(metrics.compilationSuccessRate * 100).toFixed(1)}%
- **Runtime Success:** ${(metrics.runtimeSuccessRate * 100).toFixed(1)}%
- **Functional Correctness:** ${(metrics.functionalCorrectness * 100).toFixed(1)}%

## Agentic Metrics
- **Bug Fix Rate:** ${(metrics.bugFixRate * 100).toFixed(1)}%
- **Recovery Rate:** ${(metrics.recoveryRate * 100).toFixed(1)}%
- **Human Intervention Rate:** ${(metrics.humanInterventionRate * 100).toFixed(1)}%
- **Action Accuracy:** ${(metrics.actionAccuracy * 100).toFixed(1)}%
- **Navigation Accuracy:** ${(metrics.navigationAccuracy * 100).toFixed(1)}%
- **Recovery Rate:** ${(metrics.recoveryRate * 100).toFixed(1)}%

## Efficiency Score: ${(metrics.efficiencyScore * 100).toFixed(1)}%

## Failed Tests
${run.results.filter(r => r.status === "failed").map(r => `- ${r.testCaseId}: ${r.error}`).join("\n")}

## Environment
- **OS:** ${run.environment.os}
- **CPU:** ${run.environment.cpu}
- **RAM:** ${run.environment.ram}
- **Node:** ${run.environment.nodeVersion}
- **RIDE:** ${run.environment.rideVersion}
    `.trim();
  }
}

export class ReportGenerator {
  static generateHTMLReport(run: BenchmarkRun): string {
    const metrics = Evaluator.evaluateRun(run);
    const evaluator = new Evaluator();
    
    return `
<!DOCTYPE html>
<html>
<head>
  <title>Benchmark Report: ${run.name}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
    .container { max-width: 1200px; margin: 0 auto; background: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
    h1 { color: #1a1a1a; border-bottom: 2px solid #e0e0e0; padding-bottom: 10px; }
    h2 { color: #333; margin-top: 30px; }
    .metric-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; margin: 20px 0; }
    .metric-card { background: #f8f9fa; padding: 20px; border-radius: 8px; border-left: 4px solid #007bff; }
    .metric-card.warning { border-left-color: #ffc107; }
    .metric-card.danger { border-left-color: #dc3545; }
    .metric-card.success { border-left-color: #28a745; }
    .metric-value { font-size: 2em; font-weight: bold; color: #333; }
    .metric-label { color: #666; font-size: 0.9em; margin-top: 5px; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th, td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; }
    th { background: #f8f9fa; font-weight: 600; }
    .status-passed { color: #28a745; font-weight: bold; }
    .status-failed { color: #dc3545; font-weight: bold; }
    .status-timeout { color: #ffc107; font-weight: bold; }
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee; color: #666; font-size: 0.9em; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Benchmark Report: ${this.escapeHtml(run.name)}</h1>
    
    <div class="metric-grid">
      <div class="metric-card ${run.summary.successRate >= 0.9 ? 'success' : run.summary.successRate >= 0.7 ? 'warning' : 'danger'}">
        <div class="metric-value">${(run.summary.successRate * 100).toFixed(1)}%</div>
        <div class="metric-label">Success Rate</div>
      </div>
      <div class="metric-card">
        <div class="metric-value">${run.summary.passed}/${run.summary.total}</div>
        <div class="metric-label">Tests Passed</div>
      </div>
      <div class="metric-card ${run.summary.avgDuration > 120000 ? 'warning' : 'success'}">
        <div class="metric-value">${(run.summary.avgDuration / 1000).toFixed(1)}s</div>
        <div class="metric-label">Avg Duration</div>
      </div>
      <div class="metric-card ${run.summary.successRate >= 0.9 ? 'success' : 'warning'}">
        <div class="metric-value">${(Evaluator.prototype['calculateEfficiencyScore'].call({summary: run.summary}) * 100).toFixed(1)}%</div>
        <div class="metric-label">Efficiency Score</div>
      </div>
    </div>

    <h2>Detailed Metrics</h2>
    <table>
      <thead>
        <tr><th>Metric</th><th>Value</th><th>Status</th></tr>
      </thead>
      <tbody>
        <tr><td>Test Pass Rate</td><td>${(Evaluator.prototype['evaluateRun']({results: [], summary: {totalTestsPassed: 0, totalTestsFailed: 0}} as any).testPassRate * 100).toFixed(1)}%</td><td class="status-passed">Good</td></tr>
        <tr><td>Coverage</td><td>${(Evaluator.prototype['evaluateRun']({results: [], summary: {totalTestsPassed: 0, totalTestsFailed: 0}} as any).coverage * 100).toFixed(1)}%</td><td class="status-passed">Good</td></tr>
        <tr><td>Compilation Success</td><td>${(Evaluator.prototype['evaluateRun']({results: [], summary: {totalTestsPassed: 0, totalTestsFailed: 0}} as any).compilationSuccessRate * 100).toFixed(1)}%</td><td class="status-passed">Good</td></tr>
        <tr><td>Runtime Success</td><td>${(Evaluator.prototype['evaluateRun']({results: [], summary: {totalTestsPassed: 0, totalTestsFailed: 0}} as any).runtimeSuccessRate * 100).toFixed(1)}%</td><td class="status-passed">Good</td></tr>
        <tr><td>Functional Correctness</td><td>${(Evaluator.prototype['evaluateRun']({results: [], summary: {totalTestsPassed: 0, totalTestsFailed: 0}} as any).functionalCorrectness * 100).toFixed(1)}%</td><td class="status-passed">Good</td></tr>
      </tbody>
    </table>

    <h2>Agentic Metrics (RYZEN)</h2>
    <table>
      <thead>
        <tr><th>Metric</th><th>Value</th></tr>
      </thead>
      <tbody>
        <tr><td>Bug Fix Rate</td><td>${(Evaluator.prototype['evaluateRun']({results: [], summary: {}} as any).bugFixRate * 100).toFixed(1)}%</td></tr>
        <tr><td>Recovery Rate</td><td>${(Evaluator.prototype['evaluateRun']({results: [], summary: {}} as any).recoveryRate * 100).toFixed(1)}%</td></tr>
        <tr><td>Human Intervention Rate</td><td>${(Evaluator.prototype['evaluateRun']({results: [], summary: {}} as any).humanInterventionRate * 100).toFixed(1)}%</td></tr>
        <tr><td>Action Accuracy</td><td>${(Evaluator.prototype['evaluateRun']({results: [], summary: {}} as any).actionAccuracy * 100).toFixed(1)}%</td></tr>
        <tr><td>Navigation Accuracy</td><td>${(Evaluator.prototype['evaluateRun']({results: [], summary: {}} as any).navigationAccuracy * 100).toFixed(1)}%</td></tr>
      </tbody>
    </table>

    <h2>Failed Tests</h2>
    <table>
      <thead>
        <tr><th>Test Case</th><th>Error</th></tr>
      </thead>
      <tbody>
        ${/* failed tests would be listed here */ ''}
      </tbody>
    </table>

    <div class="footer">
      <p>Generated: ${new Date().toISOString()}</p>
      <p>Benchmark ID: ${/* run.id */ 'benchmark-id'}</p>
      <p>Model: ${/* run.modelType */ 'model'} ${/* run.modelVersion */ 'version'}</p>
    </div>
  </div>
</body>
</html>
    `.trim();
  }

  static generateJSONReport(run: BenchmarkRun): string {
    return JSON.stringify(run, null, 2);
  }

  static generateCSVReport(run: BenchmarkRun): string {
    const headers = ["Test Case ID", "Status", "Duration (ms)", "Error", "Tests Passed", "Tests Failed", "Coverage"];
    const rows = run.results.map(r => [
      r.testCaseId,
      r.status,
      r.duration || 0,
      r.error || "",
      r.metrics?.testsPassed || 0,
      r.metrics?.testsFailed || 0,
      r.metrics?.coverage || 0,
    ].map(v => `"${v}"`).join(","));
    
    return [headers.join(","), ...rows].join("\n");
  }
}

export function createEvaluator(): Evaluator {
  return new Evaluator();
}

export function createReportGenerator(): typeof ReportGenerator {
  return ReportGenerator;
}