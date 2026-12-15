/**
 * Worker profile contracts: defaults, merge semantics, the agent prompt frame
 * and the fail-closed capability gates.
 *
 * The rules under test are the ones that make bot customization real: it must
 * merge without losing sections, produce agent instructions that carry the
 * worker's identity, tone, capability limits and permission limits, and gates
 * must default to off for the dangerous lanes.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultWorkerProfile,
  mergeWorkerProfile,
  workerSystemPrompt,
  isCapabilityEnabled,
  capabilityRefusal,
  DEFAULT_CAPABILITY_GATES,
} from "../dist/index.js";

function profileFor(template = "coding") {
  return defaultWorkerProfile({ id: "w-test", name: "Rex", face: "face-bot", template });
}

test("defaults derive role, capabilities and instructions from the template", () => {
  const p = profileFor("browser");
  assert.equal(p.identity.role, "Browser worker");
  assert.equal(p.capabilities.desktop, true);
  assert.equal(p.capabilities.terminal, false);
  assert.match(p.personality.instructions, /operate websites/i);
});

test("merge keeps untouched sections and takes the patched ones", () => {
  const base = profileFor("qa");
  const merged = mergeWorkerProfile(base, {
    identity: { ...base.identity, name: "Vera" },
    personality: { ...base.personality, tone: "formal" },
  });
  assert.equal(merged.identity.name, "Vera");
  assert.equal(merged.personality.tone, "formal");
  assert.equal(merged.capabilities.terminal, base.capabilities.terminal);
  assert.equal(merged.appearance.primary, base.appearance.primary);
});

test("merge tolerates a partial patch (older records need no migration)", () => {
  const merged = mergeWorkerProfile(profileFor("research"), { updatedAt: 42 });
  assert.equal(merged.updatedAt, 42);
  assert.equal(merged.identity.name, "Rex");
  assert.ok(merged.personality.instructions.length > 0);
});

test("the worker prompt carries identity, tone, behavior and limits", () => {
  const base = profileFor("coding");
  const p = mergeWorkerProfile(base, {
    personality: { ...base.personality, tone: "formal", instructions: "Prefer TypeScript." },
    permissions: { ...base.permissions, writeFiles: false, requireApproval: true, spendLimitUsd: 25 },
  });
  const prompt = workerSystemPrompt(p);
  assert.match(prompt, /You are Rex, the Coding worker\./);
  assert.match(prompt, /Prefer TypeScript\./);
  assert.match(prompt, /formal register/);
  assert.match(prompt, /Capabilities this worker may use: file access, terminal commands, MCP tools/);
  assert.match(prompt, /may NOT use: browser automation, application APIs, desktop computer-use/);
  assert.match(prompt, /File writes: NOT permitted/);
  assert.match(prompt, /\$25/);
});

test("a null profile produces no prompt frame", () => {
  assert.equal(workerSystemPrompt(null), "");
});

test("gates fail closed on the execution lanes that can act on the machine", () => {
  assert.equal(isCapabilityEnabled(null, "computerUse"), false);
  assert.equal(isCapabilityEnabled(null, "egressTunnel"), false);
  assert.equal(isCapabilityEnabled(null, "messages"), false);
  assert.equal(isCapabilityEnabled({ computerUse: { isOn: true } }, "computerUse"), true);
  assert.equal(isCapabilityEnabled({ computerUse: { isOn: false } }, "computerUse"), false);
});

test("a gate refusal names the lane and the fix", () => {
  assert.match(capabilityRefusal("computerUse"), /Desktop computer use/);
  assert.match(capabilityRefusal("meetings"), /Meeting participation/);
  assert.equal(DEFAULT_CAPABILITY_GATES.meetings.isOn, true);
});