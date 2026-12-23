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
  const payload = superjson.stringify(schema.parse(body));
  const configuredUrl = import.meta.env.VITE_TRAVEL_ASSISTANT_URL as string | undefined;
  const isNative = window.location.protocol === "capacitor:" || window.location.protocol === "ionic:";
  if (isNative && !configuredUrl) {
    throw new Error("A Guia Liman ainda não está conectada ao servidor de IA nesta versão instalada. O aplicativo precisa de um endereço seguro de servidor para conversar; isso será configurado na próxima atualização.");
  }
  // O APK conversa com a mesma API segura usada pelo site publicado.
  const endpoint = configuredUrl || (isNative
    ? "https://gpsudosbdidbejdusjksdisj.floot.app/_api/travel-assistant"
    : "/_api/travel-assistant");
  let result: Response;
  try {
    result = await fetch(endpoint, {
      method: "POST",
      body: payload,
      ...init,
      signal: init?.signal || AbortSignal.timeout(30000),
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) }
    });
  } catch {
    throw new Error("Não consegui conectar ao servidor da Guia Liman. Verifique a internet ou tente novamente mais tarde.");
  }
  const raw = await result.text();
  let parsed: any;
  try {
    parsed = superjson.parse<any>(raw);
  } catch {
    throw new Error(result.status === 404
      ? "O servidor da Guia Liman não foi encontrado. A conexão da IA precisa ser configurada."
      : "O servidor da Guia Liman respondeu em um formato inesperado.");
  }
  if (!result.ok) throw new Error(parsed?.error || `A Guia Liman está indisponível agora (erro ${result.status}).`);
  if (!parsed?.answer || typeof parsed.answer !== "string") throw new Error("A Guia Liman não retornou uma resposta válida.");
  return parsed as OutputType;
};
