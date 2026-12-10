import { taskBulkSchema } from "@/lib/tasks/validation";
import { handleApi, readJson } from "@/server/http";
import { createTasks } from "@/server/tasks";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleApi(async () => {
    const { tasks } = await readJson(request, taskBulkSchema);
    return Response.json(await createTasks(tasks), { status: 201 });
  });
}
