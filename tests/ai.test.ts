import assert from "node:assert/strict";
import { test } from "node:test";
import OpenAI from "openai";
import { calendarToday, createAiParseHandler } from "../src/server/ai";

test("Calendar today uses the configured time zone", () => {
  const now = new Date("2026-12-31T22:30:00Z");
  assert.equal(calendarToday("Europe/Moscow", now), "2027-01-01");
  assert.equal(calendarToday("UTC", now), "2026-12-31");
});

test("AI route validates input and maps mocked OpenAI transport outcomes", async (t) => {
  const mockKey = "test-only-ai-key";
  const sample = "Prepare a report tomorrow";
  process.env.AI_API_KEY = mockKey;
  process.env.AI_MODEL = "mock-model";
  process.env.APP_TIMEZONE = "Europe/Moscow";
  const tasks = [{ title: "Prepare a report", quadrant: "Q1", priority: "HIGH", dueDate: "2027-01-01" }];
  let output = JSON.stringify({ tasks });
  let status = "completed";
  let timeout = false;
  let requests = 0;
  const log = t.mock.method(console, "info", () => {});
  const parse = createAiParseHandler((apiKey) => new OpenAI({
    apiKey, maxRetries: 0, logLevel: "off",
    fetch: async (_url, init) => {
      requests++;
      const body = JSON.parse(String(init?.body));
      assert.equal(body.store, false);
      assert.equal(body.tools, undefined);
      assert.match(body.input[0].content, /Europe\/Moscow/);
      assert.deepEqual(body.input[1], { role: "user", content: sample });
      if (timeout) throw new OpenAI.APIConnectionTimeoutError();
      return Response.json({ object: "response", status, model: "mock-model", usage: { input_tokens: 12 }, output: [
        { type: "message", content: [{ type: "output_text", text: output }] },
      ] });
    },
  }));
  const call = (body = JSON.stringify({ text: sample }), type = "application/json") => parse(new Request("http://localhost/api/ai/parse", {
    method: "POST", headers: { "Content-Type": type }, body,
  }));
  assert.equal((await call("{")).status, 400);
  assert.equal((await call(undefined, "text/plain")).status, 400);
  assert.equal(requests, 0);
  const success = await call();
  assert.equal(success.status, 200);
  assert.deepEqual(await success.json(), { tasks });
  status = "incomplete";
  assert.equal((await call()).status, 502);
  status = "completed";
  output = "{";
  assert.equal((await call()).status, 502);
  timeout = true;
  const failure = await call();
  assert.equal(failure.status, 504);
  assert.ok(!(await failure.text()).includes(mockKey));
  assert.equal(log.mock.calls.length, 3);
  assert.deepEqual(log.mock.calls.map(({ arguments: args }) => JSON.parse(args[0])), Array(3).fill({ model: "mock-model", input_tokens: 12 }));
});
