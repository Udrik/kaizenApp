"use client";

/**
 * Sincronización local ⇄ Supabase.
 *
 * - Sin credenciales (NEXT_PUBLIC_SUPABASE_URL / ANON_KEY) no hace nada: la app
 *   funciona 100 % en local con localStorage.
 * - Con sesión iniciada: al entrar descarga los datos remotos (si existen) o sube
 *   los locales; después sube cada cambio con un pequeño retardo.
 * Esquema: supabase/migrations/0001_init.sql
 */
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { useEffect } from "react";
import { create } from "zustand";
import { DEFAULT_PREFS, getSnapshot, useStore, type DataSnapshot } from "../store";
import { getSupabase } from "./client";

type Status = "disabled" | "signed_out" | "syncing" | "synced" | "error";

export const useSyncStatus = create<{
  status: Status;
  user: User | null;
  lastSyncedAt: string | null;
  error: string | null;
}>(() => ({ status: "disabled", user: null, lastSyncedAt: null, error: null }));

/** Colecciones en orden de dependencia (padres primero). */
const TABLES = [
  ["goals", "goals"],
  ["phases", "phases"],
  ["milestones", "milestones"],
  ["actions", "actions"],
  ["habits", "habits"],
  ["logs", "habit_logs"],
  ["events", "activity_events"],
  ["reviews", "weekly_reviews"],
] as const;

type Collection = (typeof TABLES)[number][0];

const toSnake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

function toRow(obj: object, userId: string) {
  const row: Record<string, unknown> = { user_id: userId };
  for (const [k, v] of Object.entries(obj)) row[toSnake(k)] = v;
  return row;
}

function fromRow<T>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) if (k !== "user_id") out[toCamel(k)] = v;
  return out as T;
}

async function pull(sb: SupabaseClient, userId: string): Promise<DataSnapshot | null> {
  const results = await Promise.all(
    TABLES.map(([, table]) => sb.from(table).select("*").eq("user_id", userId)),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
  const prefsRes = await sb.from("preferences").select("*").eq("user_id", userId).maybeSingle();
  if (prefsRes.error) throw prefsRes.error;

  const snap = { prefs: DEFAULT_PREFS } as DataSnapshot;
  TABLES.forEach(([key], i) => {
    (snap[key] as unknown[]) = (results[i].data ?? []).map((r) => fromRow(r));
  });
  if (prefsRes.data) snap.prefs = { ...DEFAULT_PREFS, ...fromRow(prefsRes.data) };
  const empty = TABLES.every(([key]) => (snap[key] as unknown[]).length === 0);
  return empty && !prefsRes.data ? null : snap;
}

async function push(sb: SupabaseClient, userId: string, snap: DataSnapshot) {
  // 1) borrados (hijos primero) para no chocar con restricciones únicas
  for (const [key, table] of [...TABLES].reverse()) {
    const ids = (snap[key as Collection] as { id: string }[]).map((o) => o.id);
    let q = sb.from(table).delete().eq("user_id", userId);
    if (ids.length) q = q.not("id", "in", `(${ids.join(",")})`);
    const { error } = await q;
    if (error) throw error;
  }
  // 2) altas y cambios (padres primero)
  for (const [key, table] of TABLES) {
    const rows = (snap[key as Collection] as object[]).map((o) => toRow(o, userId));
    if (rows.length) {
      const { error } = await sb.from(table).upsert(rows, { onConflict: "id" });
      if (error) throw error;
    }
  }
  const { error } = await sb.from("preferences").upsert(toRow(snap.prefs, userId), { onConflict: "user_id" });
  if (error) throw error;
}

export function SupabaseSync() {
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    useSyncStatus.setState({ status: "signed_out" });

    let userId: string | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let applyingRemote = false;

    const run = async (fn: () => Promise<void>) => {
      useSyncStatus.setState({ status: "syncing", error: null });
      try {
        await fn();
        useSyncStatus.setState({ status: "synced", lastSyncedAt: new Date().toISOString() });
      } catch (e) {
        const message = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
        useSyncStatus.setState({ status: "error", error: message });
      }
    };

    const onSignedIn = async (user: User) => {
      if (userId === user.id) return;
      userId = user.id;
      useSyncStatus.setState({ user });
      await run(async () => {
        const remote = await pull(sb, user.id);
        if (remote) {
          applyingRemote = true;
          useStore.getState().replaceAll(remote);
          applyingRemote = false;
        } else {
          await push(sb, user.id, getSnapshot());
        }
      });
    };

    const unsubStore = useStore.subscribe(() => {
      if (!userId || applyingRemote) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const id = userId;
        if (id) void run(() => push(sb, id, getSnapshot()));
      }, 1500);
    });

    sb.auth.getSession().then(({ data }) => {
      if (data.session?.user) void onSignedIn(data.session.user);
    });
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (session?.user && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) void onSignedIn(session.user);
      if (event === "SIGNED_OUT") {
        userId = null;
        useSyncStatus.setState({ user: null, status: "signed_out", lastSyncedAt: null });
      }
    });

    return () => {
      unsubStore();
      sub.subscription.unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, []);
  return null;
}
