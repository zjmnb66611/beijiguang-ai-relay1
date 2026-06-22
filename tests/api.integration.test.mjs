import assert from "node:assert/strict";
import test from "node:test";

const apiUrl = process.env.TEST_API_URL;
const apiKey = process.env.TEST_API_KEY;

test("deployed API health contract", { skip: !apiUrl }, async () => {
  const response = await fetch(`${apiUrl}/health`);
  assert.ok([200, 503].includes(response.status));
  const body = await response.json();
  assert.equal(body.service, "beijiguang-api");
});

test("gateway emits an SSE completion contract", { skip: !apiUrl || !apiKey }, async () => {
  const response = await fetch(`${apiUrl}/api/v1/chat`, { method: "POST", headers: { "Content-Type": "application/json", "x-api-key": apiKey }, body: JSON.stringify({ model: "auto/best", stream: true, messages: [{ role: "user", content: "Reply with OK" }] }) });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /text\/event-stream/);
  const body = await response.text();
  assert.match(body, /data: \[DONE\]/);
});
