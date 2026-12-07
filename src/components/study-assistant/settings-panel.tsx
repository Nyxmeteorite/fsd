
import * as React from "react";
import { Link } from "react-router-dom";
import {
  UserRound,
  Palette,
  Volume2,
  Database,
  Download,
  Trash2,
  LogIn,
  UserPlus,
  Check,
  Settings,
  Monitor,
  Moon,
  Sun,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useAuthStore, initialsOf } from "@/lib/auth-store";
import { useStudyStore } from "@/lib/study-store";
import { downloadText } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useMounted } from "@/hooks/use-mounted";
import { cn } from "@/lib/utils";

/* Small segmented control used for theme + TTS speed choices. */
function Segmented<T extends string | number>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: React.ElementType }[];
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(({ value: v, label: l, icon: Icon }) => {
        const active = v === value;
        return (
          <button
            key={String(v)}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(v)}
            className={cn(
              "flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
              active
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
            )}
          >
            {Icon && <Icon className="h-4 w-4" />}
            {l}
            {active && <Check className="h-3.5 w-3.5" />}
          </button>
        );
      })}
    </div>
  );
}

function SectionCard({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="rounded-2xl border shadow-sm">
      <CardContent className="p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-semibold">{title}</h3>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

export function SettingsPanel() {
  const mounted = useMounted();
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const signOut = useAuthStore((s) => s.signOut);
  const { stats, activity, prefs, setTtsRate, resetProgress, clearDocument, docName } =
    useStudyStore();
  const { theme, setTheme } = useTheme();

  const [editing, setEditing] = React.useState(false);
  const [name, setName] = React.useState("");
  const [college, setCollege] = React.useState("");
  const [nameError, setNameError] = React.useState("");

  const startEdit = () => {
    if (!user) return;
    setName(user.name);
    setCollege(user.college);
    setNameError("");
    setEditing(true);
  };

  const saveProfile = () => {
    if (name.trim().length < 2) {
      setNameError("Enter your full name.");
      return;
    }
    updateProfile({ name: name.trim(), college: college.trim() }).catch((e: Error) =>
      toast({ title: "Could not save profile", description: e.message, variant: "destructive" })
    );
    setEditing(false);
    toast({ title: "Profile updated" });
  };

  const exportData = () => {
    const payload = {
      app: "AI Study Assistant",
      profile: user,
      preferences: prefs,
      stats,
      activity,
      exportedAt: new Date().toISOString(),
    };
    downloadText(
      `study-progress-export.json`,
      JSON.stringify(payload, null, 2),
      "application/json"
    );
    toast({ title: "Progress exported as JSON" });
  };

  const clearAllData = () => {
    resetProgress();
    clearDocument();
    toast({
      title: "Study data cleared",
      description: "Documents, statistics and activity have been removed from this browser.",
    });
  };

  const totalActivityPoints = React.useMemo(
    () => Object.values(activity).reduce((a, b) => a + b, 0),
    [activity]
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Page header */}
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Settings className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Profile, appearance, speech and your saved study data
          </p>
        </div>
      </div>

      {/* Profile */}
      <SectionCard
        icon={UserRound}
        title="Profile"
        description={
          user
            ? "How your name appears across the app"
            : "Sign in to personalize the app with your name"
        }
      >
        {!mounted ? null : !user ? (
          <div className="flex flex-col gap-3 rounded-xl border border-dashed p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              You are browsing as a <b>guest</b>. Your progress still saves in
              this browser.
            </p>
            <div className="flex shrink-0 gap-2">
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <Link to="/signin">
                  <LogIn className="h-4 w-4" /> Sign in
                </Link>
              </Button>
              <Button asChild size="sm" className="gap-1.5">
                <Link to="/signup">
                  <UserPlus className="h-4 w-4" /> Sign up
                </Link>
              </Button>
            </div>
          </div>
        ) : editing ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="profile-name">Full name</Label>
                <Input
                  id="profile-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-invalid={Boolean(nameError)}
                />
                {nameError && <p className="text-xs text-destructive">{nameError}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-college">College / department</Label>
                <Input
                  id="profile-college"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  placeholder="e.g. CSE Department"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Email is your account identifier in this demo and cannot be changed:
              <b> {user.email}</b>
            </p>
            <div className="flex gap-2">
              <Button size="sm" onClick={saveProfile}>
                Save changes
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground shadow-md shadow-primary/25">
                {initialsOf(user.name)}
              </span>
              <div>
                <p className="font-bold">{user.name}</p>
                <p className="text-sm text-muted-foreground">{user.email}</p>
                {user.college && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{user.college}</p>
                )}
                <p className="mt-1 text-xs text-muted-foreground">
                  Member since{" "}
                  {new Date(user.joinedAt).toLocaleDateString(undefined, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button variant="outline" size="sm" onClick={startEdit}>
                Edit profile
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  signOut();
                  toast({ title: "Signed out", description: "See you at your next study session!" });
                }}
              >
                Sign out
              </Button>
            </div>
          </div>
        )}
      </SectionCard>

      {/* Appearance */}
      <SectionCard
        icon={Palette}
        title="Appearance"
        description="Choose how the app looks on this device"
      >
        {mounted && (
          <Segmented
            label="Theme"
            value={theme ?? "system"}
            onChange={setTheme}
            options={[
              { value: "light", label: "Light", icon: Sun },
              { value: "dark", label: "Dark", icon: Moon },
              { value: "system", label: "System", icon: Monitor },
            ]}
          />
        )}
      </SectionCard>

      {/* Text to speech */}
      <SectionCard
        icon={Volume2}
        title="Read-aloud speed"
        description="Used by every Listen button in chat and summaries"
      >
        <Segmented
          label="Read-aloud speed"
          value={prefs.ttsRate}
          onChange={setTtsRate}
          options={[
            { value: 0.85, label: "Slow" },
            { value: 1.02, label: "Normal" },
            { value: 1.3, label: "Fast" },
          ]}
        />
      </SectionCard>

      {/* Study data */}
      <SectionCard
        icon={Database}
        title="Study data"
        description="Everything is stored locally in this browser"
      >
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Documents", value: stats.docsStudied },
            { label: "Card reviews", value: stats.cardsReviewed },
            { label: "Quizzes", value: stats.quizzesTaken },
            { label: "Activity points", value: totalActivityPoints },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-xl border bg-muted/40 px-3 py-3 text-center">
              <p className="text-xl font-extrabold text-primary">{value}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportData} className="gap-1.5">
            <Download className="h-4 w-4" />
            Export progress (JSON)
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5 text-destructive hover:text-destructive">
                <Trash2 className="h-4 w-4" />
                Clear all study data
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear all study data?</AlertDialogTitle>
                <AlertDialogDescription>
                  This removes the current document{docName ? ` (“${docName}”)` : ""},
                  all statistics and your activity history from this browser. Your
                  account itself stays signed in. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep my data</AlertDialogCancel>
                <AlertDialogAction
                  onClick={clearAllData}
                  className="bg-destructive text-white hover:bg-destructive/90"
                >
                  Clear everything
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </SectionCard>
    </div>
  );
}
