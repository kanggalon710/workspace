/**
 * Regression: WhatsApp mobile does not render native interactive messages (/send-button)
 * sent by the MPWA gateway, so image + buttons vanished on phones while Web/Desktop showed
 * them. Broadcasts must send ONE ordinary /send-media message with the buttons as text links.
 *
 * Run: npx tsx --test server/wa-providers-buttons.test.ts
 */

import { strict as assert } from "node:assert";
import { test, afterEach } from "node:test";
import { sendViaDevice } from "./wa-providers.js";
import { renderButtonsAsText } from "./wa-button-text.js";

const device: any = {
  id: 1,
  name: "test",
  provider: "mpwa",
  phone: "6281200000000",
  config: JSON.stringify({ apiKey: "key123", url: "https://mpwa.example" }),
};

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

function mockFetch(): { calls: { url: string; body: any }[] } {
  const calls: { url: string; body: any }[] = [];
  globalThis.fetch = (async (url: any, init: any) => {
    calls.push({ url: String(url), body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ status: true, msg: "ok" }), { status: 200 });
  }) as typeof fetch;
  return { calls };
}

const buttons: any[] = [
  { type: "url", displayText: "Bayar Sekarang", url: "https://pay.example/inv/1" },
  { type: "call", displayText: "Hubungi CS", phoneNumber: "081200000001" },
];

test("image + buttons => single /send-media with text links, never /send-button", async () => {
  const m = mockFetch();
  const r = await sendViaDevice(device, "081234567890", {
    message: "Halo pelanggan",
    imageUrl: "https://img.example/a.jpg",
    buttons,
  });
  assert.equal(r.sent, true);
  assert.equal(m.calls.length, 1);
  assert.ok(m.calls[0].url.endsWith("/send-media"), m.calls[0].url);
  assert.ok(!m.calls.some(c => /send-button/.test(c.url)));
  const caption: string = m.calls[0].body.caption;
  assert.ok(caption.startsWith("Halo pelanggan"));
  assert.ok(caption.includes("Bayar Sekarang") && caption.includes("https://pay.example/inv/1"));
  assert.ok(caption.includes("https://wa.me/6281200000001"));
});

test("buttons without image => plain /send-message with text links (no default image injected)", async () => {
  const m = mockFetch();
  const r = await sendViaDevice(device, "081234567890", { message: "Halo", buttons });
  assert.equal(r.sent, true);
  assert.equal(m.calls.length, 1);
  assert.ok(m.calls[0].url.endsWith("/send-message"), m.calls[0].url);
  assert.ok(m.calls[0].body.message.includes("Bayar Sekarang"));
});

test("renderButtonsAsText: empty list renders nothing", () => {
  assert.equal(renderButtonsAsText([]), "");
});
