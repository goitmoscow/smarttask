import { getDb } from "@/server/db";
import { errorResponse } from "@/server/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    await getDb().$queryRaw`SELECT 1`;
    return Response.json({ status: "ok" });
  } catch {
    return errorResponse({ status: 503, code: "DB_UNAVAILABLE", message: "База данных недоступна." });
  }
}
