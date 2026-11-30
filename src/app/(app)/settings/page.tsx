"use client";

import { Bot, Cloud, CloudOff, Compass, Download, LogOut, Monitor, Moon, RotateCcw, Sun, Upload } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useShallow } from "zustand/react/shallow";
import { useAiStatus } from "@/components/goals/plan-generation";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { DAILY_MINUTE_OPTIONS } from "@/lib/constants";
import { relativeTime, todayISO } from "@/lib/dates";
import { buildDemoSnapshot } from "@/lib/demo";
import { getSnapshot, isValidSnapshot, SCHEMA_VERSION, useStore } from "@/lib/store";
import { getSupabase } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useSyncStatus } from "@/lib/supabase/sync";
import type { ThemePreference } from "@/lib/types";

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card className="grid gap-5 p-5 sm:p-6 md:grid-cols-[240px_1fr] md:gap-8">
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {description && <p className="mt-1 text-[13px] text-fg-muted">{description}</p>}
      </div>
      <div className="min-w-0 space-y-4">{children}</div>
    </Card>
  );
}

function Row({ title, description, children }: { title: string; description?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        {description && <div className="mt-0.5 text-[13px] text-fg-muted">{description}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export default function SettingsPage() {
  const prefs = useStore((s) => s.prefs);
  const setPrefs = useStore((s) => s.setPrefs);
  const replaceAll = useStore((s) => s.replaceAll);
  const resetAll = useStore((s) => s.resetAll);
  const counts = useStore(useShallow((s) => ({ goals: s.goals.length, habits: s.habits.length, logs: s.logs.length })));
  const ai = useAiStatus();
  const sync = useSyncStatus();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(prefs.name);
  const [confirm, setConfirm] = useState<null | "reset" | "demo" | { import: ReturnType<typeof getSnapshot> }>(null);

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ app: "kaizen", version: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: getSnapshot() }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kaizen-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Copia exportada");
  };

  const onFile = async (file: File) => {
    try {
      const json = JSON.parse(await file.text());
      const data = json?.data ?? json;
      if (!isValidSnapshot(data)) throw new Error("invalid");
      setConfirm({ import: data });
    } catch {
      toast.error("El archivo no es una copia válida de KAIZEN");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div>
      <PageHeader title="Configuración" description="Tu perfil, la apariencia y tus datos." />
      <div className="space-y-5">
        <Section title="Perfil">
          <form
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return toast.error("El nombre no puede estar vacío");
              setPrefs({ name: name.trim() });
              toast.success("Nombre actualizado");
            }}
          >
            <Field label="Nombre" htmlFor="s-name" className="flex-1">
              <Input id="s-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="given-name" />
            </Field>
            <Button type="submit" variant="outline" disabled={name.trim() === prefs.name}>
              Guardar
            </Button>
          </form>
        </Section>

        <Section title="Apariencia" description="El tema del sistema se adapta automáticamente.">
          <Segmented<ThemePreference>
            ariaLabel="Tema"
            value={prefs.theme}
            onChange={(theme) => setPrefs({ theme })}
            options={[
              { value: "light", label: <span className="inline-flex items-center gap-1.5"><Sun className="size-3.5" /> Claro</span> },
              { value: "dark", label: <span className="inline-flex items-center gap-1.5"><Moon className="size-3.5" /> Oscuro</span> },
              { value: "system", label: <span className="inline-flex items-center gap-1.5"><Monitor className="size-3.5" /> Sistema</span> },
            ]}
          />
        </Section>

        <Section title="Planes" description="Valores por defecto al crear un objetivo nuevo.">
          <Field label="Tiempo diario disponible" htmlFor="s-min" className="max-w-56">
            <Select id="s-min" value={prefs.defaultDailyMinutes} onChange={(e) => setPrefs({ defaultDailyMinutes: parseInt(e.target.value, 10) })}>
              {DAILY_MINUTE_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m} minutos
                </option>
              ))}
            </Select>
          </Field>
        </Section>

        <Section title="Integraciones" description="Servicios externos opcionales. La app funciona sin ellos.">
          <Row
            title="Inteligencia artificial"
            description={
              ai === null
                ? "Comprobando…"
                : ai.available
                  ? `Conectada (modelo ${ai.model}). Disponible en el asistente de objetivos.`
                  : "No conectada. Define ANTHROPIC_API_KEY en el servidor para generar planes personalizados con IA."
            }
          >
            <Badge variant={ai?.available ? "accent" : "outline"}>
              <Bot /> {ai?.available ? "Activa" : "Inactiva"}
            </Badge>
          </Row>
          <div className="h-px bg-border" />
          <Row
            title="Cuenta y sincronización"
            description={
              !isSupabaseConfigured
                ? "Sin configurar. Tus datos se guardan sólo en este navegador. Define NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY para activar cuentas y sincronización."
                : sync.user
                  ? `Sesión iniciada como ${sync.user.email}. ${
                      sync.status === "syncing"
                        ? "Sincronizando…"
                        : sync.status === "error"
                          ? `Error de sincronización: ${sync.error}`
                          : sync.lastSyncedAt
                            ? `Última sincronización ${relativeTime(sync.lastSyncedAt)}.`
                            : ""
                    }`
                  : "Inicia sesión para guardar tus datos en la nube y usarlos en varios dispositivos."
            }
          >
            {!isSupabaseConfigured ? (
              <Badge variant="outline">
                <CloudOff /> Local
              </Badge>
            ) : sync.user ? (
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await getSupabase()?.auth.signOut();
                  toast("Sesión cerrada", { description: "Tus datos siguen disponibles en este dispositivo." });
                }}
              >
                <LogOut /> Cerrar sesión
              </Button>
            ) : (
              <Button asChild size="sm">
                <Link href="/login">
                  <Cloud /> Iniciar sesión
                </Link>
              </Button>
            )}
          </Row>
        </Section>

        <Section
          title="Tus datos"
          description={`${counts.goals} objetivos · ${counts.habits} hábitos · ${counts.logs} registros. Guardados en este dispositivo.`}
        >
          <Row title="Exportar copia" description="Descarga todos tus datos en un archivo JSON.">
            <Button variant="outline" size="sm" onClick={exportData}>
              <Download /> Exportar
            </Button>
          </Row>
          <Row title="Importar copia" description="Sustituye los datos actuales por los de un archivo exportado.">
            <>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                aria-label="Archivo de copia"
                onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
              />
              <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload /> Importar
              </Button>
            </>
          </Row>
          <Row title="Datos de ejemplo" description="Carga objetivos y un historial simulado para explorar la app.">
            <Button variant="outline" size="sm" onClick={() => setConfirm("demo")}>
              <Compass /> Cargar ejemplo
            </Button>
          </Row>
          <div className="h-px bg-border" />
          <Row title="Borrar todo" description="Elimina objetivos, hábitos, registros y revisiones de este dispositivo.">
            <Button variant="outline" size="sm" className="text-danger hover:text-danger" onClick={() => setConfirm("reset")}>
              <RotateCcw /> Borrar datos
            </Button>
          </Row>
        </Section>

        <Card className="p-5 sm:p-6">
          <p className="text-sm font-medium">改善 · Kaizen</p>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-fg-muted">
            Mejora continua mediante pasos pequeños. Perder un día no borra lo construido: lo que importa es la tendencia, no la perfección.
          </p>
        </Card>
      </div>

      <ConfirmDialog
        open={confirm === "reset"}
        onOpenChange={(o) => !o && setConfirm(null)}
        destructive
        title="¿Borrar todos los datos?"
        description="Esta acción no se puede deshacer. Exporta una copia antes si quieres conservarlos."
        confirmLabel="Borrar todo"
        onConfirm={() => {
          resetAll();
          toast("Datos borrados");
        }}
      />
      <ConfirmDialog
        open={confirm === "demo"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="¿Cargar datos de ejemplo?"
        description="Sustituirán a tus datos actuales en este dispositivo."
        confirmLabel="Cargar ejemplo"
        onConfirm={() => {
          const snap = buildDemoSnapshot(prefs.name || "Explorador");
          replaceAll({ ...snap, prefs: { ...snap.prefs, theme: prefs.theme } });
          toast.success("Datos de ejemplo cargados");
        }}
      />
      <ConfirmDialog
        open={typeof confirm === "object" && confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="¿Importar esta copia?"
        description={
          typeof confirm === "object" && confirm
            ? `Contiene ${confirm.import.goals.length} objetivos y ${confirm.import.logs.length} registros. Sustituirá a tus datos actuales.`
            : undefined
        }
        confirmLabel="Importar"
        onConfirm={() => {
          if (typeof confirm === "object" && confirm) {
            replaceAll(confirm.import);
            setName(confirm.import.prefs?.name ?? "");
            toast.success("Copia importada");
          }
        }}
      />
    </div>
  );
}
