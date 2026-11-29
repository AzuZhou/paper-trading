import "server-only";
import { cookies } from "next/headers";
import { sql } from "./db";

const COOKIE = "user_id";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Returns the user's id from the cookie, or null.
export async function getUserId(): Promise<string | null> {
  const store = await cookies();
  const existing = store.get(COOKIE)?.value;
  if (!existing || !UUID.test(existing)) return null;

  const found = await sql`select id from users where id = ${existing}`;
  return found.length > 0 ? existing : null;
}

// Creates a new user and remembers them in a cookie.
export async function createUser(): Promise<string> {
  const created = await sql`insert into users default values returning id`;
  const id = created[0].id;

  const store = await cookies();
  store.set(COOKIE, id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });

  return id;
}
