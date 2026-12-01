import { z } from "zod";
export const ruleSchema = z
  .object({
    discount: z.number().int().positive().max(10000000),
    minimum: z.number().int().min(100).max(10000000),
    inclusive: z.boolean(),
    method: z.literal("upi"),
    currency: z.literal("INR"),
  })
  .strict()
  .refine((r) => r.discount <= r.minimum, "Discount exceeds minimum");
export const extractionSchema = z.object({
  sourceText: z.string(),
  discount: z.number().int().nullable(),
  minimum: z.number().int().nullable(),
  inclusive: z.boolean().nullable(),
  paymentMethod: z.enum(["upi", "unknown", "unsupported"]),
  currency: z.enum(["INR", "unknown", "unsupported"]),
  evidence: z.array(z.object({ field: z.string(), quote: z.string() })),
  questions: z.array(z.string()),
  unsupportedTerms: z.array(z.string()),
});
export const interpretationSchema = extractionSchema
  .extend({
    needsClarification: z.boolean(),
  })
  .passthrough();
export const runSchema = z
  .object({
    id: z.string().uuid(),
    title: z.string().min(1).max(100),
    poster: ruleSchema,
    settings: ruleSchema,
    sourceText: z.string().max(12000),
    source: z.enum(["sample", "manual", "ai"]),
    sourceImageKey: z.string().max(150).optional(),
    interpretation: interpretationSchema.optional(),
    clarification: z.string().trim().min(10).max(4000).optional(),
    parentVersion: z.number().int().positive().optional(),
    version: z.number().int().positive(),
    confirmed: z.literal(true),
    replay: z
      .array(
        z
          .object({
            id: z.string().max(100),
            amount: z.number().int().min(100).max(10000001),
            method: z.enum(["upi", "card"]),
            reason: z.string().max(150),
          })
          .strict(),
      )
      .min(1)
      .max(20)
      .optional(),
  })
  .strict()
  .superRefine((run, ctx) => {
    const reject = (message: string) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    if (run.source === "ai") {
      const i = run.interpretation;
      if (!i) return reject("AI runs require extraction metadata.");
      if (
        i.unsupportedTerms.length ||
        i.paymentMethod === "unsupported" ||
        i.currency === "unsupported"
      )
        reject("Unsupported offer conditions cannot be confirmed.");
      const ambiguous =
        i.needsClarification ||
        i.questions.length > 0 ||
        i.discount === null ||
        i.minimum === null ||
        i.inclusive === null ||
        i.paymentMethod === "unknown" ||
        i.currency === "unknown";
      if (ambiguous && !run.clarification)
        reject("Record the merchant clarification before proceeding.");
    }
    if (run.replay) {
      if (!run.parentVersion || run.parentVersion >= run.version)
        reject("Replay requires an earlier saved version.");
      if (new Set(run.replay.map((p) => p.id)).size !== run.replay.length)
        reject("Replay purchase IDs must be unique.");
    } else if (run.parentVersion || run.version !== 1)
      reject("Later versions must replay an earlier saved version.");
  });
export type RunInput = z.infer<typeof runSchema>;
export const extractionJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    sourceText: { type: "string" },
    discount: { type: ["integer", "null"] },
    minimum: { type: ["integer", "null"] },
    inclusive: { type: ["boolean", "null"] },
    paymentMethod: { type: "string", enum: ["upi", "unknown", "unsupported"] },
    currency: { type: "string", enum: ["INR", "unknown", "unsupported"] },
    evidence: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: { field: { type: "string" }, quote: { type: "string" } },
        required: ["field", "quote"],
      },
    },
    questions: { type: "array", items: { type: "string" } },
    unsupportedTerms: { type: "array", items: { type: "string" } },
  },
  required: [
    "sourceText",
    "discount",
    "minimum",
    "inclusive",
    "paymentMethod",
    "currency",
    "evidence",
    "questions",
    "unsupportedTerms",
  ],
};
