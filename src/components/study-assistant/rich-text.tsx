
import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Lightweight renderer for the demo engine's markdown-style output:
 * supports ## / ### headings, • bullets and **bold** spans.
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const lines = React.useMemo(() => text.split("\n"), [text]);

  return (
    <div className={cn("space-y-1.5 text-[14.5px] leading-relaxed", className)}>
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="h-2" />;

        if (line.startsWith("### ")) {
          return (
            <h4 key={i} className="pt-3 text-[15px] font-bold">
              {renderBold(line.slice(4))}
            </h4>
          );
        }
        if (line.startsWith("## ")) {
          return (
            <h3 key={i} className="border-b pb-2 pt-3 text-lg font-bold">
              {renderBold(line.slice(3))}
            </h3>
          );
        }
        if (line.startsWith("• ") || line.startsWith("- ")) {
          return (
            <div key={i} className="flex items-start gap-2.5 pl-1">
              <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span className="flex-1 text-muted-foreground">{renderBold(line.slice(2))}</span>
            </div>
          );
        }
        if (line.startsWith("_") && line.endsWith("_")) {
          return (
            <p key={i} className="pt-1 text-xs italic text-muted-foreground">
              {renderBold(line.replaceAll("_", ""))}
            </p>
          );
        }
        return (
          <p key={i} className="pt-0.5">
            {renderBold(line)}
          </p>
        );
      })}
    </div>
  );
}

function renderBold(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, j) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={j} className="font-bold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={j} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[13px] text-primary">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={j}>{part}</React.Fragment>;
  });
}
