import { useMemo, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import {
  ConversationMessage,
  DEFAULT_MODEL,
  buildPythonSnippet,
  buildTypeScriptSnippet,
} from "../lib/parisData";

type InspectorTab = "json" | "typescript" | "python";

interface ConversationInspectorProps {
  conversation: ConversationMessage[];
  systemMessage: string;
  temperature: number;
  maxTokens: number;
}

export function ConversationInspector({
  conversation,
  systemMessage,
  temperature,
  maxTokens,
}: ConversationInspectorProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>("json");
  const [copied, setCopied] = useState(false);

  const jsonOutput = useMemo(
    () => JSON.stringify(conversation, null, 2),
    [conversation]
  );

  const tsOutput = useMemo(
    () => buildTypeScriptSnippet(systemMessage, temperature, maxTokens),
    [systemMessage, temperature, maxTokens]
  );

  const pyOutput = useMemo(
    () => buildPythonSnippet(systemMessage, temperature, maxTokens),
    [systemMessage, temperature, maxTokens]
  );

  const activeContent =
    activeTab === "json"
      ? jsonOutput
      : activeTab === "typescript"
      ? tsOutput
      : pyOutput;

  const userTurns = conversation.filter((m) => m.role === "user").length;
  const assistantTurns = conversation.filter((m) => m.role === "assistant").length;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const ext =
      activeTab === "json" ? "json" : activeTab === "typescript" ? "ts" : "py";
    const filename =
      activeTab === "json"
        ? "paris-conversation.json"
        : `paris-concierge.${ext}`;
    const mime =
      activeTab === "json" ? "application/json" : "text/plain;charset=utf-8";
    const blob = new Blob([activeContent], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      id="conversation"
      className="flex flex-col h-full bg-[#F3EFE8] border border-[#E2DCD2] rounded-lg overflow-hidden"
    >
      <div className="px-6 pt-6 pb-4 border-b border-[#E2DCD2]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-serif text-2xl font-semibold text-[#1C1917] leading-tight">
              Conversation Dictionary
            </h3>
            <p className="mt-1.5 text-xs text-[#57534E] tabular-nums">
              {conversation.length} entries
              <span className="mx-1.5" aria-hidden="true">·</span>
              {userTurns} user
              <span className="mx-1.5" aria-hidden="true">·</span>
              {assistantTurns} assistant
              <span className="mx-1.5" aria-hidden="true">·</span>
              {DEFAULT_MODEL}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C1917] border border-[#D4CCC0] rounded-md bg-[#FBF9F5] hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
              aria-label="Copy current view"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#1E3A8A]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C1917] border border-[#D4CCC0] rounded-md bg-[#FBF9F5] hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
              aria-label="Download current file"
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </button>
          </div>
        </div>

        <div
          className="mt-5 inline-flex items-center gap-1 p-1 bg-[#E7E1D7] rounded-md"
          role="tablist"
          aria-label="Inspector format"
        >
          {(
            [
              { id: "json", label: "Live JSON" },
              { id: "typescript", label: "TypeScript" },
              { id: "python", label: "Python" },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
                  active
                    ? "bg-[#FBF9F5] text-[#1C1917] shadow-xs"
                    : "text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 min-h-[340px] max-h-[580px] overflow-auto bg-[#FBF9F5] p-5">
        <pre className="font-mono text-[12.5px] leading-relaxed text-[#292524] whitespace-pre-wrap break-words">
          <code>{activeContent}</code>
        </pre>
      </div>

      <div className="px-6 py-3.5 border-t border-[#E2DCD2] text-xs text-[#57534E] flex flex-wrap items-center justify-between gap-2 tabular-nums">
        <span>
          Target parameters: temperature {temperature.toFixed(1)}
          <span className="mx-1.5" aria-hidden="true">·</span>
          max_tokens {maxTokens}
        </span>
        <span>Updated on each turn</span>
      </div>
    </div>
  );
}
