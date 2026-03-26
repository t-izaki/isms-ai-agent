import { createAgentUIStreamResponse, type UIMessage } from "ai";
import { createChatAgent } from "@/lib/agent";
import { normalizeLedger } from "@/lib/ledger/operations";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    messages?: UIMessage[];
    ledger?: unknown;
  };
  const messages = body.messages ?? [];
  const ledger = normalizeLedger(body.ledger);

  const agent = await createChatAgent(ledger);

  return createAgentUIStreamResponse({
    agent,
    uiMessages: messages,
  });
}
