//! Server-side creative rendering for the phone.
//!
//! The phone has no ffmpeg, no Chromium and no office writer, so a request like
//! "make a 30-second launch video" could only ever be answered with prose. This
//! route is the missing half: the phone sends a storyboard/deck/workbook spec
//! and gets a real, downloadable file back.
//!
//! Rendering happens in `@ride/creative` (React + Remotion for video, docx /
//! pptxgenjs / exceljs for office files). The engine is loaded lazily and only
//! when someone asks for a render, so a server without the heavy dependencies
//! still boots — it answers 503 with the reason instead of pretending.

import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { FastifyInstance } from "fastify";

const KINDS = new Set(["pptx", "docx", "xlsx", "video", "motion"]);

/**
 * Base64 in JSON costs ~33%, and the phone holds the decoded bytes in memory.
 * A 1080p minute of video is well past this; the honest answer is to render
 * that on the desktop rather than hand the phone a 40 MB payload.
 */
const MAX_OUTPUT_BYTES = 24 * 1024 * 1024;

function reason(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

let enginePromise: Promise<typeof import("@ride/creative")> | null = null;

async function engine(): Promise<typeof import("@ride/creative")> {
  if (!enginePromise) {
    enginePromise = import("@ride/creative");
    enginePromise.catch(() => {
      enginePromise = null;
    });
  }
  return enginePromise;
}

export async function registerSlashRenderRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/slash/render", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const body = (req.body ?? {}) as { kind?: string; spec?: unknown; name?: string };
    const kind = String(body.kind ?? "").toLowerCase();
    if (!KINDS.has(kind)) {
      return reply.code(400).send({ error: "kind must be one of pptx, docx, xlsx, video, motion" });
    }

    let creative: typeof import("@ride/creative");
    try {
      creative = await engine();
    } catch (err) {
      return reply.code(503).send({
        error: `The render engine is not available on this server (${reason(err)}). Render on Slash Desktop instead.`,
      });
    }

    const dir = await mkdtemp(join(tmpdir(), "slash-render-"));
    try {
      const result = await creative.renderArtifact({
        kind: kind as "pptx" | "docx" | "xlsx" | "video" | "motion",
        spec: body.spec,
        outputDir: dir,
        basename: typeof body.name === "string" ? body.name : undefined,
      });
      if (result.bytes > MAX_OUTPUT_BYTES) {
        return reply.code(413).send({
          error: `That render is ${(result.bytes / 1048576).toFixed(1)} MB, too large to send to a phone. Use a shorter video or render on the desktop.`,
        });
      }
      const bytes = await readFile(result.path);
      return {
        ok: true,
        name: result.filename,
        mime: result.mime,
        bytes: result.bytes,
        durationSec: result.durationSec ?? null,
        dataB64: bytes.toString("base64"),
      };
    } catch (err) {
      // A bad spec is the caller's fault and the message says exactly why
      // (missing scene title, unknown kind, empty sheet…), never a stack trace.
      return reply.code(422).send({ error: `Render failed: ${reason(err)}` });
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  });
}
