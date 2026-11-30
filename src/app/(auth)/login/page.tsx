"use client";

import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { getSupabase } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

type Mode = "signin" | "signup";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setInfo(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Introduce un correo válido.");
    if (password.length < 8) return setError("La contraseña debe tener al menos 8 caracteres.");
    const sb = getSupabase();
    if (!sb) return;
    setLoading(true);
    try {
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Sesión iniciada", { description: "Sincronizando tus datos…" });
        router.push("/");
      } else {
        const { data, error } = await sb.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/` },
        });
        if (error) throw error;
        if (data.session) {
          toast.success("Cuenta creada");
          router.push("/");
        } else {
          setInfo("Te hemos enviado un correo para confirmar la cuenta. Después, inicia sesión.");
          setMode("signin");
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(
        /invalid login/i.test(msg)
          ? "Correo o contraseña incorrectos."
          : /already registered/i.test(msg)
            ? "Ya existe una cuenta con este correo."
            : msg || "No se pudo completar la operación.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm animate-fade-up">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <Card className="p-6">
          {!isSupabaseConfigured ? (
            <div className="space-y-3">
              <h1 className="text-lg font-semibold tracking-tight">Cuentas no disponibles</h1>
              <p className="text-sm text-fg-muted">
                Esta instalación funciona en modo local: tus datos se guardan en este navegador. Para activar cuentas y sincronización,
                configura Supabase (variables <code className="rounded bg-surface-3 px-1 text-xs">NEXT_PUBLIC_SUPABASE_URL</code> y{" "}
                <code className="rounded bg-surface-3 px-1 text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>).
              </p>
              <Button asChild className="mt-2 w-full">
                <Link href="/">Seguir en modo local</Link>
              </Button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
              className="space-y-4"
              noValidate
            >
              <div>
                <h1 className="text-lg font-semibold tracking-tight">{mode === "signin" ? "Inicia sesión" : "Crea tu cuenta"}</h1>
                <p className="mt-1 text-sm text-fg-muted">Sincroniza tus objetivos entre dispositivos.</p>
              </div>
              <Segmented<Mode>
                ariaLabel="Modo"
                value={mode}
                onChange={(m) => {
                  setMode(m);
                  setError(null);
                }}
                className="w-full"
                options={[
                  { value: "signin", label: "Entrar" },
                  { value: "signup", label: "Registrarse" },
                ]}
              />
              <Field label="Correo electrónico" htmlFor="l-email">
                <Input id="l-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label="Contraseña" htmlFor="l-pass" hint={mode === "signup" ? "Mínimo 8 caracteres." : undefined}>
                <Input
                  id="l-pass"
                  type="password"
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
              {error && (
                <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
                  {error}
                </p>
              )}
              {info && (
                <p role="status" className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent-soft-fg">
                  {info}
                </p>
              )}
              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading && <Loader2 className="animate-spin" />}
                {mode === "signin" ? "Entrar" : "Crear cuenta"}
              </Button>
            </form>
          )}
        </Card>
        <Link href="/" className="mt-6 flex items-center justify-center gap-1.5 text-[13px] text-fg-muted hover:text-fg">
          <ArrowLeft className="size-4" /> Volver a KAIZEN
        </Link>
      </div>
    </main>
  );
}
