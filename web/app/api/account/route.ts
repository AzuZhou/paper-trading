import { getAccount } from "@/server/trades";
import { createUser, getUserId } from "@/server/user";

export async function GET() {
  const userId = (await getUserId()) ?? (await createUser());
  return Response.json(await getAccount(userId));
}
