import { UUID } from "@/lib/constants";
import { getPriceCents } from "@/server/prices";
import { placeTrade } from "@/server/trades";
import { getUserId } from "@/server/user";

export async function POST(request: Request) {
  const userId = await getUserId();
  if (!userId) {
    return Response.json({ error: "No account." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const { symbol, side, quantity, idempotencyKey } = body ?? {};

  if (
    typeof symbol !== "string" ||
    (side !== "buy" && side !== "sell") ||
    typeof quantity !== "number" ||
    typeof idempotencyKey !== "string" ||
    !UUID.test(idempotencyKey)
  ) {
    return Response.json({ error: "Invalid trade." }, { status: 400 });
  }

  const priceCents = await getPriceCents(symbol);
  if (priceCents === null) {
    return Response.json({ error: "Unknown symbol." }, { status: 400 });
  }

  const result = await placeTrade(
    userId,
    side,
    symbol,
    quantity,
    priceCents,
    idempotencyKey,
  );

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  return Response.json({ account: result.account });
}
