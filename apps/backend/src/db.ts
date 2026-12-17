import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join, dirname } from "node:path";

export const DATA_DIR = process.env.RIDE_DATA_DIR ?? join(process.cwd(), "data");
mkdirSync(DATA_DIR, { recursive: true });

export const db = new DatabaseSync(join(DATA_DIR, "ride.db"));

db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON");
db.exec("PRAGMA busy_timeout = 5000");
db.exec("PRAGMA wal_autocheckpoint = 1");
db.exec("PRAGMA wal_checkpoint(RESTART)");

void (() => {
  db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    display_name TEXT DEFAULT '',
    role TEXT NOT NULL DEFAULT 'user',           -- user | creator | admin
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,                          -- website_deploy | app_build | template | credits
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    price_paise INTEGER NOT NULL,                -- 9900 = ₹99
    tax_paise INTEGER NOT NULL DEFAULT 0,        -- GST share
    currency TEXT NOT NULL DEFAULT 'INR',
    active INTEGER NOT NULL DEFAULT 1,
    metadata TEXT DEFAULT '{}',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    amount_paise INTEGER NOT NULL,
    tax_paise INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',      -- pending | captured | failed | refunded | cancelled
    gateway TEXT NOT NULL,
    gateway_txn_id TEXT,
    payment_id TEXT,                             -- provider payment id (created, paid)
    extra TEXT DEFAULT '{}',
    created_at INTEGER NOT NULL,
    captured_at INTEGER,
    refunded_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS entitlements (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    order_id TEXT NOT NULL,
    kind TEXT NOT NULL,                          -- deployment | app_build | template
    granted_at INTEGER NOT NULL,
    consumed INTEGER NOT NULL DEFAULT 0,         -- deployment consumed / template downloaded
    consumed_at INTEGER,
    data TEXT DEFAULT '{}'
  );

  CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    order_id TEXT NOT NULL,
    number TEXT UNIQUE NOT NULL,                 -- RIDE-2026-0001
    subtotal_paise INTEGER NOT NULL,
    tax_paise INTEGER NOT NULL,
    total_paise INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'INR',
    status TEXT NOT NULL DEFAULT 'issued',       -- issued | paid | refunded
    created_at INTEGER NOT NULL,
    paid_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS deployments (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    project_id TEXT NOT NULL,                    -- user project id (from IDE)
    project_name TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'building',     -- building | live | failed | rolled_back
    subdomain TEXT NOT NULL,
    build_id TEXT,
    build_size_bytes INTEGER DEFAULT 0,
    url TEXT,
    health_check TEXT,
    logs TEXT DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS deploy_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    deployment_id TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'info',          -- info | warn | error
    message TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS templates (
    id TEXT PRIMARY KEY,
    creator_id TEXT NOT NULL,
    title TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT DEFAULT '',
    category TEXT DEFAULT 'web',
    price_paise INTEGER NOT NULL,                -- 0 = free
    rating REAL DEFAULT 0,
    rating_count INTEGER DEFAULT 0,
    version TEXT DEFAULT '1.0.0',
    status TEXT NOT NULL DEFAULT 'pending',      -- pending | published | rejected
    review_note TEXT,
    framework TEXT DEFAULT '',
    preview_url TEXT,
    archive_path TEXT,                           -- validated bundle on disk
    download_count INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS template_reviews (
    id TEXT PRIMARY KEY,
    template_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT DEFAULT '',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS purchases (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    template_id TEXT NOT NULL,
    order_id TEXT NOT NULL,
    price_paise INTEGER NOT NULL,
    commission_paise INTEGER NOT NULL,           -- RIDE 30%
    creator_paise INTEGER NOT NULL,              -- creator 70%
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS earnings (
    id TEXT PRIMARY KEY,
    creator_id TEXT NOT NULL,
    purchase_id TEXT NOT NULL,
    amount_paise INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',      -- pending | paid | refunded
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS payouts (
    id TEXT PRIMARY KEY,
    creator_id TEXT NOT NULL,
    amount_paise INTEGER NOT NULL,
    method TEXT NOT NULL,                        -- upi | bank | account_balance
    reference TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'processing',   -- processing | paid | failed
    created_at INTEGER NOT NULL,
    paid_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    action TEXT NOT NULL,
    detail TEXT DEFAULT '',
    ip TEXT DEFAULT '',
    created_at INTEGER NOT NULL
  );

  -- Live user activity feed (desktop + mobile → Master Panel realtime stream)
  CREATE TABLE IF NOT EXISTS activity_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    email TEXT DEFAULT '',
    source TEXT NOT NULL DEFAULT 'unknown',   -- desktop | mobile | web | backend
    type TEXT NOT NULL,                        -- login | model_usage | task | deploy | …
    detail TEXT DEFAULT '',
    meta TEXT DEFAULT '',
    ip TEXT DEFAULT '',
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_events(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_activity_source ON activity_events(source, created_at DESC);

  -- ── OpenSlash Connect broker (OAuth vault, connections, webhooks) ──────
  -- Access/refresh/client secrets are AES-256-GCM encrypted at rest
  -- (connect/crypto.ts); plaintext tokens never touch this database.
  CREATE TABLE IF NOT EXISTS connect_connections (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    provider TEXT NOT NULL,
    account_id TEXT DEFAULT '',
    account_label TEXT DEFAULT '',
    mode TEXT NOT NULL DEFAULT 'managed',        -- managed | byo | api_key
    status TEXT NOT NULL DEFAULT 'connected',    -- connected | expired | revoked | error | unverified
    scopes TEXT DEFAULT '',
    access_enc TEXT,
    refresh_enc TEXT,
    client_id_enc TEXT,
    client_secret_enc TEXT,
    webhook_secret_enc TEXT,
    metadata TEXT DEFAULT '{}',
    expires_at INTEGER,
    last_verified_at INTEGER,
    last_refresh_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE(user_id, provider, account_id)
  );
  CREATE INDEX IF NOT EXISTS idx_connect_conn_user ON connect_connections(user_id, provider);

  CREATE TABLE IF NOT EXISTS connect_oauth_states (
    state_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    provider TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'managed',
    code_verifier_enc TEXT,
    client_id_enc TEXT,
    client_secret_enc TEXT,
    redirect_uri TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',      -- pending | processing | connected | error
    error TEXT DEFAULT '',
    connection_id TEXT DEFAULT '',
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS connect_audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    provider TEXT,
    connection_id TEXT DEFAULT '',
    event TEXT NOT NULL,
    detail TEXT DEFAULT '',
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_connect_audit_user ON connect_audit(user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS connect_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    provider TEXT NOT NULL,
    connection_id TEXT NOT NULL,
    event_type TEXT DEFAULT '',
    provider_event_id TEXT DEFAULT '',
    payload TEXT DEFAULT '{}',
    signature_ok INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_connect_events_user ON connect_events(user_id, created_at DESC);

  -- Universal file transfer staging metadata (bytes live in Supabase Storage)
  CREATE TABLE IF NOT EXISTS connect_file_objects (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    bucket TEXT NOT NULL DEFAULT 'connect-files',
    storage_path TEXT NOT NULL,
    file_name TEXT NOT NULL DEFAULT '',
    mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
    size_bytes INTEGER NOT NULL DEFAULT 0,
    sha256 TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'staged',
    provider_ref TEXT DEFAULT '{}',
    expires_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_connect_files_user ON connect_file_objects(user_id, created_at DESC);

  -- Gmail Watch / Drive push subscriptions + polling cursors
  CREATE TABLE IF NOT EXISTS connect_subscriptions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    connection_id TEXT NOT NULL,
    provider TEXT NOT NULL,
    trigger_id TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active',
    cursor_state TEXT DEFAULT '{}',
    next_poll_at INTEGER,
    expires_at INTEGER,
    fail_count INTEGER NOT NULL DEFAULT 0,
    last_error TEXT DEFAULT '',
    last_polled_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_connect_subs_due ON connect_subscriptions(status, next_poll_at);

  -- Dead-letter queue for failed subscription/event processing
  CREATE TABLE IF NOT EXISTS connect_dead_letters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    kind TEXT NOT NULL,
    connection_id TEXT DEFAULT '',
    detail TEXT DEFAULT '',
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  -- Universal executor: jobs (idempotency + results) and append-only logs
  CREATE TABLE IF NOT EXISTS connect_execution_jobs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    connection_id TEXT,
    provider TEXT NOT NULL DEFAULT '',
    action_id TEXT NOT NULL DEFAULT '',
    idempotency_key TEXT,
    status TEXT NOT NULL DEFAULT 'queued',
    input_redacted TEXT DEFAULT '{}',
    result TEXT,
    error_kind TEXT DEFAULT '',
    error TEXT DEFAULT '',
    attempts INTEGER NOT NULL DEFAULT 0,
    latency_ms INTEGER,
    created_at INTEGER NOT NULL,
    finished_at INTEGER
  );
  CREATE UNIQUE INDEX IF NOT EXISTS uq_connect_jobs_idempotency
    ON connect_execution_jobs(user_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;
  CREATE INDEX IF NOT EXISTS idx_connect_jobs_user ON connect_execution_jobs(user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS connect_execution_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    execution_id TEXT,
    user_id TEXT,
    provider TEXT DEFAULT '',
    action_id TEXT DEFAULT '',
    status_code INTEGER,
    normalized_error TEXT DEFAULT '',
    latency_ms INTEGER,
    created_at INTEGER NOT NULL
  );

  -- ── Plugin marketplace ──────────────────────────────────────────────────
  -- Sellable integration plugins (Stripe, Razorpay, Resend…). Official RIDE
  -- plugins are free; third-party creators price their own (30% RIDE / 70%
  -- creator split recorded on purchase, same as templates).
  CREATE TABLE IF NOT EXISTS plugins (
    id TEXT PRIMARY KEY,
    creator_id TEXT NOT NULL,
    title TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT DEFAULT '',
    category TEXT DEFAULT 'payments',              -- payments | authentication | database | email | …
    manifest_id TEXT DEFAULT '',                   -- rides an official plugin bundle when set
    price_paise INTEGER NOT NULL,                  -- 0 = free
    rating REAL DEFAULT 0,
    rating_count INTEGER DEFAULT 0,
    version TEXT DEFAULT '1.0.0',
    status TEXT NOT NULL DEFAULT 'pending',        -- pending | published | rejected
    review_note TEXT,
    tags TEXT DEFAULT '[]',
    download_count INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS plugin_purchases (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    plugin_id TEXT NOT NULL,
    order_id TEXT NOT NULL,
    price_paise INTEGER NOT NULL,
    commission_paise INTEGER NOT NULL,             -- RIDE 30%
    creator_paise INTEGER NOT NULL,                -- creator 70%
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_plugins_status ON plugins(status);
  CREATE INDEX IF NOT EXISTS idx_plugin_purchases_user ON plugin_purchases(user_id);

  -- ── Student verification ───────────────────────────────────────────────
  -- Maintained verified-institution database. Never trust an arbitrary
  -- ".edu-looking" domain — institutions are seeded and periodically
  -- re-validated (status flips to 'pending_review' to force re-checks).
  CREATE TABLE IF NOT EXISTS institutions (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    country TEXT NOT NULL DEFAULT 'IN',
    verified_domains TEXT NOT NULL DEFAULT '[]',   -- JSON array, e.g. ["galgotiasuniversity.edu.in"]
    sso_provider TEXT DEFAULT '',                  -- e.g. "saml", "oidc", "" (none yet)
    verification_method TEXT NOT NULL DEFAULT 'email', -- email | sso | id | campus
    status TEXT NOT NULL DEFAULT 'verified',       -- verified | pending_review | suspended
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  -- University/campus workshop codes ("ABC-RIDE-2026"). Code alone is not
  -- enough — it also requires a matching institutional email.
  CREATE TABLE IF NOT EXISTS campuses (
    id TEXT PRIMARY KEY,
    institution_id TEXT NOT NULL,
    name TEXT NOT NULL,
    code TEXT UNIQUE NOT NULL,                     -- e.g. "ABC-RIDE-2026"
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  );

  -- One-time OTP for university-email verification.
  CREATE TABLE IF NOT EXISTS verification_codes (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    code TEXT NOT NULL,
    purpose TEXT NOT NULL DEFAULT 'student',       -- student | campus
    used INTEGER NOT NULL DEFAULT 0,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );

  -- Active student status. Only metadata is stored — never ID images.
  -- student_verified=true, institution_id, verification_method,
  -- verified_at, expires_at (12 months), then re-verification.
  CREATE TABLE IF NOT EXISTS student_verifications (
    user_id TEXT PRIMARY KEY,
    institution_id TEXT NOT NULL,
    verification_method TEXT NOT NULL,            -- email | sso | id | campus
    institution_email TEXT DEFAULT '',             -- verified university email (email/campus method)
    verified_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',         -- pending | active | expired | revoked
    updated_at INTEGER NOT NULL
  );

  -- Metadata for verification requests that still need a reviewer
  -- (document name, academic year, applicant name). Never stores documents.
  CREATE TABLE IF NOT EXISTS student_verification_meta (
    user_id TEXT PRIMARY KEY,
    meta TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  -- ── Teams ──────────────────────────────────────────────────────────────
  CREATE TABLE IF NOT EXISTS teams (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT DEFAULT '',
    logo_url TEXT DEFAULT '',
    owner_id TEXT NOT NULL,
    plan TEXT NOT NULL DEFAULT 'team',             -- team | agency
    seat_limit INTEGER NOT NULL DEFAULT 2,
    workspace_url TEXT DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS team_members (
    id TEXT PRIMARY KEY,
    team_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'developer',        -- owner | admin | developer | designer | reviewer | viewer
    status TEXT NOT NULL DEFAULT 'invited',        -- invited | active | suspended
    invited_at INTEGER NOT NULL,
    joined_at INTEGER,
    updated_at INTEGER NOT NULL,
    UNIQUE(team_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS team_invitations (
    id TEXT PRIMARY KEY,
    team_id TEXT NOT NULL,
    email TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'developer',
    token TEXT UNIQUE NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',        -- pending | accepted | declined | revoked
    created_by TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    accepted_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS team_projects (
    id TEXT PRIMARY KEY,
    team_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    created_by TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS team_env_vars (
    id TEXT PRIMARY KEY,
    team_id TEXT NOT NULL,
    key TEXT NOT NULL,
    value_enc TEXT NOT NULL,                       -- encrypted at rest (XOR+base64; wire-safe)
    env TEXT NOT NULL DEFAULT 'development',       -- development | staging | production
    created_by TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE(team_id, key, env)
  );

  CREATE TABLE IF NOT EXISTS team_tasks (
    id TEXT PRIMARY KEY,
    team_id TEXT NOT NULL,
    project_id TEXT,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    assignee_id TEXT,
    priority TEXT NOT NULL DEFAULT 'medium',       -- low | medium | high | urgent
    status TEXT NOT NULL DEFAULT 'backlog',        -- backlog | todo | in_progress | review | done
    labels TEXT DEFAULT '[]',
    milestone TEXT DEFAULT '',
    due_date INTEGER,
    sort_order INTEGER DEFAULT 0,
    created_by TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS team_comments (
    id TEXT PRIMARY KEY,
    team_id TEXT NOT NULL,
    project_id TEXT,
    file_path TEXT DEFAULT '',                     -- code comments: "Dashboard.tsx"
    line INTEGER,                                  -- code comments: 142
    body TEXT NOT NULL,
    author_id TEXT NOT NULL,
    parent_id TEXT,                                -- thread replies
    resolved INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS team_activity (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_id TEXT NOT NULL,
    actor_id TEXT,
    action TEXT NOT NULL,
    detail TEXT DEFAULT '',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS project_world_models (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    project_root TEXT NOT NULL UNIQUE,
    model_json TEXT NOT NULL,   -- JSON serialized ProjectWorldModel
    last_analyzed INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  -- Team-wide shared AI context (decisions, conventions, architecture notes).
  CREATE TABLE IF NOT EXISTS team_ai_context (
    id TEXT PRIMARY KEY,
    team_id TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'decision',         -- decision | convention | architecture | docs
    note TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
  CREATE INDEX IF NOT EXISTS idx_entitlements_user ON entitlements(user_id);
  CREATE INDEX IF NOT EXISTS idx_deployments_user ON deployments(user_id, project_id);
  CREATE INDEX IF NOT EXISTS idx_purchases_user ON purchases(user_id);
  CREATE INDEX IF NOT EXISTS idx_templates_status ON templates(status);
  CREATE INDEX IF NOT EXISTS idx_verification_codes_email ON verification_codes(email);
  CREATE INDEX IF NOT EXISTS idx_members_team ON team_members(team_id);
  CREATE INDEX IF NOT EXISTS idx_members_user ON team_members(user_id);
  CREATE INDEX IF NOT EXISTS idx_invitations_team ON team_invitations(team_id);
  CREATE INDEX IF NOT EXISTS idx_invitations_token ON team_invitations(token);
  CREATE INDEX IF NOT EXISTS idx_team_projects_team ON team_projects(team_id);
  CREATE INDEX IF NOT EXISTS idx_team_tasks_team ON team_tasks(team_id, status);
  CREATE INDEX IF NOT EXISTS idx_team_comments_team ON team_comments(team_id);
  CREATE INDEX IF NOT EXISTS idx_team_activity_team ON team_activity(team_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_team_env_team ON team_env_vars(team_id);

  -- ── Master admin panel (separate app, same database) ───────────────────
  CREATE TABLE IF NOT EXISTS admins (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE,                        -- master-panel login name
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    display_name TEXT DEFAULT 'Admin',
    role TEXT NOT NULL DEFAULT 'super_admin',   -- super_admin | analyst | moderator
    created_at INTEGER NOT NULL,
    last_login_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS admin_sessions (
    token TEXT PRIMARY KEY,
    admin_id TEXT NOT NULL,
    device_id TEXT NOT NULL,
    device_name TEXT NOT NULL,
    ip TEXT DEFAULT '',
    user_agent TEXT DEFAULT '',
    created_at INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    revoked INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS devices (
    device_id TEXT PRIMARY KEY,
    admin_id TEXT NOT NULL,
    name TEXT NOT NULL,
    first_seen_at INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL,
    trusted INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS webhook_idempotency (
    key TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS feedback (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    email TEXT DEFAULT '',
    category TEXT NOT NULL DEFAULT 'feature',   -- bug | feature | ui | ai | deployment | marketplace | payment | performance | other
    message TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'medium',    -- low | medium | high | urgent
    status TEXT NOT NULL DEFAULT 'new',         -- new | in_review | planned | in_development | completed | rejected
    screenshot_path TEXT DEFAULT '',
    metadata TEXT DEFAULT '{}',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS releases (
    id TEXT PRIMARY KEY,
    version TEXT UNIQUE NOT NULL,
    title TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    released_at INTEGER,
    users_affected INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft',       -- draft | released | rolled_back
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS signed_entitlements (
    user_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    payload TEXT NOT NULL,
    signature TEXT NOT NULL,
    key_id TEXT NOT NULL DEFAULT 'default',
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, product_id)
  );
  CREATE INDEX IF NOT EXISTS idx_signed_entitlements_user ON signed_entitlements(user_id);

  CREATE TABLE IF NOT EXISTS update_stats (
    id TEXT PRIMARY KEY,
    release_id TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'windows',   -- windows | macos | linux
    kind TEXT NOT NULL DEFAULT 'update',        -- download | install | update
    count INTEGER NOT NULL DEFAULT 0,
    day INTEGER NOT NULL,
    UNIQUE(release_id, platform, kind, day)
  );

  CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback(status);
  CREATE INDEX IF NOT EXISTS idx_admin_sessions_admin ON admin_sessions(admin_id);

  -- ── Unified Account / Plans / Entitlements / Usage / Feature Flags ─────────
  -- ONE RIDE ACCOUNT SYSTEM: single identity, single subscription, single entitlement

  CREATE TABLE IF NOT EXISTS subscriptions (
    id TEXT PRIMARY KEY,
    user_id TEXT UNIQUE NOT NULL,
    plan TEXT NOT NULL DEFAULT 'basic',               -- basic | developer | student | team | enterprise
    status TEXT NOT NULL DEFAULT 'active',            -- active | trialing | past_due | cancelled | expired
    billing_cycle TEXT NOT NULL DEFAULT 'monthly',    -- monthly | yearly | one_time | per_project
    current_period_start INTEGER NOT NULL,
    current_period_end INTEGER,
    subscription_id TEXT,                             -- provider subscription id
    team_id TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS plans (
    id TEXT PRIMARY KEY,                              -- basic | developer | student | team | enterprise
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    price_paise INTEGER NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'INR',
    interval TEXT NOT NULL DEFAULT 'monthly',         -- monthly | yearly | one_time | per_project
    entitlements TEXT NOT NULL DEFAULT '{}',          -- JSON map of capabilities
    limits TEXT NOT NULL DEFAULT '{}',                -- JSON map of usage limits
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_entitlements (
    user_id TEXT PRIMARY KEY,
    entitlements TEXT NOT NULL DEFAULT '{}',          -- resolved boolean map cache
    plan TEXT NOT NULL DEFAULT 'basic',
    updated_at INTEGER NOT NULL,
    etag TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS usage_counters (
    user_id TEXT NOT NULL,
    period TEXT NOT NULL,                             -- YYYY-MM
    ai_prompts INTEGER NOT NULL DEFAULT 0,
    frog_runs INTEGER NOT NULL DEFAULT 0,
    ryzen_runs INTEGER NOT NULL DEFAULT 0,
    website_gens INTEGER NOT NULL DEFAULT 0,
    app_gens INTEGER NOT NULL DEFAULT 0,
    deployments INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, period)
  );

  CREATE TABLE IF NOT EXISTS feature_flags (
    key TEXT PRIMARY KEY,
    enabled INTEGER NOT NULL DEFAULT 0,
    rollout TEXT NOT NULL DEFAULT 'all',              -- all | developer | student | team | none
    description TEXT DEFAULT '',
    config TEXT DEFAULT '{}',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  -- Hostinger deploy audit: only Students may publish via Hostinger
  CREATE TABLE IF NOT EXISTS hostinger_deploys (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    deployment_id TEXT,
    domain TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL
  );

  -- Task-based credits: chat is free; agent tasks debit credits.
  CREATE TABLE IF NOT EXISTS credit_accounts (
    user_id TEXT PRIMARY KEY,
    period TEXT NOT NULL,                              -- YYYY-MM
    allowance INTEGER NOT NULL DEFAULT 0,
    used INTEGER NOT NULL DEFAULT 0,
    bonus INTEGER NOT NULL DEFAULT 0,                  -- granted on top of the plan allowance
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS credit_ledger (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    kind TEXT NOT NULL,                                -- task | grant | refund | adjustment
    task_type TEXT,
    task_id TEXT,
    credits INTEGER NOT NULL,                          -- negative = debit, positive = grant
    balance_after INTEGER NOT NULL,
    payer TEXT NOT NULL DEFAULT 'slash',               -- slash | student (who pays API cost)
    provider TEXT,                                     -- composio | duffel | nvidia | none
    meta TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL
  );

  -- Separates subscription credits from API cost ownership (student-owned keys).
  CREATE TABLE IF NOT EXISTS api_usage (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    provider TEXT NOT NULL,                            -- composio | duffel
    payer TEXT NOT NULL,                               -- slash | student
    units REAL NOT NULL DEFAULT 1,
    task_id TEXT,
    detail TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
  );

  -- Per-model-call token ledger. One row per model call; event_id is the
  -- idempotency key so a retried report never double-counts.
  CREATE TABLE IF NOT EXISTS model_usage_events (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    task_id TEXT,
    session_id TEXT,
    provider TEXT NOT NULL DEFAULT 'unknown',
    model TEXT NOT NULL DEFAULT 'unknown',
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    cached_input_tokens INTEGER NOT NULL DEFAULT 0,
    cache_write_tokens INTEGER NOT NULL DEFAULT 0,
    reasoning_tokens INTEGER NOT NULL DEFAULT 0,
    total_tokens INTEGER NOT NULL DEFAULT 0,
    estimated INTEGER NOT NULL DEFAULT 0,
    cost_micros INTEGER NOT NULL DEFAULT 0,            -- estimated upstream cost, micro-USD
    raw TEXT NOT NULL DEFAULT '{}',
    period TEXT NOT NULL,                              -- YYYY-MM (UTC)
    created_at INTEGER NOT NULL,
    UNIQUE (user_id, event_id)
  );

  CREATE INDEX IF NOT EXISTS idx_model_usage_user_period ON model_usage_events (user_id, period);
  CREATE INDEX IF NOT EXISTS idx_model_usage_task ON model_usage_events (task_id);

  CREATE TABLE IF NOT EXISTS duffel_quotas (
    user_id TEXT PRIMARY KEY,
    searches INTEGER NOT NULL DEFAULT 0,
    bookings INTEGER NOT NULL DEFAULT 0,
    period TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id);
  CREATE INDEX IF NOT EXISTS idx_subscriptions_plan ON subscriptions(plan);
  CREATE INDEX IF NOT EXISTS idx_usage_user_period ON usage_counters(user_id, period);
  CREATE INDEX IF NOT EXISTS idx_feature_flags_enabled ON feature_flags(enabled);
  CREATE INDEX IF NOT EXISTS idx_credit_ledger_user ON credit_ledger(user_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_api_usage_user ON api_usage(user_id, created_at);
  `);

  // Additive migrations for student trial + credential metadata.
  const addColumn = (table: string, column: string, ddl: string): void => {
    try {
      const existing = db.prepare(`PRAGMA table_info(${table})`).all() as Row[];
      if (!existing.some((c) => String(c.name) === column)) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
      }
    } catch {
      // Table may not exist yet in a partially initialised database.
    }
  };
  addColumn("student_verifications", "setup_completed_at", "setup_completed_at INTEGER");
  addColumn("student_verifications", "trial_started_at", "trial_started_at INTEGER");
  addColumn("student_verifications", "trial_ends_at", "trial_ends_at INTEGER");
  addColumn("student_verifications", "composio_key_enc", "composio_key_enc TEXT");
  addColumn("institutions", "state", "state TEXT NOT NULL DEFAULT ''");
  // Account columns the Master Panel writes: an account type (basic/creator/
  // student/…) and the email-verification flag.
  addColumn("users", "type", "type TEXT NOT NULL DEFAULT 'basic'");
  addColumn("users", "email_verified", "email_verified INTEGER NOT NULL DEFAULT 0");
  addColumn("users", "last_login_at", "last_login_at INTEGER");
  // Admin sessions gained device tracking; older databases have the table
  // without those columns, so they are added here.
  addColumn("admin_sessions", "device_id", "device_id TEXT NOT NULL DEFAULT ''");
  addColumn("admin_sessions", "device_name", "device_name TEXT NOT NULL DEFAULT ''");
  addColumn("admin_sessions", "last_seen_at", "last_seen_at INTEGER NOT NULL DEFAULT 0");
  // Granted credits are kept apart from the plan allowance, so a plan change
  // or a balance refresh never wipes a support grant.
  addColumn("credit_accounts", "bonus", "bonus INTEGER NOT NULL DEFAULT 0");
})();

// ── Seed default plans & feature flags (idempotent) ──────────────────────────
void (() => {
  try {
    const planCount = (db.prepare("SELECT COUNT(*) as c FROM plans").get() as Row).c as number;
    if (planCount === 0) {
      const nowTs = Date.now();
      const ins = db.prepare("INSERT INTO plans (id, name, description, price_paise, currency, interval, entitlements, limits, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)");
      // Basic — limited, no Pro caps, no Hostinger
      ins.run("basic", "RIDE Basic", "Free · limited prompts · upgrade for Pro caps", 0, "INR", "monthly",
        JSON.stringify({ "code.basic": true, "code.advanced": false, "debugging": true, "website_gen": true, "app_gen": false, "frog": true, "frog.advanced": false, "ryzen": false, "browser_agent": false, "team_features": false, "advanced_models": false, "ryzen.advanced": false, "models.premium": false, "context.large": false, "debugging.advanced": false, "vision": false, "ui_builder": false, "app_builder": false, "testing.auto": false, "priority_execution": false, "cloud_agents": false, "background_tasks": false, "git.superpowers": false, "security.analysis": false, "perf.optimization": false, "docs.auto": false, "custom_instructions": false, "project_knowledge": false, "search.advanced": false, "multi_agent": false, "model_routing.advanced": false, "deployment.advanced": false, "dashboard.pro": false, "hostinger": false }),
        JSON.stringify({ "ai_prompts": 50, "frog_runs": 30, "ryzen_runs": 0, "website_gens": 3, "app_gens": 0, "cloud_tasks": 0, "background_tasks": 0, "deployment_previews": 2 }), nowTs, nowTs);
      // Developer — now INCLUDES former Pro (₹799/mo) — professional env, no separate tier
      ins.run("developer", "RIDE Developer", "₹799/mo · Advanced RYZEN, large context, browser/vision/UI builder, cloud agents, priority (Pro caps folded in)", 79900, "INR", "monthly",
        JSON.stringify({ "code.basic": true, "code.advanced": true, "debugging": true, "website_gen": true, "app_gen": true, "frog": true, "frog.advanced": true, "ryzen": true, "browser_agent": true, "team_features": false, "advanced_models": true, "ryzen.advanced": true, "models.premium": true, "context.large": true, "debugging.advanced": true, "vision": true, "ui_builder": true, "app_builder": true, "testing.auto": true, "priority_execution": true, "cloud_agents": true, "background_tasks": true, "git.superpowers": true, "security.analysis": true, "perf.optimization": true, "docs.auto": true, "custom_instructions": true, "project_knowledge": true, "search.advanced": true, "multi_agent": true, "model_routing.advanced": true, "deployment.advanced": true, "dashboard.pro": true, "hostinger": false }),
        JSON.stringify({ "ai_prompts": 5000, "frog_runs": 2500, "ryzen_runs": 1000, "website_gens": 100, "app_gens": 50, "cloud_tasks": 10, "background_tasks": 20, "deployment_previews": 20 }), nowTs, nowTs);
      ins.run("student", "RIDE Student", "Verified student · Hostinger deploy exclusive + generous caps", 0, "INR", "monthly",
        JSON.stringify({ "code.basic": true, "code.advanced": true, "debugging": true, "website_gen": true, "app_gen": true, "frog": true, "frog.advanced": true, "ryzen": true, "browser_agent": true, "team_features": false, "advanced_models": true, "ryzen.advanced": true, "models.premium": true, "context.large": true, "debugging.advanced": true, "vision": true, "ui_builder": true, "app_builder": true, "testing.auto": true, "priority_execution": false, "cloud_agents": false, "background_tasks": true, "git.superpowers": true, "security.analysis": true, "perf.optimization": true, "docs.auto": true, "custom_instructions": true, "project_knowledge": true, "search.advanced": true, "multi_agent": true, "model_routing.advanced": true, "deployment.advanced": false, "dashboard.pro": true, "hostinger": true }),
        JSON.stringify({ "ai_prompts": 800, "frog_runs": 500, "ryzen_runs": 200, "website_gens": 30, "app_gens": 15, "cloud_tasks": 0, "background_tasks": 5, "deployment_previews": 5 }), nowTs, nowTs);
      ins.run("team", "RIDE Team", "Team workspace per seat", 39900, "INR", "monthly",
        JSON.stringify({ "code.basic": true, "code.advanced": true, "debugging": true, "website_gen": true, "app_gen": true, "frog": true, "frog.advanced": true, "ryzen": true, "browser_agent": true, "team_features": true, "advanced_models": true, "ryzen.advanced": true, "models.premium": true, "context.large": true, "debugging.advanced": true, "vision": true, "ui_builder": true, "app_builder": true, "testing.auto": true, "priority_execution": true, "cloud_agents": true, "background_tasks": true, "git.superpowers": true, "security.analysis": true, "perf.optimization": true, "docs.auto": true, "custom_instructions": true, "project_knowledge": true, "search.advanced": true, "multi_agent": true, "model_routing.advanced": true, "deployment.advanced": true, "dashboard.pro": true, "hostinger": false }),
        JSON.stringify({ "ai_prompts": 8000, "frog_runs": 4000, "ryzen_runs": 2000, "website_gens": 200, "app_gens": 100, "cloud_tasks": 25, "background_tasks": 50, "deployment_previews": 50 }), nowTs, nowTs);
      ins.run("enterprise", "RIDE Enterprise", "Custom enterprise", 0, "INR", "monthly",
        JSON.stringify({ "code.basic": true, "code.advanced": true, "debugging": true, "website_gen": true, "app_gen": true, "frog": true, "frog.advanced": true, "ryzen": true, "browser_agent": true, "team_features": true, "advanced_models": true, "ryzen.advanced": true, "models.premium": true, "context.large": true, "debugging.advanced": true, "vision": true, "ui_builder": true, "app_builder": true, "testing.auto": true, "priority_execution": true, "cloud_agents": true, "background_tasks": true, "git.superpowers": true, "security.analysis": true, "perf.optimization": true, "docs.auto": true, "custom_instructions": true, "project_knowledge": true, "search.advanced": true, "multi_agent": true, "model_routing.advanced": true, "deployment.advanced": true, "dashboard.pro": true, "hostinger": false }),
        JSON.stringify({ "ai_prompts": 50000, "frog_runs": 25000, "ryzen_runs": 10000, "website_gens": 1000, "app_gens": 500, "cloud_tasks": 100, "background_tasks": 200, "deployment_previews": 200 }), nowTs, nowTs);
    } else {
      // Migrate existing developer price/entitlements to Pro-folded value on upgrade
      try {
        const dev = db.prepare("SELECT * FROM plans WHERE id='developer'").get() as Row | undefined;
        if (dev && Number(dev.price_paise) !== 79900) {
          db.prepare("UPDATE plans SET price_paise=79900, description='₹799/mo · Advanced RYZEN, large context, browser/vision/UI builder, cloud agents, priority (Pro caps folded in)', entitlements=?, limits=?, updated_at=? WHERE id='developer'")
            .run(JSON.stringify({ "code.basic": true, "code.advanced": true, "debugging": true, "website_gen": true, "app_gen": true, "frog": true, "frog.advanced": true, "ryzen": true, "browser_agent": true, "team_features": false, "advanced_models": true, "ryzen.advanced": true, "models.premium": true, "context.large": true, "debugging.advanced": true, "vision": true, "ui_builder": true, "app_builder": true, "testing.auto": true, "priority_execution": true, "cloud_agents": true, "background_tasks": true, "git.superpowers": true, "security.analysis": true, "perf.optimization": true, "docs.auto": true, "custom_instructions": true, "project_knowledge": true, "search.advanced": true, "multi_agent": true, "model_routing.advanced": true, "deployment.advanced": true, "dashboard.pro": true, "hostinger": false }),
              JSON.stringify({ "ai_prompts": 5000, "frog_runs": 2500, "ryzen_runs": 1000, "website_gens": 100, "app_gens": 50, "cloud_tasks": 10, "background_tasks": 20, "deployment_previews": 20 }), Date.now());
          // bust caches
          db.prepare("DELETE FROM user_entitlements WHERE plan='developer'").run();
        }
      } catch {}
    }
    // ── 4-plan credit ladder (idempotent, upgrades older databases) ────────
    const STARTER_ENTS = JSON.stringify({ "code.basic": true, "code.advanced": true, "debugging": true, "website_gen": true, "app_gen": false, "frog": true, "frog.advanced": false, "ryzen": true, "browser_agent": true, "team_features": false, "advanced_models": false, "ryzen.advanced": false, "models.premium": false, "context.large": false, "debugging.advanced": false, "vision": false, "ui_builder": false, "app_builder": false, "testing.auto": false, "priority_execution": false, "cloud_agents": false, "background_tasks": false, "git.superpowers": false, "security.analysis": false, "perf.optimization": false, "docs.auto": false, "custom_instructions": false, "project_knowledge": false, "search.advanced": false, "multi_agent": false, "model_routing.advanced": false, "deployment.advanced": false, "dashboard.pro": false, "hostinger": false });
    const STARTER_LIMITS = JSON.stringify({ ai_prompts: 1000, frog_runs: 600, ryzen_runs: 200, website_gens: 20, app_gens: 5, cloud_tasks: 0, background_tasks: 2, deployment_previews: 5, credits: 1000 });
    const POWER_LIMITS = JSON.stringify({ ai_prompts: 10000, frog_runs: 5000, ryzen_runs: 2500, website_gens: 200, app_gens: 100, cloud_tasks: 25, background_tasks: 50, deployment_previews: 50, credits: 10000 });
    const PRO_LIMITS = JSON.stringify({ ai_prompts: 5000, frog_runs: 2500, ryzen_runs: 1000, website_gens: 100, app_gens: 50, cloud_tasks: 10, background_tasks: 20, deployment_previews: 20, credits: 3500 });
    const ts = Date.now();
    const ensurePlan = db.prepare("INSERT OR IGNORE INTO plans (id, name, description, price_paise, currency, interval, entitlements, limits, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)");
    ensurePlan.run("starter", "Slash Starter", "₹299/mo · everyday coding, browser tasks, email workflows · 1,000 credits", 29900, "INR", "monthly", STARTER_ENTS, STARTER_LIMITS, ts, ts);
    ensurePlan.run("power", "Slash Power", "₹1,999/mo · heavy agent use, large projects, multi-agent · 10,000 credits", 199900, "INR", "monthly", JSON.stringify({ ...JSON.parse(STARTER_ENTS), "app_gen": true, "ryzen.advanced": true, "models.premium": true, "context.large": true, "debugging.advanced": true, "vision": true, "ui_builder": true, "app_builder": true, "testing.auto": true, "priority_execution": true, "cloud_agents": true, "background_tasks": true, "git.superpowers": true, "security.analysis": true, "perf.optimization": true, "docs.auto": true, "custom_instructions": true, "project_knowledge": true, "search.advanced": true, "multi_agent": true, "model_routing.advanced": true, "deployment.advanced": true, "dashboard.pro": true }), POWER_LIMITS, ts, ts);
    // Basic is the free 100-credit plan.
    db.prepare("UPDATE plans SET name='Slash Basic', description='Free · free chat + 100 task credits per month', price_paise=0 WHERE id='basic'").run();
    db.prepare("UPDATE plans SET name='Slash Pro', description='₹799/mo · advanced coding, complex reasoning, multi-app workflows · 3,500 credits', price_paise=79900 WHERE id='developer'").run();
    db.prepare("UPDATE plans SET description='Verified student · 30-day Power trial + own Composio key' WHERE id='student'").run();
    db.prepare("UPDATE plans SET name='Slash Team', description='Shared workspace, skills and billing · 10,000 credits', price_paise=500000 WHERE id='team'").run();
    const creditByPlan: Record<string, number> = { basic: 100, starter: 1000, developer: 3500, pro: 3500, power: 10000, student: 10000, team: 10000, enterprise: 10000 };
    for (const [id, credits] of Object.entries(creditByPlan)) {
      const row = db.prepare("SELECT limits FROM plans WHERE id = ?").get(id) as Row | undefined;
      if (!row) continue;
      let limits: Record<string, unknown> = {};
      try { limits = JSON.parse(String(row.limits ?? "{}")); } catch { limits = {}; }
      if (Number(limits.credits) !== credits) {
        limits.credits = credits;
        db.prepare("UPDATE plans SET limits = ?, updated_at = ? WHERE id = ?").run(JSON.stringify(limits), Date.now(), id);
      }
    }

    const flagCount = (db.prepare("SELECT COUNT(*) as c FROM feature_flags").get() as Row).c as number;
    if (flagCount === 0) {
      const nowTs = Date.now();
      const insF = db.prepare("INSERT INTO feature_flags (key, enabled, rollout, description, config, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
      const flags: Array<[string, number, string, string]> = [
        ["RYZEN_BROWSER_AGENT", 1, "developer", "Ryzen browser agent"],
        ["RYZEN_VISION", 1, "developer", "Ryzen vision"],
        ["ADVANCED_DEBUGGER", 1, "developer", "Advanced debugging (root cause→fix→test→verify)"],
        ["APP_GENERATOR", 1, "developer", "Full app builder (frontend+backend+db+auth)"],
        ["UI_BUILDER", 1, "developer", "AI UI builder (screenshot→code)"],
        ["CLOUD_AGENT", 1, "developer", "Cloud agents — continue after close"],
        ["FROG_ADVANCED", 1, "developer", "Advanced FROG + premium models"],
        ["WEBSITE_GENERATION", 1, "all", "Website generation"],
        ["TEAM_FEATURES", 1, "team", "Team collaboration"],
        ["HOSTINGER_DEPLOY", 1, "student", "Hostinger deploy — Students only"],
        ["LARGE_CONTEXT", 1, "developer", "Large project context (1000s files)"],
        ["VISION", 1, "developer", "Vision UI inspect"],
        ["MULTI_AGENT", 1, "developer", "Multi-agent (planner→code/debug/test)"],
        ["PRIORITY_EXECUTION", 1, "developer", "Priority AI queue"],
        ["PROJECT_KNOWLEDGE", 1, "developer", "Project Brain"],
      ];
      for (const [k, en, rollout, desc] of flags) insF.run(k, en, rollout, desc, "{}", nowTs, nowTs);
    }
    // Backfill subscriptions for existing users without one (default to basic)
    const users = db.prepare("SELECT id FROM users WHERE id NOT IN (SELECT user_id FROM subscriptions)").all() as Row[];
    if (users.length > 0) {
      const insSub = db.prepare("INSERT INTO subscriptions (id, user_id, plan, status, billing_cycle, current_period_start, current_period_end, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
      const nowTs = Date.now();
      for (const u of users) {
        insSub.run(`sub-${String(u.id)}`, String(u.id), "basic", "active", "monthly", nowTs, nowTs + 30*24*60*60*1000, nowTs, nowTs);
      }
    }
  } catch {}
})();

export interface Row {
  [k: string]: unknown;
}

// ── Connect migrations (idempotent, run at every boot) ────────────────────
// connections.metadata carries non-secret connection preferences such as
// the user's default account per provider ({"isDefault":true}).
try {
  const cols = db.prepare("PRAGMA table_info(connect_connections)").all() as Row[];
  if (!cols.some((c) => String(c.name) === "metadata")) {
    db.exec("ALTER TABLE connect_connections ADD COLUMN metadata TEXT DEFAULT '{}'");
  }
} catch {
  /* fresh DBs get the column from CREATE TABLE paths that include it */
}

export function now(): number {
  return Date.now();
}

export function genId(prefix: string): string {
  const rnd = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}${rnd}`;
}

export function randToken(n = 24): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < n; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

/**
 * Run `fn` inside a transaction. node:sqlite has no `transaction()` helper,
 * so BEGIN/COMMIT/ROLLBACK are issued explicitly. Nested calls join the
 * outer transaction instead of failing.
 */
let txDepth = 0;
export function transact<T>(fn: () => T): T {
  if (txDepth > 0) return fn();
  db.exec("BEGIN IMMEDIATE");
  txDepth += 1;
  try {
    const result = fn();
    db.exec("COMMIT");
    txDepth -= 1;
    return result;
  } catch (err) {
    txDepth -= 1;
    try {
      db.exec("ROLLBACK");
    } catch {
      /* the transaction was already closed */
    }
    throw err;
  }
}