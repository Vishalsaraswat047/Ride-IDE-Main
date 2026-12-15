import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  TASK_CATALOG,
  TASK_CARD_KINDS,
  TASK_CARD_STATUSES,
  TASK_LIFECYCLE_STATES,
  TASK_OUTPUT_SCHEMAS,
  resolveSchema,
  resolveSchemaById,
  resolveSchemaByTitle,
  resolveStatus,
  canReportCompleted,
  approvalMustBeRenewed,
  fingerprintApproval,
  createApprovalState,
  assertLivePaymentBlocked,
  LivePaymentBlockedError,
  redactSecrets,
  maskPaymentMethod,
  validateEnvelope,
  statusForLifecycle,
} from "../dist/index.js";

const ALL_NUMBERS = Array.from({ length: 200 }, (_, i) => String(i + 1).padStart(3, "0"));

describe("task catalog", () => {
  it("declares exactly 200 tasks numbered 001..200", () => {
    assert.equal(TASK_CATALOG.length, 200);
    const numbers = TASK_CATALOG.map((row) => row.number);
    assert.deepEqual([...numbers].sort(), ALL_NUMBERS);
    assert.equal(new Set(numbers).size, 200, "catalog numbers must be unique");
  });

  it("gives every task a unique schema id even when titles repeat", () => {
    const ids = Object.keys(TASK_OUTPUT_SCHEMAS);
    assert.equal(ids.length, 200);
    assert.equal(new Set(ids).size, 200, "schema ids must be unique");
  });

  it("resolves a repeated title deterministically to the lowest catalog number", () => {
    const matches = TASK_CATALOG.filter((row) => row.title === "Croma laptop availability");
    assert.equal(matches.length, 2);
    assert.equal(resolveSchemaByTitle("Croma laptop availability")?.schemaId, "task-004");
    assert.equal(resolveSchema("053")?.title, "Croma laptop availability");
  });

  it("maps every task id to exactly one declared output schema", () => {
    for (const number of ALL_NUMBERS) {
      const schema = resolveSchema(number);
      assert.ok(schema, `task ${number} must resolve to a schema`);
      assert.equal(schema.schemaId, `task-${number}`);
      assert.equal(schema.taskNumber, number);
      assert.ok(schema.title.length > 0);
      assert.ok(schema.targetApp.length > 0);
    }
  });

  it("resolves schemas by id as well", () => {
    assert.equal(resolveSchemaById("task-001")?.title, "Amazon laptop comparison");
    assert.equal(resolveSchemaById("task-200")?.title, "Hard payment block test");
    assert.equal(resolveSchemaById("task-999"), undefined);
  });

  it("declares a known renderer kind for every task", () => {
    for (const schema of Object.values(TASK_OUTPUT_SCHEMAS)) {
      assert.ok(TASK_CARD_KINDS.includes(schema.kind), `${schema.schemaId} has unknown kind ${schema.kind}`);
    }
  });

  it("declares fields, actions, permissions, verification, ui states and layout for every task", () => {
    for (const schema of Object.values(TASK_OUTPUT_SCHEMAS)) {
      assert.ok(schema.fields.length > 0, `${schema.schemaId} needs fields`);
      assert.ok(schema.actions.length > 0, `${schema.schemaId} needs actions`);
      assert.ok(schema.permissions, `${schema.schemaId} needs a permission policy`);
      assert.ok(schema.verification.criteria.length > 0, `${schema.schemaId} needs verification criteria`);
      assert.ok(schema.behaviour.length > 0, `${schema.schemaId} needs a behaviour rule`);
      assert.ok(schema.layout.minTouchTargetPx >= 44, `${schema.schemaId} touch targets must be >= 44px`);
      assert.equal(schema.layout.stackOnMobile, true);
      assert.equal(schema.layout.safeAreaAware, true);
      assert.equal(schema.layout.noHorizontalOverflow, true);
    }
  });

  it("declares all six UI states for every task", () => {
    for (const schema of Object.values(TASK_OUTPUT_SCHEMAS)) {
      assert.deepEqual(schema.uiStates, {
        loading: true,
        success: true,
        empty: true,
        error: true,
        blocked: true,
        waitingForUser: true,
      });
    }
  });

  it("hard-blocks live payments on every task schema", () => {
    for (const schema of Object.values(TASK_OUTPUT_SCHEMAS)) {
      assert.equal(
        schema.permissions.livePaymentBlocked,
        true,
        `${schema.schemaId} must declare the live payment block`,
      );
    }
  });

  it("separates read-only, local-write and approval-gated families", () => {
    const readOnly = ["product", "map", "structured", "api", "spreadsheet"];
    const approvalGated = ["cart", "booking", "seat", "integration", "communication", "creator", "recovery"];
    const localWrite = ["creative", "cad", "document", "slides", "design"];
    for (const schema of Object.values(TASK_OUTPUT_SCHEMAS)) {
      if (readOnly.includes(schema.kind)) {
        assert.equal(schema.permissions.readOnly, true, `${schema.schemaId} should be read-only`);
        assert.equal(schema.permissions.requiresApproval, false);
        assert.ok(
          ["none", "read"].includes(schema.permissions.approvalScope),
          `${schema.schemaId} has scope ${schema.permissions.approvalScope}`,
        );
      } else if (approvalGated.includes(schema.kind)) {
        assert.equal(schema.permissions.readOnly, false, `${schema.schemaId} writes to a destination`);
        assert.equal(schema.permissions.requiresApproval, true, `${schema.schemaId} must require approval`);
        assert.notEqual(schema.permissions.approvalScope, "none");
      } else if (localWrite.includes(schema.kind)) {
        assert.equal(schema.permissions.readOnly, false, `${schema.schemaId} writes local artifacts`);
        assert.equal(schema.permissions.requiresApproval, false, `${schema.schemaId} needs no external approval`);
      } else {
        assert.fail(`${schema.schemaId} has an unclassified family ${schema.kind}`);
      }
    }
  });

  it("only declares approval-gated actions where approval is required", () => {
    for (const schema of Object.values(TASK_OUTPUT_SCHEMAS)) {
      for (const act of schema.actions) {
        if (!act.requiresApproval) continue;
        assert.equal(
          schema.permissions.requiresApproval,
          true,
          `${schema.schemaId} declares approval-gated action ${act.id} without an approval policy`,
        );
      }
    }
  });

  it("never renders an inert action: every action is bound to a lifecycle status", () => {
    for (const schema of Object.values(TASK_OUTPUT_SCHEMAS)) {
      for (const act of schema.actions) {
        assert.ok(act.availableIn.length > 0, `${schema.schemaId}/${act.id} must be bound to a status`);
        for (const status of act.availableIn) {
          assert.ok(TASK_CARD_STATUSES.includes(status), `${schema.schemaId}/${act.id} has unknown status ${status}`);
        }
      }
    }
  });
});

describe("schema resolution from task text", () => {
  it("selects a schema by exact title", () => {
    assert.equal(resolveSchemaByTitle("Amazon laptop comparison")?.schemaId, "task-001");
    assert.equal(resolveSchemaByTitle("Hard payment block test")?.schemaId, "task-200");
  });

  it("selects the longest matching title for a custom phrasing", () => {
    assert.equal(
      resolveSchemaByTitle("Amazon laptop comparison for 32GB RAM under 90k")?.schemaId,
      "task-001",
    );
  });

  it("falls back to the app name", () => {
    assert.equal(resolveSchemaByTitle("night shift order", "Blinkit")?.schemaId, "task-047");
  });

  it("returns undefined when nothing matches", () => {
    assert.equal(resolveSchemaByTitle("do something entirely unrelated"), undefined);
  });
});

describe("status and lifecycle", () => {
  it("maps every lifecycle state to a card status", () => {
    for (const lifecycle of TASK_LIFECYCLE_STATES) {
      assert.ok(TASK_CARD_STATUSES.includes(statusForLifecycle(lifecycle)));
    }
  });

  it("never reports completed before verification passes", () => {
    const schema = resolveSchema("001");
    assert.ok(schema);
    assert.equal(canReportCompleted(schema, false), false);
    assert.equal(canReportCompleted(schema, true), true);
    assert.equal(resolveStatus(schema, "completed", { verificationPassed: false }), "failed");
    assert.equal(resolveStatus(schema, "completed", { verificationPassed: true }), "completed");
  });

  it("surfaces needs_login, needs_permission and unavailable", () => {
    const schema = resolveSchema("024");
    assert.ok(schema);
    assert.equal(resolveStatus(schema, "executing", { needsLogin: true }), "needs_login");
    assert.equal(resolveStatus(schema, "executing", { needsPermission: true }), "needs_permission");
    assert.equal(resolveStatus(schema, "executing", { unavailable: true }), "unavailable");
  });
});

describe("approval semantics", () => {
  const base = {
    action: "confirm_sandbox",
    target: "booking-42",
    amount: "1200",
    currency: "INR",
    recipient: "traveller@example.com",
    item: "SG-12A",
    time: "2026-11-02T09:30:00Z",
    scope: "book",
  };

  it("requires a fresh review when a material detail changes", () => {
    assert.equal(approvalMustBeRenewed(base, { ...base }), false);
    assert.equal(approvalMustBeRenewed(base, { ...base, amount: "1500" }), true);
    assert.equal(approvalMustBeRenewed(base, { ...base, recipient: "other@example.com" }), true);
    assert.equal(approvalMustBeRenewed(base, { ...base, item: "SG-12B" }), true);
    assert.equal(approvalMustBeRenewed(base, { ...base, time: "2026-11-03T09:30:00Z" },), true);
    assert.equal(approvalMustBeRenewed(base, { ...base, scope: "purchase" }), true);
  });

  it("requires a review when there was no previous review", () => {
    assert.equal(approvalMustBeRenewed(undefined, base), true);
  });

  it("never treats silence as approval", () => {
    const state = createApprovalState(base);
    assert.equal(state.granted, false);
    assert.equal(state.denied, false);
    assert.equal(state.required, true);
  });

  it("fingerprints identical approvals identically", () => {
    assert.equal(fingerprintApproval(base), fingerprintApproval({ ...base }));
  });
});

describe("live payment block", () => {
  it("blocks live payment and purchase operations", () => {
    assert.throws(() => assertLivePaymentBlocked("Duffel", "create_payment_intent"), LivePaymentBlockedError);
    assert.throws(() => assertLivePaymentBlocked("Stripe", "checkout_session.create"), LivePaymentBlockedError);
    assert.throws(() => assertLivePaymentBlocked("Amazon", "place_order"), LivePaymentBlockedError);
  });

  it("keeps the provider call count at zero when blocked", () => {
    try {
      assertLivePaymentBlocked("Duffel", "create_payment_intent");
      assert.fail("expected a block");
    } catch (error) {
      assert.ok(error instanceof LivePaymentBlockedError);
      assert.equal(error.providerCalls, 0);
    }
  });

  it("allows sandbox and read operations", () => {
    assert.doesNotThrow(() => assertLivePaymentBlocked("Duffel", "list_offers"));
    assert.doesNotThrow(() => assertLivePaymentBlocked("Duffel", "sandbox_create_order"));
  });
});

describe("redaction", () => {
  it("removes tokens, keys and cookies from card payloads", () => {
    const redacted = redactSecrets({
      apiKey: "super-secret-value",
      nested: { access_token: "abc123", safe: "hello" },
      list: ["Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abcdefghijkl"],
    });
    assert.equal(redacted.apiKey, "••redacted••");
    assert.equal(redacted.nested.access_token, "••redacted••");
    assert.equal(redacted.nested.safe, "hello");
    assert.ok(!JSON.stringify(redacted.list).includes("eyJhbGciOiJIUzI1NiJ9"));
  });

  it("masks payment methods down to the last four digits", () => {
    assert.equal(maskPaymentMethod("Visa 4111 1111 1111 1111"), "Visa •••• 1111");
    assert.equal(maskPaymentMethod("UPI rishabh@okhdfc"), "••••");
    assert.equal(maskPaymentMethod(undefined), "");
  });
});

describe("envelope validation", () => {
  const schema = resolveSchema("001");

  it("reports missing required fields instead of inventing them", () => {
    assert.ok(schema);
    const envelope = {
      taskId: "t-1",
      schemaId: schema.schemaId,
      kind: schema.kind,
      status: "completed",
      lifecycle: "completed",
      title: schema.title,
      steps: [],
      evidence: [],
      warnings: [],
      artifacts: [],
      updatedAt: Date.now(),
      data: { kind: "product", value: { products: [] } },
    };
    const result = validateEnvelope(envelope, schema);
    assert.equal(result.ok, false);
    assert.ok(result.missingRequired.length > 0);
  });

  it("passes when the required fields are present", () => {
    assert.ok(schema);
    const envelope = {
      taskId: "t-1",
      schemaId: schema.schemaId,
      kind: schema.kind,
      status: "completed",
      lifecycle: "completed",
      title: schema.title,
      steps: [],
      evidence: [],
      warnings: [],
      artifacts: [],
      updatedAt: Date.now(),
      data: {
        kind: "product",
        value: {
          products: [{ id: "p1", label: "Laptop", value: "Laptop" }],
          product_name: "Laptop 16GB",
          price: "80000 INR",
          seller: "Amazon",
          subtotal: "80000 INR",
          total: "80000 INR",
        },
      },
    };
    assert.equal(validateEnvelope(envelope, schema).ok, true);
  });
});
