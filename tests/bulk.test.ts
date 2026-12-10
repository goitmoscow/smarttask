import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../src/app/api/tasks/bulk/route";
import { getDb } from "../src/server/db";

const url = process.env.TEST_DATABASE_URL;

test("Bulk rejects invalid input and rolls back a valid batch on a database error", { skip: !url && "Set TEST_DATABASE_URL to a fresh migrated test database" }, async () => {
  const database = new URL(url!);
  assert.match(database.pathname, /^\/smarttask_test_[a-z0-9_]+$/);
  process.env.DATABASE_URL = url;
  const db = getDb();
  const good = { title: "Bulk control task", quadrant: "Q2", priority: "LOW", dueDate: "2028-02-29" };
  const rejected = { ...good, title: "Bulk test rejected by constraint" };
  function bulk(tasks: unknown[]) {
    return POST(new Request("http://localhost/api/tasks/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tasks }) }));
  }
  try {
    assert.equal(await db.task.count(), 0, "Use a fresh migrated test database");
    assert.equal((await bulk([good, { ...good, quadrant: "Q5" }])).status, 400);
    assert.equal(await db.task.count(), 0);
    await db.$executeRaw`ALTER TABLE "Task" ADD CONSTRAINT "bulk_test_guard" CHECK (title <> 'Bulk test rejected by constraint')`;
    const failed = await bulk([good, rejected]);
    assert.equal(failed.status, 500);
    assert.equal((await failed.json()).error.code, "INTERNAL_ERROR");
    assert.equal(await db.task.count(), 0, "First insert must roll back");
    const success = await bulk([good, { ...good, title: "Second control task" }]);
    assert.equal(success.status, 201);
    assert.deepEqual((await success.json()).map((item: { dueDate: string }) => item.dueDate), ["2028-02-29", "2028-02-29"]);
    assert.equal(await db.task.count(), 2);
  } finally {
    await db.$disconnect();
  }
});
