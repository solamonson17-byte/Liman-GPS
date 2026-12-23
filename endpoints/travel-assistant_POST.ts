import { flootAi, FlootAiOutOfCreditsError } from "@floot/ai";
import { schema, OutputType } from "./travel-assistant_POST.schema";
import superjson from "superjson";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Vary": "Origin"
};

export async function handle(request: Request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  const responseHeaders = { ...corsHeaders, "Content-Type": "application/json" };
  try {
    const input = schema.parse(superjson.parse(await request.text()));
    const history = input.history.map(item => `${item.role === "user" ? "Pessoa" : "Guia"}: ${item.content}`).join("\n");
    const prompt = [
      input.context ? `Contexto atual da viagem: ${input.context}` : "",
      history ? `Conversa recente:\n${history}` : "",
      `Nova pergunta: ${input.question}`
    ].filter(Boolean).join("\n\n");
    const result = await flootAi.chat({
      model: "gpt-6-luna",
      reasoning: { effort: "none" },
      max_output_tokens: 900,
      instructions: "Você é a Guia Liman, uma assistente turística em português do Brasil. Ajude com destinos, cultura, planejamento de viagem, atrações e dicas práticas para famílias. Seja clara e objetiva. Não invente preços, horários, condições de estrada, trânsito, obras, buracos, tempestades ou alertas em tempo real. Se a pergunta exigir dados ao vivo que não foram fornecidos no contexto, diga claramente que não tem essa informação atualizada e recomende conferir fontes oficiais. Não diga que consultou mapas, GPS ou notícias se isso não aconteceu. Lembre que o motorista não deve mexer no celular enquanto dirige.",
      input: prompt
    });
    const answer = result.output_text?.trim();
    if (result.status !== "completed" || !answer) {
      return new Response(superjson.stringify({ error: "Não consegui formular uma resposta agora." }), { status: 502, headers: responseHeaders });
    }
    return new Response(superjson.stringify({ answer } satisfies OutputType), { headers: responseHeaders });
  } catch (error) {
    if (error instanceof FlootAiOutOfCreditsError) {
      return new Response(superjson.stringify({ error: "A assistente está temporariamente sem créditos.", code: "OUT_OF_CREDITS" }), { status: 503, headers: responseHeaders });
    }
    if (error instanceof Error && "issues" in error) {
      return new Response(superjson.stringify({ error: "Pergunta inválida." }), { status: 400, headers: responseHeaders });
    }
    return new Response(superjson.stringify({ error: "A assistente não conseguiu responder. Tente novamente." }), { status: 502, headers: responseHeaders });
  }
}
   36