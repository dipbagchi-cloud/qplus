"use client";

import { useState } from "react";
import { Text, CopyButton } from "@opal/components";
import { Code2, Eye } from "lucide-react";
import { Section } from "@/layouts/general-layouts";
import { PreviewVariant } from "@/sections/modals/PreviewModal/interfaces";
import { CodePreview } from "@/sections/modals/PreviewModal/variants/CodePreview";
import { DownloadButton } from "@/sections/modals/PreviewModal/variants/shared";
import { cn } from "@opal/utils";

function HtmlPreviewContent({
  fileContent,
  fileName,
}: {
  fileContent: string;
  fileName: string;
}) {
  const [viewMode, setViewMode] = useState<"preview" | "source">("preview");

  return (
    <div className="flex flex-col flex-1 w-full min-h-0 gap-3 p-4">
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center rounded-lg border border-border-01 bg-background-tint-01 p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("preview")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
              viewMode === "preview"
                ? "bg-background-neutral-00 text-text-05 shadow-2xs"
                : "text-text-03 hover:text-text-05"
            )}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Live Preview</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("source")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
              viewMode === "source"
                ? "bg-background-neutral-00 text-text-05 shadow-2xs"
                : "text-text-03 hover:text-text-05"
            )}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>HTML Source</span>
          </button>
        </div>
        <Text font="secondary-body" color="text-03">
          Sandboxed interactive preview
        </Text>
      </div>

      {viewMode === "preview" ? (
        <div className="flex-1 min-h-0 w-full overflow-hidden rounded-xl border border-border-01 bg-white">
          <iframe
            title={fileName || "HTML Preview"}
            srcDoc={fileContent}
            sandbox="allow-scripts"
            className="h-full w-full min-h-[60vh] border-0 bg-white"
          />
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-border-01 bg-background-code-01">
          <CodePreview normalize content={fileContent} language="html" />
        </div>
      )}
    </div>
  );
}

export const htmlVariant: PreviewVariant = {
  matches: (name, mimeType) => {
    const lowerName = (name || "").toLowerCase();
    const lowerMime = (mimeType || "").toLowerCase();
    return (
      lowerName.endsWith(".html") ||
      lowerName.endsWith(".htm") ||
      lowerMime.startsWith("text/html") ||
      lowerMime.startsWith("application/xhtml+xml")
    );
  },
  width: "xl",
  height: "full",
  needsTextContent: true,
  codeBackground: false,

  headerDescription: (ctx) =>
    ctx.fileContent
      ? `HTML Interactive View · ${ctx.lineCount} ${
          ctx.lineCount === 1 ? "line" : "lines"
        } · ${ctx.fileSize}`
      : "",

  renderContent: (ctx) => (
    <HtmlPreviewContent
      fileContent={ctx.fileContent}
      fileName={ctx.fileName}
    />
  ),

  renderFooterLeft: (ctx) => (
    <Text font="main-ui-body" color="text-03">
      {`${ctx.lineCount} ${ctx.lineCount === 1 ? "line" : "lines"}`}
    </Text>
  ),

  renderFooterRight: (ctx) => (
    <Section flexDirection="row" width="fit">
      <CopyButton
        size="sm"
        tooltip="Copy HTML"
        getCopyText={() => ctx.fileContent}
      />
      <DownloadButton fileUrl={ctx.fileUrl} fileName={ctx.fileName} />
    </Section>
  ),
};
