
import * as React from "react";
import { Link } from "react-router-dom";
import {
  GraduationCap,
  LayoutDashboard,
  Timer,
  Info,
  Menu,
  BookOpen,
  Settings,
  LogIn,
  LogOut,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ThemeToggle } from "./theme-toggle";
import { useAuthStore, initialsOf } from "@/lib/auth-store";
import { useMounted } from "@/hooks/use-mounted";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export type ViewKey = "workspace" | "dashboard" | "focus" | "about" | "settings";

const NAV_ITEMS: { key: ViewKey; label: string; icon: React.ElementType }[] = [
  { key: "workspace", label: "Workspace", icon: BookOpen },
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "focus", label: "Focus Timer", icon: Timer },
  { key: "about", label: "About Project", icon: Info },
];

function NavLinks({
  view,
  onSelect,
  vertical = false,
}: {
  view: ViewKey;
  onSelect: (v: ViewKey) => void;
  vertical?: boolean;
}) {
  return (
    <nav
      aria-label="Main navigation"
      className={cn(
        vertical ? "flex flex-col gap-1" : "hidden md:flex items-center gap-1"
      )}
    >
      {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          onClick={() => onSelect(key)}
          aria-current={view === key ? "page" : undefined}
          className={cn(
            "flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
            view === key
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <Icon className="h-4 w-4" />
          {label}
        </button>
      ))}
    </nav>
  );
}

/**
 * Lightweight profile dropdown (button + popover card with click-outside and
 * Escape handling). A Radix dropdown would work too, but this keeps the
 * dependency list minimal for a course project.
 */
function ProfileMenu({
  onOpenSettings,
}: {
  onOpenSettings: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;

  return (
    <div ref={rootRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className={cn(
          "flex items-center gap-2.5 rounded-full border py-1.5 pl-1.5 pr-3 transition-colors",
          open ? "border-primary/50 bg-muted" : "hover:bg-muted"
        )}
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
          {initialsOf(user.name)}
        </span>
        <span className="hidden max-w-[120px] truncate text-sm font-semibold sm:block">
          {user.name.split(" ")[0]}
        </span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 overflow-hidden rounded-xl border bg-card shadow-lg"
        >
          <div className="border-b bg-muted/40 px-4 py-3">
            <p className="truncate text-sm font-bold">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
          <div className="p-1.5">
            <button
              role="menuitem"
              onClick={() => {
                onOpenSettings();
                setOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
            >
              <UserRound className="h-4 w-4 text-muted-foreground" />
              Profile & settings
            </button>
            <button
              role="menuitem"
              onClick={() => {
                signOut();
                setOpen(false);
                toast({ title: "Signed out", description: "See you at your next study session!" });
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Navbar({
  view,
  onViewChange,
}: {
  view: ViewKey;
  onViewChange: (v: ViewKey) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const mounted = useMounted();
  const user = useAuthStore((s) => s.user);

  const handleNavigate = (v: ViewKey) => {
    onViewChange(v);
    setOpen(false);
  };

  const openSettings = () => handleNavigate("settings");

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/70 bg-background/80 backdrop-blur-lg supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand */}
        <button
          onClick={() => handleNavigate("workspace")}
          className="flex items-center gap-2.5"
          aria-label="AI Study Assistant, go to workspace"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md shadow-primary/25">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span className="flex flex-col items-start leading-none">
            <span className="text-[17px] font-bold tracking-tight">
              AI Study Assistant
            </span>
            <span className="mt-1 text-[11px] font-medium text-muted-foreground">
              Learn smarter · SDG 4 · Quality Education
            </span>
          </span>
        </button>

        {/* Desktop nav + controls */}
        <div className="flex items-center gap-2">
          <NavLinks view={view} onSelect={handleNavigate} />

          {/* Settings gear (desktop) */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={openSettings}
                aria-label="Settings"
                className={cn(
                  "hidden rounded-full md:inline-flex",
                  view === "settings" && "bg-muted text-foreground"
                )}
              >
                <Settings className="h-[1.15rem] w-[1.15rem]" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Profile & settings</TooltipContent>
          </Tooltip>

          {/* Account area */}
          {mounted && user ? (
            <ProfileMenu onOpenSettings={openSettings} />
          ) : (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="hidden gap-1.5 rounded-full sm:inline-flex"
            >
              <Link to="/signin">
                <LogIn className="h-4 w-4" />
                Sign in
              </Link>
            </Button>
          )}

          <ThemeToggle />

          {/* Mobile menu */}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="rounded-full md:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 overflow-y-auto">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2 text-left">
                  <GraduationCap className="h-5 w-5 text-primary" />
                  AI Study Assistant
                </SheetTitle>
              </SheetHeader>

              {mounted && user && (
                <div className="mx-3 flex items-center gap-3 rounded-xl border bg-muted/40 p-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {initialsOf(user.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{user.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  </div>
                </div>
              )}

              <NavLinks view={view} onSelect={handleNavigate} vertical />

              <div className="flex flex-col gap-1 px-3">
                <button
                  onClick={() => handleNavigate("settings")}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    view === "settings"
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Settings className="h-4 w-4" />
                  Profile & settings
                </button>

                {mounted && !user && (
                  <div className="mt-3 grid gap-2">
                    <Button asChild className="gap-1.5">
                      <Link to="/signup">
                        <UserRound className="h-4 w-4" />
                        Create account
                      </Link>
                    </Button>
                    <Button asChild variant="outline" className="gap-1.5">
                      <Link to="/signin">
                        <LogIn className="h-4 w-4" />
                        Sign in
                      </Link>
                    </Button>
                  </div>
                )}

                {mounted && user && (
                  <button
                    onClick={() => {
                      useAuthStore.getState().signOut();
                      setOpen(false);
                      toast({ title: "Signed out" });
                    }}
                    className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
