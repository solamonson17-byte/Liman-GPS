import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  question: z.string().trim().min(1).max(1200),
  context: z.string().max(2000).default(""),
  history: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().max(1200)
  })).max(8).default([])
});

export type InputType = z.infer<typeof schema>;
export type OutputType = { answer: string };

export const postTravelAssistant = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const result = await fetch("/_api/travel-assistant", {
    method: "POST",
    body: superjson.stringify(schema.parse(body)),
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) }
  });
  const parsed = superjson.parse<any>(await result.text());
  if (!result.ok) throw new Error(parsed.error || "A assistente está indisponível agora.");
  return parsed as OutputType;
};
   27