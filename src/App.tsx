/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  Play,
  RotateCcw,
  Send,
  SlidersHorizontal,
} from "lucide-react";
import { ConversationInspector } from "./components/ConversationInspector";
import { LandmarkImage } from "./components/LandmarkImage";
import { WorkflowGuide } from "./components/WorkflowGuide";
import {
  ConversationMessage,
  DEFAULT_MAX_TOKENS,
  DEFAULT_MODEL,
  DEFAULT_SYSTEM_MESSAGE,
  DEFAULT_TEMPERATURE,
  HERO_IMAGE,
  PRESET_QUESTIONS,
} from "./lib/parisData";

interface ApiReply {
  role: "assistant";
  content: string;
  model: string;
  interactionId: string | null;
  approxTokens: number;
}

export default function App() {
  const [systemMessage, setSystemMessage] = useState(DEFAULT_SYSTEM_MESSAGE);
  const [temperature, setTemperature] = useState(DEFAULT_TEMPERATURE);
  const [maxTokens, setMaxTokens] = useState(DEFAULT_MAX_TOKENS);
  const [conversation, setConversation] = useState<ConversationMessage[]>([
    { role: "system", content: DEFAULT_SYSTEM_MESSAGE },
  ]);
  const [tokenEstimates, setTokenEstimates] = useState<Record<number, number>>({});
  const [customInput, setCustomInput] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [loopStatus, setLoopStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const interactionIdRef = useRef<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setConversation((prev) => {
      if (prev.length === 0) {
        return [{ role: "system", content: systemMessage }];
      }
      if (prev[0].role === "system" && prev[0].content === systemMessage) {
        return prev;
      }
      const next = [...prev];
      if (next[0].role === "system") {
        next[0] = { role: "system", content: systemMessage };
      } else {
        next.unshift({ role: "system", content: systemMessage });
      }
      return next;
    });
  }, [systemMessage]);

  const scrollToConcierge = () => {
    document.getElementById("concierge")?.scrollIntoView({ behavior: "smooth" });
  };

  const requestGeminiTurn = async (
    historyForRequest: ConversationMessage[]
  ): Promise<ApiReply> => {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversation: historyForRequest,
        temperature,
        maxTokens,
        previousInteractionId: interactionIdRef.current ?? undefined,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(
        typeof data?.error === "string"
          ? data.error
          : `Request failed with status ${response.status}.`
      );
    }

    if (typeof data?.interactionId === "string" && data.interactionId.length > 0) {
      interactionIdRef.current = data.interactionId;
    }

    return data as ApiReply;
  };

  const handleRunLoop = async () => {
    if (isRunning) return;
    setErrorMessage(null);
    setIsRunning(true);
    interactionIdRef.current = null;
    setTokenEstimates({});

    let working: ConversationMessage[] = [
      { role: "system", content: systemMessage.trim() || DEFAULT_SYSTEM_MESSAGE },
    ];
    setConversation(working);
    scrollToConcierge();

    try {
      for (let i = 0; i < PRESET_QUESTIONS.length; i += 1) {
        const preset = PRESET_QUESTIONS[i];
        setLoopStatus(
          `Answering question ${i + 1} of ${PRESET_QUESTIONS.length}`
        );

        const userEntry: ConversationMessage = {
          role: "user",
          content: preset.question,
        };
        working = [...working, userEntry];
        setConversation(working);

        const reply = await requestGeminiTurn(working);
        const assistantIndex = working.length;
        const assistantEntry: ConversationMessage = {
          role: "assistant",
          content: reply.content,
        };
        working = [...working, assistantEntry];
        setConversation(working);
        setTokenEstimates((prev) => ({
          ...prev,
          [assistantIndex]: reply.approxTokens,
        }));
      }
      setLoopStatus(null);
    } catch (err) {
      setLoopStatus(null);
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to complete the conversation loop."
      );
    } finally {
      setIsRunning(false);
    }
  };

  const handleAskQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isRunning) return;

    setErrorMessage(null);
    setIsRunning(true);
    setLoopStatus("Waiting for reply");

    const base =
      conversation.length > 0
        ? conversation
        : [{ role: "system" as const, content: systemMessage }];
    const withUser: ConversationMessage[] = [
      ...base,
      { role: "user", content: trimmed },
    ];
    setConversation(withUser);
    setCustomInput("");
    scrollToConcierge();

    try {
      const reply = await requestGeminiTurn(withUser);
      const assistantIndex = withUser.length;
      const withAssistant: ConversationMessage[] = [
        ...withUser,
        { role: "assistant", content: reply.content },
      ];
      setConversation(withAssistant);
      setTokenEstimates((prev) => ({
        ...prev,
        [assistantIndex]: reply.approxTokens,
      }));
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to generate a response."
      );
    } finally {
      setLoopStatus(null);
      setIsRunning(false);
      window.setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 60);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void handleAskQuestion(customInput);
  };

  const handleReset = () => {
    if (isRunning) return;
    interactionIdRef.current = null;
    setErrorMessage(null);
    setLoopStatus(null);
    setTokenEstimates({});
    setConversation([
      { role: "system", content: systemMessage.trim() || DEFAULT_SYSTEM_MESSAGE },
    ]);
  };

  const hasTurns = conversation.length > 1;

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#1C1917]">
      {/* Header: strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E2DCD2]">
        <div className="max-w-[1200px] mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-serif text-2xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
          >
            Paris Concierge
          </a>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]"
            aria-label="Primary navigation"
          >
            <a
              href="#landmarks"
              className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
            >
              Landmarks
            </a>
            <a
              href="#concierge"
              className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
            >
              Concierge
            </a>
            <a
              href="#conversation"
              className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
            >
              Conversation
            </a>
            <a
              href="#guide"
              className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
            >
              Guide
            </a>
          </nav>

          <button
            type="button"
            onClick={() => void handleRunLoop()}
            disabled={isRunning}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A8A] rounded-md hover:bg-[#172E6E] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF9F5]"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Running
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                Run Loop
              </>
            )}
          </button>
        </div>
      </header>

      <main id="top">
        {/* Hero Split Section */}
        <section className="max-w-[1200px] mx-auto px-6 lg:px-8 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between py-2">
              <div>
                <p className="text-xs font-medium tracking-widest uppercase text-[#57534E]">
                  Paris Edition
                  <span className="mx-2" aria-hidden="true">·</span>
                  Gemini API
                </p>
                <h1 className="mt-4 font-serif text-[clamp(2.5rem,4.5vw,3.75rem)] font-semibold leading-[1.06] tracking-tight text-[#1C1917] text-balance">
                  A Quiet Guide to Paris, Built in Three Turns
                </h1>
                <p className="mt-5 text-[15.5px] leading-relaxed text-[#57534E] max-w-md">
                  Run a sequential conversation loop answering three essential Parisian travel questions, while inspecting every system, user, and assistant entry as a structured dictionary list.
                </p>
                <p className="mt-6 text-xs text-[#57534E] tabular-nums">
                  Model: {DEFAULT_MODEL}
                  <span className="mx-2" aria-hidden="true">·</span>
                  Temperature: {temperature.toFixed(1)}
                  <span className="mx-2" aria-hidden="true">·</span>
                  Max tokens: {maxTokens}
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-6">
                <button
                  type="button"
                  onClick={() => void handleRunLoop()}
                  disabled={isRunning}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#1E3A8A] rounded-md hover:bg-[#172E6E] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF9F5]"
                >
                  {isRunning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {loopStatus || "Running"}
                    </>
                  ) : (
                    <>
                      Run All 3 Questions
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
                <a
                  href="#conversation"
                  className="text-sm font-medium text-[#1C1917] underline underline-offset-4 decoration-[#C9C1B4] hover:decoration-[#1E3A8A] transition-colors whitespace-nowrap shrink-0"
                >
                  Inspect JSON
                </a>
              </div>
            </div>

            <figure className="lg:col-span-7 flex flex-col">
              <div className="flex-1 overflow-hidden rounded-lg bg-[#EBE6DF] min-h-[280px] lg:min-h-[420px]">
                <LandmarkImage
                  src={HERO_IMAGE}
                  alt="The glass pyramid and historic limestone courtyard of the Louvre Museum in Paris at golden hour"
                  aspectClassName="h-full aspect-[16/9] lg:aspect-auto"
                />
              </div>
              <figcaption className="mt-3 text-xs font-serif italic text-[#57534E]">
                Cour Napoléon, Musée du Louvre — 1st Arrondissement, Paris.
              </figcaption>
            </figure>
          </div>
        </section>

        {/* Three Required Tourist Questions Strip */}
        <section
          id="landmarks"
          className="border-t border-[#E2DCD2] py-16 lg:py-20 bg-[#F6F2EB]"
          aria-labelledby="landmarks-heading"
        >
          <div className="max-w-[1200px] mx-auto px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium tracking-widest uppercase text-[#57534E]">
                  Curated Questions
                </p>
                <h2
                  id="landmarks-heading"
                  className="mt-2 font-serif text-3xl lg:text-4xl font-semibold text-[#1C1917] leading-tight"
                >
                  Three Essentials for a First Day in Paris
                </h2>
              </div>
              <p className="text-sm text-[#57534E] max-w-sm">
                Select any question below to ask it individually, or use Run Loop to execute all three in sequence.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
              {PRESET_QUESTIONS.map((item) => (
                <article
                  key={item.id}
                  className="group flex flex-col justify-between bg-[#FBF9F5] border border-[#E2DCD2] rounded-lg overflow-hidden"
                >
                  <div>
                    <LandmarkImage
                      src={item.image}
                      alt={item.imageAlt}
                      aspectClassName="aspect-[4/3]"
                    />
                    <div className="p-6">
                      <p className="text-xs text-[#57534E] tabular-nums">
                        {item.index}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {item.label}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {item.district}
                      </p>
                      <h3 className="mt-3 font-serif text-xl font-semibold leading-snug text-[#1C1917]">
                        {item.question}
                      </h3>
                      <p className="mt-2 text-xs font-serif italic text-[#57534E]">
                        {item.caption}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 pb-6">
                    <button
                      type="button"
                      onClick={() => void handleAskQuestion(item.question)}
                      disabled={isRunning}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1E3A8A] hover:text-[#172E6E] disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] rounded-sm"
                    >
                      Ask this question
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Chatbot + Live Conversation Dictionary Split */}
        <section
          id="concierge"
          className="py-16 lg:py-24 max-w-[1200px] mx-auto px-6 lg:px-8"
          aria-labelledby="concierge-heading"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E2DCD2]">
            <div>
              <p className="text-xs font-medium tracking-widest uppercase text-[#57534E]">
                Interactive Workspace
              </p>
              <h2
                id="concierge-heading"
                className="mt-2 font-serif text-3xl lg:text-4xl font-semibold text-[#1C1917] leading-tight"
              >
                Live Concierge &amp; Conversation Loop
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowSettings((open) => !open)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1C1917] border border-[#D4CCC0] rounded-md bg-[#FBF9F5] hover:bg-[#F3EFE8] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
                aria-expanded={showSettings}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                System &amp; Settings
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={isRunning || !hasTurns}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1C1917] border border-[#D4CCC0] rounded-md bg-[#FBF9F5] hover:bg-[#F3EFE8] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          {/* Collapsible System Role & Parameters Panel */}
          {showSettings && (
            <div className="mt-6 p-6 bg-[#F3EFE8] border border-[#E2DCD2] rounded-lg grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8">
                <label
                  htmlFor="system-prompt-input"
                  className="block text-xs font-medium tracking-wider uppercase text-[#57534E]"
                >
                  System Message (conversation[0])
                </label>
                <textarea
                  id="system-prompt-input"
                  rows={3}
                  value={systemMessage}
                  onChange={(e) => setSystemMessage(e.target.value)}
                  className="mt-2 w-full rounded-md border border-[#D4CCC0] bg-[#FBF9F5] px-3.5 py-2.5 text-sm leading-relaxed text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                />
              </div>
              <div className="lg:col-span-4 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between text-xs text-[#57534E]">
                    <label htmlFor="temperature-range" className="font-medium uppercase tracking-wider">
                      Temperature
                    </label>
                    <span className="font-mono text-[#1C1917] tabular-nums">
                      {temperature.toFixed(1)}
                    </span>
                  </div>
                  <input
                    id="temperature-range"
                    type="range"
                    min={0}
                    max={1}
                    step={0.1}
                    value={temperature}
                    onChange={(e) => setTemperature(Number(e.target.value))}
                    className="mt-2 w-full accent-[#1E3A8A]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs text-[#57534E]">
                    <label htmlFor="max-tokens-range" className="font-medium uppercase tracking-wider">
                      Max Output Tokens
                    </label>
                    <span className="font-mono text-[#1C1917] tabular-nums">
                      {maxTokens}
                    </span>
                  </div>
                  <input
                    id="max-tokens-range"
                    type="range"
                    min={60}
                    max={250}
                    step={10}
                    value={maxTokens}
                    onChange={(e) => setMaxTokens(Number(e.target.value))}
                    className="mt-2 w-full accent-[#1E3A8A]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 2-Column Main Split */}
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Chat Column */}
            <div className="lg:col-span-7 flex flex-col bg-[#FBF9F5] border border-[#E2DCD2] rounded-lg overflow-hidden">
              <div className="flex-1 p-6 lg:p-8 space-y-6 min-h-[420px] max-h-[600px] overflow-y-auto">
                {conversation.map((entry, idx) => {
                  if (entry.role === "system") {
                    return (
                      <div
                        key={`msg-${idx}`}
                        className="pb-5 border-b border-[#E2DCD2]"
                      >
                        <p className="text-xs font-medium tracking-wider uppercase text-[#57534E]">
                          System
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          Behavior Prompt
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-[#57534E] max-w-prose">
                          {entry.content}
                        </p>
                      </div>
                    );
                  }

                  if (entry.role === "user") {
                    return (
                      <div key={`msg-${idx}`} className="flex justify-end">
                        <div className="max-w-[85%] bg-[#F3EFE8] px-5 py-3.5 rounded-lg">
                          <p className="text-xs text-[#57534E] mb-1">User</p>
                          <p className="text-[15px] leading-relaxed text-[#1C1917]">
                            {entry.content}
                          </p>
                        </div>
                      </div>
                    );
                  }

                  const est = tokenEstimates[idx];
                  return (
                    <div key={`msg-${idx}`} className="pb-5 border-b border-[#EBE6DF] last:border-b-0">
                      <p className="text-xs text-[#1E3A8A] font-medium tabular-nums">
                        Assistant
                        <span className="mx-1.5 text-[#C9C1B4]" aria-hidden="true">·</span>
                        <span className="text-[#57534E] font-normal">
                          {DEFAULT_MODEL}
                        </span>
                        {typeof est === "number" && (
                          <>
                            <span className="mx-1.5 text-[#C9C1B4]" aria-hidden="true">·</span>
                            <span className="text-[#57534E] font-normal">
                              ~{est} tokens
                            </span>
                          </>
                        )}
                      </p>
                      <p className="mt-2 text-[15.5px] leading-relaxed text-[#1C1917] max-w-prose whitespace-pre-line">
                        {entry.content}
                      </p>
                    </div>
                  );
                })}

                {!hasTurns && !isRunning && (
                  <div className="py-10 text-center max-w-md mx-auto">
                    <p className="font-serif text-2xl font-medium text-[#1C1917]">
                      Ready to Begin the Loop
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                      Click Run All 3 Questions to loop through the Louvre driving distance, Arc de Triomphe location, and must-see artworks, or ask your own question below.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleRunLoop()}
                      className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A8A] rounded-md hover:bg-[#172E6E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
                    >
                      <Play className="w-4 h-4" />
                      Run All 3 Questions
                    </button>
                  </div>
                )}

                {isRunning && (
                  <div className="flex items-center gap-2.5 text-sm text-[#57534E] pt-1">
                    <Loader2 className="w-4 h-4 animate-spin text-[#1E3A8A]" />
                    <span>{loopStatus || "Generating response"}</span>
                  </div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-4 rounded-md bg-[#F9ECEA] border border-[#E5C6C1] text-sm text-[#7F1D1D]"
                  >
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <p className="leading-relaxed">{errorMessage}</p>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>

              <form
                onSubmit={handleSubmit}
                className="p-4 border-t border-[#E2DCD2] bg-[#F6F2EB] flex items-center gap-3"
              >
                <label htmlFor="follow-up-question" className="sr-only">
                  Ask a question about Paris
                </label>
                <input
                  id="follow-up-question"
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  disabled={isRunning}
                  placeholder="Ask a follow-up question about Paris..."
                  className="flex-1 min-w-0 bg-[#FBF9F5] border border-[#D4CCC0] rounded-md px-4 py-2.5 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isRunning || customInput.trim().length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1E3A8A] rounded-md hover:bg-[#172E6E] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              </form>
            </div>

            {/* Live Conversation Dictionary Inspector */}
            <div className="lg:col-span-5">
              <ConversationInspector
                conversation={conversation}
                systemMessage={systemMessage}
                temperature={temperature}
                maxTokens={maxTokens}
              />
            </div>
          </div>
        </section>

        {/* Three-Step Workflow Guide */}
        <WorkflowGuide />
      </main>

      <footer className="border-t border-[#E2DCD2] py-8 bg-[#F6F2EB]">
        <div className="max-w-[1200px] mx-auto px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#57534E]">
          <span>
            Paris Concierge
            <span className="mx-2" aria-hidden="true">·</span>
            Powered by the Gemini API
          </span>
          <a
            href="#top"
            className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
          >
            Back to top
          </a>
        </div>
      </footer>
    </div>
  );
}
