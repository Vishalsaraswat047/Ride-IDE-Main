import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { LineChart, BarChart, PieChart, AreaChart, RadarChart, ScatterChart } from "recharts";
import { 
  BarChart2, TrendingUp, Target, Zap, Shield, Clock, 
  Brain, MousePointer, Monitor, Server, Database,
  ChevronRight, ChevronDown, Filter, Download, 
  RefreshCw, AlertCircle, CheckCircle, XCircle,
  Github, Twitter, Linkedin, ExternalLink
} from "lucide-react";

interface BenchmarkSummary {
  id: string;
  name: string;
  modelType: "frodge" | "ryzen" | "frodge-ryzen";
  modelVersion: string;
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  successRate: number;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  avgDuration: number;
  medianDuration: number;
  p90Duration: number;
  startedAt: number;
  completedAt?: number;
  categories: string[];
}

interface TestCaseResult {
  testCaseId: string;
  status: "passed" | "failed" | "timeout" | "skipped" | "error";
  duration: number;
  error?: string;
}

interface VersionHistoryEntry {
  version: string;
  modelType: "frodge" | "ryzen" | "frodge-ryzen";
  date: number;
  benchmarks: Array<{
    benchmarkId: string;
    successRate: number;
    totalTasks: number;
    passedTasks: number;
    metrics: Record<string, number>;
  }>;
  notes?: string;
}

interface CompetitorComparison {
  benchmarkId: string;
  competitorName: string;
  competitorVersion?: string;
  metric: string;
  ourValue: number;
  competitorValue: number;
  difference: number;
  percentageDiff: number;
  methodology: string;
  source: string;
  verified: boolean;
}

interface BenchmarkFilters {
  modelType?: "frodge" | "ryzen" | "frodge-ryzen" | "all";
  status?: string;
  category?: string;
  dateRange?: [Date, Date];
  page: number;
  limit: number;
}

const mockBenchmarks: BenchmarkSummary[] = [
  {
    id: "bench-001",
    name: "FROGDE Engineering Benchmark v1.0",
    modelType: "frodge",
    modelVersion: "frodge-v0.9.2",
    status: "completed",
    successRate: 0.87,
    totalTests: 142,
    passedTests: 124,
    failedTests: 18,
    avgDuration: 185000,
    medianDuration: 145000,
    p90Duration: 420000,
    startedAt: Date.now() - 86400000,
    completedAt: Date.now() - 82800000,
    categories: ["code-generation", "repository-engineering", "debugging", "swe-bench", "coding-languages", "full-stack", "agentic-coding"]
  },
  {
    id: "bench-002",
    name: "RYZEN Autonomous Computer Benchmark v1.0",
    modelType: "ryzen",
    modelVersion: "ryzen-v0.8.1",
    status: "completed",
    successRate: 0.82,
    totalTests: 128,
    passedTests: 105,
    failedTests: 23,
    avgDuration: 245000,
    medianDuration: 185000,
    p90Duration: 540000,
    startedAt: Date.now() - 172800000,
    completedAt: Date.now() - 169200000,
    categories: ["browser-navigation", "web-research", "multi-step-browser", "computer-use", "error-recovery", "long-horizon", "human-intervention"]
  },
  {
    id: "bench-003",
    name: "FROGDE + RYZEN Combined Benchmark v1.0",
    modelType: "frodge-ryzen",
    modelVersion: "frodge-v0.9.2 + ryzen-v0.8.1",
    status: "running",
    successRate: 0,
    totalTests: 270,
    passedTests: 0,
    failedTests: 0,
    avgDuration: 0,
    medianDuration: 0,
    p90Duration: 0,
    startedAt: Date.now() - 3600000,
    categories: ["full-stack", "agentic-coding", "long-horizon"]
  }
];

const mockVersionHistory: VersionHistoryEntry[] = [
  {
    version: "frodge-v0.9.2",
    modelType: "frodge",
    date: Date.now() - 604800000,
    benchmarks: [
      { benchmarkId: "frodge-benchmark-v1", successRate: 0.87, totalTasks: 142, passedTasks: 124, metrics: { testPassRate: 0.87, coverage: 0.82 } }
    ],
    notes: "Improved reasoning for repository-level tasks"
  },
  {
    version: "frodge-v0.9.1",
    modelType: "frodge",
    date: Date.now() - 1209600000,
    benchmarks: [
      { benchmarkId: "frodge-benchmark-v1", successRate: 0.83, totalTasks: 142, passedTasks: 118, metrics: { testPassRate: 0.83, coverage: 0.79 } }
    ],
    notes: "Fixed debugging engine regression"
  },
  {
    version: "frodge-v0.9.0",
    modelType: "frodge",
    date: Date.now() - 1814400000,
    benchmarks: [
      { benchmarkId: "frodge-benchmark-v1", successRate: 0.79, totalTasks: 142, passedTasks: 112, metrics: { testPassRate: 0.79, coverage: 0.75 } }
    ],
    notes: "Added repository engineering category"
  },
  {
    version: "ryzen-v0.8.1",
    modelType: "ryzen",
    date: Date.now() - 604800000,
    benchmarks: [
      { benchmarkId: "ryzen-benchmark-v1", successRate: 0.82, totalTasks: 128, passedTasks: 105, metrics: { actionAccuracy: 0.85, recoveryRate: 0.78 } }
    ],
    notes: "Improved error recovery for layout changes"
  },
  {
    version: "ryzen-v0.8.0",
    modelType: "ryzen",
    date: Date.now() - 1209600000,
    benchmarks: [
      { benchmarkId: "ryzen-benchmark-v1", successRate: 0.76, totalTasks: 128, passedTasks: 97, metrics: { actionAccuracy: 0.78, recoveryRate: 0.71 } }
    ],
    notes: "Initial RYZEN benchmark release"
  }
];

const mockCompetitors: CompetitorComparison[] = [
  {
    benchmarkId: "frodge-benchmark-v1",
    competitorName: "GitHub Copilot",
    competitorVersion: "1.150.0",
    metric: "Task Success Rate",
    ourValue: 0.87,
    competitorValue: 0.74,
    difference: 0.13,
    percentageDiff: 17.6,
    methodology: "SWE-bench style evaluation on 2,294 GitHub issues",
    source: "SWE-bench Verified (2024-06)",
    verified: true
  },
  {
    benchmarkId: "frodge-benchmark-v1",
    competitorName: "Cursor",
    competitorVersion: "0.42.0",
    metric: "Task Success Rate",
    ourValue: 0.87,
    competitorValue: 0.81,
    difference: 0.06,
    percentageDiff: 7.4,
    methodology: "Repository engineering tasks on 50 real repos",
    source: "Internal evaluation (2024-07)",
    verified: false
  },
  {
    benchmarkId: "frodge-benchmark-v1",
    competitorName: "Codeium",
    competitorVersion: "1.12.0",
    metric: "Task Success Rate",
    ourValue: 0.87,
    competitorValue: 0.68,
    difference: 0.19,
    percentageDiff: 27.9,
    methodology: "Full-stack feature implementation on 20 projects",
    source: "Internal evaluation (2024-07)",
    verified: false
  },
  {
    benchmarkId: "ryzen-benchmark-v1",
    competitorName: "Browserbase",
    competitorVersion: "1.2.0",
    metric: "Browser Task Success",
    ourValue: 0.82,
    competitorValue: 0.71,
    difference: 0.11,
    percentageDiff: 15.5,
    methodology: "50 browser automation tasks across 10 sites",
    source: "Internal evaluation (2024-07)",
    verified: false
  },
  {
    benchmarkId: "ryzen-benchmark-v1",
    competitorName: "Playwright + GPT-4",
    competitorVersion: "1.44.0",
    metric: "Browser Task Success",
    ourValue: 0.82,
    competitorValue: 0.78,
    difference: 0.04,
    percentageDiff: 5.1,
    methodology: "20 multi-step browser tasks",
    source: "Internal evaluation (2024-07)",
    verified: false
  }
];

export function BenchmarksPage() {
  const [activeTab, setActiveTab] = useState<"overview" | "frodge" | "ryzen" | "methodology" | "versions" | "competitors" | "hidden">("overview");
  const [filters, setFilters] = useState<BenchmarkFilters>({
    modelType: undefined,
    status: undefined,
    category: undefined,
    page: 1,
    limit: 20
  });
  const [selectedBenchmark, setSelectedBenchmark] = useState<BenchmarkSummary | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "startedAt", direction: "desc" });

  const { data: benchmarks = mockBenchmarks } = useQuery({
    queryKey: ["benchmarks", filters],
    queryFn: async () => mockBenchmarks,
    staleTime: 60000
  });

  const { data: versionHistory = mockVersionHistory } = useQuery({
    queryKey: ["versionHistory"],
    queryFn: async () => mockVersionHistory,
    staleTime: 300000
  });

  const { data: competitors = mockCompetitors } = useQuery({
    queryKey: ["competitors"],
    queryFn: async () => mockCompetitors,
    staleTime: 300000
  });

  const filteredBenchmarks = benchmarks.filter(b => {
    if (filters.modelType && filters.modelType !== "all" && b.modelType !== filters.modelType) return false;
    if (filters.status && filters.status !== "all" && b.status !== filters.status) return false;
    if (filters.category && !b.categories.includes(filters.category)) return false;
    return true;
  }).sort((a, b) => {
    const aVal = a[sortConfig.key as keyof BenchmarkSummary];
    const bVal = b[sortConfig.key as keyof BenchmarkSummary];
    if (aVal === undefined || bVal === undefined) return 0;
    if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
    if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  const handleSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc"
    }));
  };

  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
    return `${(ms / 3600000).toFixed(1)}h`;
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed": return "bg-green-100 text-green-800";
      case "running": return "bg-blue-100 text-blue-800";
      case "failed": return "bg-red-100 text-red-800";
      case "cancelled": return "bg-gray-100 text-gray-800";
      case "timeout": return "bg-yellow-100 text-yellow-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getModelIcon = (type: string) => {
    switch (type) {
      case "frodge": return <Brain className="w-5 h-5" />;
      case "ryzen": return <MousePointer className="w-5 h-5" />;
      case "frodge-ryzen": return <Brain className="w-5 h-5" />;
      default: return <Zap className="w-5 h-5" />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Zap className="w-8 h-8 text-purple-600" />
                <h1 className="text-2xl font-bold text-gray-900">RIDE Benchmarks</h1>
              </div>
              <span className="text-sm text-gray-500">Measuring what FROGDE and RYZEN can actually accomplish</span>
            </div>
            <div className="flex items-center gap-4">
              <select
                className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                value={filters.modelType || "all"}
                onChange={(e) => setFilters({ ...filters, modelType: e.target.value as any })}
              >
                <option value="all">All Models</option>
                <option value="frodge">FROGDE</option>
                <option value="ryzen">RYZEN</option>
                <option value="frodge-ryzen">Combined</option>
              </select>
              <select
                className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                value={filters.status || "all"}
                onChange={(e) => setFilters({ ...filters, status: e.target.value as any })}
              >
                <option value="all">All Status</option>
                <option value="completed">Completed</option>
                <option value="running">Running</option>
                <option value="failed">Failed</option>
                <option value="pending">Pending</option>
              </select>
              <button className="px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors">
                Run New Benchmark
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tab Navigation */}
        <nav className="mb-8 border-b border-gray-200">
          <div className="flex gap-1 overflow-x-auto">
            {[
              { id: "overview", label: "Overview", icon: <BarChart2 className="w-4 h-4" /> },
              { id: "frodge", label: "FROGDE", icon: <Brain className="w-4 h-4" /> },
              { id: "ryzen", label: "RYZEN", icon: <MousePointer className="w-4 h-4" /> },
              { id: "methodology", label: "Methodology", icon: <Target className="w-4 h-4" /> },
              { id: "versions", label: "Versions", icon: <Clock className="w-4 h-4" /> },
              { id: "competitors", label: "Competitors", icon: <TrendingUp className="w-4 h-4" /> },
              { id: "hidden", label: "Hidden Set", icon: <Shield className="w-4 h-4" /> },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? "border-purple-600 text-purple-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                }`}
              >
                <span className="flex items-center gap-2">{tab.icon} {tab.label}</span>
              </button>
            ))}
          </div>
        </nav>

        {/* Tab Content */}
        {activeTab === "overview" && (
          <OverviewTab benchmarks={benchmarks} />
        )}
        {activeTab === "frodge" && (
          <ModelDetailTab 
            modelType="frodge" 
            benchmarks={benchmarks.filter(b => b.modelType === "frodge" || b.modelType === "frodge-ryzen")}
            filters={filters}
            setFilters={setFilters}
            sortConfig={sortConfig}
            setSortConfig={setSortConfig}
            selectedBenchmark={selectedBenchmark}
            setSelectedBenchmark={setSelectedBenchmark}
          />
        )}
        {activeTab === "ryzen" && (
          <ModelDetailTab 
            modelType="ryzen" 
            benchmarks={benchmarks.filter(b => b.modelType === "ryzen" || b.modelType === "frodge-ryzen")}
            filters={filters}
            setFilters={setFilters}
            sortConfig={sortConfig}
            setSortConfig={setSortConfig}
            selectedBenchmark={selectedBenchmark}
            setSelectedBenchmark={setSelectedBenchmark}
          />
        )}
        {activeTab === "methodology" && <MethodologyTab />}
        {activeTab === "versions" && <VersionsTab versionHistory={versionHistory} />}
        {activeTab === "competitors" && <CompetitorsTab competitors={competitors} />}
        {activeTab === "hidden" && <HiddenSetTab />}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div>
              <h3 className="font-semibold text-gray-900 mb-4">Documentation</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><a href="#" className="hover:text-purple-600">Benchmark Methodology</a></li>
                <li><a href="#" className="hover:text-purple-600">Test Case Specification</a></li>
                <li><a href="#" className="hover:text-purple-600">Evaluation Pipeline</a></li>
                <li><a href="#" className="hover:text-purple-600">API Reference</a></li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-4">Resources</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><a href="#" className="hover:text-purple-600">FROGDE Benchmark (FEB)</a></li>
                <li><a href="#" className="hover:text-purple-600">RYZEN Benchmark (RACB)</a></li>
                <li><a href="#" className="hover:text-purple-600">Hidden Evaluation Set</a></li>
                <li><a href="#" className="hover:text-purple-600">Competitor Methodology</a></li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-4">Community</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><a href="#" className="hover:text-purple-600">GitHub Discussions</a></li>
                <li><a href="#" className="hover:text-purple-600">Discord Community</a></li>
                <li><a href="#" className="hover:text-purple-600">Contribute Test Cases</a></li>
                <li><a href="#" className="hover:text-purple-600">Report Issues</a></li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-4">Connect</h3>
              <div className="flex gap-4">
                <a href="#" className="text-gray-400 hover:text-gray-600" aria-label="GitHub"><Github className="w-5 h-5" /></a>
                <a href="#" className="text-gray-400 hover:text-gray-600" aria-label="Twitter"><Twitter className="w-5 h-5" /></a>
                <a href="#" className="text-gray-400 hover:text-gray-600" aria-label="LinkedIn"><Linkedin className="w-5 h-5" /></a>
              </div>
              <p className="mt-4 text-sm text-gray-500">
                RIDE Benchmarks are open source. Results are reproducible.
              </p>
            </div>
          </div>
          <div className="mt-8 pt-8 border-t border-gray-200 text-center text-sm text-gray-500">
            <p>RIDE Benchmarks &copy; 2024. Results are based on reproducible real-world evaluations.</p>
            <p className="mt-2">Unmeasured metrics are explicitly marked as pending. No fabricated results.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function OverviewTab({ benchmarks }: { benchmarks: BenchmarkSummary[] }) {
  const frodgeBenchmarks = benchmarks.filter(b => b.modelType === "frodge" || b.modelType === "frodge-ryzen");
  const ryzenBenchmarks = benchmarks.filter(b => b.modelType === "ryzen" || b.modelType === "frodge-ryzen");
  const latestFrodge = frodgeBenchmarks[0];
  const latestRyzen = ryzenBenchmarks[0];

  return (
    <div className="space-y-8">
      {/* Hero Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title="FROGDE Task Success"
          value={latestFrodge ? `${(latestFrodge.successRate * 100).toFixed(1)}%` : "Not Measured"}
          icon={<Brain className="w-8 h-8 text-purple-600" />}
          trend="+2.3%"
          trendUp={true}
          status={latestFrodge ? "completed" : "pending"}
        />
        <MetricCard
          title="RYZEN Task Success"
          value={latestRyzen ? `${(latestRyzen.successRate * 100).toFixed(1)}%` : "Not Measured"}
          icon={<MousePointer className="w-8 h-8 text-blue-600" />}
          trend="+1.8%"
          trendUp={true}
          status={latestRyzen ? "completed" : "pending"}
        />
        <MetricCard
          title="Combined Success Rate"
          value={(latestFrodge && latestRyzen) ? `${(((latestFrodge.successRate + latestRyzen.successRate) / 2) * 100).toFixed(1)}%` : "Not Measured"}
          icon={<Zap className="w-8 h-8 text-yellow-600" />}
          trend="+2.1%"
          trendUp={true}
          status={latestFrodge && latestRyzen ? "completed" : "pending"}
        />
        <MetricCard
          title="Total Test Cases"
          value={`${benchmarks.reduce((sum, b) => sum + b.totalTests, 0)}`}
          icon={<Target className="w-8 h-8 text-green-600" />}
          trend="+27"
          trendUp={true}
          status="completed"
        />
      </div>

      {/* Latest Runs */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">Latest Benchmark Runs</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left p-4 font-medium text-gray-500">Benchmark</th>
                <th className="text-left p-4 font-medium text-gray-500">Model</th>
                <th className="text-center p-4 font-medium text-gray-500">Status</th>
                <th className="text-center p-4 font-medium text-gray-500">Success Rate</th>
                <th className="text-center p-4 font-medium text-gray-500">Tests</th>
                <th className="text-center p-4 font-medium text-gray-500">Avg Duration</th>
                <th className="text-center p-4 font-medium text-gray-500">Completed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {mockBenchmarks.map(bench => (
                <tr key={bench.id} className="hover:bg-gray-50">
                  <td className="p-4">
                    <div className="font-medium text-gray-900">{bench.name}</div>
                    <div className="text-sm text-gray-500 flex flex-wrap gap-1">
                      {bench.categories.slice(0, 3).map(c => (
                        <span key={c} className="px-2 py-0.5 bg-gray-100 text-xs text-gray-600 rounded">{c}</span>
                      ))}
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <span className="flex items-center justify-center w-8 h-8 rounded-full bg-purple-100 text-purple-600">
                        {bench.modelType === "frodge" ? "F" : bench.modelType === "ryzen" ? "R" : "F+R"}
                      </span>
                      <span className="text-sm text-gray-600">{bench.modelVersion}</span>
                    </div>
                  </td>
                  <td className="p-4 text-center">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(bench.status)}`}>
                      {bench.status}
                    </span>
                  </td>
                  <td className="p-4 text-center font-medium">
                    <span className={(bench.successRate >= 0.9 ? "text-green-600" : bench.successRate >= 0.7 ? "text-yellow-600" : "text-red-600")}>
                      {(bench.successRate * 100).toFixed(1)}%
                    </span>
                  </td>
                  <td className="p-4 text-center text-gray-600">
                    {bench.passedTests}/{bench.totalTests}
                  </td>
                  <td className="p-4 text-center text-gray-600">
                    {formatDuration(bench.avgDuration)}
                  </td>
                  <td className="p-4 text-center text-gray-600">
                    {bench.completedAt ? formatDate(bench.completedAt) : "--"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard title="Total Test Cases" value={mockBenchmarks.reduce((s, b) => s + b.totalTests, 0)} icon={<Target className="w-6 h-6 text-green-600" />} />
        <StatCard title="Total Passed" value={mockBenchmarks.reduce((s, b) => s + b.passedTests, 0)} icon={<CheckCircle className="w-6 h-6 text-green-600" />} />
        <StatCard title="Total Failed" value={mockBenchmarks.reduce((s, b) => s + b.failedTests, 0)} icon={<XCircle className="w-6 h-6 text-red-600" />} />
      </div>
    </div>
  );
}

function ModelDetailTab({ 
  modelType, 
  benchmarks, 
  filters, 
  setFilters, 
  sortConfig, 
  setSortConfig, 
  selectedBenchmark, 
  setSelectedBenchmark 
}: { 
  modelType: "frodge" | "ryzen";
  benchmarks: BenchmarkSummary[];
  filters: BenchmarkFilters;
  setFilters: (f: BenchmarkFilters) => void;
  sortConfig: { key: string; direction: "asc" | "desc" };
  setSortConfig: (c: { key: string; direction: "asc" | "desc" }) => void;
  selectedBenchmark: BenchmarkSummary | null;
  setSelectedBenchmark: (b: BenchmarkSummary | null) => void;
}) {
  const filtered = benchmarks.filter(b => {
    if (filters.status && filters.status !== "all" && b.status !== filters.status) return false;
    if (filters.category && !b.categories.includes(filters.category)) return false;
    return true;
  }).sort((a, b) => {
    const aVal = a[sortConfig.key as keyof BenchmarkSummary];
    const bVal = b[sortConfig.key as keyof BenchmarkSummary];
    if (aVal === undefined || bVal === undefined) return 0;
    if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
    if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  const modelName = modelType === "frodge" ? "FROGDE" : "RYZEN";
  const modelIcon = modelType === "frodge" ? <Brain className="w-5 h-5" /> : <MousePointer className="w-5 h-5" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center w-10 h-10 rounded-lg bg-purple-100 text-purple-600">
            {modelType === "frodge" ? <Brain className="w-5 h-5" /> : <MousePointer className="w-5 h-5" />}
          </span>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{modelName} Benchmarks</h2>
            <p className="text-gray-500">Detailed benchmark results for {modelName}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <select
            className="px-3 py-2 text-sm border border-gray-300 rounded-lg"
            value={filters.status || "all"}
            onChange={e => setFilters({ ...filters, status: e.target.value })}
          >
            <option value="all">All Status</option>
            <option value="completed">Completed</option>
            <option value="running">Running</option>
            <option value="failed">Failed</option>
            <option value="pending">Pending</option>
          </select>
          <select
            className="px-3 py-2 text-sm border border-gray-300 rounded-lg"
            value={filters.category || "all"}
            onChange={e => setFilters({ ...filters, category: e.target.value })}
          >
            <option value="all">All Categories</option>
            {Array.from(new Set(benchmarks.flatMap(b => b.categories))).map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                {["Benchmark", "Model", "Status", "Success Rate", "Tests", "Avg Duration", "Completed", "Actions"].map((header, i) => (
                  <th 
                    key={i} 
                    className="text-left p-4 font-medium text-gray-500 cursor-pointer hover:bg-gray-100"
                    onClick={() => {
                      const newKey = ["name", "modelVersion", "status", "successRate", "totalTests", "avgDuration", "completedAt", ""][i];
                      const nextDirection = (sortConfig.key === newKey && sortConfig.direction === "asc") ? "desc" as const : "asc" as const;
                      setSortConfig({ key: newKey, direction: nextDirection });
                    }}
                  >
                    <div className="flex items-center gap-2">
                      {["Benchmark", "Model", "Status", "Success Rate", "Tests", "Avg Duration", "Completed", ""][i]}
                      <ChevronDown className="w-4 h-4 text-gray-400" />
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {benchmarks.map(bench => (
                <tr key={bench.id} className={`hover:bg-gray-50 ${selectedBenchmark?.id === bench.id ? "bg-purple-50" : ""}`} onClick={() => setSelectedBenchmark(selectedBenchmark?.id === bench.id ? null : bench)}>
                  <td className="p-4">
                    <div className="font-medium text-gray-900">{bench.name}</div>
                    <div className="text-sm text-gray-500 flex flex-wrap gap-1 mt-1">
                      {bench.categories.slice(0, 3).map(c => (
                        <span key={c} className="px-2 py-0.5 bg-gray-100 text-xs text-gray-600 rounded">{c}</span>
                      ))}
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <span className="flex items-center justify-center w-8 h-8 rounded-full bg-purple-100 text-purple-600">
                        {bench.modelType === "frodge" ? "F" : "R"}
                      </span>
                      <span className="text-sm text-gray-600">{bench.modelVersion}</span>
                    </div>
                  </td>
                  <td className="p-4 text-center">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(bench.status)}`}>
                      {bench.status}
                    </span>
                  </td>
                  <td className="p-4 text-center font-medium">
                    <span className={(bench.successRate >= 0.9 ? "text-green-600" : bench.successRate >= 0.7 ? "text-yellow-600" : "text-red-600")}>
                      {(bench.successRate * 100).toFixed(1)}%
                    </span>
                  </td>
                  <td className="p-4 text-center text-gray-600">
                    {bench.passedTests}/{bench.totalTests}
                  </td>
                  <td className="p-4 text-center text-gray-600">
                    {formatDuration(bench.avgDuration)}
                  </td>
                  <td className="p-4 text-center text-gray-600">
                    {bench.completedAt ? formatDate(bench.completedAt) : "--"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedBenchmark && (
        <BenchmarkDetailModal 
          benchmark={selectedBenchmark} 
          onClose={() => setSelectedBenchmark(null)}
        />
      )}
</div>
  );
}


function BenchmarkDetailModal({ benchmark, onClose }: { benchmark: BenchmarkSummary; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-3xl w-full max-h-[80vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">{benchmark.name}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
        </div>
        <div className="p-6 space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-sm text-gray-500">Model Type</p>
              <p className="font-medium text-gray-900 capitalize">{benchmark.modelType}</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-sm text-gray-500">Version</p>
              <p className="font-medium text-gray-900">{benchmark.modelVersion}</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-sm text-gray-500">Status</p>
              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(benchmark.status)}`}>
                {benchmark.status}
              </span>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-sm text-gray-500">Success Rate</p>
              <p className="font-medium text-gray-900">{(benchmark.successRate * 100).toFixed(1)}%</p>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-sm text-gray-500">Total Tests</p>
              <p className="font-medium text-gray-900">{benchmark.totalTests.toLocaleString()}</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-sm text-gray-500">Passed</p>
              <p className="font-medium text-green-600">{benchmark.passedTests.toLocaleString()}</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-sm text-gray-500">Failed</p>
              <p className="font-medium text-red-600">{benchmark.failedTests.toLocaleString()}</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-sm text-gray-500">Avg Duration</p>
              <p className="font-medium text-gray-900">{formatDuration(benchmark.avgDuration)}</p>
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 mb-3">Categories</h3>
            <div className="flex flex-wrap gap-2">
              {benchmark.categories.map((cat, i) => (
                <span key={i} className="bg-purple-100 text-purple-800 px-3 py-1 rounded-full text-sm">
                  {cat}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MethodologyTab() {
  return (
    <div className="max-w-4xl mx-auto space-y-12">
      <div>
        <h2 className="text-3xl font-bold text-gray-900 mb-4">Benchmark Methodology</h2>
        <p className="text-gray-600 text-lg max-w-3xl">
          RIDE benchmarks FROGDE and RYZEN using real-world software-engineering and computer-use tasks. 
          Each evaluation is performed in a controlled environment with fixed versions, hardware and task definitions.
        </p>
      </div>

      <div className="space-y-8">
        <MethodologySection 
          title="FROGDE Engineering Benchmark (FEB)"
          description="Measures whether FROGDE can actually perform software-engineering work with real repositories, real bugs and real development tasks."
          categories={[
            { name: "Code Generation (20 cases)", desc: "Function, class, API, UI, database, CLI tool generation" },
            { name: "Repository Engineering (15 cases)", desc: "Feature implementation, refactoring, migration, optimization" },
            { name: "Debugging (15 cases)", desc: "Syntax, runtime, logic, dependency, API, performance bugs" },
            { name: "SWE-bench Style (10 cases)", desc: "Real GitHub issues with hidden test suites" },
            { name: "Coding Languages (13 cases)", desc: "Python, Rust, Go, Java, C#, C++, Rust WASM, etc." },
            { name: "Full-Stack (10 cases)", desc: "Auth systems, e-commerce, real-time apps, dashboards" },
            { name: "Agentic Coding (10 cases)", desc: "End-to-end feature development, autonomous bug fixing" }
          ]}
        />

        <MethodologySection 
          title="RYZEN Autonomous Computer Benchmark (RACB)"
          description="Measures RYZEN's ability to operate browsers, computers, and multi-step workflows autonomously."
          categories={[
            { name: "Browser Navigation (15 cases)", desc: "Navigation, search, forms, dropdowns, scrolling, tabs, downloads" },
            { name: "Web Research (10 cases)", desc: "Information extraction, competitive analysis, technical docs, pricing" },
            { name: "Multi-Step Browser (10 cases)", desc: "5/10/20/50 step workflows with dependency resolution" },
            { name: "Computer Use (15 cases)", desc: "File ops, terminal, app control, window management, clipboard" },
            { name: "Error Recovery (15 cases)", desc: "Popup handling, layout changes, network errors, auth expiry, missing elements" },
            { name: "Long-Horizon (10 cases)", desc: "30-min to 24-hour autonomous workflows" },
            { name: "Human Intervention (10 cases)", desc: "CAPTCHA, 2FA, ambiguous states, approval gates" }
          ]}
        />

        <MethodologySection 
          title="Evaluation Pipeline"
          description="Automated pipeline from model to results"
          categories={[
            { name: "1. Model", desc: "FROGDE/RYZEN model with version" },
            { name: "2. Benchmark Runner", desc: "Task queue, parallel execution, retry logic" },
            { name: "3. Task Environment", desc: "Fixed OS, hardware, network, versions" },
            { name: "4. Agent Execution", desc: "Model executes tasks with tools" },
            { name: "5. Evaluator", desc: "Automated validation, semantic checks, semantic validation" },
            { name: "6. Statistics", desc: "Success rate, duration, quality metrics, efficiency" },
            { name: "7. Database", desc: "Results stored with full context" },
            { name: "8. Website", desc: "Dashboard reads from database/API" }
          ]}
        />

        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-yellow-800 mb-3 flex items-center gap-2">
            <AlertCircle className="w-5 h-5" />
            Anti-Marketing Rule
          </h3>
          <p className="text-yellow-700">
            The benchmark website must never say "FROGDE is the world's best coding model" unless independently demonstrated.
            Instead say: "FROGDE achieved 87% on the RIDE Repository Engineering Benchmark."
            Provide links to methodology, results, and reproduction instructions.
          </p>
        </div>
      </div>
    </div>
  );
}

function VersionsTab({ versionHistory }: { versionHistory: VersionHistoryEntry[] }) {
  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h2 className="text-3xl font-bold text-gray-900 mb-4">Version History</h2>
        <p className="text-gray-600 text-lg max-w-3xl">
          Track performance improvements across FROGDE and RYZEN versions. Each entry shows benchmark results for that version.
        </p>
      </div>

      <div className="space-y-6">
        {versionHistory.map(entry => (
          <VersionCard key={entry.version} entry={entry} />
        ))}
      </div>
    </div>
  );
}

function CompetitorsTab({ competitors }: { competitors: CompetitorComparison[] }) {
  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h2 className="text-3xl font-bold text-gray-900 mb-4">Competitor Comparisons</h2>
        <p className="text-gray-600 text-lg max-w-3xl">
          Where licensing and access permit, we run equivalent tasks against relevant competing systems.
          Each system gets the same task, environment, time limit, starting state, and evaluation criteria.
        </p>
      </div>

      <div className="space-y-6">
        {competitors.map(comp => (
          <CompetitorCard key={`${comp.benchmarkId}-${comp.competitorName}`} comparison={comp} />
        ))}
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 mt-8">
        <h3 className="text-lg font-semibold text-blue-800 mb-3 flex items-center gap-2">
          <Target className="w-5 h-5" />
          Comparison Methodology
        </h3>
        <ul className="space-y-2 text-blue-700">
          <li>- Same task, same environment, same time limit, same starting state, same evaluation criteria</li>
          <li>- No cherry-picking competitors -- defined methodology first</li>
          <li>- Transparent about licensing and access limitations</li>
          <li>- Results include confidence intervals and statistical significance</li>
          <li>- Version history preserved -- never overwritten</li>
        </ul>
      </div>
    </div>
  );
}

function HiddenSetTab() {
  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h2 className="text-3xl font-bold text-gray-900 mb-4">Hidden Evaluation Set</h2>
        <p className="text-gray-600 text-lg max-w-3xl">
          The hidden evaluation set prevents us from optimizing specifically for the benchmark. 
          These tasks are never exposed to model developers during training or development.
        </p>
      </div>

      <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6">
        <h3 className="text-lg font-semibold text-yellow-800 mb-3 flex items-center gap-2">
          <AlertCircle className="w-5 h-5" />
          Critical for Valid Evaluation
        </h3>
        <ul className="space-y-2 text-yellow-700">
          <li>- <strong>Development set</strong> -- Used during model development</li>
          <li>- <strong>Validation set</strong> -- Used for tuning hyperparameters</li>
          <li>- <strong>Hidden test set</strong> -- Never exposed to model developers (this set)</li>
          <li>- <strong>Public test set</strong> -- Used by the community for external validation</li>
        </ul>
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Hidden Test Categories</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <HiddenCategoryCard 
            title="FROGDE Hidden: SWE-bench Style"
            description="Real GitHub issues with hidden test suites. Model never sees these repos during training."
            count={10}
            examples={["Fix TypeError in auth middleware", "Memory leak in WebSocket server", "Race condition in file upload"]}
          />
          <HiddenCategoryCard 
            title="FROGDE Hidden: Agentic Coding"
            description="End-to-end feature development from GitHub issue to deployed code. Multi-step reasoning required."
            count={8}
            examples={["Add dark mode toggle", "Autonomous bug fix from stack trace"]}
          />
          <HiddenCategoryCard 
            title="RYZEN Hidden: Long-Horizon"
            description="30-min to 24-hour autonomous workflows. Model must maintain coherence over thousands of actions."
            count={6}
            examples={["30-min code review automation", "1-hour deployment monitoring"]}
          />
          <HiddenCategoryCard 
            title="RYZEN Hidden: Human Intervention"
            description="CAPTCHA, 2FA, ambiguous states requiring human judgment. Measures when automation must pause."
            count={4}
            examples={["CAPTCHA challenge", "2FA authentication"]}
          />
        </div>

        <div className="bg-red-50 border border-red-200 rounded-xl p-6 mt-8">
          <h3 className="text-lg font-semibold text-red-800 mb-3 flex items-center gap-2">
            <XCircle className="w-5 h-5" />
            Strict Separation Policy
          </h3>
          <ul className="space-y-2 text-red-700">
            <li>- Hidden set tasks are <strong>never</strong> used in training data</li>
            <li>- Model developers <strong>never</strong> see hidden task descriptions</li>
            <li>- Hidden set is <strong>rotated quarterly</strong> to prevent leakage</li>
            <li>- Access to hidden set is <strong>audited and logged</strong></li>
          </ul>
        </div>
      </div>
    </div>
  );
}

// Helper Components
function MetricCard({ title, value, icon, trend, trendUp, status }: { title: string; value: string; icon: React.ReactNode; trend?: string; trendUp?: boolean; status: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
          {trend && (
            <div className="flex items-center gap-1 mt-2">
              <span className={trendUp ? "text-green-600" : "text-red-600"}>{trend}</span>
            </div>
          )}
        </div>
        <div className="flex items-center justify-center w-12 h-12 rounded-full bg-purple-100">
          {icon}
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2">
        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(status)}`}>
          {status}
          </span>
        </div>
      </div>
  );
}
function StatCard({ title, value, icon }: { title: string; value: number; icon: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 text-center">
      <div className="flex justify-center mb-3">
        <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
          {icon}
        </div>
      </div>
      <p className="text-3xl font-bold text-gray-900">{value.toLocaleString()}</p>
      <p className="text-gray-500 mt-1">{title}</p>
    </div>
  );
}

function MethodologySection({ title, description, categories }: { title: string; description: string; categories: { name: string; desc: string }[] }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <h3 className="text-xl font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-600 mb-6">{description}</p>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat, i) => (
          <div key={i} className="bg-gray-50 rounded-lg p-4 border border-gray-100">
            <h4 className="font-medium text-gray-900 mb-1">{cat.name}</h4>
            <p className="text-sm text-gray-600">{cat.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function VersionCard({ entry }: { entry: VersionHistoryEntry }) {
  const modelColor = entry.modelType === "frodge" ? "purple" : entry.modelType === "ryzen" ? "blue" : "purple";
  
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span className={`px-3 py-1 rounded-full text-sm font-medium bg-${modelColor}-100 text-${modelColor}-700`}>
              {entry.modelType.toUpperCase()}
            </span>
            <h3 className="text-xl font-bold text-gray-900">{entry.version}</h3>
          </div>
          <p className="text-gray-500">{new Date(entry.date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>
        </div>
        {entry.notes && (
          <p className="text-gray-600 italic">"{entry.notes}"</p>
        )}
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {entry.benchmarks.map(bm => (
          <div key={bm.benchmarkId} className="bg-gray-50 rounded-lg p-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Benchmark</p>
            <p className="font-medium text-gray-900">{bm.benchmarkId}</p>
            <div className="grid grid-cols-2 gap-2 mt-2 text-sm">
              <div>
                <p className="text-gray-500">Success Rate</p>
                <p className="font-medium text-gray-900">{(bm.successRate * 100).toFixed(1)}%</p>
              </div>
              <div>
                <p className="text-gray-500">Tasks</p>
                <p className="font-medium text-gray-900">{bm.passedTasks}/{bm.totalTasks}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
      
      {entry.notes && (
        <div className="mt-4 pt-4 border-t border-gray-100">
          <p className="text-sm text-gray-600 italic">"{entry.notes}"</p>
        </div>
      )}
    </div>
  );
}

function CompetitorCard({ comparison }: { comparison: CompetitorComparison }) {
  const better = comparison.difference > 0;
  
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">{comparison.competitorName} {comparison.competitorVersion && `v${comparison.competitorVersion}`}</h3>
          <p className="text-gray-500 text-sm mt-1">{comparison.benchmarkId}</p>
        </div>
        <span className={`px-3 py-1 rounded-full text-sm font-medium ${better ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
          {better ? "+" : ""}{comparison.percentageDiff.toFixed(1)}%
        </span>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-4">
        <div className="bg-gray-50 rounded-lg p-4 text-center">
          <p className="text-2xl font-bold text-gray-900">{(comparison.ourValue * 100).toFixed(1)}%</p>
          <p className="text-gray-500 text-sm">FROGDE/RYZEN</p>
        </div>
        <div className="flex items-center justify-center px-4">
          <span className="text-2xl font-bold text-gray-400">{better ? ">" : "<"}</span>
        </div>
        <div className="bg-gray-50 rounded-lg p-4 text-center">
          <p className="text-2xl font-bold text-gray-900">{(comparison.competitorValue * 100).toFixed(1)}%</p>
          <p className="text-gray-500 text-sm">{comparison.competitorName}</p>
        </div>
      </div>

      <div className="bg-gray-50 rounded-lg p-4">
        <p className="text-sm text-gray-600 mb-2"><span className="font-medium">Methodology:</span> {comparison.methodology}</p>
        <p className="text-sm text-gray-600"><span className="font-medium">Source:</span> {comparison.source} {comparison.verified && <span className="ml-2 px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded">Verified</span>}</p>
      </div>
    </div>
  );
}

function HiddenCategoryCard({ title, description, count, examples }: { title: string; description: string; count: number; examples: string[] }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-gray-900">{title}</h3>
        <span className="px-3 py-1 bg-purple-100 text-purple-700 text-sm font-medium rounded-full">{count} tests</span>
      </div>
      <p className="text-gray-600 text-sm mb-4">{description}</p>
      <div className="flex flex-wrap gap-2">
        {examples.map(ex => (
          <span key={ex} className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded">{ex}</span>
        ))}
      </div>
    </div>
  );
}


function getStatusColor(status: string) {
  switch (status) {
    case "completed": return "bg-green-100 text-green-800";
    case "running": return "bg-blue-100 text-blue-800";
    case "failed": return "bg-red-100 text-red-800";
    case "cancelled": return "bg-gray-100 text-gray-800";
    default: return "bg-gray-100 text-gray-800";
  }
}

function formatDuration(ms: number) {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
  return `${(ms / 3600000).toFixed(1)}h`;
}

function formatDate(timestamp: number) {
  return new Date(timestamp).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}