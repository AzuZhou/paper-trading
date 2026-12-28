// Talks to the server. The account lives in the database and is tied to the
// browser by a cookie, so the server decides who is trading and at what price.

import type { Account, TradeResult } from "@/lib/account";

const RETRIES = 2;
const RETRY_DELAY_MS = 500;
const TIMEOUT_MS = 10_000;

export async function getAccount(): Promise<Account> {
  const response = await fetch("/api/account");
  if (!response.ok) throw new Error("Could not load the account.");
  return response.json();
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function send(body: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch("/api/trades", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      signal: controller.signal,
    });
    return {
      ok: response.ok,
      status: response.status,
      data: await response.json(),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function placeTrade(
  side: "buy" | "sell",
  symbol: string,
  quantity: number,
  idempotencyKey: string,
): Promise<TradeResult> {
  const body = JSON.stringify({ symbol, side, quantity, idempotencyKey });
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    if (attempt > 0) await wait(RETRY_DELAY_MS);
    const result = await send(body);
    if (!result || result.status >= 500) continue;
    if (result.ok) return { ok: true, account: result.data.account };
    return { ok: false, error: result.data.error ?? "Trade failed." };
  }
  return { ok: false, error: "Something went wrong. Try again." };
}
