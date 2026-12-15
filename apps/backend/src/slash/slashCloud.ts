/**
 * The shared conversation store in Supabase.
 *
 * The backend already keeps every conversation in local SQLite
 * (`slash_threads`) and the apps sync through it. This module mirrors those
 * threads into Supabase so the cloud is the single source of truth that the
 * desktop, the phone and the Master Panel all see.
 *
 * Rules:
 * - A cloud failure never fails the caller's request. The local database
 *   stays the offline truth and the next sync repairs the cloud copy.
 * - Nothing secret is written: only the conversation title, the message
 *   text and non-sensitive metadata.
 */

import { isSupabaseConfigured, sbRest, ensureSupabaseUser } from "../supabase.js";

export interface CloudMessage {
  id?: string;
  role?: string;
  content?: string;
  at?: number;
  rating?: number;
  attachments?: unknown[];
  imagePath?: string;
}

export interface CloudThread {
  threadId: string;
  deviceId: string;
  title: string;
  messages: CloudMessage[];
  updatedAt: number;
}

interface ConversationRow {
  id: string;
  conversation_id: string;
  title: string;
  last_device_id: string;
  message_count: number;
  updated_at: string;
}

interface MessageRow {
  message_id: string;
  role: string;
  content: string;
  metadata: Record<string, unknown>;
  seq: number;
}

/** The cloud identity for a local account, or null when Supabase is off. */
async function cloudUserId(email: string): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  if (!email.trim()) return null;
  return (await ensureSupabaseUser(email, "")) ?? null;
}

/**
 * Write a conversation and its messages to Supabase.
 *
 * The conversation row is upserted on `conversation_id`; the messages are
 * replaced wholesale so the cloud never keeps a message the device has
 * already removed. The local account id is stored alongside the cloud id so
 * a device without a Supabase session can still find its own rows.
 */
export async function mirrorThreadToCloud(
  localUserId: string,
  email: string,
  thread: CloudThread,
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const userId = await cloudUserId(email);
    const nowIso = new Date(thread.updatedAt || Date.now()).toISOString();

    const conversation = await sbRest<ConversationRow>(
      "slash_conversations",
      "?on_conflict=conversation_id&select=id,conversation_id,message_count,updated_at",
      {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=representation",
        body: {
          conversation_id: thread.threadId,
          user_id: userId,
          local_user_id: localUserId,
          title: thread.title.slice(0, 200),
          last_device_id: thread.deviceId.slice(0, 120),
          message_count: thread.messages.length,
          created_at: nowIso,
          updated_at: nowIso,
        },
      },
    );
    const row = Array.isArray(conversation) ? conversation[0] : conversation;
    const conversationUuid = row?.id;
    if (!conversationUuid) return false;

    const existing = await sbRest<MessageRow[]>(
      "slash_messages",
      `?conversation_id=eq.${conversationUuid}&select=message_id`,
    );

    const wanted = new Set(thread.messages.map((m) => String(m.id ?? "")));
    const stale = (existing ?? [])
      .map((m) => String(m.message_id ?? ""))
      .filter((id) => id && !wanted.has(id));

    if (stale.length) {
      await sbRest("slash_messages", `?conversation_id=eq.${conversationUuid}&message_id=in.(${stale.join(",")})`, {
        method: "DELETE",
      });
    }

    const rows = thread.messages
      .map((m, index) => ({
        conversation_id: conversationUuid,
        message_id: String(m.id ?? `m${index}`),
        role: String(m.role ?? "assistant").slice(0, 20),
        content: String(m.content ?? ""),
        metadata: {
          rating: Number(m.rating ?? 0),
          attachments: Array.isArray(m.attachments) ? m.attachments.slice(0, 20).map(String) : [],
          imagePath: m.imagePath ? String(m.imagePath).slice(0, 400) : "",
          at: Number(m.at ?? 0),
        },
        seq: index,
        created_at: new Date(Number(m.at ?? Date.now())).toISOString(),
      }))
      .filter((r) => r.message_id.length > 0);

    if (rows.length) {
      await sbRest("slash_messages", "?on_conflict=conversation_id,message_id", {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=minimal",
        body: rows,
      });
    }

    await sbRest(
      "slash_conversations",
      `?id=eq.${conversationUuid}`,
      {
        method: "PATCH",
        body: {
          title: thread.title.slice(0, 200),
          last_device_id: thread.deviceId.slice(0, 120),
          message_count: thread.messages.length,
          updated_at: nowIso,
        },
      },
    );
    return true;
  } catch {
    // A cloud outage must never break the device that is writing.
    return false;
  }
}

/**
 * Read a local account's conversations from Supabase. Returns an empty list
 * when Supabase is not configured or not reachable.
 */
export async function readThreadsFromCloud(
  localUserId: string,
  since: number,
): Promise<CloudThread[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const sinceIso = new Date(since || 0).toISOString();
    const conversations = await sbRest<ConversationRow[]>(
      "slash_conversations",
      `?local_user_id=eq.${encodeURIComponent(localUserId)}&updated_at=gt.${sinceIso}&select=id,conversation_id,title,last_device_id,message_count,updated_at&order=updated_at.desc&limit=100`,
    );
    if (!conversations?.length) return [];

    const threads: CloudThread[] = [];
    for (const c of conversations) {
      const rows = await sbRest<MessageRow[]>(
        "slash_messages",
        `?conversation_id=eq.${c.id}&select=message_id,role,content,metadata,seq&order=seq.asc&limit=500`,
      );
      const messages = (rows ?? []).map((r) => ({
        id: String(r.message_id ?? ""),
        role: String(r.role ?? "assistant"),
        content: String(r.content ?? ""),
        at: Number(r.metadata?.at ?? 0),
        rating: Number(r.metadata?.rating ?? 0),
        attachments: Array.isArray(r.metadata?.attachments) ? (r.metadata.attachments as string[]) : [],
        imagePath: r.metadata?.imagePath ? String(r.metadata.imagePath) : undefined,
      }));
      threads.push({
        threadId: String(c.conversation_id ?? ""),
        deviceId: String(c.last_device_id ?? ""),
        title: String(c.title ?? ""),
        messages,
        updatedAt: new Date(c.updated_at ?? Date.now()).getTime(),
      });
    }
    return threads;
  } catch {
    return [];
  }
}
