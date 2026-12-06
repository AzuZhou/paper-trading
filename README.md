# Paper Trading

A web app for practicing trading with fake money: live simulated prices,
mock buying and selling, and gains and losses that update as the "market"
fluctuates.

**Live demo: <https://paper-trading-cyan.vercel.app/>**
The price server is on Render's free tier and sleeps when idle, so the first
load can take up to a minute.

_No one's wallet will be hurt in the process of using this app._

## Features

- Live prices for six stocks (AAPL, MSFT, GOOG, AMZN, TSLA, NVDA), pushed over
  a WebSocket once per second
- Connection status (Live, Reconnecting, Unavailable) with automatic reconnect
- Buy and sell from a starting balance of $100,000
- Portfolio tab with shares, current value, and gain or loss per position
- History tab with every trade, newest first
- Responsive: a side panel on desktop, a swipeable bottom sheet on phones
- No sign-up: the first visit creates an anonymous account, saved in a database
  and tied to your browser

## Tech stack

- **Web:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- **Realtime:** Node 24 and `ws`
- **Database:** Postgres on Neon
- **Hosting:** Vercel (web app), Render's free tier (price server) and Neon
  (database)
- **Tooling:** Biome (lint and format), Vitest (web), Node's test runner
  (realtime), GitHub Actions CI

## How it's built

```mermaid
flowchart LR
    B["Browser"] -->|"gets the pages,<br/>loads your account,<br/>sends trades"| V["Web app<br/>Next.js on Vercel"]
    B -->|"gets prices every second<br/>(WebSocket)"| R["Price server<br/>Node + ws on Render"]
    V -->|"saves your account<br/>and trades"| D[("Postgres<br/>Neon")]
    V -->|"asks for the price<br/>of a trade"| R
```

`web/` is the Next.js app, including its API routes. `realtime/` is a small
separate service that generates the simulated prices, broadcasts them, and
answers price lookups from the web server.

## Decisions

I release this app in versions. v1 was a small working demo with no backend,
on purpose, to get something live first. v1.1.0 made the price connection
reliable: the app shows when it's reconnecting or unavailable instead of
freezing on old prices. v2.0.0 adds the backend: accounts and trades live in
a database, and the server decides the trade price.

### A separate real-time service

I use a separate Node.js service for the WebSockets because I need a server
that can keep connections open and send prices all the time. Keeping it
separate from Next.js also means I can deploy and scale the two on their own.
The Next.js app is on Vercel, which suits pages but doesn't fit long-lived
connections well, so the price server runs on Render.

### Next.js

I'm using Next.js in this project to practice with it, since it's widely used
in the industry. I use it lightly: the tabs are routes and the rest is plain
React. For this app alone I would have used Vite. It would still be a React
app, with a router and the same price server.

### Money in cents

I store every amount as whole cents, so there are no decimal bugs. Dollar
strings like "$189.40" only appear when displaying.

### Tabs are routes

Market, Portfolio and History are separate routes, so each one has its own
URL, and refresh and the back button work. The providers for prices and the
account sit in the shared layout, so every tab reads the same data and the
connection stays open when you switch tabs.

### The server owns the account and the price (v2.0.0)

The browser only sends a symbol, a side and a quantity. A Next.js route
handler finds the account from the cookie, asks the price server for the
current price over HTTP, applies the same rules as before (`buy` and `sell`
in `web/lib/account.ts`) and saves the trade. The browser never sends a price.
The browser's calls are all in `web/lib/api.ts`, as planned in v1.

### Anonymous accounts with a cookie

Instead of sign-up and sign-in, the first visit creates an account with a
random ID kept in an httpOnly cookie, so anyone reviewing the demo can start
trading right away. The cost is in Limitations: clearing cookies starts a new
account. Real sign-in can come later if time allows.

### Trades run in a transaction

Each trade runs in one database transaction that locks the account's row, so
two trades at once (a double click, two tabs) queue up instead of overwriting
each other. The rules stay in one place. The cost is a second connection style
(a pool) next to the plain `sql` function.

### Two tables, migrations by hand

Only `users` and `trades`, in `web/server/migrations/001_init.sql`. I run the
file once in Neon's SQL editor. At this size a migration runner isn't worth
adding.

### Tests for the logic, not the UI

I wrote tests where a bug would really hurt or is easy to get wrong: the money
math (buying, selling, average cost, gain and loss), how amounts are
displayed, the price simulator, and the price connection (going live, staying
live, reconnecting after silence). I didn't test the UI.

### Scaling the price updates

Right now the service sends all six prices once per second to every client.
That's enough for v1.1.0.

With more users and stocks, I would let clients subscribe only to the stocks
they need, after measuring CPU, memory, bandwidth and message delay to find
the bottleneck. If one instance couldn't cope, I would find out why first,
then improve the code or move to a bigger plan. With more than one instance,
they would need to share the prices, because each one makes its own right now.

If running my own server became a burden, a managed WebSocket service such as
AWS API Gateway could hold the connections. The price server would need a
rewrite, but the web app would mostly change the URL it connects to, which is
already set with `NEXT_PUBLIC_REALTIME_URL`.

For a demo with six stocks, I'm keeping it simple.

### Connection status and reconnecting automatically

A server can go quiet without closing the connection, for example when it
freezes. The browser then keeps showing the last prices as if they were live.
So I treat a valid message as the heartbeat: if none arrives for 5 seconds,
the app drops the socket, clears the prices and shows Reconnecting.

It retries after 1 second, doubling up to 10 seconds. If reconnecting doesn't
work for 2 minutes, it shows Unavailable and stops, so a real outage doesn't
retry forever. The trade panel only shows while the connection is live.

I call `close()` myself and don't wait for the close event: on a frozen
server, Chrome can leave the socket in the closing state for about a minute.

```mermaid
stateDiagram-v2
    [*] --> Connecting
    Connecting --> Live: first valid message
    Live --> Reconnecting: connection closes or<br/>5 s without a message
    Reconnecting --> Live: valid message
    Connecting --> Unavailable: 2 min without<br/>a valid message
    Reconnecting --> Unavailable: 2 min without<br/>a valid message
    note right of Reconnecting
        Connecting and Reconnecting both
        retry after 1 s, doubling up to 10 s
    end note
```

### React context, no state library

Two providers, prices and the account, share data across the tabs, and
context is enough for that. Prices update once per second and the table has six
rows, so re-rendering them is cheap. With many more rows I would measure
first, then update only the rows on screen, before reaching for a library.

## Limitations

- The free Render server sleeps after 15 minutes without incoming traffic, so
  the first load can take up to a minute, and prices only move while it's
  awake. Trading needs it awake too, because the web server gets the trade
  price from it. An open tab shows Reconnecting and then Unavailable (refresh
  to reconnect) instead of frozen prices.
- Until the account and the first prices arrive, the summary shows loading
  placeholders.
- Accounts are anonymous and tied to a browser cookie. Clearing cookies starts
  a new account, and there is no login or recovery. The cookie is visible and
  editable in your own devtools, and whoever has the ID can use that account.
  That's fine because accounts only hold simulated money. It is httpOnly,
  secure in production and `sameSite=lax`, and the server checks that the ID
  is a real account.
- Cookies must be enabled to trade. With them blocked, every load creates a new
  empty account and trades answer 401.
- Accounts abandoned by cleared cookies stay in the database forever, since the
  server can't know a cookie was deleted. A periodic delete of old accounts
  with no trades would fix it.
- The server looks up the price when you click, so it can differ by a tick or
  two from the price you saw (up to 0.5% per second). The confirmation shows
  the price you got. Real trading apps have the same gap (slippage).
- An open tab's account view goes stale if the same account trades in another
  tab, until its next trade or a reload.
- The simulated market has no supply limits: orders fill instantly at the
  current price, with no order book, volume caps or market hours. The only
  limits are your cash to buy and your shares to sell.
- `GET /price` on the price server is public and has no rate limit, since the
  prices are public anyway. A flood of requests could slow it on Render's free
  plan. A real service would add rate limiting.
- One database is shared by production, preview and local development, so each
  migration runs once, but local testing writes to the same data as
  production. The connection string is a readable environment variable
  (Vercel doesn't allow Sensitive with Development). That's fine for one
  owner. If others get access, I would rotate the password and reconnect
  without Development.
- `web/` and `realtime/` are separate packages that share no code. The price
  message shape is defined on both sides, and the web app validates what it
  receives. That's fine at this size. A larger product sharing more than types
  would use a monorepo with a shared package.
- Prices are a random walk (at most 0.5% per tick), not market data.

## Run it locally

Needs Node 24 (see `.nvmrc`).

```bash
# terminal 1: price server (ws://localhost:8080)
cd realtime
npm install
npm run dev

# terminal 2: web app (http://localhost:3000)
cd web
npm install
npm run dev
```

`web/.env.local` needs two values:

- `DATABASE_URL`: a Postgres connection string. Run
  `web/server/migrations/001_init.sql` on that database once.
- `REALTIME_URL`: `http://localhost:8080` for the local price server. It's
  the server-side address, so it uses `https://` when deployed.

To point the browser at a different price server, set
`NEXT_PUBLIC_REALTIME_URL` (the same server, with `wss://`).

Checks: `npm run lint`, `npm run typecheck` and `npm test` in each folder. A
pre-commit hook in `.githooks` runs all of them. Enable it once per clone:

```bash
git config core.hooksPath .githooks
```

CI runs lint and tests in both folders, plus the build for `web` (it
type-checks) and the typecheck for `realtime`.

## Roadmap

**Next: v3.**

- **Watchlist:** a star on each Market row to watch or unwatch a symbol,
  saved with your account. Watched rows are marked in the same table instead
  of a second list, because the symbol list is small. It gets its own tab if
  the list grows.
- UI fixes.

