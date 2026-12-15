/**
 * Slash task-output contract.
 *
 * Every task in the 200-task catalog resolves to exactly ONE
 * `TaskOutputSchema`. The schema is permanent typed configuration: the
 * renderer kind, the field set, the action set, the permission policy, the
 * verification criteria and the UI states are declared here — never
 * improvised by the model at runtime.
 */

/**
 * Truthful status of a task card. `completed` is only legal once the
 * verification criteria of the schema have passed.
 */
export type TaskCardStatus =
  | "running"
  | "waiting_for_you"
  | "needs_login"
  | "needs_permission"
  | "ready_for_review"
  | "completed"
  | "failed"
  | "blocked"
  | "unavailable";

export const TASK_CARD_STATUSES: readonly TaskCardStatus[] = [
  "running",
  "waiting_for_you",
  "needs_login",
  "needs_permission",
  "ready_for_review",
  "completed",
  "failed",
  "blocked",
  "unavailable",
];

/** Human labels for the status pill. Never shown as a raw enum. */
export const TASK_CARD_STATUS_LABELS: Record<TaskCardStatus, string> = {
  running: "Running",
  waiting_for_you: "Waiting for you",
  needs_login: "Needs login",
  needs_permission: "Needs permission",
  ready_for_review: "Ready for review",
  completed: "Completed",
  failed: "Failed",
  blocked: "Blocked",
  unavailable: "Unavailable",
};

/**
 * Lifecycle of the underlying task. A user reply resumes the SAME task at
 * the SAME checkpoint; it never forks a duplicate task.
 */
export type TaskLifecycleState =
  | "draft"
  | "waiting_for_user"
  | "executing"
  | "ready_for_review"
  | "action_authorized"
  | "verifying"
  | "completed"
  | "failed"
  | "blocked";

export const TASK_LIFECYCLE_STATES: readonly TaskLifecycleState[] = [
  "draft",
  "waiting_for_user",
  "executing",
  "ready_for_review",
  "action_authorized",
  "verifying",
  "completed",
  "failed",
  "blocked",
];

/**
 * The typed renderers. One card family per kind — 200 tasks share these
 * 17 families rather than 200 ad-hoc layouts.
 */
export type TaskCardKind =
  | "product"
  | "cart"
  | "booking"
  | "seat"
  | "map"
  | "structured"
  | "integration"
  | "communication"
  | "creator"
  | "creative"
  | "api"
  | "cad"
  | "spreadsheet"
  | "document"
  | "slides"
  | "design"
  | "recovery";

export const TASK_CARD_KINDS: readonly TaskCardKind[] = [
  "product",
  "cart",
  "booking",
  "seat",
  "map",
  "structured",
  "integration",
  "communication",
  "creator",
  "creative",
  "api",
  "cad",
  "spreadsheet",
  "document",
  "slides",
  "design",
  "recovery",
];

/** How a single declared field is presented inside a card body. */
export type TaskFieldKind =
  | "text"
  | "money"
  | "image"
  | "images"
  | "url"
  | "badge"
  | "status"
  | "datetime"
  | "duration"
  | "dimensions"
  | "rating"
  | "table"
  | "chart"
  | "timeline"
  | "map"
  | "seatmap"
  | "media"
  | "file"
  | "code"
  | "list"
  | "keyvalue"
  | "text_preview"
  | "checks";

export interface TaskFieldSpec {
  /** Stable field key — the key the payload must carry. */
  key: string;
  /** Short label shown above/beside the value. */
  label: string;
  kind: TaskFieldKind;
  /** Whether a missing value blocks the card (the card shows "Not available"). */
  required: boolean;
  /** One-line explanation of where the value came from / what it means. */
  hint?: string;
  /** Group several fields under a sub-heading. */
  group?: string;
}

/** Buttons a card may render. Inert buttons are never declared. */
export type TaskActionId =
  | "compare"
  | "open_listing"
  | "add_to_wishlist"
  | "add_to_cart"
  | "edit_constraints"
  | "open_provider"
  | "change_dates_filters"
  | "review_itinerary"
  | "confirm_sandbox"
  | "open_map"
  | "get_directions"
  | "save_shortlist"
  | "open_result"
  | "inspect_steps"
  | "continue_task"
  | "retry_failed_step"
  | "export_report"
  | "connect"
  | "review_permissions"
  | "open_destination_app"
  | "retry_safely"
  | "view_run_trace"
  | "edit_draft"
  | "open_in_app"
  | "copy"
  | "send_after_approval"
  | "preview_media"
  | "download_export"
  | "edit_metadata"
  | "publish_after_approval"
  | "preview"
  | "open_in_application"
  | "download"
  | "re_render"
  | "continue_editing"
  | "view_logs"
  | "preview_drawing"
  | "download_native"
  | "export_neutral"
  | "run_validation"
  | "open_workbook"
  | "download_workbook"
  | "inspect_exceptions"
  | "refresh_calculations"
  | "edit_assumptions"
  | "preview_document"
  | "download_document"
  | "compare_revisions"
  | "preview_slides"
  | "revise_theme"
  | "run_slide_qa"
  | "open_design"
  | "preview_prototype"
  | "export_assets"
  | "compare_reference"
  | "resume_from_checkpoint"
  | "open_artifact"
  | "rerun_test"
  | "open_logs"
  | "download_report"
  | "connect_account"
  | "allow"
  | "deny"
  | "pay_on_provider";

export interface TaskActionSpec {
  id: TaskActionId;
  label: string;
  /** "primary" renders the single obvious main action. */
  emphasis: "primary" | "secondary" | "danger";
  /** Destructive/consequential actions require an approval step first. */
  requiresApproval: boolean;
  /** Hide the button when the task state makes it inapplicable. */
  availableIn: readonly TaskCardStatus[];
  /** Explanation shown next to the button (what exactly it will do). */
  confirmationHint?: string;
}

/**
 * What the task is allowed to do. Live payments and live purchases are
 * blocked in the testing system at the BACKEND — `livePaymentBlocked`
 * is always true for purchase-shaped tasks and an Allow click can never
 * override it.
 */
export interface TaskPermissionPolicy {
  /** The task only reads; it never writes to a destination. */
  readOnly: boolean;
  /** A consequential action must be explicitly allowed by the user. */
  requiresApproval: boolean;
  approvalScope:
    | "none"
    | "read"
    | "write"
    | "send"
    | "publish"
    | "schedule"
    | "book"
    | "purchase"
    | "settings";
  /** Live payment / purchase endpoints are hard-blocked server-side. */
  livePaymentBlocked: boolean;
  /** The task needs an official provider login before it can run. */
  requiresAccountConnection: boolean;
  /** Permission scopes the destination provider will ask for. */
  scopes: readonly string[];
}

/** What has to be true before the card may claim "Completed". */
export interface TaskVerificationSpec {
  required: boolean;
  criteria: readonly string[];
  /** Where the evidence for the criteria lives in the payload. */
  evidenceKey?: string;
}

/** Which UI states this card family must be able to render. */
export interface TaskUiStates {
  loading: boolean;
  success: boolean;
  empty: boolean;
  error: boolean;
  blocked: boolean;
  waitingForUser: boolean;
}

export interface TaskResponsiveLayout {
  /** Content stacks into one column on a phone. */
  stackOnMobile: boolean;
  /** Wide two-column preview on desktop where it helps. */
  twoColumnOnDesktop: boolean;
  /** Minimum touch target for every interactive control. */
  minTouchTargetPx: number;
  /** Respect notches, home indicators and the on-screen keyboard. */
  safeAreaAware: boolean;
  /** The preview must never force horizontal overflow. */
  noHorizontalOverflow: boolean;
}

/**
 * The permanent per-task configuration. Exactly one schema per catalog
 * task id.
 */
export interface TaskOutputSchema {
  /** Stable id, e.g. `task-001`. */
  schemaId: string;
  /** The catalog number: "001" … "200". */
  taskNumber: string;
  /** The catalog title, verbatim. */
  title: string;
  /** The app / site the task targets. */
  targetApp: string;
  /** The typed renderer for this task. */
  kind: TaskCardKind;
  /** Primary output preview renderer used inside the body. */
  previewKind: TaskFieldKind;
  fields: readonly TaskFieldSpec[];
  actions: readonly TaskActionSpec[];
  permissions: TaskPermissionPolicy;
  verification: TaskVerificationSpec;
  uiStates: TaskUiStates;
  layout: TaskResponsiveLayout;
  /** The task-specific behaviour rule from the catalog. */
  behaviour: string;
  /** How the task maps onto the persisted task lifecycle. */
  lifecycle: TaskLifecycleState;
}

/* ------------------------------------------------------------------ *
 * Payload — the real data a card renders. Every field is bound to
 * actual tool/backend output; absent data renders as "Not available".
 * ------------------------------------------------------------------ */

export interface TaskProgressStep {
  id: string;
  label: string;
  state: "pending" | "active" | "done" | "failed" | "skipped";
  detail?: string;
  at?: number;
}

export interface TaskEvidence {
  id: string;
  label: string;
  kind: "source" | "read_back" | "log" | "check" | "artifact";
  url?: string;
  detail?: string;
  ok: boolean;
}

export interface TaskArtifactRef {
  artifactId: string;
  type: string;
  app: string;
  /** Persistent storage reference (never a bare local path in the UI). */
  storageRef: string;
  mimeType: string;
  previewRef?: string;
  validation: "unverified" | "valid" | "invalid";
  sizeBytes?: number;
  openUrl?: string;
  downloadUrl?: string;
}

export interface TaskApprovalState {
  required: boolean;
  granted: boolean;
  denied: boolean;
  /** The exact target of the pending action, for the review card. */
  target?: string;
  /** What will be sent / spent. */
  payloadSummary?: string;
  /** Deny preserves the task so the user can pick an alternative. */
  requestedAt?: number;
  resolvedAt?: number;
  /** Material details changed since the approval was requested. */
  stale: boolean;
}

export interface TaskOption {
  id: string;
  label: string;
  value: string;
  imageUrl?: string;
  price?: string;
  currency?: string;
  note?: string;
}

export interface TaskPriceBreakdown {
  label: string;
  amount: string;
  currency: string;
}

export interface TaskKeyValue {
  label: string;
  value: string;
  /** Renders as "Not available" when the value is missing. */
  available: boolean;
  emphasis?: "normal" | "strong" | "total";
}

export interface TaskTable {
  columns: readonly string[];
  rows: readonly (readonly string[])[];
  caption?: string;
}

export interface TaskChart {
  title: string;
  /** Simple bar/line data — the card never renders a fake chart. */
  series: readonly { label: string; value: number }[];
  unit?: string;
}

export interface TaskSeat {
  id: string;
  label: string;
  row: string;
  number: number;
  tier: string;
  price?: string;
  state: "available" | "selected" | "occupied" | "unavailable";
}

export interface TaskPlace {
  id: string;
  name: string;
  address?: string;
  distance?: string;
  eta?: string;
  travelMode?: string;
  hours?: string;
  openNow?: boolean;
  openNowVerified?: boolean;
  rating?: number;
  ratingSource?: string;
  reason?: string;
  lat?: number;
  lng?: number;
}

export interface TaskMediaPreview {
  kind: "image" | "video" | "audio";
  url: string;
  posterUrl?: string;
  mimeType: string;
  width?: number;
  height?: number;
  durationSeconds?: number;
}

export interface TaskFileRef {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes?: number;
  storageRef: string;
  openUrl?: string;
  downloadUrl?: string;
  kind: "native" | "export" | "report" | "log" | "source";
}

export interface TaskApiResult {
  endpoint: string;
  operation: string;
  environment: "sandbox" | "mock" | "live_read_only";
  statusCode?: number;
  ok: boolean;
  latencyMs?: number;
  retryCount?: number;
  traceId?: string;
  requestId?: string;
  schemaTests?: { name: string; ok: boolean; detail?: string }[];
  error?: string;
  idempotency?: { key?: string; duplicatePrevented: boolean; evidence?: string };
}

export interface TaskIntegrationRun {
  appId: string;
  appName: string;
  action: string;
  connection: "discovered" | "connected" | "authenticated" | "tested" | "blocked" | "unavailable";
  scopes: readonly string[];
  inputSummary: string;
  runId?: string;
  responseSummary?: string;
  destinationRecordId?: string;
  readBackProof?: string;
  verification?: string;
  cleanupStatus?: string;
  error?: string;
}

export interface TaskKpi {
  label: string;
  value: string;
  unit?: string;
  trend?: string;
  trendDirection?: "up" | "down" | "flat";
}

export interface TaskLink {
  label: string;
  url: string;
  kind: "source" | "listing" | "provider" | "docs" | "destination";
}

/* Per-kind data payloads. */

export interface ProductCardData {
  products: readonly TaskOption[];
  comparison?: TaskTable;
  subtotal?: TaskPriceBreakdown;
  fees?: TaskPriceBreakdown;
  total?: TaskPriceBreakdown;
  delivery?: { location?: string; eta?: string; verified: boolean };
  returnPolicy?: string;
  warranty?: string;
  links?: readonly TaskLink[];
  constraints?: string[];
  media?: TaskMediaPreview;
}

export interface CartCardData {
  merchant: string;
  merchantDomain?: string;
  items: readonly TaskOption[];
  quantityByItem?: Readonly<Record<string, number>>;
  subtotal?: TaskPriceBreakdown;
  fees?: TaskPriceBreakdown;
  total?: TaskPriceBreakdown;
  /** Masked payment method — never a full card number. */
  paymentMethod?: string;
  policyWarnings?: readonly string[];
  substitutionQuestion?: string;
  checkoutUrl?: string;
  orderState?: "cart" | "review" | "order_placed" | "payment_pending" | "failed";
  media?: TaskMediaPreview;
  paymentRequired?: boolean;
}

export interface BookingCardData {
  provider: string;
  route?: string;
  property?: string;
  show?: string;
  departDate?: string;
  returnDate?: string;
  localTimes?: readonly { label: string; value: string }[];
  travellers?: number;
  rooms?: number;
  seats?: readonly TaskSeat[];
  priceBreakdown?: readonly TaskPriceBreakdown[];
  total?: TaskPriceBreakdown;
  baggage?: string;
  cancellationTerms?: string;
  refundTerms?: string;
  availabilityCheckedAt?: string;
  offerId?: string;
  reservationId?: string;
  reservationState?: "searched" | "selected" | "reviewed" | "reserved" | "payment_pending" | "cancelled" | "expired";
  links?: readonly TaskLink[];
  media?: TaskMediaPreview;
}

export interface SeatMapCardData {
  provider: string;
  show: string;
  screenName?: string;
  layout: readonly (readonly TaskSeat[])[];
  selectedSeats: readonly string[];
  unavailableReason?: string;
  priceBreakdown?: readonly TaskPriceBreakdown[];
  total?: TaskPriceBreakdown;
  availabilityCheckedAt?: string;
}

export interface MapCardData {
  places: readonly TaskPlace[];
  pins?: readonly { lat: number; lng: number; label: string }[];
  route?: { mode: string; distance?: string; eta?: string };
  mapUrl?: string;
  comparison?: TaskTable;
  links?: readonly TaskLink[];
}

export interface StructuredCardData {
  goal: string;
  inputs: readonly { label: string; value: string }[];
  resultPreview?: TaskTable | TaskChart | readonly TaskKeyValue[];
  resultSummary?: string;
  evidence?: readonly TaskEvidence[];
  warnings?: readonly string[];
  missingPrerequisites?: readonly string[];
  partial: boolean;
  media?: TaskMediaPreview;
}

export interface IntegrationCardData {
  run: TaskIntegrationRun;
  timeline?: readonly TaskProgressStep[];
}

export interface CommunicationCardData {
  recipient: string;
  channel: string;
  subject?: string;
  threadContext?: string;
  bodyPreview: string;
  attachments?: readonly TaskFileRef[];
  draftState: "draft" | "sent" | "scheduled";
  requiresReview: boolean;
}

export interface CreatorCardData {
  channelOrVideoId?: string;
  title?: string;
  thumbnailUrl?: string;
  preview?: TaskMediaPreview;
  visibility?: "private" | "unlisted" | "public" | "draft";
  processingState?: "uploading" | "processing" | "ready" | "failed" | "not_applicable";
  durationSeconds?: number;
  resolution?: string;
  playlistDetails?: string;
  subtitleDetails?: string;
  url?: string;
  validation?: readonly { label: string; ok: boolean; detail?: string }[];
  published: boolean;
}

export interface CreativeCardData {
  preview?: TaskMediaPreview;
  nativeProject?: TaskFileRef;
  exports?: readonly TaskFileRef[];
  resolution?: string;
  durationSeconds?: number;
  format?: string;
  renderState: "queued" | "rendering" | "rendered" | "failed";
  validation?: readonly { label: string; ok: boolean; detail?: string }[];
  appCompatibility?: string;
  logs?: readonly string[];
}

export interface ApiCardData {
  result: TaskApiResult;
  logs?: readonly string[];
}

export interface CadCardData {
  previewUrl?: string;
  previewMedia?: TaskMediaPreview;
  nativeSource?: TaskFileRef;
  exports?: readonly TaskFileRef[];
  units?: string;
  keyDimensions?: readonly { label: string; value: string }[];
  rebuildStatus?: "pass" | "fail" | "not_run" | "not_applicable";
  ercStatus?: "pass" | "fail" | "not_run";
  drcStatus?: "pass" | "fail" | "not_run";
  outputFileChecks?: readonly { label: string; ok: boolean; detail?: string }[];
  warnings?: readonly string[];
  missingReferences?: readonly string[];
  appHandoff?: string;
}

export interface SpreadsheetCardData {
  kpis: readonly TaskKpi[];
  table?: TaskTable;
  chart?: TaskChart;
  formulas?: readonly { label: string; expression: string }[];
  assumptions?: readonly string[];
  reconciliationStatus?: "matched" | "partially_matched" | "unmatched" | "not_run";
  exceptions?: readonly TaskKeyValue[];
  workbook?: TaskFileRef;
  csv?: TaskFileRef;
}

export interface DocumentCardData {
  title: string;
  thumbnailUrl?: string;
  previewMedia?: TaskMediaPreview;
  format: string;
  pageCount?: number;
  sections?: readonly { label: string; complete: boolean }[];
  sourceSummary?: string;
  changesSummary?: string;
  validationStatus?: "pass" | "fail" | "not_run";
  file?: TaskFileRef;
  revisions?: readonly TaskFileRef[];
}

export interface SlidesCardData {
  coverThumbnailUrl?: string;
  slideCount: number;
  slides?: readonly { id: string; title: string; thumbnailUrl?: string }[];
  outline?: readonly string[];
  sourceChecks?: readonly { label: string; ok: boolean; detail?: string }[];
  pptx?: TaskFileRef;
  pdf?: TaskFileRef;
  layoutValidation?: { ok: boolean; issues: readonly string[] };
}

export interface DesignCardData {
  frames?: readonly { id: string; name: string; imageUrl?: string }[];
  screenCount?: number;
  components?: readonly string[];
  tokens?: readonly { label: string; value: string }[];
  prototypePaths?: readonly { from: string; to: string }[];
  prototypeStatus?: "not_applicable" | "partial" | "complete";
  exports?: readonly TaskFileRef[];
  exportFormats?: readonly string[];
  referenceNotes?: readonly { label: string; matches: boolean; detail?: string }[];
}

export interface RecoveryCardData {
  currentStep?: string;
  timeline: readonly TaskProgressStep[];
  firstFailedStep?: string;
  rootCause?: string;
  checkpoint?: string;
  sideEffectCheck?: { checked: boolean; duplicatePrevented: boolean; detail?: string };
  regressionStatus?: "pass" | "fail" | "not_run";
  evidence?: readonly TaskEvidence[];
  artifacts?: readonly TaskArtifactRef[];
  providerCallCount?: number;
}

/** The union of every card family's body data, keyed by the renderer kind. */
export type TaskCardData =
  | { kind: "product"; value: ProductCardData }
  | { kind: "cart"; value: CartCardData }
  | { kind: "booking"; value: BookingCardData }
  | { kind: "seat"; value: SeatMapCardData }
  | { kind: "map"; value: MapCardData }
  | { kind: "structured"; value: StructuredCardData }
  | { kind: "integration"; value: IntegrationCardData }
  | { kind: "communication"; value: CommunicationCardData }
  | { kind: "creator"; value: CreatorCardData }
  | { kind: "creative"; value: CreativeCardData }
  | { kind: "api"; value: ApiCardData }
  | { kind: "cad"; value: CadCardData }
  | { kind: "spreadsheet"; value: SpreadsheetCardData }
  | { kind: "document"; value: DocumentCardData }
  | { kind: "slides"; value: SlidesCardData }
  | { kind: "design"; value: DesignCardData }
  | { kind: "recovery"; value: RecoveryCardData };

/**
 * The complete, persisted state of one task card. Stored by task id so the
 * same card, artifacts, approval state and progress come back on mobile,
 * on desktop and after a reload.
 */
export interface TaskOutputEnvelope {
  taskId: string;
  schemaId: string;
  kind: TaskCardKind;
  status: TaskCardStatus;
  lifecycle: TaskLifecycleState;
  title: string;
  targetApp?: string;
  appIcon?: string;
  /** One-line assistant explanation above or below the card. */
  summary?: string;
  steps: readonly TaskProgressStep[];
  evidence: readonly TaskEvidence[];
  warnings: readonly string[];
  nextAction?: string;
  approval?: TaskApprovalState;
  artifacts: readonly TaskArtifactRef[];
  links?: readonly TaskLink[];
  updatedAt: number;
  data: TaskCardData;
}
