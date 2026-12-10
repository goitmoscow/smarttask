import assert from "node:assert/strict";
import { test } from "node:test";
import { calendarDateSchema, taskBulkSchema, taskIdSchema, taskInputSchema, taskPatchSchema } from "../src/lib/tasks/validation";

const task = { title: " Task ", quadrant: "Q2", priority: "MEDIUM" };

test("TaskInput trims the title and rejects invalid or server-owned fields", () => {
  assert.equal(taskInputSchema.parse(task).title, "Task");
  for (const fields of [{ title: " " }, { title: "a".repeat(121) }, { description: "a".repeat(1001) }, { title: "a\0b" }, { quadrant: "Q5" }, { priority: "urgent" }, { id: crypto.randomUUID() }, { status: "DONE" }]) {
    assert.equal(taskInputSchema.safeParse({ ...task, ...fields }).success, false);
  }
});

test("PATCH, UUID and bulk boundaries", () => {
  assert.deepEqual(taskPatchSchema.parse({ status: "DONE", dueDate: null }), { status: "DONE", dueDate: null });
  assert.equal(taskPatchSchema.safeParse({}).success, false);
  assert.equal(taskIdSchema.safeParse(crypto.randomUUID()).success, true);
  assert.equal(taskIdSchema.safeParse("not-a-uuid").success, false);
  for (const count of [0, 1, 10, 11]) {
    assert.equal(taskBulkSchema.safeParse({ tasks: Array(count).fill(task) }).success, count >= 1 && count <= 10);
  }
});

test("Calendar dates survive leap years without coercing invalid days", () => {
  for (const date of ["2028-02-29", "2000-02-29", "0001-01-01"]) assert.equal(calendarDateSchema.parse(date), date);
  for (const date of ["2027-02-29", "1900-02-29", "2026-04-31", "0000-01-01", "2026-01-01T00:00:00Z"]) {
    assert.equal(calendarDateSchema.safeParse(date).success, false);
  }
});
