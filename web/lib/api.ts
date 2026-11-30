// Talks to the server. The account lives in the database and is tied to the
// browser by a cookie, so the server decides who is trading and at what price.

import type { Account, TradeResult } from "@/lib/account";

export async function getAccount(): Promise<Account> {
  const response = await fetch("/api/account");
  if (!response.ok) throw new Error("Could not load the account.");
  return response.json();
}

export async function placeTrade(
  side: "buy" | "sell",
  symbol: string,
  quantity: number,
): Promise<TradeResult> {
  try {
    const response = await fetch("/api/trades", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ symbol, side, quantity }),
    });
    const data = await response.json();
    if (response.ok) return { ok: true, account: data.account };
    return { ok: false, error: data.error ?? "Trade failed." };
  } catch {
    return { ok: false, error: "Something went wrong. Try again." };
  }
}
