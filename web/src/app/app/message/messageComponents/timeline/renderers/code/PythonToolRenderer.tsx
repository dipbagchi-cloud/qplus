import { useEffect, useMemo, useState } from "react";
import {
  Download,
  Eye,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  Presentation,
} from "lucide-react";
import PreviewModal from "@/sections/modals/PreviewModal/PreviewModal";
import { MinimalOnyxDocument } from "@/lib/search/interfaces";
import {
  PacketType,
  PythonToolPacket,
  PythonToolStart,
  PythonToolDelta,
  ToolCallArgumentDelta,
  SectionEnd,
  CODE_INTERPRETER_TOOL_TYPES,
} from "@/app/app/services/streamingModels";
import {
  MessageRenderer,
  RenderType,
} from "@/app/app/message/messageComponents/interfaces";
import { CodeBlock } from "@/app/app/message/CodeBlock";
import hljs from "highlight.js/lib/core";
import python from "highlight.js/lib/languages/python";
import { SvgTerminal } from "@opal/icons";
import FadingEdgeContainer from "@/refresh-components/FadingEdgeContainer";

// Register Python language for highlighting
hljs.registerLanguage("python", python);

// Component to render syntax-highlighted Python code
function HighlightedPythonCode({ code }: { code: string }) {
  const highlightedHtml = useMemo(() => {
    try {
      return hljs.highlight(code, { language: "python" }).value;
    } catch {
      return code;
    }
  }, [code]);

  return (
    <span
      dangerouslySetInnerHTML={{ __html: highlightedHtml }}
      className="hljs"
    />
  );
}

interface GeneratedFileMeta {
  fileId: string;
  filename: string;
  mimeType: string;
  htmlContent?: string;
}

function parseFileNameFromHeaders(
  headers: Headers,
  fallbackId: string
): string {
  const xFileName = headers.get("X-File-Name");
  if (xFileName) {
    try {
      return decodeURIComponent(xFileName);
    } catch {
      return xFileName;
    }
  }
  const disp = headers.get("Content-Disposition") || "";
  const utfMatch = disp.match(/filename\*=UTF-8''([^;]+)/i);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1]);
    } catch {
      return utfMatch[1];
    }
  }
  const basicMatch = disp.match(/filename="?([^";]+)"?/i);
  if (basicMatch?.[1]) {
    return basicMatch[1];
  }
  return `generated_${fallbackId.slice(0, 8)}`;
}

function getFormatMeta(filename: string, mimeType: string) {
  const lower = filename.toLowerCase();
  const mime = mimeType.toLowerCase();

  if (lower.endsWith(".xlsx") || lower.endsWith(".xls") || mime.includes("spreadsheet")) {
    return {
      label: "EXCEL",
      badgeClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      Icon: FileSpreadsheet,
      isHtml: false,
    };
  }
  if (lower.endsWith(".docx") || lower.endsWith(".doc") || mime.includes("wordprocessingml")) {
    return {
      label: "WORD",
      badgeClass: "bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/25",
      Icon: FileText,
      isHtml: false,
    };
  }
  if (lower.endsWith(".pptx") || lower.endsWith(".ppt") || mime.includes("presentationml")) {
    return {
      label: "POWERPOINT",
      badgeClass: "bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/25",
      Icon: Presentation,
      isHtml: false,
    };
  }
  if (lower.endsWith(".pdf") || mime.includes("application/pdf")) {
    return {
      label: "PDF",
      badgeClass: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25",
      Icon: FileText,
      isHtml: false,
    };
  }
  if (lower.endsWith(".html") || lower.endsWith(".htm") || mime.startsWith("text/html")) {
    return {
      label: "HTML DASHBOARD",
      badgeClass: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
      Icon: LayoutDashboard,
      isHtml: true,
    };
  }
  if (mime.startsWith("image/") || /\.(png|jpg|jpeg|webp|gif|svg)$/i.test(lower)) {
    return {
      label: "IMAGE",
      badgeClass: "bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25",
      Icon: ImageIcon,
      isHtml: false,
    };
  }
  return {
    label: lower.split(".").pop()?.toUpperCase() || "FILE",
    badgeClass: "bg-background-tint-02 text-text-03 border-border-01",
    Icon: FileCode2,
    isHtml: false,
  };
}

function GeneratedFilesGallery({ fileIds }: { fileIds: string[] }) {
  const [filesMeta, setFilesMeta] = useState<GeneratedFileMeta[]>([]);
  const [previewDoc, setPreviewDoc] = useState<MinimalOnyxDocument | null>(null);
  const [showHtmlSourceId, setShowHtmlSourceId] = useState<string | null>(null);

  const uniqueIds = useMemo(
    () => Array.from(new Set(fileIds.filter(Boolean))),
    [fileIds]
  );

  useEffect(() => {
    if (uniqueIds.length === 0) {
      setFilesMeta([]);
      return;
    }

    let cancelled = false;

    async function loadAllMetadata() {
      const resolved = await Promise.all(
        uniqueIds.map(async (fileId): Promise<GeneratedFileMeta> => {
          try {
            const headRes = await fetch(`/api/chat/file/${fileId}`, {
              method: "HEAD",
              credentials: "include",
            });
            const mimeType =
              headRes.headers.get("Content-Type") || "application/octet-stream";
            const filename = parseFileNameFromHeaders(headRes.headers, fileId);
            const isHtml =
              filename.toLowerCase().endsWith(".html") ||
              filename.toLowerCase().endsWith(".htm") ||
              mimeType.toLowerCase().startsWith("text/html");

            let htmlContent: string | undefined;
            if (isHtml) {
              const htmlRes = await fetch(`/api/chat/file/${fileId}`, {
                credentials: "include",
              });
              if (htmlRes.ok) {
                htmlContent = await htmlRes.text();
              }
            }
            return { fileId, filename, mimeType, htmlContent };
          } catch {
            return {
              fileId,
              filename: `generated_${fileId.slice(0, 8)}`,
              mimeType: "application/octet-stream",
            };
          }
        })
      );

      if (!cancelled) {
        setFilesMeta(resolved);
      }
    }

    void loadAllMetadata();
    return () => {
      cancelled = true;
    };
  }, [uniqueIds]);

  if (uniqueIds.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2.5 pt-1">
      {previewDoc && (
        <PreviewModal
          presentingDocument={previewDoc}
          onClose={() => setPreviewDoc(null)}
        />
      )}

      <div className="flex flex-wrap gap-2">
        {(filesMeta.length > 0
          ? filesMeta
          : uniqueIds.map((fileId) => ({
              fileId,
              filename: `generated_${fileId.slice(0, 8)}`,
              mimeType: "application/octet-stream",
            }))
        ).map((file) => {
          const { label, badgeClass, Icon } = getFormatMeta(
            file.filename,
            file.mimeType
          );
          return (
            <div
              key={file.fileId}
              className="flex items-center gap-2.5 rounded-xl border border-border-01 bg-background-neutral-00 px-3 py-2 shadow-2xs"
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${badgeClass}`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate max-w-[210px] text-xs font-medium text-text-05">
                  {file.filename}
                </div>
                <span
                  className={`inline-block mt-0.5 rounded px-1.5 py-0.2 text-[10px] font-semibold tracking-wide border ${badgeClass}`}
                >
                  {label}
                </span>
              </div>
              <div className="flex items-center gap-1 ml-1">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewDoc({
                      document_id: file.fileId,
                      semantic_identifier: file.filename,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-border-01 bg-background-tint-01 px-2 py-1 text-xs font-medium text-text-04 hover:bg-background-tint-02 transition-colors cursor-pointer"
                  title="Preview file"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Preview</span>
                </button>
                <a
                  href={`/api/chat/file/${file.fileId}?download=1`}
                  download={file.filename}
                  className="inline-flex items-center gap-1 rounded-lg bg-theme-primary-05 px-2.5 py-1 text-xs font-medium text-white hover:opacity-90 transition-opacity"
                  title={`Download ${file.filename}`}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {filesMeta
        .filter((f) => f.htmlContent)
        .map((htmlFile) => {
          const showingSource = showHtmlSourceId === htmlFile.fileId;
          return (
            <div
              key={`dash-${htmlFile.fileId}`}
              className="overflow-hidden rounded-xl border border-border-01 bg-background-neutral-00 shadow-xs"
            >
              <div className="flex items-center justify-between border-b border-border-01 bg-background-tint-01 px-3 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <LayoutDashboard className="h-4 w-4 shrink-0 text-theme-primary-05" />
                  <span className="truncate text-xs font-semibold text-text-05">
                    {htmlFile.filename}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setShowHtmlSourceId(showingSource ? null : htmlFile.fileId)
                    }
                    className="rounded-md border border-border-01 bg-background-neutral-00 px-2 py-1 text-[11px] font-medium text-text-03 hover:text-text-05 cursor-pointer"
                  >
                    {showingSource ? "Live View" : "Source"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewDoc({
                        document_id: htmlFile.fileId,
                        semantic_identifier: htmlFile.filename,
                      })
                    }
                    className="rounded-md border border-border-01 bg-background-neutral-00 px-2 py-1 text-[11px] font-medium text-text-03 hover:text-text-05 cursor-pointer"
                  >
                    Expand
                  </button>
                </div>
              </div>
              {showingSource ? (
                <pre className="max-h-[420px] overflow-auto bg-background-code-01 p-3 text-xs font-mono text-text-02">
                  {htmlFile.htmlContent}
                </pre>
              ) : (
                <iframe
                  title={htmlFile.filename}
                  srcDoc={htmlFile.htmlContent}
                  sandbox="allow-scripts"
                  className="h-[440px] w-full border-0 bg-white"
                />
              )}
            </div>
          );
        })}
    </div>
  );
}

// Helper function to construct current Python execution state
function constructCurrentPythonState(packets: PythonToolPacket[]) {
  // Accumulate streaming code from argument deltas (arrives before PythonToolStart)
  const streamingCode = packets
    .filter(
      (packet) =>
        packet.obj.type === PacketType.TOOL_CALL_ARGUMENT_DELTA &&
        (packet.obj as ToolCallArgumentDelta).tool_type ===
          CODE_INTERPRETER_TOOL_TYPES.PYTHON
    )
    .map((packet) =>
      String((packet.obj as ToolCallArgumentDelta).argument_deltas.code ?? "")
    )
    .join("");
  const pythonStart = packets.find(
    (packet) => packet.obj.type === PacketType.PYTHON_TOOL_START
  )?.obj as PythonToolStart | null;
  const pythonDeltas = packets
    .filter((packet) => packet.obj.type === PacketType.PYTHON_TOOL_DELTA)
    .map((packet) => packet.obj as PythonToolDelta);
  const pythonEnd = packets.find(
    (packet) =>
      packet.obj.type === PacketType.SECTION_END ||
      packet.obj.type === PacketType.ERROR
  )?.obj as SectionEnd | null;

  // Use complete code from PythonToolStart if available, else use streamed code.
  const code = pythonStart?.code || streamingCode;
  const stdout = pythonDeltas
    .map((delta) => delta?.stdout || "")
    .filter((s) => s)
    .join("");
  const stderr = pythonDeltas
    .map((delta) => delta?.stderr || "")
    .filter((s) => s)
    .join("");
  const fileIds = pythonDeltas.flatMap((delta) => delta?.file_ids || []);
  const isStreaming = !pythonStart && streamingCode.length > 0;
  const isExecuting = pythonStart && !pythonEnd;
  const isComplete = pythonStart && pythonEnd;
  const hasError = stderr.length > 0;

  return {
    code,
    stdout,
    stderr,
    fileIds,
    isStreaming,
    isExecuting,
    isComplete,
    hasError,
  };
}

export const PythonToolRenderer: MessageRenderer<PythonToolPacket, {}> = ({
  packets,
  onComplete,
  renderType,
  children,
}) => {
  const {
    code,
    stdout,
    stderr,
    fileIds,
    isStreaming,
    isExecuting,
    isComplete,
    hasError,
  } = constructCurrentPythonState(packets);

  useEffect(() => {
    if (isComplete) {
      onComplete();
    }
  }, [isComplete, onComplete]);

  const status = useMemo(() => {
    if (isStreaming) {
      return "Writing code...";
    }
    if (isExecuting) {
      return "Executing Python code...";
    }
    if (hasError) {
      return "Python execution failed";
    }
    if (isComplete) {
      return "Python execution completed";
    }
    return "Python execution";
  }, [isStreaming, isComplete, isExecuting, hasError]);

  // Shared content for all states - used by both FULL and compact modes
  const content = (
    <div className="flex flex-col mb-1 space-y-2">
      {/* Loading indicator when streaming or executing */}
      {(isStreaming || isExecuting) && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <div className="flex gap-0.5">
            <div className="w-1 h-1 bg-current rounded-full animate-pulse"></div>
            <div
              className="w-1 h-1 bg-current rounded-full animate-pulse"
              style={{ animationDelay: "0.1s" }}
            ></div>
            <div
              className="w-1 h-1 bg-current rounded-full animate-pulse"
              style={{ animationDelay: "0.2s" }}
            ></div>
          </div>
          <span>{isStreaming ? "Writing code..." : "Running code..."}</span>
        </div>
      )}

      {/* Code block */}
      {code && (
        <div className="prose max-w-full">
          <CodeBlock className="language-python" codeText={code.trim()}>
            <HighlightedPythonCode code={code.trim()} />
          </CodeBlock>
        </div>
      )}

      {/* Output */}
      {stdout && (
        <div className="rounded-md bg-background-neutral-02 p-3">
          <div className="text-xs font-semibold mb-1 text-text-03">Output:</div>
          <pre className="text-sm whitespace-pre-wrap font-mono text-text-01 overflow-x-auto">
            {stdout}
          </pre>
        </div>
      )}

      {/* Error */}
      {stderr && (
        <div className="rounded-md bg-status-error-01 p-3 border border-status-error-02">
          <div className="text-xs font-semibold mb-1 text-status-error-05">
            Error:
          </div>
          <pre className="text-sm whitespace-pre-wrap font-mono text-status-error-05 overflow-x-auto">
            {stderr}
          </pre>
        </div>
      )}

      {/* Generated downloadable files & live HTML dashboards */}
      {fileIds.length > 0 && <GeneratedFilesGallery fileIds={fileIds} />}

      {/* No output fallback - only when complete with no output */}
      {isComplete && !stdout && !stderr && (
        <div className="py-2 text-center text-text-04">
          <SvgTerminal className="w-4 h-4 mx-auto mb-1 opacity-50" />
          <p className="text-xs">No output</p>
        </div>
      )}
    </div>
  );

  // FULL mode: render content directly
  if (renderType === RenderType.FULL) {
    return children([
      {
        icon: SvgTerminal,
        status,
        content,
        supportsCollapsible: true,
        alwaysCollapsible: true,
      },
    ]);
  }

  // Compact mode: wrap content in FadeDiv
  return children([
    {
      icon: SvgTerminal,
      status,
      supportsCollapsible: true,
      alwaysCollapsible: true,
      content: (
        <FadingEdgeContainer
          direction="bottom"
          className="max-h-24 overflow-hidden"
        >
          {content}
        </FadingEdgeContainer>
      ),
    },
  ]);
};
