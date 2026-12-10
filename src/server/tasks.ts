import "server-only";
import type { Task } from "@/generated/prisma/client";
import type { TaskInput, TaskPatch } from "@/lib/tasks/validation";
import { getDb } from "./db";

function toDbInput<T extends TaskInput | TaskPatch>({ dueDate, ...fields }: T) {
  return {
    ...fields,
    dueDate: typeof dueDate === "string" ? new Date(`${dueDate}T00:00:00.000Z`) : dueDate,
  };
}

function serializeTask(task: Task) {
  return {
    ...task,
    dueDate: task.dueDate?.toISOString().slice(0, 10) ?? null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

export async function listTasks() {
  const tasks = await getDb().task.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
  return tasks.map(serializeTask);
}

export async function createTask(input: TaskInput) {
  return serializeTask(await getDb().task.create({ data: toDbInput(input) }));
}

export async function updateTask(id: string, input: TaskPatch) {
  return serializeTask(await getDb().task.update({ where: { id }, data: toDbInput(input) }));
}

export async function deleteTask(id: string) {
  await getDb().task.delete({ where: { id } });
}

export async function createTasks(inputs: TaskInput[]) {
  const db = getDb();
  const tasks = await db.$transaction(inputs.map((input) => db.task.create({ data: toDbInput(input) })));
  return tasks.map(serializeTask);
}
