
import * as React from "react";
import { Navbar, type ViewKey } from "@/components/study-assistant/navbar";
import { Footer } from "@/components/study-assistant/footer";
import { Workspace } from "@/components/study-assistant/workspace";
import { Dashboard } from "@/components/study-assistant/dashboard";
import { FocusTimer } from "@/components/study-assistant/focus-timer";
import { AboutProject } from "@/components/study-assistant/about-project";
import { SettingsPanel } from "@/components/study-assistant/settings-panel";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useStudyStore } from "@/lib/study-store";
import {
  SAMPLE_DOCUMENT,
  SAMPLE_DOCUMENT_NAME,
} from "@/lib/demo-document";

const VALID_VIEWS: ViewKey[] = ["workspace", "dashboard", "focus", "about", "settings"];

export default function Home() {
  const [view, setView] = React.useState<ViewKey>("workspace");
  const setDocument = useStudyStore((s) => s.setDocument);

  // Seed the sample document so users can interact instantly.
  React.useEffect(() => {
    const { docName } = useStudyStore.getState();
    if (!docName) {
      setDocument(SAMPLE_DOCUMENT_NAME, SAMPLE_DOCUMENT, true);
    }
  }, [setDocument]);

  const navigate = React.useCallback((v: ViewKey) => {
    if (VALID_VIEWS.includes(v)) {
      setView(v);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex min-h-screen flex-col">
        <Navbar view={view} onViewChange={navigate} />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
          {view === "workspace" && <Workspace />}
          {view === "dashboard" && <Dashboard onGoWorkspace={() => navigate("workspace")} />}
          {view === "focus" && <FocusTimer />}
          {view === "about" && <AboutProject />}
          {view === "settings" && <SettingsPanel />}
        </main>

        <Footer onNavigate={navigate} />
      </div>
    </TooltipProvider>
  );
}
