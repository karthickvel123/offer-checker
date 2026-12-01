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
export const runSchema = z
  .object({
    id: z.string().uuid(),
    title: z.string().min(1).max(100),
    poster: ruleSchema,
    settings: ruleSchema,
    sourceText: z.string().max(12000),
    source: z.enum(["sample", "manual", "ai"]),
    sourceImageKey: z.string().max(150).optional(),
    interpretation: z.record(z.unknown()).optional(),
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
      .max(20)
      .optional(),
  })
  .strict();
export type RunInput = z.infer<typeof runSchema>;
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
