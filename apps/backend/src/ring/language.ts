/**
 * OpenSlash Language Context Manager.
 *
 * Sits between STT and the AI Brain: detects the spoken language (including
 * mixed-language speech such as Hinglish), keeps the language context per
 * conversation thread, and supplies in-language notification phrases.
 * There is no TTS anywhere in OpenSlash: the user speaks, and every answer
 * is delivered as text in the app's notification centre.
 */
import { db, now, type Row } from "../db.js";

export interface LanguageContext {
  /** English name of the primary spoken language ("Hindi", "Hinglish", ...). */
  detected_language: string;
  /** Language every reply, question and notification body must use. */
  response_language: string;
  transcript_language: string;
  secondary_languages: string[];
  language_confidence: number;
  script_preference: string;
  multilingual_mode: boolean;
  language_code: string;
}

interface LangInfo {
  code: string;
  name: string;
  native: string;
  script: string;
}

const LANGS: Record<string, LangInfo> = {};
function add(lang: LangInfo, ...codes: string[]) {
  LANGS[lang.code] = lang;
  for (const code of codes) LANGS[code] = lang;
}
add({ code: "en", name: "English", native: "English", script: "Latin" }, "eng");
add({ code: "hi", name: "Hindi", native: "हिन्दी", script: "Devanagari" }, "hin");
add({ code: "es", name: "Spanish", native: "Español", script: "Latin" }, "spa");
add({ code: "fr", name: "French", native: "Français", script: "Latin" }, "fra", "fre");
add({ code: "de", name: "German", native: "Deutsch", script: "Latin" }, "deu", "ger");
add({ code: "ja", name: "Japanese", native: "日本語", script: "Japanese" }, "jpn");
add({ code: "ar", name: "Arabic", native: "العربية", script: "Arabic" }, "ara");
add({ code: "ta", name: "Tamil", native: "தமிழ்", script: "Tamil" }, "tam");
add({ code: "bn", name: "Bengali", native: "বাংলা", script: "Bengali" }, "ben");
add({ code: "mr", name: "Marathi", native: "मराठी", script: "Devanagari" }, "mar");
add({ code: "gu", name: "Gujarati", native: "ગુજરાતી", script: "Gujarati" }, "guj");
add({ code: "te", name: "Telugu", native: "తెలుగు", script: "Telugu" }, "tel");
add({ code: "kn", name: "Kannada", native: "ಕನ್ನಡ", script: "Kannada" }, "kan");
add({ code: "ml", name: "Malayalam", native: "മലയാളം", script: "Malayalam" }, "mal");
add({ code: "pa", name: "Punjabi", native: "ਪੰਜਾਬੀ", script: "Gurmukhi" }, "pan");
add({ code: "ur", name: "Urdu", native: "اردو", script: "Arabic" }, "urd");
add({ code: "zh", name: "Chinese", native: "中文", script: "Han" }, "zho", "chi", "cmn");
add({ code: "ko", name: "Korean", native: "한국어", script: "Hangul" }, "kor");
add({ code: "pt", name: "Portuguese", native: "Português", script: "Latin" }, "por");
add({ code: "it", name: "Italian", native: "Italiano", script: "Latin" }, "ita");
add({ code: "ru", name: "Russian", native: "Русский", script: "Cyrillic" }, "rus");
add({ code: "id", name: "Indonesian", native: "Bahasa Indonesia", script: "Latin" }, "ind");
add({ code: "tr", name: "Turkish", native: "Türkçe", script: "Latin" }, "tur");
add({ code: "nl", name: "Dutch", native: "Nederlands", script: "Latin" }, "nld", "dut");
add({ code: "pl", name: "Polish", native: "Polski", script: "Latin" }, "pol");
add({ code: "th", name: "Thai", native: "ไทย", script: "Thai" }, "tha");
add({ code: "vi", name: "Vietnamese", native: "Tiếng Việt", script: "Latin" }, "vie");
add({ code: "fa", name: "Persian", native: "فارسی", script: "Arabic" }, "fas", "per");
add({ code: "he", name: "Hebrew", native: "עברית", script: "Hebrew" }, "heb");
add({ code: "sw", name: "Swahili", native: "Kiswahili", script: "Latin" }, "swa");

function langFor(raw?: string | null): LangInfo | null {
  const code = String(raw ?? "").trim().toLowerCase();
  if (!code) return null;
  return LANGS[code] ?? LANGS[code.split(/[-_]/)[0] ?? ""] ?? null;
}

function scriptsOf(text: string): Set<string> {
  const found = new Set<string>();
  if (!text) return found;
  if (/[\u0900-\u097F]/.test(text)) found.add("Devanagari");
  if (/[\u0600-\u06FF\u0750-\u077F]/.test(text)) found.add("Arabic");
  if (/[\u0B80-\u0BFF]/.test(text)) found.add("Tamil");
  if (/[\u0980-\u09FF]/.test(text)) found.add("Bengali");
  if (/[\u0A80-\u0AFF]/.test(text)) found.add("Gujarati");
  if (/[\u0C00-\u0C7F]/.test(text)) found.add("Telugu");
  if (/[\u0C80-\u0CFF]/.test(text)) found.add("Kannada");
  if (/[\u0D00-\u0D7F]/.test(text)) found.add("Malayalam");
  if (/[\u0A00-\u0A7F]/.test(text)) found.add("Gurmukhi");
  if (/[\u3040-\u30FF]/.test(text)) found.add("Japanese");
  if (/[\uAC00-\uD7AF]/.test(text)) found.add("Hangul");
  if (/[\u4E00-\u9FFF]/.test(text)) found.add("Han");
  if (/[\u0400-\u04FF]/.test(text)) found.add("Cyrillic");
  if (/[A-Za-z]/.test(text)) found.add("Latin");
  return found;
}

const SCRIPT_LANG: Record<string, string> = {
  Devanagari: "hi", Arabic: "ar", Tamil: "ta", Bengali: "bn", Gujarati: "gu",
  Telugu: "te", Kannada: "kn", Malayalam: "ml", Gurmukhi: "pa",
  Japanese: "ja", Hangul: "ko", Han: "zh", Cyrillic: "ru",
};

/** Build a language context from an STT result or typed transcript. */
export function detectLanguage(input: {
  text?: string;
  languageCode?: string | null;
  languageConfidence?: number;
  multilingual?: boolean;
}): LanguageContext {
  const text = String(input.text ?? "");
  const scripts = scriptsOf(text);
  const provided = langFor(input.languageCode);
  let info = provided;
  // No STT language code, or a mismatch with the actual script: use the script.
  const dominant = [...scripts].find((s) => s !== "Latin");
  if (!info) {
    info = dominant ? langFor(SCRIPT_LANG[dominant]) : langFor("en");
  } else if (dominant && info.script === "Latin") {
    info = langFor(SCRIPT_LANG[dominant]) ?? info;
  }
  if (!info) info = langFor("en")!;

  // Mixed-language speech: e.g. Hindi (Devanagari) with English words, or the
  // recogniser returns a non-Latin language while the transcript is Latin
  // script (romanised Hindi/Urdu -> "Hinglish").
  const latinWords = (text.match(/[A-Za-z]{2,}/g) ?? []).length;
  const nativeWords = (text.match(/[^\sA-Za-z0-9.,!?'"():;\-]+/g) ?? []).length;
  const secondary: string[] = [];
  let multilingual = input.multilingual === true;
  let detected = info.name;
  let response = info.name;
  let script = info.script;
  let code = info.code;

  if (info.code === "hi" && scripts.has("Latin") && !scripts.has("Devanagari") && latinWords >= 2) {
    // Romanised Hindi / Urdu mixed with English.
    detected = "Hinglish";
    response = "Hinglish (Hindi + English, Latin script)";
    script = "Latin";
    multilingual = true;
    secondary.push("English");
  } else if (info.script !== "Latin" && latinWords >= 2 && nativeWords >= 1) {
    multilingual = true;
    if (!secondary.includes("English")) secondary.push("English");
  } else if (scripts.size > 1 && latinWords >= 1 && nativeWords >= 1) {
    multilingual = true;
    if (!secondary.includes("English")) secondary.push("English");
  }
  if (input.multilingual === true && !secondary.length && info.code !== "en") secondary.push("English");

  return {
    detected_language: detected,
    response_language: response,
    transcript_language: detected,
    secondary_languages: secondary,
    language_confidence: Number.isFinite(input.languageConfidence)
      ? Math.max(0, Math.min(1, Math.round(Number(input.languageConfidence) * 100) / 100))
      : provided ? 0.9 : 0.7,
    script_preference: script,
    multilingual_mode: multilingual,
    language_code: code,
  };
}

/** Coerce an untrusted object into a valid LanguageContext (or null). */
export function asLanguageContext(raw: unknown): LanguageContext | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const code = String(o.language_code ?? o.code ?? "").slice(0, 12);
  const info = langFor(code);
  if (!info) return null;
  const secondary = Array.isArray(o.secondary_languages)
    ? o.secondary_languages.map((x) => String(x).slice(0, 40)).slice(0, 4)
    : [];
  return {
    detected_language: String(o.detected_language ?? info.name).slice(0, 60),
    response_language: String(o.response_language ?? info.name).slice(0, 80),
    transcript_language: String(o.transcript_language ?? info.name).slice(0, 60),
    secondary_languages: secondary,
    language_confidence: Math.max(0, Math.min(1, Number(o.language_confidence) || 0.8)),
    script_preference: String(o.script_preference ?? info.script).slice(0, 30),
    multilingual_mode: o.multilingual_mode === true || secondary.length > 0,
    language_code: info.code,
  };
}

/** Prompt block that keeps the Brain, its questions and confirmations in-language. */
export function languagePrompt(ctx: LanguageContext): string[] {
  const mixed = ctx.multilingual_mode
    ? ` The user mixes languages${ctx.secondary_languages.length ? ` (${ctx.secondary_languages.join(", ")})` : ""}; reply in the same natural mix, the way they speak.`
    : "";
  return [
    `The user's language for this request is ${ctx.response_language} (${ctx.detected_language}, script: ${ctx.script_preference}).${mixed}`,
    "Always answer in that same language and script: the reply, any clarification question, approval wording and confirmation shown in the notification centre. Keep names, contacts, brands and product names as spoken/without translating them.",
    "Never translate the user's request into English as an intermediate step; understand the original language directly. Only structured API parameters (dates, ISO times, offsets, ids, email addresses) use their schema format.",
    "If something essential is missing, ask a short clarification question in the user's language instead of guessing.",
  ];
}

/* ---- per-thread context store ---------------------------------------- */

db.exec(`
  CREATE TABLE IF NOT EXISTS slash_language_context (
    thread_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    context_json TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
`);

export function threadLanguage(userId: string, threadId: string): LanguageContext | null {
  try {
    const row = db
      .prepare("SELECT context_json FROM slash_language_context WHERE thread_id = ? AND user_id = ?")
      .get(threadId, userId) as Row | undefined;
    if (!row) return null;
    return asLanguageContext(JSON.parse(String(row.context_json)));
  } catch {
    return null;
  }
}

export function saveThreadLanguage(userId: string, threadId: string, ctx: LanguageContext): void {
  try {
    db.prepare(
      `INSERT INTO slash_language_context (thread_id, user_id, context_json, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(thread_id) DO UPDATE SET context_json = excluded.context_json, updated_at = excluded.updated_at
       WHERE slash_language_context.user_id = excluded.user_id`,
    ).run(threadId, userId, JSON.stringify(ctx), now());
  } catch {
    /* context is best-effort; the reply language still follows the prompt */
  }
}

/**
 * Resolve the language for a request: a fresh detection wins, otherwise the
 * thread's stored response language is kept; script changes start a new one.
 */
export function resolveThreadLanguage(
  userId: string,
  threadId: string,
  incoming: LanguageContext | null,
  text: string,
): LanguageContext {
  const stored = threadLanguage(userId, threadId);
  const detected = detectLanguage({ text });
  let ctx: LanguageContext;
  if (incoming) {
    ctx = incoming;
    // Correct an obvious script mismatch from the typed/spoken text.
    if (detected.script_preference !== "Latin" && incoming.script_preference === "Latin") ctx = detected;
  } else if (!stored) {
    ctx = detected;
  } else if (detected.script_preference !== "Latin" && detected.language_code !== stored.language_code) {
    ctx = detected;
  } else if (stored.language_code !== "en" || detected.language_code === "en") {
    // Keep the conversation's language for short follow-ups in English script.
    ctx = { ...stored, ...(detected.multilingual_mode && !stored.multilingual_mode
      ? { multilingual_mode: true, secondary_languages: [...new Set([...stored.secondary_languages, ...detected.secondary_languages])] }
      : {}) };
  } else {
    ctx = detected;
  }
  saveThreadLanguage(userId, threadId, ctx);
  return ctx;
}

/* ---- in-language notification titles ---------------------------------- */

type PhraseKey =
  | "approval_required" | "task_completed" | "task_failed" | "question"
  | "answer_ready" | "all_steps" | "task_cancelled";

const EN: Record<PhraseKey, string> = {
  approval_required: "Approval required",
  task_completed: "Task completed",
  task_failed: "Task needs attention",
  question: "Question for you",
  answer_ready: "Answer ready",
  all_steps: "All steps completed",
  task_cancelled: "Task cancelled",
};

const PHRASES: Record<string, Partial<Record<PhraseKey, string>>> = {
  hi: {
    approval_required: "आपकी अनुमति चाहिए",
    task_completed: "काम पूरा हुआ",
    task_failed: "काम में ध्यान देना है",
    question: "आपके लिए सवाल",
    answer_ready: "जवाब तैयार है",
    all_steps: "सभी स्टेप पूरे हुए",
    task_cancelled: "काम रद्द किया गया",
  },
  es: {
    approval_required: "Se necesita tu aprobación",
    task_completed: "Tarea completada",
    task_failed: "La tarea necesita atención",
    question: "Pregunta para ti",
    answer_ready: "Respuesta lista",
    all_steps: "Todos los pasos completados",
    task_cancelled: "Tarea cancelada",
  },
  fr: {
    approval_required: "Approbation requise",
    task_completed: "Tâche terminée",
    task_failed: "La tâche demande votre attention",
    question: "Question pour vous",
    answer_ready: "Réponse prête",
    all_steps: "Toutes les étapes sont terminées",
    task_cancelled: "Tâche annulée",
  },
  de: {
    approval_required: "Bestätigung erforderlich",
    task_completed: "Aufgabe erledigt",
    task_failed: "Aufgabe braucht Aufmerksamkeit",
    question: "Frage an dich",
    answer_ready: "Antwort bereit",
    all_steps: "Alle Schritte erledigt",
    task_cancelled: "Aufgabe abgebrochen",
  },
  ja: {
    approval_required: "承認が必要です",
    task_completed: "タスクが完了しました",
    task_failed: "確認が必要です",
    question: "質問があります",
    answer_ready: "回答の準備ができました",
    all_steps: "すべての手順が完了しました",
    task_cancelled: "タスクをキャンセルしました",
  },
  ar: {
    approval_required: "الموافقة مطلوبة",
    task_completed: "اكتملت المهمة",
    task_failed: "المهمة تحتاج إلى انتباه",
    question: "سؤال لك",
    answer_ready: "الإجابة جاهزة",
    all_steps: "اكتملت جميع الخطوات",
    task_cancelled: "تم إلغاء المهمة",
  },
  ta: {
    approval_required: "உங்கள் ஒப்புதல் தேவை",
    task_completed: "பணி முடிந்தது",
    task_failed: "பணிக்கு கவனம் தேவை",
    question: "உங்களுக்கான கேள்வி",
    answer_ready: "பதில் தயார்",
    all_steps: "அனைத்து படிகளும் முடிந்தன",
    task_cancelled: "பணி ரத்து செய்யப்பட்டது",
  },
  bn: {
    approval_required: "আপনার অনুমতি দরকার",
    task_completed: "কাজ সম্পন্ন হয়েছে",
    task_failed: "কাজে মনোযোগ দরকার",
    question: "আপনার জন্য একটি প্রশ্ন",
    answer_ready: "উত্তর প্রস্তুত",
    all_steps: "সব ধাপ সম্পন্ন হয়েছে",
    task_cancelled: "কাজ বাতিল হয়েছে",
  },
};

export function languagePhrase(ctx: LanguageContext | undefined, key: PhraseKey): string {
  if (!ctx) return EN[key];
  if (ctx.language_code === "hi" && ctx.detected_language === "Hinglish") {
    const hinglish: Partial<Record<PhraseKey, string>> = {
      approval_required: "Aapki approval chahiye",
      task_completed: "Kaam ho gaya",
      task_failed: "Kaam mein dhyan dena hai",
      question: "Aapke liye ek sawaal",
      answer_ready: "Jawab taiyar hai",
      all_steps: "Sab steps poore hue",
      task_cancelled: "Kaam cancel ho gaya",
    };
    return hinglish[key] ?? EN[key];
  }
  return PHRASES[ctx.language_code]?.[key] ?? EN[key];
}
