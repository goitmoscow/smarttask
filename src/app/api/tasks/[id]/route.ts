import { taskIdSchema, taskPatchSchema } from "@/lib/tasks/validation";
import { handleApi, readJson, validate } from "@/server/http";
import { deleteTask, updateTask } from "@/server/tasks";

export const runtime = "nodejs";

export function PATCH(request: Request, context: RouteContext<"/api/tasks/[id]">) {
  return handleApi(async () => {
    const id = validate(taskIdSchema, (await context.params).id);
    const input = await readJson(request, taskPatchSchema);
    return Response.json(await updateTask(id, input));
  });
}

export function DELETE(_request: Request, context: RouteContext<"/api/tasks/[id]">) {
  return handleApi(async () => {
    const id = validate(taskIdSchema, (await context.params).id);
    await deleteTask(id);
    return new Response(null, { status: 204 });
  });
}
