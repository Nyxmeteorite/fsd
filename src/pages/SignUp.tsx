
import * as React from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell } from "@/components/study-assistant/auth-shell";
import { useAuthStore } from "@/lib/auth-store";
import { toast } from "@/hooks/use-toast";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FormValues {
  name: string;
  email: string;
  college: string;
  password: string;
  confirm: string;
}

type FormErrors = Partial<Record<keyof FormValues, string>>;

export default function SignUpPage() {
  const navigate = useNavigate();
  const signUp = useAuthStore((s) => s.signUp);

  const [values, setValues] = React.useState<FormValues>({
    name: "",
    email: "",
    college: "",
    password: "",
    confirm: "",
  });
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [showPw, setShowPw] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState("");

  const set = (key: keyof FormValues) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  const validate = (v: FormValues): FormErrors => {
    const errs: FormErrors = {};
    if (v.name.trim().length < 2) errs.name = "Enter your full name.";
    if (!EMAIL_RE.test(v.email.trim())) errs.email = "Enter a valid email address.";
    if (v.password.length < 6) errs.password = "Use at least 6 characters.";
    else if (!/\d/.test(v.password) && v.password.length < 8)
      errs.password = "Use 8+ characters, or include a number.";
    if (v.confirm !== v.password) errs.confirm = "Passwords do not match.";
    return errs;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const errs = validate(values);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      await signUp({
        name: values.name,
        email: values.email,
        password: values.password,
        college: values.college,
      });
      toast({
        title: `Welcome, ${values.name.trim().split(" ")[0]}!`,
        description: "Your account is ready. Documents and progress now sync to it.",
      });
      navigate("/");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not create the account.");
      setSubmitting(false);
    }
  };

  const field = (key: keyof FormErrors) =>
    errors[key] ? (
      <p className="text-xs text-destructive">{errors[key]}</p>
    ) : null;

  return (
    <AuthShell
      title="Create your account"
      subtitle="Free, instant, and personalized to your study material."
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {formError && (
          <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {formError}
          </p>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="name">Full name</Label>
          <Input
            id="name"
            autoComplete="name"
            placeholder="Priya Sharma"
            value={values.name}
            onChange={set("name")}
            aria-invalid={Boolean(errors.name)}
          />
          {field("name")}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@college.edu"
            value={values.email}
            onChange={set("email")}
            aria-invalid={Boolean(errors.email)}
          />
          {field("email")}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="college">
            College / department <span className="text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="college"
            autoComplete="organization"
            placeholder="e.g. CSE Department"
            value={values.college}
            onChange={set("college")}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPw ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Min. 6 characters"
                value={values.password}
                onChange={set("password")}
                aria-invalid={Boolean(errors.password)}
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {field("password")}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm">Confirm password</Label>
            <Input
              id="confirm"
              type={showPw ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Repeat password"
              value={values.confirm}
              onChange={set("confirm")}
              aria-invalid={Boolean(errors.confirm)}
            />
            {field("confirm")}
          </div>
        </div>

        <Button type="submit" disabled={submitting} className="h-11 w-full gap-2 text-[15px]">
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          {submitting ? "Creating account…" : "Create account"}
        </Button>

        <p className="pt-1 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/signin" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
