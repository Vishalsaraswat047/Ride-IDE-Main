/* OpenSlash Virtual Ring simulator client.
 * Hardware abstraction: VirtualAdapter (browser mic/touch/simulated
 * battery+haptics) is the only adapter live today; PhysicalAdapter has
 * the identical surface for the future BLE ring (throws until hardware
 * exists — never faked). All AI/voice/execution happens server-side. */
"use strict";
const $ = (id) => document.getElementById(id);
const QUICK_ACTION = "mute"; // double-tap behavior (configurable)

const HAPTICS = {
  activate: [25],
  notify: [25, 60, 25],
  alert: [140],
  approval: [40, 55, 40, 55, 40],
  done: [30, 50, 30],
  error: [90, 60, 90, 60, 180],
  cancel: [45],
};

function logLine(msg) {
  const li = document.createElement("li");
  li.textContent = msg;
  const ul = $("devLog");
  ul.prepend(li);
  while (ul.children.length > 40) ul.lastChild.remove();
}
function lastExchange(obj) {
  $("devLast").textContent = typeof obj === "string" ? obj : JSON.stringify(obj).slice(0, 900);
}
let toastTimer = null;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}

// ── Virtual device adapter (browser mic + touch + simulated battery) ──────
class VirtualAdapter {
  constructor() {
    this.stream = null;
    this.recorder = null;
    this.chunks = [];
    this.analyser = null;
    this.audioCtx = null;
    this.level = 87;
    this.charging = false;
  }
  async startMic() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", ""].find(
      (m) => !m || (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)),
    );
    this.recorder = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
    this.chunks = [];
    this.recorder.ondataavailable = (e) => { if (e.data && e.data.size) this.chunks.push(e.data); };
    const Ctor = window.AudioContext || window.webkitAudioContext;
    this.audioCtx = new Ctor();
    const src = this.audioCtx.createMediaStreamSource(this.stream);
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 512;
    src.connect(this.analyser);
    this.recorder.start(200);
    return mime || "audio/webm";
  }
  rms() {
    if (!this.analyser) return 0;
    const data = new Uint8Array(this.analyser.fftSize);
    this.analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const v of data) { const d = (v - 128) / 128; sum += d * d; }
    return Math.sqrt(sum / data.length);
  }
  async stopMic() {
    const rec = this.recorder;
    this.recorder = null;
    if (rec && rec.state !== "inactive") {
      await new Promise((res) => { rec.onstop = res; try { rec.stop(); } catch { res(); } });
    }
    this.teardownTracks();
    if (!this.chunks.length) return null;
    return new Blob(this.chunks, { type: rec ? rec.mimeType : "audio/webm" });
  }
  cancelMic() {
    try { this.recorder?.stop(); } catch {}
    this.recorder = null;
    this.chunks = [];
    this.teardownTracks();
  }
  teardownTracks() {
    if (this.stream) for (const t of this.stream.getTracks()) t.stop();
    this.stream = null;
    if (this.audioCtx) { void this.audioCtx.close().catch(() => {}); this.audioCtx = null; }
    this.analyser = null;
  }
  vibrate(pattern) {
    try { navigator.vibrate?.(pattern); } catch {}
    const ring = $("ring");
    ring.classList.remove("hapticPulse");
    void ring.offsetWidth;
    ring.classList.add("hapticPulse");
    logLine("haptic " + JSON.stringify(pattern));
  }
}

/* Physical ring adapter — same surface, real hardware later (BLE mic,
 * touch/gesture events, real battery, real haptic motor). Deliberately
 * throws: pretending hardware exists would fake the whole point. */
class PhysicalAdapter {
  async startMic() { throw new Error("physical ring not connected (BLE adapter pending)"); }
  async stopMic() { throw new Error("physical ring not connected (BLE adapter pending)"); }
  cancelMic() {}
  rms() { return 0; }
  vibrate() { throw new Error("physical ring not connected (BLE adapter pending)"); }
}

const adapter = new VirtualAdapter();
void PhysicalAdapter;

// ── Cloud client (device session; keys never leave the backend) ───────────
let cfg = null;
let dev = null;
try { dev = JSON.parse(localStorage.getItem("ring.device.v1") || "null"); } catch { dev = null; }
let threadId = localStorage.getItem("ring.threadId") || "";
let devSecret = localStorage.getItem("ring.devSecret") || "";

function authHeaders(extra) {
  const h = { ...(extra || {}) };
  if (dev) { h["x-ring-device"] = dev.deviceId; h["x-ring-token"] = dev.linkToken; }
  return h;
}
async function api(path, body, extraHeaders) {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: authHeaders({ "Content-Type": "application/json", ...(extraHeaders || {}) }),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  lastExchange({ path, status: res.status, body: json ?? text.slice(0, 400) });
  if (!res.ok) throw new Error(json?.error || `http_${res.status}`);
  return json;
}
async function registerDevice() {
  const secret = devSecret || cfg?.devSecret || "";
  if (!secret) { toast("No dev secret — paste it in the dev panel field below"); return null; }
  const res = await fetch("/api/ring/devices/register", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-ring-dev-secret": secret },
    body: JSON.stringify({ name: "OpenSlash Ring (virtual)", deviceId: dev?.deviceId || undefined }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) { logLine("register failed: " + (json.error || res.status)); return null; }
  dev = { deviceId: json.deviceId, linkToken: json.linkToken };
  localStorage.setItem("ring.device.v1", JSON.stringify(dev));
  localStorage.setItem("ring.devSecret", secret);
  devSecret = secret;
  $("devIdField").value = dev.deviceId;
  logLine("device registered " + dev.deviceId);
  return dev;
}

// ── State machine (14 ring states) ─────────────────────────────────────────
const STATE_LABELS = {
  disconnected: "Disconnected",
  connected: "Connected",
  idle: "Idle — tap the ring to talk",
  activating: "Activating…",
  listening: "Listening… just talk",
  processing: "Processing audio…",
  thinking: "Thinking…",
  executing: "Working on it…",
  waiting_for_approval: "Approval required",
  speaking: "Speaking…",
  completed: "Done",
  failed: "Something failed",
  muted: "Muted — microphone off",
  reconnecting: "Reconnecting…",
};
let state = "disconnected";
let muted = false;
let power = true;
let currentTaskId = null;
const spokenTasks = new Set();

function setState(next, detail) {
  state = next;
  document.body.dataset.state = next;
  $("stateLabel").textContent = STATE_LABELS[next] || next;
  $("connPill").textContent =
    next === "disconnected" ? "● disconnected" :
    next === "reconnecting" ? "● reconnecting…" : "● connected";
  $("connPill").classList.toggle("on", next !== "disconnected" && next !== "reconnecting");
  $("cancelBtn").hidden = !(next === "listening" || next === "activating");
  if (detail) logLine(`state ${next}: ${detail}`);
}
function haptic(name) { adapter.vibrate(HAPTICS[name] || 25); }

// ── Voice capture flow ─────────────────────────────────────────────────────
let captureMode = null; // "tap" | "hold"
let silenceTimer = null;
let heardSpeech = false;
let waveRaf = 0;

function drawWave() {
  const bars = $("wave").children;
  const rms = adapter.rms ? adapter.rms() : 0;
  for (let i = 0; i < bars.length; i++) {
    const v = state === "speaking"
      ? 5 + Math.abs(Math.sin(Date.now() / 180 + i)) * 14
      : Math.min(24, 3 + rms * 260 * (0.5 + Math.abs(Math.sin(i * 1.7 + Date.now() / 300)) * 0.7));
    bars[i].style.height = v.toFixed(1) + "px";
  }
  if (state === "listening" || state === "speaking") waveRaf = requestAnimationFrame(drawWave);
}
function startWave() { cancelAnimationFrame(waveRaf); drawWave(); }

async function startListening(mode) {
  if (!power) { toast("Ring is powered off"); return; }
  if (!dev) { toast("Ring not registered yet"); return; }
  if (muted) { setState("muted"); toast("Microphone is muted"); return; }
  if (state === "listening" || state === "activating") return;
  captureMode = mode;
  heardSpeech = false;
  setState("activating");
  haptic("activate");
  try {
    await adapter.startMic();
  } catch (e) {
    logLine("mic error: " + e.message);
    setState("failed", "microphone unavailable");
    haptic("error");
    $("transcript").textContent = "Microphone unavailable — allow mic access, or type a command below.";
    return;
  }
  setState("listening");
  startWave();
  clearInterval(silenceTimer);
  silenceTimer = setInterval(() => {
    if (captureMode !== "tap" || state !== "listening") return;
    const r = adapter.rms ? adapter.rms() : 0;
    if (r > 0.02) heardSpeech = true;
    if (heardSpeech && r < 0.006) {
      // ~900ms of quiet after speech (polled): submit like desktop Live.
      if (!silenceTimer._quiet) silenceTimer._quiet = Date.now();
      else if (Date.now() - silenceTimer._quiet > 900) { clearInterval(silenceTimer); void submitCapture(); }
    } else {
      silenceTimer._quiet = 0;
    }
  }, 120);
}

async function submitCapture() {
  clearInterval(silenceTimer);
  silenceTimer = null;
  if (state !== "listening" && state !== "activating") return;
  captureMode = null;
  setState("processing");
  const blob = await adapter.stopMic();
  cancelAnimationFrame(waveRaf);
  if (!blob || blob.size === 0) { setState("idle"); return; }
  let transcript = "";
  try {
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const out = await api("/api/ring/transcribe", {
      audioBase64: btoa(bin),
      mimeType: blob.type || "audio/webm",
    });
    transcript = String(out?.text ?? "").trim();
  } catch (e) {
    logLine("transcribe failed: " + e.message);
    setState("failed", "transcription failed");
    haptic("error");
    $("transcript").textContent = "Transcription failed (" + e.message + ") — type the command below.";
    return;
  }
  if (!transcript) { setState("idle"); $("transcript").textContent = "Didn't catch that — tap and try again."; return; }
  $("transcript").textContent = "“" + transcript + "”";
  await sendCommand(transcript);
}

function cancelListening() {
  clearInterval(silenceTimer);
  silenceTimer = null;
  captureMode = null;
  adapter.cancelMic();
  cancelAnimationFrame(waveRaf);
  haptic("cancel");
  $("transcript").textContent = "";
  setState(muted ? "muted" : "idle", "cancelled");
}

async function speak(text) {
  if (!text) return;
  setState("speaking");
  startWave();
  try {
    const res = await fetch("/api/ring/tts", {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ text: String(text).slice(0, 1200) }),
    });
    if (!res.ok) throw new Error("tts " + res.status);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    await new Promise((resolve) => {
      const a = new Audio(url);
      a.onended = () => { URL.revokeObjectURL(url); resolve(); };
      a.onerror = () => { URL.revokeObjectURL(url); resolve(); };
      void a.play().catch(() => { URL.revokeObjectURL(url); resolve(); });
    });
  } catch (e) {
    // ElevenLabs TTS unavailable (e.g. key permission): browser voice is
    // the explicit last resort so the ring still speaks — never silent.
    logLine("elevenlabs tts unavailable (" + e.message + ") — browser voice fallback");
    try {
      if ("speechSynthesis" in window) {
        await new Promise((resolve) => {
          const u = new SpeechSynthesisUtterance(String(text).slice(0, 400));
          u.rate = 1;
          let done = false;
          const finish = () => { if (!done) { done = true; resolve(); } };
          u.onend = finish;
          u.onerror = finish;
          setTimeout(finish, 15000);
          window.speechSynthesis.speak(u);
        });
      }
    } catch { /* stay silent rather than loop errors */ }
  }
  cancelAnimationFrame(waveRaf);
}

async function sendCommand(text) {
  setState("thinking");
  haptic("notify");
  const idem = "ring-" + Date.now() + "-" + Math.random().toString(36).slice(2, 9);
  let r;
  try {
    r = await api("/api/ring/command", { transcript: text, threadId: threadId || undefined, idempotencyKey: idem });
  } catch (e) {
    setState("failed", e.message);
    haptic("error");
    $("replyText").textContent = "Cloud request failed: " + e.message;
    return;
  }
  if (r.threadId) { threadId = r.threadId; localStorage.setItem("ring.threadId", threadId); }
  currentTaskId = r.taskId || null;
  showTask(r, text);
  if (r.approvalRequired) {
    setState("waiting_for_approval", r.replyText);
    $("replyText").textContent = r.replyText;
    $("approvalCard").hidden = false;
    $("approvalSummary").textContent =
      (r.tool ? `${r.tool.appId}.${r.tool.actionId} ` : "") + JSON.stringify(r.tool?.args ?? {}).slice(0, 260);
    haptic("approval");
    await speak(r.replyText);
    if (state === "speaking") setState("waiting_for_approval");
    return;
  }
  await speak(r.replyText);
  if (r.state === "failed") { setState("failed"); haptic("error"); }
  else if (r.state === "running") { setState("executing", "desktop is performing it"); }
  else { setState("completed"); haptic("done"); }
  spokenTasks.add(r.taskId);
}

function showTask(r, titleOverride) {
  const card = $("taskCard");
  card.hidden = false;
  $("taskTitle").textContent = titleOverride || r.title || r.replyText || "";
  $("taskStatus").textContent = r.state || r.status || "";
  $("taskId").textContent = r.taskId || "";
  if (!r.approvalRequired) $("approvalCard").hidden = true;
}

// ── Approval ───────────────────────────────────────────────────────────────
async function decideApproval(allow) {
  if (!currentTaskId) return;
  $("approvalCard").hidden = true;
  setState("executing");
  try {
    const r = await api(`/api/ring/tasks/${currentTaskId}/approval`, { allow });
    $("replyText").textContent = r.replyText || "";
    await speak(r.replyText);
    if (r.state === "completed") { setState("completed"); haptic("done"); }
    else if (r.state === "cancelled") { setState("idle"); haptic("cancel"); }
    else { setState("failed"); haptic("error"); }
    spokenTasks.add(currentTaskId);
  } catch (e) {
    setState("failed", e.message);
    haptic("error");
    $("replyText").textContent = "Approval request failed: " + e.message;
  }
}
$("approveBtn").addEventListener("click", () => void decideApproval(true));
$("denyBtn").addEventListener("click", () => void decideApproval(false));

// ── Ring gestures ──────────────────────────────────────────────────────────
let downAt = 0;
let holdTimer = null;
let longPressed = false;
let lastTapAt = 0;
const ring = $("ring");
ring.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  ring.setPointerCapture?.(e.pointerId);
  downAt = Date.now();
  longPressed = false;
  clearTimeout(holdTimer);
  holdTimer = setTimeout(() => {
    if (state === "idle" || state === "connected" || state === "completed") {
      longPressed = true;
      logLine("long press → continuous");
      void startListening("hold");
    }
  }, 500);
});
ring.addEventListener("pointerup", () => {
  clearTimeout(holdTimer);
  const quick = Date.now() - lastTapAt < 350;
  if (longPressed) {
    longPressed = false;
    lastTapAt = Date.now();
    if (state === "listening") void submitCapture();
    return;
  }
  if (quick && state === "listening") {
    // Double-tap while listening = configured quick action (mute) + cancel.
    lastTapAt = 0;
    toggleMute();
    return;
  }
  lastTapAt = Date.now();
  if (state === "listening") { void submitCapture(); return; }
  if (state === "idle" || state === "connected" || state === "completed" || state === "muted") {
    if (muted) { setState("muted"); toast("Muted — unmute to talk (double-tap ring)"); return; }
    void startListening("tap");
  }
});
ring.addEventListener("pointercancel", () => {
  clearTimeout(holdTimer);
  if (longPressed && state === "listening") cancelListening();
  longPressed = false;
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (state === "listening" || state === "activating") cancelListening();
  }
});
$("cancelBtn").addEventListener("click", cancelListening);

// ── Mute ───────────────────────────────────────────────────────────────────
function toggleMute() {
  muted = !muted;
  $("muteBtn").textContent = muted ? "Unmute mic" : "Mute mic";
  $("devMute").textContent = muted ? "Unmute" : "Mute / unmute";
  if (muted) {
    if (state === "listening") cancelListening();
    setState("muted");
    logLine("microphone muted (capture stopped; cloud unaffected)");
  } else {
    setState("idle");
    logLine("microphone unmuted");
  }
}
$("muteBtn").addEventListener("click", toggleMute);

// ── Text fallback (typed commands take the identical cloud path) ──────────
$("textForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const inp = $("textInput");
  const v = inp.value.trim();
  if (!v || !dev) return;
  inp.value = "";
  $("transcript").textContent = "“" + v + "”";
  void sendCommand(v);
});

// ── Realtime (relay WS + poll fallback, dedupe + reconnect) ───────────────
let ws = null;
let wsBackoff = 1000;
const seenEvents = new Set();
function connectWs() {
  if (!dev || !power) return;
  try { ws?.close(); } catch {}
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const url = `${proto}://${location.host}/slash/link?deviceId=${encodeURIComponent(dev.deviceId)}&linkToken=${encodeURIComponent(dev.linkToken)}`;
  ws = new WebSocket(url);
  ws.onopen = () => {
    wsBackoff = 1000;
    logLine("ws connected");
    if (state === "disconnected" || state === "reconnecting") setState("idle");
    void pollCurrentTask();
  };
  ws.onmessage = (ev) => {
    let msg;
    try { msg = JSON.parse(String(ev.data)); } catch { return; }
    const key = `${msg.taskId || ""}:${msg.type}:${msg.at || ""}`;
    if (seenEvents.has(key)) return;
    seenEvents.add(key);
    if (seenEvents.size > 400) seenEvents.clear();
    if (msg.type === "task.update" && msg.taskId && msg.taskId === currentTaskId) {
      $("taskStatus").textContent = msg.status || "";
      logLine(`ws task.update ${msg.status}`);
      if (msg.status === "completed" && !spokenTasks.has(msg.taskId)) {
        spokenTasks.add(msg.taskId);
        setState("completed");
        haptic("done");
      } else if (msg.status === "failed") {
        setState("failed");
        haptic("error");
      }
    }
  };
  ws.onclose = () => {
    if (!power) return;
    setState("reconnecting");
    setTimeout(connectWs, wsBackoff);
    wsBackoff = Math.min(15000, wsBackoff * 2);
  };
  ws.onerror = () => { try { ws?.close(); } catch {} };
}
async function pollCurrentTask() {
  if (!currentTaskId || !dev) return;
  try {
    const r = await api(`/api/ring/tasks/${currentTaskId}`);
    $("taskStatus").textContent = r.task?.status || "";
    if (r.task?.status === "waiting_for_approval" && r.approval?.decision === "allowed") {
      // Approved on mobile: execute through the ring approval endpoint.
      await decideApproval(true);
      return;
    }
    // Desktop-executed tasks finish here: announce completion once.
    if (r.task?.status === "completed" && !spokenTasks.has(currentTaskId)) {
      spokenTasks.add(currentTaskId);
      $("replyText").textContent = r.task.resultSummary || "Done.";
      await speak(r.task.resultSummary || "Done.");
      setState("completed");
      haptic("done");
    } else if (r.task?.status === "failed" && !spokenTasks.has(currentTaskId)) {
      spokenTasks.add(currentTaskId);
      $("replyText").textContent = r.task.error || "Task failed.";
      setState("failed");
      haptic("error");
    }
  } catch { /* poll is best-effort */ }
}
setInterval(() => {
  if ((state === "waiting_for_approval" || state === "executing") && dev) void pollCurrentTask();
}, 4000);

// ── Battery simulation ─────────────────────────────────────────────────────
function renderBattery() {
  const lvl = Math.round(adapter.level);
  const bars = Math.round(lvl / 20);
  $("batteryPill").textContent = "▰".repeat(Math.max(0, bars)) + "▱".repeat(Math.max(0, 5 - bars)) + " " + lvl + "%" + (adapter.charging ? " ⚡" : "");
  $("batteryPill").classList.toggle("low", lvl < 20 && lvl >= 10);
  $("batteryPill").classList.toggle("critical", lvl < 10);
  $("devBattery").value = String(lvl);
  $("devBatteryVal").textContent = lvl + "%";
}
let lowWarned = false;
setInterval(() => {
  if (adapter.charging) adapter.level = Math.min(100, adapter.level + 1.5);
  else {
    const drain = state === "listening" ? 0.06 : state === "executing" ? 0.03 : 0.004;
    adapter.level = Math.max(0, adapter.level - drain);
  }
  if (adapter.level < 20 && !lowWarned) { lowWarned = true; haptic("alert"); toast("Ring battery low (" + Math.round(adapter.level) + "%)"); }
  if (adapter.level >= 25) lowWarned = false;
  renderBattery();
}, 1000);

// ── Dev panel ──────────────────────────────────────────────────────────────
$("devToggle").addEventListener("click", () => {
  const p = $("devPanel");
  p.hidden = !p.hidden;
  if (!p.hidden) void refreshHealth();
});
async function refreshHealth() {
  try {
    const h = await (await fetch("/ring/health")).json();
    logLine(`cloud model=${h.model} openrouter=${h.openrouterConfigured} elevenlabs=${h.elevenlabsConfigured}`);
    lastExchange(h);
  } catch (e) {
    logLine("health failed: " + e.message);
  }
}
$("devPower").addEventListener("click", () => {
  power = !power;
  $("devPower").textContent = power ? "Power off" : "Power on";
  if (!power) {
    cancelListening();
    try { ws?.close(); } catch {}
    setState("disconnected");
  } else {
    setState("connected");
    connectWs();
  }
});
$("devRegister").addEventListener("click", async () => {
  const d = await registerDevice();
  if (d) { setState("idle"); connectWs(); toast("Ring registered — same account as mobile"); }
});
$("devReconnect").addEventListener("click", () => { setState("reconnecting"); connectWs(); });
$("devNotify").addEventListener("click", () => { haptic("notify"); toast("Notification (simulated)"); });
$("devTap").addEventListener("click", () => {
  if (state === "listening") void submitCapture();
  else void startListening("tap");
});
$("devLong").addEventListener("click", () => void startListening("hold"));
$("devDouble").addEventListener("click", () => toggleMute());
$("devCancel").addEventListener("click", cancelListening);
$("devMute").addEventListener("click", toggleMute);
$("devHaptic").addEventListener("click", () => { for (const n of ["activate", "notify", "alert", "approval", "done", "error"]) haptic(n); });
$("devLowBatt").addEventListener("click", () => { adapter.level = 12; renderBattery(); });
$("devCharge").addEventListener("click", () => {
  adapter.charging = !adapter.charging;
  $("devCharge").textContent = "Charging: " + (adapter.charging ? "on" : "off");
});
$("devHealth").addEventListener("click", () => void refreshHealth());
$("devBattery").addEventListener("input", (e) => { adapter.level = Number(e.target.value); renderBattery(); });
$("devIdField").value = dev?.deviceId || "(not registered)";

// ── Init ───────────────────────────────────────────────────────────────────
(async () => {
  try { cfg = await (await fetch("/ring/config")).json(); } catch { cfg = {}; }
  logLine(`model=${cfg.model || "?"} openrouter=${cfg.openrouterConfigured} elevenlabs=${cfg.elevenlabsConfigured}`);
  if (!devSecret && cfg.devSecret) { devSecret = cfg.devSecret; localStorage.setItem("ring.devSecret", devSecret); }
  renderBattery();
  if (!dev && devSecret) {
    const d = await registerDevice();
    if (d) { setState("idle"); connectWs(); return; }
  }
  if (dev) {
    $("devIdField").value = dev.deviceId;
    setState("connected");
    connectWs();
    setTimeout(() => { if (state === "connected") setState("idle"); }, 600);
  } else {
    setState("disconnected");
    logLine("not registered — open dev panel → Register device");
  }
})();
