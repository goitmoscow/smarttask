import { taskInputSchema } from "@/lib/tasks/validation";
import { handleApi, readJson } from "@/server/http";
import { createTask, listTasks } from "@/server/tasks";

export const runtime = "nodejs";

export function GET() {
  return handleApi(async () => Response.json(await listTasks()));
}

export function POST(request: Request) {
  return handleApi(async () => {
    const input = await readJson(request, taskInputSchema);
    return Response.json(await createTask(input), { status: 201 });
  });
}
