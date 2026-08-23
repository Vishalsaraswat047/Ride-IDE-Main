export * from "./specs/types";
export * from "./specs/frodge-benchmark";
export * from "./specs/ryzen-benchmark";
export * from "./runner/benchmark-runner";
export * from "./frodge/frodge-runner";
export * from "./ryzen/ryzen-runner";
export * from "./evaluation/evaluator";
export * from "./database/benchmark-database";
export * from "./pricing/access-control";

export { createBenchmarkRunner } from "./runner/benchmark-runner";
export { createFrodgeRunner } from "./frodge/frodge-runner";
export { createRyzenRunner } from "./ryzen/ryzen-runner";
export { createBenchmarkDatabase, initializeDefaultSuites } from "./database/benchmark-database";
export { createEvaluator, createReportGenerator } from "./evaluation/evaluator";
export { createAccessControl, getPricingTier, getAllPricingTiers, PRICING_TIERS } from "./pricing/access-control";

export const BENCHMARK_VERSION = "0.1.0";
export const BENCHMARK_NAME = "RIDE Benchmarks";

export default {
  // Types
  ...require("./specs/types"),
  // FROGDE Benchmark
  FROGDE_BENCHMARK_SUITE: require("./specs/frodge-benchmark").FROGDE_BENCHMARK_SUITE,
  FROGDE_TEST_CASES: require("./specs/frodge-benchmark").FROGDE_TEST_CASES,
  FROGDE_TEST_CASES_COMPLETE: require("./specs/frodge-benchmark").FROGDE_TEST_CASES_COMPLETE,
  // RYZEN Benchmark
  RYZEN_BENCHMARK_SUITE: require("./specs/ryzen-benchmark").RYZEN_BENCHMARK_SUITE,
  RYZEN_TEST_CASES: require("./specs/ryzen-benchmark").RYZEN_TEST_CASES,
  RYZEN_TEST_CASES_COMPLETE: require("./specs/ryzen-benchmark").RYZEN_TEST_CASES_COMPLETE,
  // Runners
  BenchmarkRunner: require("./runner/benchmark-runner").BenchmarkRunner,
  FrodgeBenchmarkRunner: require("./frodge/frodge-runner").FrodgeBenchmarkRunner,
  RyzenBenchmarkRunner: require("./ryzen/ryzen-runner").RyzenBenchmarkRunner,
  createBenchmarkRunner: require("./runner/benchmark-runner").createBenchmarkRunner,
  createFrodgeRunner: require("./frodge/frodge-runner").createFrodgeRunner,
  createRyzenRunner: require("./ryzen/ryzen-runner").createRyzenRunner,
  // Evaluation
  Evaluator: require("./evaluation/evaluator").Evaluator,
  ReportGenerator: require("./evaluation/evaluator").ReportGenerator,
  createEvaluator: require("./evaluation/evaluator").createEvaluator,
  createReportGenerator: require("./evaluation/evaluator").createReportGenerator,
  // Database
  BenchmarkDatabase: require("./database/benchmark-database").BenchmarkDatabase,
  createBenchmarkDatabase: require("./database/benchmark-database").createBenchmarkDatabase,
  initializeDefaultSuites: require("./database/benchmark-database").initializeDefaultSuites,
  // Pricing
  AccessControl: require("./pricing/access-control").AccessControl,
  createAccessControl: require("./pricing/access-control").createAccessControl,
  getPricingTier: require("./pricing/access-control").getPricingTier,
  getAllPricingTiers: require("./pricing/access-control").getAllPricingTiers,
  PRICING_TIERS: require("./pricing/access-control").PRICING_TIERS,
  DEFAULT_ACCESS_LEVELS: require("./pricing/access-control").DEFAULT_ACCESS_LEVELS,
  // Version
  BENCHMARK_VERSION: "0.1.0",
  BENCHMARK_NAME: "RIDE Benchmarks",
};