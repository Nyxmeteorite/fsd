import { useAuthStore } from "@/lib/auth-store";
import { useBackend } from "@/lib/backend-store";
import { cn } from "@/lib/utils";

/** Small pill showing whether the backend and real AI are active. */
export function BackendStatus() {
  const { online, aiEnabled, model } = useBackend();
  const user = useAuthStore((s) => s.user);

  let dot = "bg-slate-400";
  let text = "Checking server…";
  if (online === true) {
    dot = "bg-emerald-500";
    text = user
      ? aiEnabled
        ? `Server connected · AI on (${model})`
        : "Server connected · built-in offline engine (no AI key set)"
      : "Server connected · sign in to save documents & use AI";
  } else if (online === false) {
    dot = "bg-amber-500";
    text = "Demo mode: backend not running (start it to enable accounts, saving and AI)";
  }
  return (
    <div className="flex justify-end">
      <span className="inline-flex max-w-full items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground" role="status">
        <span className={cn("h-2 w-2 shrink-0 rounded-full", dot)} />
        <span className="truncate">{text}</span>
      </span>
    </div>
  );
}
