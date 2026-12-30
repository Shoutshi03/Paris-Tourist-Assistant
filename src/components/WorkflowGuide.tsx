const STEPS = [
  {
    number: "01",
    title: "Defining the Model and Client",
    summary:
      "Select the Gemini model identifier and initialize the official SDK client on the server using the runtime environment key.",
    detail: "Model: gemini-helium · Client: @google/genai GoogleGenAI",
  },
  {
    number: "02",
    title: "Defining the Conversation",
    summary:
      "Initialize the conversation list with a system dictionary that establishes the concierge voice, factual accuracy, and concise length.",
    detail: "Schema: [{ role: 'system' | 'user' | 'assistant', content: string }]",
  },
  {
    number: "03",
    title: "Creating a Conversation Loop",
    summary:
      "Iterate through each Parisian tourist question sequentially, sending prior context to the API and appending every response back into conversation.",
    detail: "Target settings: temperature 0.0 · max_tokens 100",
  },
];

export function WorkflowGuide() {
  return (
    <section
      id="guide"
      className="py-20 lg:py-24 border-t border-[#E2DCD2]"
      aria-labelledby="guide-heading"
    >
      <div className="max-w-[1200px] mx-auto px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-widest uppercase text-[#57534E]">
            Architecture Notes
          </p>
          <h2
            id="guide-heading"
            className="mt-3 font-serif text-3xl lg:text-4xl font-semibold text-[#1C1917] text-balance leading-tight"
          >
            How the Three-Step Loop Is Structured
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E] max-w-prose">
            Every interaction in this workspace follows the same sequence: a server-side client connects to Gemini, seeds the conversation with a system role, and appends each tourist question and model reply inside a loop.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-12">
          {STEPS.map((step) => (
            <div key={step.number} className="pt-6 border-t border-[#C9C1B4]">
              <p className="font-mono text-xs text-[#1E3A8A] tabular-nums">
                {step.number}.
              </p>
              <h3 className="mt-2 font-serif text-2xl font-semibold text-[#1C1917] leading-snug">
                {step.title}
              </h3>
              <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
                {step.summary}
              </p>
              <p className="mt-4 text-xs text-[#57534E] font-mono leading-relaxed">
                {step.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
