import type {
  TaskActionSpec,
  TaskCardKind,
  TaskFieldSpec,
  TaskPermissionPolicy,
  TaskResponsiveLayout,
  TaskUiStates,
  TaskVerificationSpec,
} from "./types.js";

/**
 * A card family profile: the shared shape for every task that renders with
 * the same typed renderer. The 200 catalog tasks select one profile and add
 * their own title / target app, so no two tasks ever improvise their own
 * output structure.
 */
export interface TaskCardProfile {
  kind: TaskCardKind;
  previewKind: TaskFieldSpec["kind"];
  fields: readonly TaskFieldSpec[];
  actions: readonly TaskActionSpec[];
  permissions: TaskPermissionPolicy;
  verification: TaskVerificationSpec;
  uiStates: TaskUiStates;
  layout: TaskResponsiveLayout;
}

const ALL_STATES: TaskUiStates = {
  loading: true,
  success: true,
  empty: true,
  error: true,
  blocked: true,
  waitingForUser: true,
};

const BASE_LAYOUT: TaskResponsiveLayout = {
  stackOnMobile: true,
  twoColumnOnDesktop: false,
  minTouchTargetPx: 44,
  safeAreaAware: true,
  noHorizontalOverflow: true,
};

/**
 * System-wide rule: live payments and live purchases are hard-blocked in
 * the backend. An Allow click can never override it — only sandbox/mock
 * providers can run. Every profile inherits it.
 */
const LIVE_PAYMENT_BLOCKED = true;

const READ_ONLY: TaskPermissionPolicy = {
  readOnly: true,
  requiresApproval: false,
  approvalScope: "none",
  livePaymentBlocked: LIVE_PAYMENT_BLOCKED,
  requiresAccountConnection: false,
  scopes: [],
};

function writePolicy(
  scope: TaskPermissionPolicy["approvalScope"],
  extra: Partial<TaskPermissionPolicy> = {},
): TaskPermissionPolicy {
  return {
    readOnly: false,
    requiresApproval: true,
    approvalScope: scope,
    livePaymentBlocked: LIVE_PAYMENT_BLOCKED,
    requiresAccountConnection: false,
    scopes: [],
    ...extra,
  };
}

const ALL_AVAILABLE = [
  "running",
  "waiting_for_you",
  "needs_login",
  "needs_permission",
  "ready_for_review",
  "completed",
  "failed",
  "blocked",
  "unavailable",
] as const;

const TERMINAL_AVAILABLE = ["completed", "failed", "blocked", "unavailable"] as const;

function action(
  id: TaskActionSpec["id"],
  label: string,
  emphasis: TaskActionSpec["emphasis"],
  requiresApproval: boolean,
  availableIn: TaskActionSpec["availableIn"] = ALL_AVAILABLE,
  confirmationHint?: string,
): TaskActionSpec {
  return { id, label, emphasis, requiresApproval, availableIn, confirmationHint };
}

function field(
  key: string,
  label: string,
  kind: TaskFieldSpec["kind"],
  required: boolean,
  hint?: string,
  group?: string,
): TaskFieldSpec {
  return { key, label, kind, required, hint, group };
}

/* ------------------------------------------------------------------ *
 * Family profiles
 * ------------------------------------------------------------------ */

export const PRODUCT_PROFILE: TaskCardProfile = {
  kind: "product",
  previewKind: "images",
  fields: [
    field("products", "Products", "images", true, "Real listing images and exact variants."),
    field("product_name", "Exact product and variant", "text", true, "The SKU/variant that would actually be bought."),
    field("price", "Current price", "money", true, "Price and currency as the store states them now."),
    field("seller", "Seller and availability", "keyvalue", true, "Seller, stock state and delivery promise."),
    field("delivery", "Delivery location and ETA", "keyvalue", false, "Only shown when the ETA was verified."),
    field("warranty", "Warranty and return policy", "text", false),
    field("return_policy", "Return policy", "text", false),
    field("comparison", "Comparison", "table", false, "Side-by-side rows for every product."),
    field("subtotal", "Per-item total", "money", true),
    field("fees", "Fees", "money", false),
    field("total", "Final total", "money", true),
    field("media", "Preview", "media", false, "Screenshot or preview image of the result."),
  ],
  actions: [
    action("compare", "Compare", "primary", false),
    action("open_listing", "Open listing", "secondary", false),
    action("add_to_wishlist", "Add to wishlist", "secondary", false, ["running", "waiting_for_you", "ready_for_review", "completed"]),
    action("add_to_cart", "Add to cart", "secondary", false, ["running", "waiting_for_you", "ready_for_review", "completed"]),
    action("edit_constraints", "Edit constraints", "secondary", false),
  ],
  permissions: READ_ONLY,
  verification: {
    required: true,
    criteria: [
      "Every product row came from a live listing read, not from model recall.",
      "The price, currency and exact variant are bound to the listing that was read.",
      "Delivery ETA is shown only when the store returned it.",
      "The final total is computed from the per-item prices and fees.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: { ...BASE_LAYOUT, twoColumnOnDesktop: true },
};

export const CART_PROFILE: TaskCardProfile = {
  kind: "cart",
  previewKind: "images",
  fields: [
    field("merchant", "Merchant", "text", true),
    field("items", "Line items", "images", true, "Name, variant, quantity and price per line."),
    field("substitution_question", "Substitution question", "text", false, "Asked before any substitution is accepted."),
    field("subtotal", "Subtotal", "money", true),
    field("fees", "Delivery and fees", "money", false),
    field("total", "Total", "money", true),
    field("payment_method", "Payment method", "text", false, "Masked — Slash never shows a full card number."),
    field("policy_warnings", "Policy warnings", "list", false),
    field("order_state", "Cart state", "status", true, "Cart is never shown as an order."),
    field("media", "Preview", "media", false, "Screenshot or preview image of the result."),
  ],
  actions: [
    action("review_itinerary", "Review order", "secondary", false),
    action("open_listing", "Open cart", "secondary", false),
    action("add_to_cart", "Add to cart", "secondary", false),
    action("allow", "Allow", "primary", true, ["ready_for_review"], "Authorises only the displayed items and total."),
    action("deny", "Deny", "danger", false, ["ready_for_review"], "Prevents the action and keeps the task open."),
    action("pay_on_provider", "Complete payment", "primary", true, ["ready_for_review", "waiting_for_you"], "Opens the merchant's checkout page. Slash never sees your card, UPI PIN or OTP."),
  ],
  permissions: writePolicy("purchase"),
  verification: {
    required: true,
    criteria: [
      "The cart was read back from the store before it was shown.",
      "Line items, quantities and the total match the store's own cart.",
      "A live order was never placed; only the review step is available.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: BASE_LAYOUT,
};

export const BOOKING_PROFILE: TaskCardProfile = {
  kind: "booking",
  previewKind: "table",
  fields: [
    field("provider", "Provider", "text", true),
    field("route", "Route or property or show", "text", true),
    field("dates", "Exact dates", "datetime", true, "Departure and return dates exactly as requested."),
    field("local_times", "Local times", "list", true, "Local time at each endpoint, not the traveller's timezone."),
    field("travellers", "Travellers, rooms and seats", "keyvalue", true),
    field("price_breakdown", "Price breakdown", "keyvalue", true, "Fares, taxes and fees with the currency."),
    field("total", "Total", "money", true),
    field("baggage", "Baggage", "text", false),
    field("cancellation_terms", "Cancellation and refund terms", "text", false),
    field("availability_checked_at", "Availability checked", "datetime", false, "When the provider last confirmed availability."),
    field("reservation", "Offer or reservation id and state", "keyvalue", false),
    field("media", "Preview", "media", false, "Screenshot or preview image of the result."),
  ],
  actions: [
    action("compare", "Compare options", "primary", false),
    action("open_provider", "Open provider", "secondary", false),
    action("change_dates_filters", "Change dates or filters", "secondary", false),
    action("review_itinerary", "Review itinerary", "secondary", false),
    action("confirm_sandbox", "Confirm sandbox action", "primary", true, ["ready_for_review"], "Runs the provider sandbox only — never a live booking."),
    action("pay_on_provider", "Complete payment", "primary", true, ["ready_for_review", "waiting_for_you"], "Opens the provider's payment page. Slash never sees your card, UPI PIN or OTP."),
  ],
  permissions: writePolicy("book"),
  verification: {
    required: true,
    criteria: [
      "The offer was retrieved from the provider, not generated.",
      "Dates, party size and total match the request exactly.",
      "A reservation is only claimed as confirmed after a provider read-back.",
      "Search, selection, reservation and payment remain distinct states.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: { ...BASE_LAYOUT, twoColumnOnDesktop: true },
};

/**
 * The seat-selection renderer. It is the booking family with the real seat
 * inventory added: a provider seat map, the selected seats and their total
 * must be visible before any payment step.
 */
export const SEAT_PROFILE: TaskCardProfile = {
  kind: "seat",
  previewKind: "seatmap",
  fields: [
    ...BOOKING_PROFILE.fields,
    field("screen", "Screen", "text", false),
    field("seatmap", "Seat map", "seatmap", true, "Real seat states from the provider, or an honest unavailable state."),
    field("selected_seats", "Selected seats", "list", true),
  ],
  actions: BOOKING_PROFILE.actions,
  permissions: BOOKING_PROFILE.permissions,
  verification: {
    required: true,
    criteria: [
      ...BOOKING_PROFILE.verification.criteria,
      "The seat map came from the provider's seat inventory.",
      "Selected seats are available and are re-checked before confirmation.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: { ...BASE_LAYOUT, twoColumnOnDesktop: true },
};

export const MAP_PROFILE: TaskCardProfile = {
  kind: "map",
  previewKind: "map",
  fields: [
    field("map_preview", "Map preview", "map", true, "Pins and route for exactly the recommended places."),
    field("places", "Places", "list", true, "Name, address and why it was recommended."),
    field("distance_eta", "Distance and ETA", "keyvalue", false, "Never invented — only shown when the map returned it."),
    field("hours", "Hours", "text", false, "Published hours are separated from a verified open-now state."),
    field("rating", "Rating", "rating", false, "Only when a source supplied it."),
    field("reason", "Reason for recommendation", "text", true),
  ],
  actions: [
    action("open_map", "Open map", "primary", false),
    action("get_directions", "Get directions", "secondary", false),
    action("compare", "Compare places", "secondary", false),
    action("save_shortlist", "Save shortlist", "secondary", false),
  ],
  permissions: READ_ONLY,
  verification: {
    required: true,
    criteria: [
      "Every place and pin came from the map provider's own results.",
      "Travel times are shown only when the provider returned them.",
      "Published hours are never presented as a verified open-now state.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: { ...BASE_LAYOUT, twoColumnOnDesktop: true },
};

export const STRUCTURED_PROFILE: TaskCardProfile = {
  kind: "structured",
  previewKind: "table",
  fields: [
    field("goal", "Task goal", "text", true),
    field("status", "Status", "status", true),
    field("inputs", "Inputs used", "list", true),
    field("steps", "Steps and current progress", "timeline", true),
    field("result_preview", "Main result", "table", true, "The task-specific result — never a generic success line."),
    field("evidence", "Evidence and source links", "list", true),
    field("warnings", "Warnings or missing prerequisites", "list", false),
    field("next_action", "Next safe action", "text", false),
    field("media", "Preview", "media", false, "Screenshot or preview image of the result."),
  ],
  actions: [
    action("open_result", "Open result", "primary", false),
    action("inspect_steps", "Inspect steps", "secondary", false),
    action("continue_task", "Continue task", "secondary", false, ["waiting_for_you", "failed", "blocked"]),
    action("retry_failed_step", "Retry failed step", "secondary", false, ["failed", "blocked"]),
    action("export_report", "Export report", "secondary", false),
  ],
  permissions: READ_ONLY,
  verification: {
    required: true,
    criteria: [
      "The main result is the task-specific output, not a summary sentence.",
      "Partial and blocked states are labelled as such.",
      "Every claim is backed by a source link or a check.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: BASE_LAYOUT,
};

export const INTEGRATION_PROFILE: TaskCardProfile = {
  kind: "integration",
  previewKind: "code",
  fields: [
    field("app", "App and action", "text", true),
    field("connection", "Connection state", "status", true, "Discovered, connected, authenticated, tested, blocked or unavailable."),
    field("scopes", "Permission scopes", "list", true),
    field("input_summary", "Input summary", "text", true, "Secrets are redacted."),
    field("run_id", "Request or run id", "text", false),
    field("response_summary", "Response summary", "text", false),
    field("destination_record", "Destination record id", "text", false, "Writes must show the created record."),
    field("read_back", "Read-back proof", "text", false),
    field("verification", "Verification and cleanup", "checks", false),
  ],
  actions: [
    action("connect", "Connect or reconnect", "primary", false, ["needs_login", "needs_permission", "blocked", "unavailable", "failed"]),
    action("review_permissions", "Review permissions", "secondary", false, ["needs_permission", "blocked", "ready_for_review"]),
    action("open_destination_app", "Open destination app", "secondary", false),
    action("retry_safely", "Retry safely", "secondary", false, ["failed", "blocked"]),
    action("view_run_trace", "View run trace", "secondary", false),
  ],
  permissions: writePolicy("write", { requiresAccountConnection: true }),
  verification: {
    required: true,
    criteria: [
      "The connection state is read from the provider, never assumed.",
      "Writes show the destination record id and a read-back proof.",
      "No token, key or secret appears anywhere in the card or its logs.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: BASE_LAYOUT,
};

export const COMMUNICATION_PROFILE: TaskCardProfile = {
  kind: "communication",
  previewKind: "text_preview",
  fields: [
    field("recipient", "Recipient or channel", "text", true),
    field("subject", "Subject or thread context", "text", false),
    field("body", "Draft body", "text_preview", true),
    field("attachments", "Attachments and source references", "list", false),
    field("state", "Draft or sent state", "status", true, "Draft and sent are visually distinct."),
    field("requires_review", "Required user review", "status", true),
  ],
  actions: [
    action("edit_draft", "Edit draft", "primary", false),
    action("open_in_app", "Open in app", "secondary", false),
    action("copy", "Copy", "secondary", false),
    action("send_after_approval", "Send", "primary", true, ["ready_for_review"], "Sends exactly the reviewed draft."),
  ],
  permissions: writePolicy("send"),
  verification: {
    required: true,
    criteria: [
      "Recipients and attachments are surfaced before anything can be sent.",
      "A draft request never sends on its own.",
      "The sent state is only shown after the provider confirms delivery.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: BASE_LAYOUT,
};

export const CREATOR_PROFILE: TaskCardProfile = {
  kind: "creator",
  previewKind: "media",
  fields: [
    field("identity", "Channel or video identity", "text", true),
    field("preview", "Thumbnail or media preview", "media", true, "The actual uploaded media, not a path."),
    field("title", "Title", "text", true),
    field("visibility", "Visibility and status", "badge", true, "Private, unlisted, public or draft."),
    field("processing", "Processing state", "status", true),
    field("duration_resolution", "Duration and resolution", "keyvalue", false),
    field("playlist_subtitle", "Playlist or subtitle details", "text", false),
    field("url", "Actual file or channel url", "url", false),
    field("validation", "Validation checklist", "checks", true),
  ],
  actions: [
    action("preview_media", "Preview media", "primary", false),
    action("open_destination_app", "Open YouTube or browser", "secondary", false),
    action("download_export", "Download export", "secondary", false),
    action("edit_metadata", "Edit metadata", "secondary", false),
    action("publish_after_approval", "Publish", "primary", true, ["ready_for_review"], "Public posting always needs a final review."),
  ],
  permissions: writePolicy("publish"),
  verification: {
    required: true,
    criteria: [
      "The preview is the actual uploaded media.",
      "Draft, private, unlisted and public are distinct states.",
      "Processing state comes from the provider, not from an assumption.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: { ...BASE_LAYOUT, twoColumnOnDesktop: true },
};

export const CREATIVE_PROFILE: TaskCardProfile = {
  kind: "creative",
  previewKind: "media",
  fields: [
    field("preview", "Preview", "media", true, "Mandatory for any task that creates visual media."),
    field("native_project", "Native project file", "file", true),
    field("exports", "Export files", "file", false),
    field("resolution_duration_format", "Resolution, duration and format", "keyvalue", true),
    field("render_state", "Render or build status", "status", true),
    field("validation", "Validation results", "checks", true),
    field("app_compatibility", "App compatibility", "text", false),
  ],
  actions: [
    action("preview", "Preview", "primary", false),
    action("open_in_application", "Open in application", "secondary", false),
    action("download", "Download or export", "secondary", false),
    action("re_render", "Re-render or rebuild", "secondary", false, ["completed", "failed", "blocked"]),
    action("continue_editing", "Continue editing", "secondary", false),
    action("view_logs", "View logs", "secondary", false),
  ],
  permissions: {
    readOnly: false,
    requiresApproval: false,
    approvalScope: "none",
    livePaymentBlocked: LIVE_PAYMENT_BLOCKED,
    requiresAccountConnection: false,
    scopes: [],
  },
  verification: {
    required: true,
    criteria: [
      "A real rendered preview exists — a script or project path alone is not completion.",
      "The native project and the export are linked as separate artifacts.",
      "Validation results are shown even when they fail.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: { ...BASE_LAYOUT, twoColumnOnDesktop: true },
};

export const API_PROFILE: TaskCardProfile = {
  kind: "api",
  previewKind: "code",
  fields: [
    field("endpoint", "Endpoint or operation", "text", true),
    field("environment", "Environment", "badge", true, "Sandbox, mock or live read-only."),
    field("status_code", "Result code", "status", true),
    field("latency", "Latency and retry count", "keyvalue", true),
    field("schema_tests", "Schema and test results", "checks", true),
    field("trace_id", "Trace or request id", "text", true),
    field("error", "Error summary", "text", false, "Redacted."),
    field("idempotency", "Idempotency", "keyvalue", false),
  ],
  actions: [
    action("view_run_trace", "View trace", "primary", false),
    action("rerun_test", "Rerun test", "secondary", false, ["completed", "failed", "blocked"]),
    action("open_logs", "Open logs", "secondary", false),
    action("download_report", "Download report", "secondary", false),
  ],
  permissions: {
    readOnly: true,
    requiresApproval: false,
    approvalScope: "read",
    livePaymentBlocked: LIVE_PAYMENT_BLOCKED,
    requiresAccountConnection: false,
    scopes: [],
  },
  verification: {
    required: true,
    criteria: [
      "The endpoint was actually called in the declared environment.",
      "A planned test is never rendered as a passing test.",
      "Request ids, bounded retries and idempotency evidence are recorded.",
      "Credentials are redacted from the card and the logs.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: { ...BASE_LAYOUT, twoColumnOnDesktop: true },
};

export const CAD_PROFILE: TaskCardProfile = {
  kind: "cad",
  previewKind: "image",
  fields: [
    field("preview", "Preview image or drawing", "image", true),
    field("native_source", "Native source file", "file", true),
    field("exports", "Neutral or export formats", "file", false),
    field("units", "Units", "text", true),
    field("dimensions", "Key dimensions", "list", true),
    field("rebuild", "Rebuild status", "status", true),
    field("erc", "ERC status", "status", false, "PCB tasks only."),
    field("drc", "DRC status", "status", false, "PCB tasks only."),
    field("output_files", "Output file checks", "checks", false),
    field("warnings", "Warnings and missing references", "list", false),
    field("handoff", "Application handoff", "status", false),
  ],
  actions: [
    action("preview_drawing", "Preview drawing or model", "primary", false),
    action("open_in_application", "Open in CAD or EDA app", "secondary", false),
    action("download_native", "Download native file", "secondary", false),
    action("export_neutral", "Export PDF, STEP or Gerber", "secondary", false),
    action("run_validation", "Run validation again", "secondary", false, ["completed", "failed", "blocked"]),
  ],
  permissions: {
    readOnly: false,
    requiresApproval: false,
    approvalScope: "none",
    livePaymentBlocked: LIVE_PAYMENT_BLOCKED,
    requiresAccountConnection: false,
    scopes: [],
  },
  verification: {
    required: true,
    criteria: [
      "A real drawing or model preview is linked, not a placeholder.",
      "The native editable file is available separately from the exports.",
      "ERC and DRC results are shown for PCB work, including failures.",
      "No output implies engineering certification.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: { ...BASE_LAYOUT, twoColumnOnDesktop: true },
};

export const SPREADSHEET_PROFILE: TaskCardProfile = {
  kind: "spreadsheet",
  previewKind: "chart",
  fields: [
    field("kpis", "KPI summary", "keyvalue", true),
    field("table", "Table or workbook preview", "table", true),
    field("chart", "Chart preview", "chart", false),
    field("formulas", "Key formulas", "code", false),
    field("assumptions", "Assumptions", "list", true),
    field("reconciliation", "Reconciliation status", "status", true),
    field("exceptions", "Exceptions or unmatched rows", "list", false),
    field("workbook", "Workbook", "file", false),
  ],
  actions: [
    action("open_workbook", "Open workbook", "primary", false),
    action("download_workbook", "Download XLSX or CSV", "secondary", false),
    action("inspect_exceptions", "Inspect exceptions", "secondary", false),
    action("refresh_calculations", "Refresh calculations", "secondary", false),
    action("edit_assumptions", "Edit assumptions", "secondary", false),
  ],
  permissions: READ_ONLY,
  verification: {
    required: true,
    criteria: [
      "Totals are recomputed from the source rows, never asserted.",
      "Formulas are checked against the source data.",
      "Uncertainty is flagged instead of filled in silently.",
      "Exceptions and unmatched rows are listed.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: { ...BASE_LAYOUT, twoColumnOnDesktop: true },
};

export const DOCUMENT_PROFILE: TaskCardProfile = {
  kind: "document",
  previewKind: "image",
  fields: [
    field("title", "Document title", "text", true),
    field("thumbnail", "Preview thumbnail", "image", true),
    field("format_pages", "Format and page count", "keyvalue", true),
    field("sections", "Sections and completion checklist", "checks", true),
    field("source_summary", "Source and changes summary", "text", false),
    field("validation", "Validation status", "status", true),
    field("file", "Actual file", "file", true),
  ],
  actions: [
    action("preview_document", "Preview document", "primary", false),
    action("open_in_app", "Open in Word or PDF viewer", "secondary", false),
    action("download", "Download", "secondary", false),
    action("continue_editing", "Continue editing", "secondary", false),
    action("compare_revisions", "Compare revisions", "secondary", false),
  ],
  permissions: {
    readOnly: false,
    requiresApproval: false,
    approvalScope: "none",
    livePaymentBlocked: LIVE_PAYMENT_BLOCKED,
    requiresAccountConnection: false,
    scopes: [],
  },
  verification: {
    required: true,
    criteria: [
      "The document really exists and opens.",
      "Page count, tables and links are confirmed.",
      "No unresolved placeholders remain.",
      "Originals are preserved when a revision was made.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: { ...BASE_LAYOUT, twoColumnOnDesktop: true },
};

export const SLIDES_PROFILE: TaskCardProfile = {
  kind: "slides",
  previewKind: "images",
  fields: [
    field("cover", "Cover slide thumbnail", "image", true),
    field("slide_count", "Slide count", "text", true),
    field("carousel", "Slide preview carousel", "images", true),
    field("outline", "Key story outline", "list", true),
    field("source_checks", "Source and metric checks", "checks", true),
    field("exports", "PPTX and PDF exports", "file", false),
    field("layout_validation", "Layout validation", "checks", true),
  ],
  actions: [
    action("preview_slides", "Preview slides", "primary", false),
    action("open_in_app", "Open in PowerPoint", "secondary", false),
    action("download", "Download PPTX or PDF", "secondary", false),
    action("revise_theme", "Revise theme", "secondary", false),
    action("run_slide_qa", "Run slide QA", "secondary", false, ["completed", "failed", "blocked"]),
  ],
  permissions: {
    readOnly: false,
    requiresApproval: false,
    approvalScope: "none",
    livePaymentBlocked: LIVE_PAYMENT_BLOCKED,
    requiresAccountConnection: false,
    scopes: [],
  },
  verification: {
    required: true,
    criteria: [
      "Real slide thumbnails are rendered, not a file listing.",
      "Facts and metrics carry a source.",
      "Clipping, aspect ratio, fonts and chart values are validated.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: { ...BASE_LAYOUT, twoColumnOnDesktop: true },
};

export const DESIGN_PROFILE: TaskCardProfile = {
  kind: "design",
  previewKind: "images",
  fields: [
    field("frames", "Canvas or frame preview", "images", true, "Actual visual output — never a textual description."),
    field("screen_count", "Screen or page count", "text", true),
    field("components", "Components", "list", false),
    field("tokens", "Design tokens", "keyvalue", false),
    field("prototype", "Prototype navigation status", "list", false),
    field("exports", "Export formats", "file", false),
    field("reference_notes", "Reference comparison notes", "checks", false),
  ],
  actions: [
    action("open_design", "Open design", "primary", false),
    action("preview_prototype", "Preview prototype", "secondary", false),
    action("export_assets", "Export assets", "secondary", false),
    action("compare_reference", "Compare with reference", "secondary", false),
    action("continue_editing", "Continue editing", "secondary", false),
  ],
  permissions: {
    readOnly: false,
    requiresApproval: false,
    approvalScope: "none",
    livePaymentBlocked: LIVE_PAYMENT_BLOCKED,
    requiresAccountConnection: false,
    scopes: [],
  },
  verification: {
    required: true,
    criteria: [
      "Screen previews are rendered from the design file.",
      "Component states and navigation paths are listed.",
      "A reference-difference checklist is produced.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: { ...BASE_LAYOUT, twoColumnOnDesktop: true },
};

export const RECOVERY_PROFILE: TaskCardProfile = {
  kind: "recovery",
  previewKind: "timeline",
  fields: [
    field("task_step", "Task id and current step", "text", true),
    field("timeline", "Progress timeline", "timeline", true),
    field("root_cause", "Root cause and failure stage", "text", true),
    field("checkpoint", "Recovery checkpoint", "text", true),
    field("side_effect", "Side effect and idempotency check", "checks", true),
    field("regression", "Regression status", "status", true),
    field("evidence", "Final evidence and artifact links", "list", true),
    field("provider_calls", "Provider call count", "text", false, "Must be zero for payment-block tests."),
  ],
  actions: [
    action("resume_from_checkpoint", "Resume from checkpoint", "primary", false, ["failed", "blocked"]),
    action("view_logs", "Inspect step logs", "secondary", false),
    action("retry_failed_step", "Retry failed step", "secondary", false, ["failed", "blocked"]),
    action("open_artifact", "Open artifact", "secondary", false),
    action("export_report", "Export QA report", "secondary", false),
  ],
  permissions: writePolicy("write"),
  verification: {
    required: true,
    criteria: [
      "The first failing step is identified.",
      "No partial external side effect is left behind before a retry.",
      "Payment-block tests show a provider call count of zero.",
      "A regression run is reported with its result.",
    ],
    evidenceKey: "evidence",
  },
  uiStates: ALL_STATES,
  layout: { ...BASE_LAYOUT, twoColumnOnDesktop: true },
};

export const TASK_CARD_PROFILES: Record<TaskCardKind, TaskCardProfile> = {
  product: PRODUCT_PROFILE,
  cart: CART_PROFILE,
  booking: BOOKING_PROFILE,
  seat: SEAT_PROFILE,
  map: MAP_PROFILE,
  structured: STRUCTURED_PROFILE,
  integration: INTEGRATION_PROFILE,
  communication: COMMUNICATION_PROFILE,
  creator: CREATOR_PROFILE,
  creative: CREATIVE_PROFILE,
  api: API_PROFILE,
  cad: CAD_PROFILE,
  spreadsheet: SPREADSHEET_PROFILE,
  document: DOCUMENT_PROFILE,
  slides: SLIDES_PROFILE,
  design: DESIGN_PROFILE,
  recovery: RECOVERY_PROFILE,
};

/**
 * The task-specific behaviour rule for each family, verbatim from the
 * Slash output UI specification. It is configuration the renderer and the
 * agent both read — never prompt-only text.
 */
export const TASK_CARD_BEHAVIOUR: Record<TaskCardKind, string> = {
  product:
    "Do not show a generic chat paragraph as the main result. Render product rows/cards with image, exact variant, price, seller, delivery and policy; include a comparison table and total-cost footer. Keep cart state separate from order state.",
  cart:
    "Do not show a generic chat paragraph as the main result. Render product rows/cards with image, exact variant, price, seller, delivery and policy; include a comparison table and total-cost footer. Keep cart state separate from order state.",
  booking:
    "Render comparable offer cards or a route/timeline. Always show exact dates, party size and total. Keep search, selection, reservation/order and payment as distinct states. Never claim a booking until provider retrieval confirms it.",
  seat:
    "Render comparable offer cards or a route/timeline. Always show exact dates, party size and total. Keep search, selection, reservation/order and payment as distinct states. Never claim a booking until provider retrieval confirms it.",
  map:
    "Use a map with exactly the recommended places when location-based. Distinguish published hours from verified open-now status and never invent travel times.",
  structured:
    "Render the task-specific result as a structured card with evidence and next actions. Avoid generic success text. Clearly mark blocked/partial states.",
  integration:
    "Show the real integration status: discovered, connected, authenticated, tested, blocked, or unavailable. For writes show destination record ID and read-back proof. Never display tokens or secrets.",
  communication:
    "Keep draft and sent states visually distinct. Never send automatically when the user asked for a draft; surface recipients and attachments before sending.",
  creator:
    "Show the actual thumbnail/video/file preview, not just a path. Distinguish private/unlisted/public status and draft vs published. Public posting requires a final review.",
  creative:
    "The preview is mandatory when the task creates visual media. Link actual persisted files. A script or project path alone is not task completion. Show export, native project and validation separately.",
  api:
    "Show endpoint, environment and actual test evidence. Redact credentials. Distinguish test pass from a planned test; include request IDs, bounded retries and idempotency evidence.",
  cad:
    "Show an actual drawing/model preview and native editable file. Display units and dimension checks. For PCB include ERC/DRC and output-file checks; do not imply engineering certification.",
  spreadsheet:
    "Lead with computed totals and an interactive table/chart preview. Include assumptions and exceptions. Verify formulas against source data; flag uncertainty rather than silently inventing values.",
  document:
    "Show a document preview and real downloadable file. Confirm page count, tables, links, and no unresolved placeholders. Preserve originals when making revisions.",
  slides:
    "Display actual slide thumbnails and a page/slide carousel. Keep facts and metrics sourced; validate clipping, aspect ratio, fonts and chart values.",
  design:
    "Show actual visual output, not a textual description. For UI work, include screen previews, component states, navigation paths, and a reference-difference checklist.",
  recovery:
    "Show the step timeline and the first failing step. Confirm no partial external side effect before retry. Payment-block tests must show provider call count is zero.",
};

export const TERMINAL_STATUSES = TERMINAL_AVAILABLE;
