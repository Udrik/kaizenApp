"use client";

import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SupabaseSync } from "@/lib/supabase/sync";
import { ThemeSync } from "./theme";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider delayDuration={300}>
      <ThemeSync />
      <SupabaseSync />
      {children}
      <Toaster
        position="bottom-right"
        offset={16}
        mobileOffset={{ bottom: 88 }}
        toastOptions={{
          classNames: {
            toast:
              "!rounded-xl !border !border-border !bg-surface !text-fg !shadow-lg !font-sans !text-sm",
            description: "!text-fg-muted",
            actionButton: "!bg-accent !text-accent-fg !rounded-md !font-medium",
            cancelButton: "!bg-surface-3 !text-fg",
            icon: "!text-accent",
          },
        }}
      />
    </TooltipProvider>
  );
}
