import { z } from "zod";

export const taskIdSchema = z.uuid();

export const calendarDateSchema = z.iso.date().refine((value) => {
  if (value.startsWith("0000-")) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
});

export const taskInputSchema = z.strictObject({
  title: z.string().trim().min(1).max(120).refine((value) => !value.includes("\0")),
  description: z.string().max(1000).refine((value) => !value.includes("\0")).nullish(),
  quadrant: z.enum(["Q1", "Q2", "Q3", "Q4"]),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
  dueDate: calendarDateSchema.nullish(),
});

export const taskPatchSchema = taskInputSchema
  .extend({ status: z.enum(["TODO", "DONE"]) })
  .partial()
  .refine((data) => Object.values(data).some((value) => value !== undefined));

export const taskBulkSchema = z.strictObject({ tasks: z.array(taskInputSchema).min(1).max(10) });

export type TaskInput = z.infer<typeof taskInputSchema>;
export type TaskPatch = z.infer<typeof taskPatchSchema>;
