// Keep credentials server-side. Never return this object from a status endpoint.
export function extractionProvider(read: (name: string) => string) {
  const geminiKey = read("GEMINI_API_KEY").trim();
  const geminiModel = read("GEMINI_MODEL").trim();
  if (geminiKey || geminiModel) {
    return {
      name: "gemini", key: geminiKey, model: geminiModel,
      ready: Boolean(geminiKey && geminiModel && /^gemini-[\w.-]+$/.test(geminiModel)),
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    };
  }
  const routerKey = read("OPENROUTER_API_KEY").trim();
  const routerModel = read("OPENROUTER_MODEL").trim();
  // Partial OpenRouter configuration must not silently use another paid provider.
  const router = Boolean(routerKey || routerModel);
  const key = router ? routerKey : read("OPENAI_API_KEY").trim();
  const model = router ? routerModel : read("OPENAI_MODEL").trim();
  return {
    name: router ? "openrouter" : "openai",
    key,
    model,
    ready: Boolean(key && model && (!router || /^[^\s/]+\/[^\s]+$/.test(model))),
    url: router
      ? "https://openrouter.ai/api/v1/responses"
      : "https://api.openai.com/v1/responses",
  };
}

export function geminiExtractionRequest(model: string, image: string, instructions: string, schema: unknown) {
  return {
    model,
    messages: [
      { role: "system", content: instructions },
      { role: "user", content: [
        { type: "text", text: "Extract the offer terms from this poster." },
        { type: "image_url", image_url: { url: image } },
      ] },
    ],
    response_format: { type: "json_schema", json_schema: { name: "offer_terms", strict: true, schema } },
    max_tokens: 6000,
  };
}

export function normalizeGeminiExtraction(result: {
  choices?: { finish_reason?: string; message?: { content?: unknown; refusal?: unknown } }[];
  usage?: unknown;
}) {
  const choice = result.choices?.[0];
  const valid = choice?.finish_reason === "stop" && !choice.message?.refusal && typeof choice.message?.content === "string";
  return {
    status: valid ? "completed" : "incomplete",
    output: valid ? [{ content: [{ type: "output_text", text: choice.message!.content as string }] }] : [],
    usage: result.usage,
  };
}
