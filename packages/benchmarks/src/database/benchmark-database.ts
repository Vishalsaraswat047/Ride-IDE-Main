import Database from "better-sqlite3";
import { randomUUID } from "crypto";
import { BenchmarkRun, TestResult, EnvironmentSnapshot, ComparisonResult, VersionHistoryEntry, TestCase, BenchmarkSuite, MetricPoint } from "../specs/types";
import * as path from "path";
import * as fs from "fs";

export class BenchmarkDatabase {
  private db: Database.Database;

  constructor(dbPath: string = "./data/benchmarks.db") {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    this.db = new Database(dbPath);
    this.initializeSchema();
  }

  private initializeSchema(): void {
    this.db.exec(`
      -- Benchmark runs table
      CREATE TABLE IF NOT EXISTS benchmark_runs (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        model_type TEXT NOT NULL,
        model_version TEXT NOT NULL,
        categories TEXT NOT NULL, -- JSON array
        status TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        completed_at INTEGER,
        duration INTEGER,
        test_cases TEXT NOT NULL, -- JSON array of test case IDs
        results TEXT NOT NULL, -- JSON array of TestResult objects
        summary TEXT NOT NULL, -- JSON summary object
        environment TEXT NOT NULL, -- JSON EnvironmentSnapshot
        metadata TEXT, -- JSON metadata
        created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
        updated_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
      );

      -- Test cases table
      CREATE TABLE IF NOT EXISTS test_cases (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        subcategory TEXT,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        priority TEXT DEFAULT 'medium',
        tags TEXT, -- JSON array
        estimated_duration INTEGER DEFAULT 300000,
        timeout INTEGER DEFAULT 600000,
        metadata TEXT, -- JSON
        expected_result TEXT,
        pass_criteria TEXT, -- JSON array
        fail_criteria TEXT, -- JSON array
        environment TEXT, -- JSON
        expected_result TEXT,
        hidden INTEGER DEFAULT 0,
        dataset TEXT DEFAULT 'development',
        suite_id TEXT,
        created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
        updated_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
      );

      -- Test results table (detailed results linked to runs)
      CREATE TABLE IF NOT EXISTS test_results (
        id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL,
        test_case_id TEXT NOT NULL,
        status TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        completed_at INTEGER,
        duration INTEGER,
        output TEXT,
        error TEXT,
        metrics TEXT, -- JSON
        artifacts TEXT, -- JSON array
        raw_output TEXT,
        created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
        FOREIGN KEY (run_id) REFERENCES benchmark_runs(id)
      );

      -- Metrics table for time-series data
      CREATE TABLE IF NOT EXISTS metrics (
        id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        name TEXT NOT NULL,
        value REAL NOT NULL,
        unit TEXT NOT NULL,
        tags TEXT, -- JSON
        FOREIGN KEY (run_id) REFERENCES benchmark_runs(id)
      );

      -- Environment snapshots
      CREATE TABLE IF NOT EXISTS environment_snapshots (
        id TEXT PRIMARY KEY,
        timestamp INTEGER NOT NULL,
        os TEXT NOT NULL,
        cpu TEXT NOT NULL,
        ram TEXT NOT NULL,
        gpu TEXT,
        node_version TEXT NOT NULL,
        ride_version TEXT NOT NULL,
        frodge_version TEXT,
        ryzen_version TEXT,
        model_config TEXT, -- JSON
        quantization TEXT,
        temperature REAL,
        network_condition TEXT,
        disk_space INTEGER,
        available_memory INTEGER
      );

      -- Comparison results
      CREATE TABLE IF NOT EXISTS comparison_results (
        id TEXT PRIMARY KEY,
        benchmark_id TEXT NOT NULL,
        model_a TEXT NOT NULL,
        model_b TEXT NOT NULL,
        model_a_version TEXT NOT NULL,
        model_b_version TEXT NOT NULL,
        metric TEXT NOT NULL,
        model_a_value REAL NOT NULL,
        model_b_value REAL NOT NULL,
        difference REAL NOT NULL,
        percentage_diff REAL NOT NULL,
        statistically_significant INTEGER DEFAULT 0,
        p_value REAL,
        confidence_interval_lower REAL,
        confidence_interval_upper REAL,
        confidence REAL DEFAULT 0.95,
        created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
      );

      -- Version history
      CREATE TABLE IF NOT EXISTS version_history (
        id TEXT PRIMARY KEY,
        version TEXT NOT NULL,
        model_type TEXT NOT NULL,
        date INTEGER NOT NULL,
        benchmarks TEXT, -- JSON array
        notes TEXT,
        created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
      );

      -- Benchmark suites
      CREATE TABLE IF NOT EXISTS benchmark_suites (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        category TEXT NOT NULL,
        test_cases TEXT, -- JSON array of test case IDs
        version TEXT DEFAULT '1.0.0',
        created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
        updated_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
        tags TEXT, -- JSON array
        maintainer TEXT,
        documentation TEXT
      );

      -- Hidden evaluation set
      CREATE TABLE IF NOT EXISTS hidden_evaluation_set (
        id TEXT PRIMARY KEY,
        test_case_id TEXT NOT NULL UNIQUE,
        reason TEXT,
        added_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
        added_by TEXT,
        FOREIGN KEY (test_case_id) REFERENCES test_cases(id)
      );

      -- Competitor comparisons
      CREATE TABLE IF NOT EXISTS competitor_comparisons (
        id TEXT PRIMARY KEY,
        benchmark_id TEXT NOT NULL,
        competitor_name TEXT NOT NULL,
        competitor_version TEXT,
        metric TEXT NOT NULL,
        our_value REAL NOT NULL,
        competitor_value REAL NOT NULL,
        difference REAL NOT NULL,
        percentage_diff REAL NOT NULL,
        methodology TEXT,
        source TEXT,
        verified INTEGER DEFAULT 0,
        created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
      );

      -- Indexes
      CREATE INDEX IF NOT EXISTS idx_benchmark_runs_model_type ON benchmark_runs(model_type);
      CREATE INDEX IF NOT EXISTS idx_benchmark_runs_status ON benchmark_runs(status);
      CREATE INDEX IF NOT EXISTS idx_benchmark_runs_started_at ON benchmark_runs(started_at);
      CREATE INDEX IF NOT EXISTS idx_test_results_run_id ON test_results(run_id);
      CREATE INDEX IF NOT EXISTS idx_test_results_test_case_id ON test_results(test_case_id);
      CREATE INDEX IF NOT EXISTS idx_metrics_run_id ON metrics(run_id);
      CREATE INDEX IF NOT EXISTS idx_metrics_timestamp ON metrics(timestamp);
      CREATE INDEX IF NOT EXISTS idx_test_cases_category ON test_cases(category);
      CREATE INDEX IF NOT EXISTS idx_test_cases_hidden ON test_cases(hidden);
      CREATE INDEX IF NOT EXISTS idx_test_cases_dataset ON test_cases(dataset);
      CREATE INDEX IF NOT EXISTS idx_benchmark_runs_model_version ON benchmark_runs(model_type, model_version);
      CREATE INDEX IF NOT EXISTS idx_comparison_benchmark ON comparison_results(benchmark_id);
      CREATE INDEX IF NOT EXISTS idx_version_history_version ON version_history(version);
    `);
  }

  // Benchmark Runs
  insertRun(run: any): void {
    const stmt = this.db.prepare(`
      INSERT INTO benchmark_runs (id, name, description, model_type, model_version, categories, status, started_at, completed_at, duration, test_cases, results, summary, environment, metadata)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      run.id,
      run.name,
      run.description || null,
      run.modelType,
      run.modelVersion,
      JSON.stringify(run.categories),
      run.status,
      run.startedAt,
      run.completedAt || null,
      run.duration || null,
      JSON.stringify(run.testCases),
      JSON.stringify(run.results),
      JSON.stringify(run.summary),
      JSON.stringify(run.environment),
      JSON.stringify(run.metadata || {})
    );
  }

  updateRun(run: any): void {
    const stmt = this.db.prepare(`
      UPDATE benchmark_runs
      SET status = ?, completed_at = ?, duration = ?, results = ?, summary = ?, updated_at = (strftime('%s', 'now') * 1000)
      WHERE id = ?
    `);
    stmt.run(run.status, run.completedAt || null, run.duration || null, JSON.stringify(run.results), JSON.stringify(run.summary), run.id);
  }

  getRun(id: string): any | null {
    const stmt = this.db.prepare("SELECT * FROM benchmark_runs WHERE id = ?");
    const row = stmt.get(id);
    if (!row) return null;
    return this.parseRunRow(row);
  }

  getRuns(filters: { modelType?: string; status?: string; limit?: number; offset?: number } = {}): any[] {
    let query = "SELECT * FROM benchmark_runs WHERE 1=1";
    const params: any[] = [];
    
    if (filters.modelType) {
      query += " AND model_type = ?";
      params.push(filters.modelType);
    }
    if (filters.status) {
      query += " AND status = ?";
      params.push(filters.status);
    }
    query += " ORDER BY started_at DESC";
    if (filters.limit) {
      query += " LIMIT ?";
      params.push(filters.limit);
    }
    if (filters.offset) {
      query += " OFFSET ?";
      params.push(filters.offset);
    }
    
    const stmt = this.db.prepare(query);
    const rows = stmt.all(...params);
    return rows.map(row => this.parseRunRow(row));
  }

  private parseRunRow(row: any): any {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      modelType: row.model_type,
      modelVersion: row.model_version,
      categories: JSON.parse(row.categories),
      status: row.status,
      startedAt: row.started_at,
      completedAt: row.completed_at,
      duration: row.duration,
      testCases: JSON.parse(row.test_cases),
      results: JSON.parse(row.results),
      summary: JSON.parse(row.summary),
      environment: JSON.parse(row.environment),
      metadata: row.metadata ? JSON.parse(row.metadata) : {},
    };
  }

  // Test Cases
  insertTestCase(testCase: any): void {
    const stmt = this.db.prepare(`
      INSERT INTO test_cases (id, category, subcategory, title, description, difficulty, priority, tags, estimated_duration, timeout, metadata, expected_result, pass_criteria, fail_criteria, environment, expected_result, hidden, dataset, suite_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      testCase.id,
      testCase.category,
      testCase.subcategory || null,
      testCase.title,
      testCase.description,
      testCase.difficulty,
      testCase.priority || "medium",
      JSON.stringify(testCase.tags || []),
      testCase.estimatedDuration || 300000,
      testCase.timeout || 600000,
      JSON.stringify(testCase.metadata || {}),
      testCase.expectedResult || null,
      JSON.stringify(testCase.passCriteria || []),
      JSON.stringify(testCase.failCriteria || []),
      JSON.stringify(testCase.environment || {}),
      testCase.expectedResult || null,
      testCase.hidden ? 1 : 0,
      testCase.dataset || "development",
      testCase.suiteId || null
    );
  }

  getTestCase(id: string): any | null {
    const stmt = this.db.prepare("SELECT * FROM test_cases WHERE id = ?");
    const row = stmt.get(id);
    if (!row) return null;
    return this.parseTestCaseRow(row);
  }

  getTestCases(filters: { category?: string; hidden?: boolean; dataset?: string; limit?: number; offset?: number } = {}): any[] {
    let query = "SELECT * FROM test_cases WHERE 1=1";
    const params: any[] = [];
    
    if (filters.category) {
      query += " AND category = ?";
      params.push(filters.category);
    }
    if (filters.hidden !== undefined) {
      query += " AND hidden = ?";
      params.push(filters.hidden ? 1 : 0);
    }
    if (filters.dataset) {
      query += " AND dataset = ?";
      params.push(filters.dataset);
    }
    query += " ORDER BY created_at DESC";
    if (filters.limit) {
      query += " LIMIT ?";
      params.push(filters.limit);
    }
    if (filters.offset) {
      query += " OFFSET ?";
      params.push(filters.offset);
    }
    
    const stmt = this.db.prepare(query);
    const rows = stmt.all(...params);
    return rows.map(row => this.parseTestCaseRow(row));
  }

  private parseTestCaseRow(row: any): any {
    return {
      id: row.id,
      category: row.category,
      subcategory: row.subcategory,
      title: row.title,
      description: row.description,
      difficulty: row.difficulty,
      priority: row.priority,
      tags: JSON.parse(row.tags || "[]"),
      estimatedDuration: row.estimated_duration,
      timeout: row.timeout,
      metadata: JSON.parse(row.metadata || "{}"),
      expectedResult: row.expected_result,
      passCriteria: JSON.parse(row.pass_criteria || "[]"),
      failCriteria: JSON.parse(row.fail_criteria || "[]"),
      environment: JSON.parse(row.environment || "{}"),
      expectedResult: row.expected_result,
      hidden: Boolean(row.hidden),
      dataset: row.dataset,
      suiteId: row.suite_id,
    };
  }

  // Test Results
  insertTestResult(runId: string, result: any): void {
    const stmt = this.db.prepare(`
      INSERT INTO test_results (id, run_id, test_case_id, status, started_at, completed_at, duration, output, error, metrics, artifacts, raw_output)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      result.id || randomUUID(),
      runId,
      result.testCaseId,
      result.status,
      result.startedAt,
      result.completedAt || null,
      result.duration || null,
      result.output || null,
      result.error || null,
      JSON.stringify(result.metrics || {}),
      JSON.stringify(result.artifacts || []),
      result.rawOutput || null
    );
  }

  getTestResults(runId: string): any[] {
    const stmt = this.db.prepare("SELECT * FROM test_results WHERE run_id = ? ORDER BY started_at");
    const rows = stmt.all(runId);
    return rows.map(row => {
      return ({
        id: row.id,
        runId: row.run_id,
        testCaseId: row.test_case_id,
        status: row.status,
        startedAt: row.started_at,
        completedAt: row.completed_at,
        duration: row.duration,
        output: row.output,
        error: row.error,
        metrics: JSON.parse(row.metrics || "{}"),
        artifacts: JSON.parse(row.artifacts || "[]"),
        rawOutput: row.raw_output,
      });
    });
  }

  // Metrics
  insertMetric(runId: string, metric: { name: string; value: number; unit: string; tags?: Record<string, string> }): void {
    const stmt = this.db.prepare(`
      INSERT INTO metrics (id, run_id, timestamp, name, value, unit, tags)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(randomUUID(), runId, Date.now(), metric.name, metric.value, metric.unit, JSON.stringify(metric.tags || {}));
  }

  getMetrics(runId: string): any[] {
    const stmt = this.db.prepare("SELECT * FROM metrics WHERE run_id = ? ORDER BY timestamp");
    return stmt.all(runId);
  }

  // Environment Snapshots
  insertEnvironmentSnapshot(snapshot: any): void {
    const stmt = this.db.prepare(`
      INSERT INTO environment_snapshots (id, timestamp, os, cpu, ram, gpu, node_version, ride_version, frodge_version, ryzen_version, model_config, quantization, temperature, network_condition, disk_space, available_memory)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      snapshot.id || randomUUID(),
      snapshot.timestamp,
      snapshot.os,
      snapshot.cpu,
      snapshot.ram,
      snapshot.gpu || null,
      snapshot.nodeVersion,
      snapshot.rideVersion,
      snapshot.frodgeVersion || null,
      snapshot.ryzenVersion || null,
      JSON.stringify(snapshot.modelConfig || {}),
      snapshot.quantization || null,
      snapshot.temperature || null,
      snapshot.networkCondition || null,
      snapshot.diskSpace || null,
      snapshot.availableMemory || null
    );
  }

  // Comparison Results
  insertComparisonResult(comparison: any): void {
    const stmt = this.db.prepare(`
      INSERT INTO comparison_results (id, benchmark_id, model_a, model_b, model_a_version, model_b_version, metric, model_a_value, model_b_value, difference, percentage_diff, statistically_significant, p_value, confidence_interval_lower, confidence_interval_upper, confidence)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      comparison.id || randomUUID(),
      comparison.benchmarkId,
      comparison.modelA,
      comparison.modelB,
      comparison.modelAVersion,
      comparison.modelBVersion,
      comparison.metric,
      comparison.modelAValue,
      comparison.modelBValue,
      comparison.difference,
      comparison.percentageDiff,
      comparison.statisticallySignificant ? 1 : 0,
      comparison.pValue || null,
      comparison.confidenceInterval?.[0] || null,
      comparison.confidenceInterval?.[1] || null,
      comparison.confidence || 0.95
    );
  }

  getComparisonResults(benchmarkId: string): any[] {
    const stmt = this.db.prepare("SELECT * FROM comparison_results WHERE benchmark_id = ? ORDER BY created_at DESC");
    return stmt.all(benchmarkId);
  }

  // Version History
  insertVersionHistory(entry: any): void {
    const stmt = this.db.prepare(`
      INSERT INTO version_history (id, version, model_type, date, benchmarks, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      entry.id || randomUUID(),
      entry.version,
      entry.modelType,
      entry.date,
      JSON.stringify(entry.benchmarks || []),
      entry.notes || null
    );
  }

  getVersionHistory(modelType: string): any[] {
    const stmt = this.db.prepare("SELECT * FROM version_history WHERE model_type = ? ORDER BY date DESC");
    return stmt.all(modelType);
  }

  // Benchmark Suites
  insertSuite(suite: any): void {
    const stmt = this.db.prepare(`
      INSERT INTO benchmark_suites (id, name, description, category, test_cases, version, tags, maintainer, documentation)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      suite.id,
      suite.name,
      suite.description,
      suite.category,
      JSON.stringify(suite.testCases || []),
      suite.version || "1.0.0",
      JSON.stringify(suite.tags || []),
      suite.maintainer || null,
      suite.documentation || null
    );
  }

  getSuite(id: string): any | null {
    const stmt = this.db.prepare("SELECT * FROM benchmark_suites WHERE id = ?");
    const row = stmt.get(id);
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      category: row.category,
      testCases: JSON.parse(row.test_cases || "[]"),
      version: row.version,
      tags: JSON.parse(row.tags || "[]"),
      maintainer: row.maintainer,
      documentation: row.documentation,
    };
  }

  getAllSuites(): any[] {
    const stmt = this.db.prepare("SELECT * FROM benchmark_suites ORDER BY created_at DESC");
    const rows = stmt.all();
    return rows.map(row => {
      return ({
        id: row.id,
        name: row.name,
        description: row.description,
        category: row.category,
        testCases: JSON.parse(row.test_cases || "[]"),
        version: row.version,
        tags: JSON.parse(row.tags || "[]"),
        maintainer: row.maintainer,
        documentation: row.documentation,
      });
    });
  }

  // Hidden Evaluation Set
  addToHiddenSet(testCaseId: string, reason: string, addedBy: string): void {
    const stmt = this.db.prepare("INSERT OR IGNORE INTO hidden_evaluation_set (id, test_case_id, reason, added_by) VALUES (?, ?, ?, ?)");
    stmt.run(randomUUID(), testCaseId, reason, addedBy);
  }

  getHiddenTestCases(): string[] {
    const stmt = this.db.prepare("SELECT test_case_id FROM hidden_evaluation_set");
    return stmt.all().map(row => row.test_case_id);
  }

  isHidden(testCaseId: string): boolean {
    const stmt = this.db.prepare("SELECT 1 FROM hidden_evaluation_set WHERE test_case_id = ?");
    return !!stmt.get(testCaseId);
  }

  // Competitor Comparisons
  insertCompetitorComparison(comparison: any): void {
    const stmt = this.db.prepare(`
      INSERT INTO competitor_comparisons (id, benchmark_id, competitor_name, competitor_version, metric, our_value, competitor_value, difference, percentage_diff, methodology, source, verified)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      comparison.id || randomUUID(),
      comparison.benchmarkId,
      comparison.competitorName,
      comparison.competitorVersion || null,
      comparison.metric,
      comparison.ourValue,
      comparison.competitorValue,
      comparison.difference,
      comparison.percentageDiff,
      comparison.methodology || null,
      comparison.source || null,
      comparison.verified ? 1 : 0
    );
  }

  getCompetitorComparisons(benchmarkId: string): any[] {
    const stmt = this.db.prepare("SELECT * FROM competitor_comparisons WHERE benchmark_id = ? ORDER BY created_at DESC");
    return stmt.all(benchmarkId);
  }

  // Benchmark Suites
  insertBenchmarkSuite(suite: any): void {
    this.insertSuite(suite);
  }

  getBenchmarkSuite(id: string): any | null {
    return this.getSuite(id);
  }

  getAllBenchmarkSuites(): any[] {
    return this.getAllSuites();
  }

  close(): void {
    this.db.close();
  }
}

export function createBenchmarkDatabase(dbPath?: string): BenchmarkDatabase {
  return new BenchmarkDatabase(dbPath);
}

// Initialize default benchmark suites
export function initializeDefaultSuites(db: BenchmarkDatabase): void {
  const suites = [
    {
      id: "frodge-benchmark-v1",
      name: "FROGDE Engineering Benchmark (FEB)",
      description: "Comprehensive real-world software engineering benchmark for FROGDE AI Software Engineer",
      category: "code-generation",
      testCases: [], // Will be populated with test case IDs
      version: "1.0.0",
      tags: ["frodge", "coding", "software-engineering", "autonomous"],
      maintainer: "RIDE Team",
      documentation: "https://ride.dev/benchmarks/frodge",
    },
    {
      id: "ryzen-benchmark-v1",
      name: "RYZEN Autonomous Computer Benchmark (RACB)",
      description: "Comprehensive real-world browser and computer-use benchmark for RYZEN AI Computer Agent",
      category: "browser-navigation",
      testCases: [],
      version: "1.0.0",
      tags: ["ryzen", "browser", "computer-use", "autonomous", "agent"],
      maintainer: "RIDE Team",
      documentation: "https://ride.dev/benchmarks/ryzen",
    },
  ];

  for (const suite of suites) {
    try {
      db.insertSuite(suite);
    } catch (e) {
      // Suite might already exist
    }
  }
}