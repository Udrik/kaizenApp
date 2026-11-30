import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/layout/logo";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
      <LogoMark className="size-10" />
      <div className="space-y-1.5">
        <h1 className="text-xl font-semibold tracking-tight">Página no encontrada</h1>
        <p className="text-sm text-fg-muted">Esta ruta no existe. Un pequeño desvío también es parte del camino.</p>
      </div>
      <Button asChild>
        <Link href="/">Volver al inicio</Link>
      </Button>
    </main>
  );
}
