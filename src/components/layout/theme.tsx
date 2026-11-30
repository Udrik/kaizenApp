"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import type { ThemePreference } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";

/** Script inline: aplica el tema antes del primer pintado (sin parpadeo). */
export const THEME_SCRIPT = `(function(){try{var t="system";var raw=localStorage.getItem("kaizen:data");if(raw){var p=JSON.parse(raw);t=(p&&p.state&&p.state.prefs&&p.state.prefs.theme)||"system"}var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.setAttribute("data-theme",d?"dark":"light")}catch(e){}})()`;

function apply(pref: ThemePreference) {
  const dark =
    pref === "dark" || (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
}

export function ThemeSync() {
  const theme = useStore((s) => s.prefs.theme);
  useEffect(() => {
    apply(theme);
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);
  return null;
}

const NEXT: Record<ThemePreference, ThemePreference> = { light: "dark", dark: "system", system: "light" };
const LABEL: Record<ThemePreference, string> = { light: "Tema claro", dark: "Tema oscuro", system: "Tema del sistema" };

export function ThemeToggle() {
  const theme = useStore((s) => s.prefs.theme);
  const setPrefs = useStore((s) => s.setPrefs);
  const Icon = theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;
  return (
    <Tooltip content={`${LABEL[theme]} · cambiar`}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`${LABEL[theme]}. Pulsa para cambiar`}
        onClick={() => setPrefs({ theme: NEXT[theme] })}
      >
        <Icon />
      </Button>
    </Tooltip>
  );
}
