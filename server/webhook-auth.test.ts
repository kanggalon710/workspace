import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  captureWebhookRawBody,
  metaHandshakeChallenge,
  safeEqual,
  verifyHmacSha256Hex,
  verifyMetaSignature,
  verifySharedToken,
} from "./webhook-auth.js";
import { clientErrorMessage, GENERIC_SERVER_ERROR, securityHeaders } from "./http-hardening.js";
import { createCountingRateLimiter, ensureRateBucket, isRateLocked } from "./rate-limit.js";
import { generatePairingCode, resolvePairingCode, PAIRING_CODE_LENGTH } from "./telegram.js";

// Fixture secret is generated per run, never a literal.
const SECRET = crypto.randomBytes(16).toString("hex");
const body = Buffer.from(JSON.stringify({ entry: [{ changes: [] }] }));
const metaSig = (b: Buffer, s: string) => "sha256=" + crypto.createHmac("sha256", s).update(b).digest("hex");

test("safeEqual: equal, different, different length", () => {
  assert.equal(safeEqual("abc", "abc"), true);
  assert.equal(safeEqual("abc", "abd"), false);
  assert.equal(safeEqual("abc", "abcd"), false);
});

test("Meta signature: valid passes; tampered body, wrong secret, missing header, no secret fail", () => {
  assert.equal(verifyMetaSignature(body, metaSig(body, SECRET), SECRET), true);
  assert.equal(verifyMetaSignature(Buffer.from("{}"), metaSig(body, SECRET), SECRET), false);
  assert.equal(verifyMetaSignature(body, metaSig(body, "other"), SECRET), false);
  assert.equal(verifyMetaSignature(body, undefined, SECRET), false);
  assert.equal(verifyMetaSignature(body, "sha256=zz", SECRET), false);
  assert.equal(verifyMetaSignature(body, metaSig(body, SECRET), undefined), false, "fail closed without secret");
  assert.equal(verifyMetaSignature(body, metaSig(body, ""), ""), false, "empty secret is not a secret");
  assert.equal(verifyMetaSignature(undefined, metaSig(body, SECRET), SECRET), false, "no raw body");
});

test("Meta handshake: needs mode, matching token and challenge; fails closed without env token", () => {
  const q = { "hub.mode": "subscribe", "hub.verify_token": SECRET, "hub.challenge": "1234" };
  assert.equal(metaHandshakeChallenge(q, SECRET), "1234");
  assert.equal(metaHandshakeChallenge({ ...q, "hub.verify_token": "nope" }, SECRET), null);
  assert.equal(metaHandshakeChallenge({ ...q, "hub.mode": "other" }, SECRET), null);
  assert.equal(metaHandshakeChallenge({ ...q, "hub.verify_token": ["a", "b"] }, SECRET), null);
  assert.equal(metaHandshakeChallenge(q, undefined), null);
  assert.equal(metaHandshakeChallenge({ ...q, "hub.verify_token": "" }, ""), null);
});

test("shared token (TikTok, Telegram): match passes, everything else fails closed", () => {
  assert.equal(verifySharedToken(SECRET, SECRET), true);
  assert.equal(verifySharedToken([SECRET], SECRET), true);
  assert.equal(verifySharedToken("wrong", SECRET), false);
  assert.equal(verifySharedToken(undefined, SECRET), false);
  assert.equal(verifySharedToken(SECRET, undefined), false);
  assert.equal(verifySharedToken("", ""), false);
});

test("Chatwoot HMAC: valid hex (with or without prefix) passes; no secret fails closed", () => {
  const hex = crypto.createHmac("sha256", SECRET).update(body).digest("hex");
  assert.equal(verifyHmacSha256Hex(body, hex, SECRET), true);
  assert.equal(verifyHmacSha256Hex(body, "sha256=" + hex, SECRET), true);
  assert.equal(verifyHmacSha256Hex(body, hex, null), false);
  assert.equal(verifyHmacSha256Hex(body, hex, ""), false);
  assert.equal(verifyHmacSha256Hex(body, undefined, SECRET), false);
  assert.equal(verifyHmacSha256Hex(body, "00", SECRET), false);
  assert.equal(verifyHmacSha256Hex(Buffer.from("x"), hex, SECRET), false);
});

test("raw body is captured only for webhook paths", () => {
  const hook: { originalUrl: string; rawBody?: Buffer } = { originalUrl: "/api/webhook/meta-leads" };
  captureWebhookRawBody(hook, null, body);
  assert.equal(hook.rawBody, body);
  const other: { originalUrl: string; rawBody?: Buffer } = { originalUrl: "/api/customers" };
  captureWebhookRawBody(other, null, body);
  assert.equal(other.rawBody, undefined);
});

test("security headers set the five protective headers; HSTS only in production", () => {
  for (const isProd of [false, true]) {
    const h: Record<string, string> = {};
    securityHeaders({ isProd })({} as never, { setHeader: (k: string, v: string) => { h[k] = v; } } as never, () => {});
    assert.equal(h["X-Content-Type-Options"], "nosniff");
    assert.equal(h["X-Frame-Options"], "SAMEORIGIN");
    assert.ok(h["Referrer-Policy"]);
    assert.match(h["Permissions-Policy"], /geolocation=\(self\)/);
    assert.equal("Strict-Transport-Security" in h, isProd);
  }
});

test("5xx messages are generic in production only; 4xx always pass through", () => {
  assert.equal(clientErrorMessage("ER_BAD_FIELD_ERROR at /srv/x", 500, true), GENERIC_SERVER_ERROR);
  assert.equal(clientErrorMessage("boom", 500, false), "boom");
  assert.equal(clientErrorMessage("Nama wajib diisi", 400, true), "Nama wajib diisi");
});

test("counting rate limiter locks an IP after maxAttempts and answers 429", () => {
  const limiter = createCountingRateLimiter({ bucket: "test-counting", maxAttempts: 3, windowMs: 60_000, lockoutMs: 60_000 });
  const req = { ip: "203.0.113.9", headers: {} } as never;
  let passed = 0;
  let status = 0;
  const res = { setHeader() {}, status(c: number) { status = c; return this; }, json() { return this; } } as never;
  for (let i = 0; i < 5; i++) limiter(req, res, () => { passed++; });
  assert.equal(passed, 3);
  assert.equal(status, 429);
  assert.equal(isRateLocked("test-counting", "203.0.113.9"), true);
  assert.equal(isRateLocked("test-counting", "198.51.100.1"), false);
  ensureRateBucket("test-counting");
});

test("Telegram pairing code: 8 digits, single use", () => {
  const code = generatePairingCode(7);
  assert.match(code, new RegExp(`^\\d{${PAIRING_CODE_LENGTH}}$`));
  assert.ok(PAIRING_CODE_LENGTH >= 8);
  assert.equal(resolvePairingCode(code), 7);
  assert.equal(resolvePairingCode(code), null, "second use must fail");
});
