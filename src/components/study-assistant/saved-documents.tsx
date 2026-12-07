import * as React from "react";
import { FileText, Trash2, FolderOpen, Cloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { api, type DocSummary } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { useBackend } from "@/lib/backend-store";
import { useStudyStore } from "@/lib/study-store";
import { cn } from "@/lib/utils";

const when = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** Documents saved to the signed-in user's account. */
export function SavedDocuments() {
  const user = useAuthStore((s) => s.user);
  const version = useBackend((s) => s.docsVersion);
  const bump = useBackend((s) => s.bumpDocs);
  const setDocument = useStudyStore((s) => s.setDocument);
  const currentName = useStudyStore((s) => s.docName);
  const [docs, setDocs] = React.useState<DocSummary[] | null>(null);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!user) {
      setDocs(null);
      return;
    }
    let live = true;
    api
      .listDocs()
      .then((r) => {
        if (live) {
          setDocs(r.documents);
          setError("");
        }
      })
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [user?.id, version]);

  if (!user) return null;

  const open = async (d: DocSummary) => {
    setBusy(d.id);
    try {
      const r = await api.getDoc(d.id);
      setDocument(r.document.name, r.document.text, false);
      toast({ title: "Document opened", description: `${d.name} is ready: chat, summary, flashcards and quiz now use it.` });
    } catch (e) {
      toast({ title: "Could not open document", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const remove = async (d: DocSummary) => {
    if (!window.confirm(`Delete "${d.name}" from your account? This cannot be undone.`)) return;
    setBusy(d.id);
    try {
      await api.deleteDoc(d.id);
      bump();
      toast({ title: "Document deleted" });
    } catch (e) {
      toast({ title: "Could not delete", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="rounded-2xl border bg-card p-5 shadow-sm" aria-label="Saved documents">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-2 font-semibold">
          <Cloud className="h-4.5 w-4.5 text-primary" /> Your saved documents
        </h3>
        {docs && <span className="text-xs text-muted-foreground">{docs.length} saved</span>}
      </div>

      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : docs === null ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : docs.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing saved yet. Documents you upload are saved to your account automatically, so you can come back to them from any device.</p>
      ) : (
        <ul className="max-h-64 space-y-1.5 overflow-auto pr-1">
          {docs.map((d) => (
            <li key={d.id} className={cn("flex items-center gap-3 rounded-xl border px-3 py-2", currentName === d.name && "border-primary/50 bg-primary/5")}>
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium" title={d.name}>
                  {d.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {d.wordCount.toLocaleString()} words · {when(d.updatedAt)}
                </p>
              </div>
              <Button size="sm" variant="outline" className="h-8 gap-1.5" disabled={busy === d.id || currentName === d.name} onClick={() => open(d)}>
                <FolderOpen className="h-3.5 w-3.5" /> {currentName === d.name ? "Open now" : "Open"}
              </Button>
              <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive" disabled={busy === d.id} onClick={() => remove(d)} aria-label={`Delete ${d.name}`}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
