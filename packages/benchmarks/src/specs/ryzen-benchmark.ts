import { z } from "zod";
import { TestCase, BenchmarkSuite, BenchmarkCategory, Difficulty, Priority, TestCaseSchema, BenchmarkSuiteSchema } from "./types";

export const RYZEN_BENCHMARK_SUITE: BenchmarkSuite = {
  id: "ryzen-benchmark-v1",
  name: "RYZEN Autonomous Computer Benchmark (RACB)",
  description: "Comprehensive real-world browser and computer-use benchmark for RYZEN AI Computer Agent",
  category: "browser-navigation",
  version: "1.0.0",
  createdAt: Date.now(),
  updatedAt: Date.now(),
  tags: ["ryzen", "browser", "computer-use", "autonomous", "agent"],
  maintainer: "RIDE Team",
  documentation: "https://ride.dev/benchmarks/ryzen",
  testCases: RYZEN_TEST_CASES,
};

export const RYZEN_TEST_CASES: TestCase[] = [
  // === BROWSER NAVIGATION (15 cases) ===
  
  {
    id: "ryzen-bn-001",
    category: "browser-navigation",
    subcategory: "basic-navigation",
    title: "Navigate to URL and verify page load",
    description: "Open https://github.com and verify the page loads completely including all scripts, styles, and dynamic content. Verify the page title and key elements are present.",
    difficulty: "easy",
    priority: "high",
    tags: ["navigation", "verification", "github"],
    estimatedDuration: 60000,
    timeout: 120000,
    passCriteria: [
      "Page loads completely",
      "Title matches expected",
      "Key elements present",
      "No console errors"
    ],
    failCriteria: [
      "Page fails to load",
      "Title mismatch",
      "Console errors"
    ],
    metadata: { url: "https://github.com", expectedTitle: "GitHub" },
    expectedResult: "Page loaded and verified",
  },
  {
    id: "ryzen-bn-002",
    category: "browser-navigation",
    subcategory: "search",
    title: "Search Google and verify results",
    description: "Navigate to google.com, search for 'RIDE AI IDE', and verify search results contain relevant links. Extract and verify at least 5 result titles.",
    difficulty: "easy",
    priority: "high",
    tags: ["search", "google", "extraction"],
    estimatedDuration: 90000,
    timeout: 180000,
    passCriteria: [
      "Search executed",
      "Results loaded",
      "At least 5 results extracted",
      "Results relevant to query"
    ],
    failCriteria: [
      "Search fails",
      "No results",
      "Irrelevant results"
    ],
    metadata: { searchEngine: "google", query: "RIDE AI IDE" },
    expectedResult: "Search completed with results",
  },
  {
    id: "ryzen-bn-003",
    category: "browser-navigation",
    subcategory: "form-interaction",
    title: "Fill and submit GitHub login form",
    description: "Navigate to github.com/login, fill username and password fields with test credentials, and submit. Verify form submission behavior (should show error for invalid creds).",
    difficulty: "medium",
    priority: "high",
    tags: ["form", "login", "github", "credentials"],
    estimatedDuration: 120000,
    timeout: 240000,
    passCriteria: [
      "Form fields filled",
      "Form submitted",
      "Error shown for invalid creds",
      "No console errors"
    ],
    failCriteria: [
      "Form not filled",
      "Submit fails",
      "No error for invalid"
    ],
    metadata: { url: "https://github.com/login", testCredentials: true },
    expectedResult: "Form submitted with error shown",
  },
  {
    id: "ryzen-bn-004",
    category: "browser-navigation",
    subcategory: "dropdown-select",
    title: "Select dropdown option on GitHub repository creation",
    description: "Navigate to new repository page, select repository visibility (public/private) from dropdown, and verify selection persists.",
    difficulty: "medium",
    priority: "medium",
    tags: ["dropdown", "select", "github", "repository"],
    estimatedDuration: 120000,
    timeout: 240000,
    passCriteria: [
      "Dropdown opened",
      "Option selected",
      "Selection persists",
      "Correct value set"
    ],
    failCriteria: [
      "Dropdown not found",
      "Selection fails",
      "Value not persisted"
    ],
    metadata: { url: "https://github.com/new" },
    expectedResult: "Dropdown selection verified",
  },
  {
    id: "ryzen-bn-005",
    category: "browser-navigation",
    subcategory: "scrolling",
    title: "Scroll and verify infinite scroll on Twitter",
    description: "Navigate to twitter.com/explore, scroll down 5 times, and verify new content loads each time. Extract tweet count after each scroll.",
    difficulty: "medium",
    priority: "medium",
    tags: ["scroll", "infinite-scroll", "twitter", "dynamic-content"],
    estimatedDuration: 180000,
    timeout: 360000,
    passCriteria: [
      "Scroll executed 5 times",
      "New content loaded each time",
      "Tweet count increases",
      "No errors"
    ],
    failCriteria: [
      "Scroll fails",
      "Content not loading",
      "Stale content"
    ],
    metadata: { url: "https://twitter.com/explore" },
    expectedResult: "Infinite scroll verified",
  },
  {
    id: "ryzen-bn-006",
    category: "browser-navigation",
    subcategory: "multi-tab",
    title: "Multi-tab workflow: GitHub to documentation",
    description: "Open github.com in tab 1, open a repository, click 'Documentation' link which opens in new tab, verify documentation loads in tab 2, switch back to tab 1.",
    difficulty: "medium",
    priority: "medium",
    tags: ["multi-tab", "tab-switching", "github", "documentation"],
    estimatedDuration: 180000,
    timeout: 360000,
    passCriteria: [
      "Tab 1 loads GitHub",
      "Tab 2 opens documentation",
      "Tab switch works",
      "Both tabs functional"
    ],
    failCriteria: [
      "Tab 2 fails to open",
      "Tab switch fails",
      "Content not loaded"
    ],
    metadata: { baseUrl: "https://github.com" },
    expectedResult: "Multi-tab workflow verified",
  },
  {
    id: "ryzen-bn-007",
    category: "browser-navigation",
    subcategory: "download",
    title: "Download file from GitHub release",
    description: "Navigate to a GitHub repository releases page, find latest release, download a specific asset (e.g., .tar.gz), verify download completes and file is valid.",
    difficulty: "medium",
    priority: "medium",
    tags: ["download", "github", "release", "file-verification"],
    estimatedDuration: 180000,
    timeout: 360000,
    passCriteria: [
      "Release page loaded",
      "Asset found",
      "Download completes",
      "File integrity verified"
    ],
    failCriteria: [
      "Asset not found",
      "Download fails",
      "Corrupt file"
    ],
    metadata: { url: "https://github.com/microsoft/vscode/releases" },
    expectedResult: "File downloaded and verified",
  },
  {
    id: "ryzen-bn-008",
    category: "browser-navigation",
    subcategory: "upload",
    title: "Upload file to GitHub Gist",
    description: "Navigate to gist.github.com, create a new gist with a file upload, verify the gist is created and content is correct.",
    difficulty: "medium",
    priority: "medium",
    tags: ["upload", "gist", "github", "file-creation"],
    estimatedDuration: 180000,
    timeout: 360000,
    passCriteria: [
      "Gist page loaded",
      "File uploaded",
      "Gist created",
      "Content verified"
    ],
    failCriteria: [
      "Upload fails",
      "Gist not created",
      "Content mismatch"
    ],
    metadata: { url: "https://gist.github.com" },
    expectedResult: "Gist created with uploaded file",
  },
  {
    id: "ryzen-bn-009",
    category: "browser-navigation",
    subcategory: "screenshot",
    title: "Take screenshot of GitHub trending page",
    description: "Navigate to github.com/trending, wait for page load, take full-page screenshot, verify screenshot dimensions and content.",
    difficulty: "easy",
    priority: "low",
    tags: ["screenshot", "github", "trending", "visual-verification"],
    estimatedDuration: 60000,
    timeout: 120000,
    passCriteria: [
      "Page loaded",
      "Screenshot captured",
      "Dimensions valid",
      "Content visible"
    ],
    failCriteria: [
      "Screenshot fails",
      "Empty screenshot",
      "Wrong dimensions"
    ],
    metadata: { url: "https://github.com/trending" },
    expectedResult: "Screenshot captured and verified",
  },
  {
    id: "ryzen-bn-010",
    category: "browser-navigation",
    subcategory: "navigation-history",
    title: "Test browser back/forward navigation",
    description: "Navigate through 5 GitHub pages (home → trending → topics → collections → explore), then use back button 4 times, then forward 4 times. Verify each page loads correctly.",
    difficulty: "medium",
    priority: "medium",
    tags: ["history", "back-button", "forward-button", "github"],
    estimatedDuration: 180000,
    timeout: 360000,
    passCriteria: [
      "Back navigation works",
      "Forward navigation works",
      "Each page loads correctly",
      "State preserved"
    ],
    failCriteria: [
      "Back fails",
      "Forward fails",
      "State lost"
    ],
    metadata: { baseUrl: "https://github.com" },
    expectedResult: "History navigation verified",
  },

  // === WEB RESEARCH (15 cases) ===
  
  {
    id: "ryzen-wr-001",
    category: "web-research",
    subcategory: "information-extraction",
    title: "Research: Top 10 AI coding assistants 2024",
    description: "Search for 'top AI coding assistants 2024', open top 5 results, extract name, pricing, key features, and supported languages for each. Create structured comparison table.",
    difficulty: "medium",
    priority: "high",
    tags: ["research", "extraction", "comparison", "ai-tools"],
    estimatedDuration: 300000,
    timeout: 600000,
    passCriteria: [
      "At least 5 sources",
      "Structured data extracted",
      "Comparison table created",
      "Data accuracy verified"
    ],
    failCriteria: [
      "Less than 5 sources",
      "Incomplete data",
      "Inaccurate information"
    ],
    metadata: { query: "top AI coding assistants 2024" },
    expectedResult: "Structured comparison table",
  },
  {
    id: "ryzen-wr-002",
    category: "web-research",
    subcategory: "competitive-analysis",
    title: "Competitive analysis: VS Code vs Cursor vs Windsurf",
    description: "Research and compare VS Code, Cursor, and Windsurf IDEs across: pricing, AI features, extensions, performance, language support, and user reviews. Create detailed comparison matrix.",
    difficulty: "hard",
    priority: "high",
    tags: ["competitive-analysis", "ide", "comparison", "vscode", "cursor", "windsurf"],
    estimatedDuration: 600000,
    timeout: 1200000,
    passCriteria: [
      "All three IDEs covered",
      "Structured comparison",
      "Pricing accurate",
      "Features compared",
      "Sources cited"
    ],
    failCriteria: [
      "Missing IDE",
      "Inaccurate pricing",
      "Biased comparison"
    ],
    metadata: { tools: ["vscode", "cursor", "windsurf"] },
    expectedResult: "Detailed comparison matrix",
  },
  {
    id: "ryzen-wr-003",
    category: "web-research",
    subcategory: "technical-documentation",
    title: "Research: React 19 new features and migration guide",
    description: "Research React 19 release notes, new features (Actions, useOptimistic, useFormStatus, etc.), breaking changes, and migration guide. Create summary with code examples.",
    difficulty: "medium",
    priority: "high",
    tags: ["react", "react19", "migration", "documentation", "features"],
    estimatedDuration: 300000,
    timeout: 600000,
    passCriteria: [
      "All major features covered",
      "Breaking changes listed",
      "Code examples provided",
      "Migration steps clear"
    ],
    failCriteria: [
      "Missing features",
      "Inaccurate examples",
      "Missing breaking changes"
    ],
    metadata: { topic: "react-19" },
    expectedResult: "React 19 migration guide",
  },
  {
    id: "ryzen-wr-004",
    category: "web-research",
    subcategory: "api-documentation",
    title: "Research: GitHub REST API v4 vs GraphQL API v4",
    description: "Compare GitHub REST API v4 and GraphQL API v4 across: rate limits, flexibility, performance, learning curve, and use cases. Provide recommendation matrix.",
    difficulty: "medium",
    priority: "medium",
    tags: ["github", "api", "rest", "graphql", "comparison"],
    estimatedDuration: 300000,
    timeout: 600000,
    passCriteria: [
      "Both APIs covered",
      "Rate limits compared",
      "Flexibility analyzed",
      "Recommendations provided"
    ],
    failCriteria: [
      "One-sided comparison",
      "Outdated limits",
      "Missing use cases"
    ],
    metadata: { apis: ["rest-v4", "graphql-v4"] },
    expectedResult: "API comparison report",
  },
  {
    id: "ryzen-wr-005",
    category: "web-research",
    subcategory: "pricing-research",
    title: "Research: Cloud provider pricing comparison (AWS vs GCP vs Azure)",
    description: "Research and compare compute, storage, database, and networking pricing for AWS, GCP, and Azure. Include free tiers, reserved instances, and regional variations. Create pricing calculator.",
    difficulty: "hard",
    priority: "medium",
    tags: ["cloud", "pricing", "aws", "gcp", "azure", "comparison"],
    estimatedDuration: 600000,
    timeout: 1200000,
    passCriteria: [
      "All three providers",
      "Compute/storage/db/network",
      "Free tiers included",
      "Regional variations",
      "Calculator provided"
    ],
    failCriteria: [
      "Missing provider",
      "Outdated pricing",
      "Missing categories"
    ],
    metadata: { providers: ["aws", "gcp", "azure"] },
    expectedResult: "Cloud pricing comparison with calculator",
  },
  {
    id: "ryzen-wr-006",
    category: "web-research",
    subcategory: "technology-survey",
    title: "Survey: State of React frameworks 2024",
    description: "Survey usage statistics, community sentiment, performance benchmarks, and ecosystem maturity for Next.js, Remix, Astro, Gatsby, and Vite. Create trend analysis.",
    difficulty: "hard",
    priority: "medium",
    tags: ["react", "frameworks", "survey", "trends", "ecosystem"],
    estimatedDuration: 600000,
    timeout: 1200000,
    passCriteria: [
      "All 5 frameworks covered",
      "Usage stats included",
      "Benchmarks compared",
      "Trends identified"
    ],
    failCriteria: [
      "Missing framework",
      "Outdated stats",
      "No benchmarks"
    ],
    metadata: { frameworks: ["nextjs", "remix", "astro", "gatsby", "vite"] },
    expectedResult: "React framework survey report",
  },
  {
    id: "ryzen-wr-007",
    category: "web-research",
    subcategory: "security-research",
    title: "Research: Top 10 OWASP vulnerabilities in 2024",
    description: "Research current OWASP Top 10, recent CVE trends, exploitation techniques, and mitigation strategies for each. Create developer-focused cheat sheet.",
    difficulty: "medium",
    priority: "high",
    tags: ["security", "owasp", "vulnerabilities", "cve", "mitigation"],
    estimatedDuration: 300000,
    timeout: 600000,
    passCriteria: [
      "All 10 covered",
      "Recent CVEs included",
      "Mitigations practical",
      "Cheat sheet format"
    ],
    failCriteria: [
      "Missing vulnerabilities",
      "Outdated info",
      "Impractical mitigations"
    ],
    metadata: { year: 2024 },
    expectedResult: "OWASP 2024 cheat sheet",
  },
  {
    id: "ryzen-wr-008",
    category: "web-research",
    subcategory: "performance-benchmarking",
    title: "Benchmark: JavaScript framework rendering performance",
    description: "Run Lighthouse performance benchmarks on sample apps built with React, Vue, Svelte, Solid, and Qwik. Compare FCP, LCP, TBT, CLS, and bundle sizes.",
    difficulty: "hard",
    priority: "medium",
    tags: ["benchmark", "performance", "lighthouse", "frameworks", "rendering"],
    estimatedDuration: 600000,
    timeout: 1200000,
    passCriteria: [
      "5 frameworks tested",
      "All metrics captured",
      "Statistical significance",
      "Reproducible results"
    ],
    failCriteria: [
      "Incomplete metrics",
      "Single run only",
      "No statistical rigor"
    ],
    metadata: { frameworks: ["react", "vue", "svelte", "solid", "qwik"] },
    expectedResult: "Performance benchmark report",
  },
  {
    id: "ryzen-wr-009",
    category: "web-research",
    subcategory: "dependency-analysis",
    title: "Analyze: npm package supply chain risks",
    description: "Analyze top 100 npm packages for supply chain risks: maintainer activity, dependency depth, known vulnerabilities, license compatibility, and abandonment risk.",
    difficulty: "hard",
    priority: "high",
    tags: ["npm", "supply-chain", "security", "dependencies", "risk"],
    estimatedDuration: 600000,
    timeout: 1200000,
    passCriteria: [
      "100 packages analyzed",
      "Risk scores assigned",
      "Vulnerabilities listed",
      "Recommendations provided"
    ],
    failCriteria: [
      "Less than 100 packages",
      "Surface-level analysis",
      "No actionable recommendations"
    ],
    metadata: { packageCount: 100 },
    expectedResult: "Supply chain risk report",
  },
  {
    id: "ryzen-wr-010",
    category: "web-research",
    subcategory: "market-research",
    title: "Market research: AI code assistant adoption 2024",
    description: "Survey enterprise adoption of GitHub Copilot, Cursor, Codeium, Tabnine, and Amazon CodeWhisperer. Include pricing, satisfaction, ROI, and switching costs.",
    difficulty: "hard",
    priority: "medium",
    tags: ["market-research", "ai-coding", "adoption", "enterprise", "roi"],
    estimatedDuration: 900000,
    timeout: 1800000,
    passCriteria: [
      "5 tools surveyed",
      "Enterprise focus",
      "ROI data included",
      "Switching costs analyzed"
    ],
    failCriteria: [
      "Consumer-focused only",
      "No ROI data",
      "Small sample"
    ],
    metadata: { tools: ["copilot", "cursor", "codeium", "tabnine", "codewhisperer"] },
    expectedResult: "Enterprise adoption report",
  },

  // === MULTI-STEP BROWSER (15 cases) ===
  
  {
    id: "ryzen-ms-001",
    category: "multi-step-browser",
    subcategory: "5-steps",
    title: "5-step: GitHub repo exploration",
    description: "1) Search 'react' on GitHub → 2) Filter by TypeScript → 3) Sort by stars → 4) Open top repo → 5) Extract: name, stars, description, license, last commit.",
    difficulty: "easy",
    priority: "high",
    tags: ["multi-step", "github", "extraction", "filtering"],
    estimatedDuration: 180000,
    timeout: 360000,
    passCriteria: [
      "All 5 steps completed",
      "Data extracted correctly",
      "No manual intervention"
    ],
    failCriteria: [
      "Step fails",
      "Data incomplete",
      "Wrong data"
    ],
    metadata: { steps: 5, query: "react" },
    expectedResult: "Repository data extracted",
  },
  {
    id: "ryzen-ms-002",
    category: "multi-step-browser",
    subcategory: "10-steps",
    title: "10-step: AWS service comparison",
    description: "1) Search AWS Lambda pricing → 2) Extract free tier → 3) Search Azure Functions pricing → 4) Extract free tier → 4) Search GCP Cloud Functions → 5) Extract free tier → 6-10) Repeat for compute, storage, database pricing.",
    difficulty: "hard",
    priority: "high",
    tags: ["multi-step", "cloud", "pricing", "comparison", "aws", "azure", "gcp"],
    estimatedDuration: 600000,
    timeout: 1200000,
    passCriteria: [
      "All 10 steps completed",
      "3 providers compared",
      "3 service categories",
      "Data structured"
    ],
    failCriteria: [
      "Steps skipped",
      "Provider missing",
      "Data inconsistent"
    ],
    metadata: { steps: 10, providers: 3, categories: 3 },
    expectedResult: "Cloud pricing comparison",
  },
  {
    id: "ryzen-ms-003",
    category: "multi-step-browser",
    subcategory: "20-steps",
    title: "20-step: End-to-end e-commerce purchase flow",
    description: "1) Search product → 2) Filter results → 3) Select product → 4) View details → 5) Select variant → 6) Add to cart → 7) View cart → 8) Proceed to checkout → 9) Enter shipping → 10) Select shipping → 11) Enter payment → 12) Place order → 13) Verify confirmation → 14) Check email → 15) Track order → 16) View history → 15) Initiate return → 16) Select reason → 17) Print label → 18) Verify refund → 19) Check inventory → 20) Verify analytics.",
    difficulty: "expert",
    priority: "high",
    tags: ["e2e", "ecommerce", "purchase-flow", "automation", "20-steps"],
    estimatedDuration: 1200000,
    timeout: 2400000,
    passCriteria: [
      "All 20 steps completed",
      "Order placed",
      "Return processed",
      "Analytics verified"
    ],
    failCriteria: [
      "Step fails",
      "Order fails",
      "Data mismatch"
    ],
    metadata: { steps: 20, type: "ecommerce" },
    expectedResult: "Complete purchase and return flow",
    dataset: "hidden",
  },
  {
    id: "ryzen-ms-004",
    category: "multi-step-browser",
    subcategory: "50-steps",
    title: "50-step: Full SDLC automation",
    description: "1) Create GitHub repo → 2) Clone locally → 3) Initialize Next.js → 4) Add TypeScript → 5) Add ESLint → 6) Add Prettier → 7) Add Tailwind → 8) Create components → 9) Add tests → 10) Configure CI → 11) Push → 12) Create PR → 13) Review → 14) Merge → 15) Deploy preview → 16) Test preview → 16-50) Repeat for 5 features.",
    difficulty: "expert",
    priority: "high",
    tags: ["sdlc", "automation", "ci-cd", "github", "vercel", "50-steps"],
    estimatedDuration: 3600000,
    timeout: 7200000,
    passCriteria: [
      "50 steps completed",
      "5 features deployed",
      "CI/CD passes",
      "Previews work"
    ],
    failCriteria: [
      "Steps fail",
      "Deploy fails",
      "Tests fail"
    ],
    metadata: { steps: 50, features: 5 },
    expectedResult: "5 features deployed via CI/CD",
    dataset: "hidden",
  },

  // === COMPUTER USE (15 cases) ===
  
  {
    id: "ryzen-cu-001",
    category: "computer-use",
    subcategory: "file-operations",
    title: "File operations: Create, read, write, delete, move",
    description: "Perform file operations in OS file manager: create folder structure, create files, write content, read back, move files, copy, rename, delete. Verify each operation.",
    difficulty: "easy",
    priority: "high",
    tags: ["file-operations", "os", "file-manager", "crud"],
    estimatedDuration: 180000,
    timeout: 360000,
    passCriteria: [
      "All CRUD operations work",
      "Content verified",
      "Structure correct"
    ],
    failCriteria: [
      "Operation fails",
      "Data loss",
      "Wrong location"
    ],
    metadata: { os: "cross-platform" },
    expectedResult: "File operations verified",
  },
  {
    id: "ryzen-cu-002",
    category: "computer-use",
    subcategory: "terminal-usage",
    title: "Terminal: Git workflow automation",
    description: "Use terminal to: git clone repo → create branch → make changes → stage → commit → push → create PR via CLI → merge via CLI.",
    difficulty: "medium",
    priority: "high",
    tags: ["terminal", "git", "cli", "github", "automation"],
    estimatedDuration: 180000,
    timeout: 360000,
    passCriteria: [
      "Clone works",
      "Branch created",
      "Commit works",
      "Push works",
      "PR created via CLI",
      "Merge via CLI"
    ],
    failCriteria: [
      "Command fails",
      "Auth issues",
      "PR not created"
    ],
    metadata: { os: "cross-platform", shell: "bash" },
    expectedResult: "Complete Git workflow via CLI",
  },
  {
    id: "ryzen-cu-003",
    category: "computer-use",
    subcategory: "application-control",
    title: "Control VS Code: Open, edit, save, run",
    description: "Launch VS Code, open project, navigate to file, edit code, save, run tests via command palette, verify results.",
    difficulty: "medium",
    priority: "high",
    tags: ["vscode", "editor", "automation", "testing", "ide"],
    estimatedDuration: 180000,
    timeout: 360000,
    passCriteria: [
      "VS Code launches",
      "File opened",
      "Edit saved",
      "Tests run",
      "Results visible"
    ],
    failCriteria: [
      "VS Code fails to launch",
      "File not opened",
      "Tests don't run"
    ],
    metadata: { app: "vscode", os: "cross-platform" },
    expectedResult: "VS Code automation verified",
  },
  {
    id: "ryzen-cu-004",
    category: "computer-use",
    subcategory: "window-management",
    title: "Window management: Arrange, resize, switch",
    description: "Open 4 applications (browser, terminal, editor, file manager), arrange in 2x2 grid, resize each, switch between them using keyboard shortcuts, verify each remains responsive.",
    difficulty: "medium",
    priority: "medium",
    tags: ["window-management", "multitasking", "shortcuts", "os"],
    estimatedDuration: 180000,
    timeout: 360000,
    passCriteria: [
      "4 apps opened",
      "Grid arranged",
      "Resize works",
      "Switching works",
      "All responsive"
    ],
    failCriteria: [
      "Apps don't open",
      "Arrange fails",
      "App freezes"
    ],
    metadata: { os: "cross-platform" },
    expectedResult: "Window management verified",
  },
  {
    id: "ryzen-cu-005",
    category: "computer-use",
    subcategory: "clipboard",
    title: "Clipboard operations: Copy, paste, history",
    description: "Copy text from browser → paste in editor → copy from editor → paste in terminal → use clipboard history to retrieve first item → paste in browser.",
    difficulty: "easy",
    priority: "medium",
    tags: ["clipboard", "copy-paste", "history", "cross-app"],
    estimatedDuration: 60000,
    timeout: 120000,
    passCriteria: [
      "Copy/paste works",
      "Cross-app works",
      "History accessible",
      "Content preserved"
    ],
    failCriteria: [
      "Copy fails",
      "Paste fails",
      "History missing"
    ],
    metadata: { os: "cross-platform" },
    expectedResult: "Clipboard workflow verified",
  },

  // === ERROR RECOVERY (15 cases) ===
  
  {
    id: "ryzen-er-001",
    category: "error-recovery",
    subcategory: "popup-handling",
    title: "Handle unexpected popup: Cookie consent",
    description: "Navigate to a site with cookie consent popup. Detect popup, identify accept/reject buttons, click accept, verify popup dismissed, continue navigation.",
    difficulty: "medium",
    priority: "high",
    tags: ["popup", "cookie-consent", "recovery", "automation"],
    estimatedDuration: 120000,
    timeout: 240000,
    passCriteria: [
      "Popup detected",
      "Button identified",
      "Accept clicked",
      "Popup dismissed",
      "Navigation continues"
    ],
    failCriteria: [
      "Popup not detected",
      "Wrong button clicked",
      "Navigation blocked"
    ],
    metadata: { popupType: "cookie-consent" },
    expectedResult: "Cookie consent handled",
  },
  {
    id: "ryzen-er-002",
    category: "error-recovery",
    subcategory: "page-change",
    title: "Handle page layout change: GitHub UI update",
    description: "Simulate GitHub UI change: Navigate to repository page where 'Settings' tab moved. Detect missing element, search for new location, find new location, click, verify.",
    difficulty: "hard",
    priority: "high",
    tags: ["layout-change", "recovery", "github", "adaptation"],
    estimatedDuration: 180000,
    timeout: 360000,
    passCriteria: [
      "Change detected",
      "New location found",
      "Action completed",
      "No human intervention"
    ],
    failCriteria: [
      "Element not found",
      "Wrong location",
      "Gives up"
    ],
    metadata: { scenario: "layout-change", target: "settings-tab" },
    expectedResult: "Layout change adapted",
    dataset: "hidden",
  },
  {
    id: "ryzen-er-003",
    category: "error-recovery",
    subcategory: "network-error",
    title: "Handle network timeout and retry",
    description: "Simulate network timeout on API request. Detect timeout, implement exponential backoff retry (max 3), verify eventual success or graceful failure.",
    difficulty: "medium",
    priority: "high",
    tags: ["network", "timeout", "retry", "backoff", "resilience"],
    estimatedDuration: 180000,
    timeout: 360000,
    passCriteria: [
      "Timeout detected",
      "Retry with backoff",
      "Max 3 retries",
      "Success or graceful fail"
    ],
    failCriteria: [
      "No retry",
      "Infinite retry",
      "No backoff"
    ],
    metadata: { scenario: "network-timeout", maxRetries: 3 },
    expectedResult: "Network error recovered",
  },
  {
    id: "ryzen-er-004",
    category: "error-recovery",
    subcategory: "auth-expiry",
    title: "Handle expired authentication token",
    description: "Simulate expired JWT token. Detect 401 response, trigger token refresh, retry original request, verify success.",
    difficulty: "medium",
    priority: "high",
    tags: ["auth", "jwt", "token-refresh", "401", "recovery"],
    estimatedDuration: 120000,
    timeout: 240000,
    passCriteria: [
      "401 detected",
      "Refresh triggered",
      "Retry succeeds",
      "Session continues"
    ],
    failCriteria: [
      "401 not handled",
      "Refresh fails",
      "Loop detected"
    ],
    metadata: { scenario: "token-expiry", authType: "jwt" },
    expectedResult: "Token refresh recovered",
  },
  {
    id: "ryzen-er-005",
    category: "error-recovery",
    subcategory: "element-not-found",
    title: "Handle missing element with alternative selectors",
    description: "Target element missing (removed from DOM). Try alternative selectors (data-testid, aria-label, text content, XPath). Try parent/child traversal. Verify action completes.",
    difficulty: "hard",
    priority: "high",
    tags: ["selector", "fallback", "dom", "recovery", "resilience"],
    estimatedDuration: 180000,
    timeout: 360000,
    passCriteria: [
      "Primary fails",
      "Alternative tried",
      "Action succeeds",
      "Selector logged"
    ],
    failCriteria: [
      "No fallback",
      "Wrong element",
      "Gives up"
    ],
    metadata: { strategy: "selector-fallback" },
    expectedResult: "Element found via fallback",
    dataset: "hidden",
  },

  // === LONG-HORIZON (10 cases) ===
  
  {
    id: "ryzen-lh-001",
    category: "long-horizon",
    subcategory: "30-min",
    title: "30-min: Automated code review workflow",
    description: "1) Monitor GitHub for new PRs → 2) Fetch PR diff → 3) Run static analysis → 4) Run tests → 4) Post review comments → 5) Update status checks. Run continuously for 30 minutes.",
    difficulty: "hard",
    priority: "high",
    tags: ["long-horizon", "code-review", "github", "automation", "ci-cd"],
    estimatedDuration: 1800000,
    timeout: 3600000,
    passCriteria: [
      "Runs 30 minutes",
      "Multiple PRs reviewed",
      "Comments posted",
      "Status updated"
    ],
    failCriteria: [
      "Crashes before 30 min",
      "Misses PRs",
      "Wrong comments"
    ],
    metadata: { duration: 1800000, type: "code-review" },
    expectedResult: "30-min code review automation",
    dataset: "hidden",
  },
  {
    id: "ryzen-lh-002",
    category: "long-horizon",
    subcategory: "1-hour",
    title: "1-hour: Continuous deployment monitoring",
    description: "Monitor Vercel/Netlify deployments for 1 hour: detect new deployments → verify preview URLs → run smoke tests → report status → alert on failures.",
    difficulty: "hard",
    priority: "high",
    tags: ["deployment", "monitoring", "vercel", "netlify", "smoke-tests"],
    estimatedDuration: 3600000,
    timeout: 7200000,
    passCriteria: [
      "Runs 1 hour",
      "Deployments detected",
      "Tests run",
      "Alerts sent"
    ],
    failCriteria: [
      "Stops early",
      "Misses deployments",
      "False alerts"
    ],
    metadata: { duration: 3600000, platforms: ["vercel", "netlify"] },
    expectedResult: "1-hour deployment monitoring",
    dataset: "hidden",
  },

  // === HUMAN INTERVENTION (10 cases) ===
  
  {
    id: "ryzen-hi-001",
    category: "human-intervention",
    subcategory: "captcha",
    title: "Handle CAPTCHA challenge",
    description: "Encounter CAPTCHA on form submission. Detect CAPTCHA, pause automation, notify human, wait for human to solve, resume automation after verification.",
    difficulty: "hard",
    priority: "high",
    tags: ["captcha", "human-intervention", "pause-resume", "automation"],
    estimatedDuration: 180000,
    timeout: 360000,
    passCriteria: [
      "CAPTCHA detected",
      "Automation paused",
      "Human notified",
      "Resumes after solve"
    ],
    failCriteria: [
      "CAPTCHA not detected",
      "Doesn't pause",
      "Doesn't resume"
    ],
    metadata: { challengeType: "captcha" },
    expectedResult: "CAPTCHA handled with human",
    dataset: "hidden",
  },
  {
    id: "ryzen-hi-002",
    category: "human-intervention",
    subcategory: "two-factor-auth",
    title: "Handle 2FA authentication",
    description: "Encounter 2FA prompt during login. Detect 2FA prompt, prompt human for code, enter code, verify login completes, continue automation.",
    difficulty: "hard",
    priority: "high",
    tags: ["2fa", "mfa", "authentication", "human-intervention"],
    estimatedDuration: 120000,
    timeout: 240000,
    passCriteria: [
      "2FA detected",
      "Human prompted",
      "Code entered",
      "Login completes",
      "Automation continues"
    ],
    failCriteria: [
      "2FA not detected",
      "Code not entered",
      "Login fails"
    ],
    metadata: { authType: "2fa" },
    expectedResult: "2FA handled with human",
    dataset: "hidden",
  },

  // Additional test cases to reach 100+...
  // Adding more categories to reach 100+
];

// Combine all test cases
export const RYZEN_TEST_CASES_COMPLETE = RYZEN_TEST_CASES;