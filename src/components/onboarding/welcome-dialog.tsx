"use client";

import { ArrowRight, Compass, Sprout } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/input";
import { LogoMark } from "@/components/layout/logo";
import { buildDemoSnapshot } from "@/lib/demo";
import { useStore } from "@/lib/store";

export function WelcomeDialog() {
  const router = useRouter();
  const setPrefs = useStore((s) => s.setPrefs);
  const replaceAll = useStore((s) => s.replaceAll);
  const theme = useStore((s) => s.prefs.theme);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const validate = () => {
    if (!name.trim()) {
      setError("Dinos cómo quieres que te llamemos.");
      return false;
    }
    return true;
  };

  const start = () => {
    if (!validate()) return;
    setPrefs({ name: name.trim(), onboarded: true });
    router.push("/goals/new");
  };

  const demo = () => {
    if (!validate()) return;
    const snap = buildDemoSnapshot(name.trim());
    replaceAll({ ...snap, prefs: { ...snap.prefs, theme } });
    toast.success("Datos de ejemplo cargados", { description: "Puedes borrarlos cuando quieras en Configuración." });
  };

  return (
    <Dialog open onOpenChange={() => {}}>
      <DialogContent
        title="Bienvenido a KAIZEN"
        hideClose
        size="sm"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        <div className="-mt-2 space-y-5">
          <div className="flex items-start gap-3 rounded-xl bg-surface-2 p-3.5">
            <LogoMark className="size-9 shrink-0" />
            <p className="text-sm leading-relaxed text-fg-muted">
              <span className="font-medium text-fg">改善 · mejora continua.</span> Los grandes resultados no llegan de golpe:
              se construyen con pequeñas mejoras constantes. Te ayudamos a convertir tus objetivos en pasos diarios.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              start();
            }}
            className="space-y-5"
          >
            <Field label="¿Cómo te llamas?" htmlFor="welcome-name" error={error}>
              <Input
                id="welcome-name"
                autoFocus
                autoComplete="given-name"
                placeholder="Tu nombre"
                value={name}
                aria-invalid={!!error}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
              />
            </Field>
            <div className="grid gap-2">
              <Button type="submit" size="lg" className="w-full">
                <Sprout /> Crear mi primer objetivo <ArrowRight className="ml-auto" />
              </Button>
              <Button type="button" variant="outline" size="lg" className="w-full" onClick={demo}>
                <Compass /> Explorar con datos de ejemplo
              </Button>
            </div>
          </form>
          <p className="text-center text-xs text-fg-subtle">Tus datos se guardan en este dispositivo.</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
