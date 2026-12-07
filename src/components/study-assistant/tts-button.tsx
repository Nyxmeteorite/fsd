
import * as React from "react";
import { Volume2, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStudyStore } from "@/lib/study-store";
import { cn } from "@/lib/utils";

/**
 * Text-to-speech via the browser-native Web Speech API (speechSynthesis).
 * Works fully on the client with zero backend. Speech rate follows the
 * preference chosen in Settings.
 */
export function TtsButton({
  text,
  className,
  label = "Listen",
}: {
  text: string;
  className?: string;
  label?: string;
}) {
  const [speaking, setSpeaking] = React.useState(false);
  const ttsRate = useStudyStore((s) => s.prefs.ttsRate);

  const stop = React.useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  React.useEffect(() => () => stop(), [stop]);

  const toggle = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      stop();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text.slice(0, 900));
    utterance.rate = ttsRate;
    utterance.pitch = 1;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={toggle}
      aria-label={speaking ? "Stop reading aloud" : "Read aloud"}
      className={cn("gap-1.5", speaking && "border-primary/60 text-primary", className)}
    >
      {speaking ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
      {speaking ? "Stop" : label}
    </Button>
  );
}
