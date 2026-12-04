// Autentikasi webhook publik (audit 2026-12-04). Semua verifier FAIL CLOSED: secret
// kosong/tidak di-set => request ditolak, bukan dilewatkan. Fungsi di sini murni
// (tanpa Express) supaya bisa diuji unit; routes.ts hanya merangkai hasilnya.
//
// Env yang dibaca:
//   META_APP_SECRET            HMAC X-Hub-Signature-256 untuk POST Meta Lead Ads
//   META_WEBHOOK_VERIFY_TOKEN  token handshake GET (hub.verify_token)
//   TIKTOK_WEBHOOK_TOKEN       shared token di header X-Webhook-Token
//   TELEGRAM_WEBHOOK_SECRET    harus sama dengan `secret_token` pada Telegram setWebhook
import crypto from "node:crypto";

/** Perbandingan string waktu-konstan; panjang berbeda tidak membocorkan lewat timing. */
export function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb) && a.length === b.length;
}

function headerValue(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** Meta: header `sha256=<hex>` = HMAC-SHA256(rawBody, appSecret). */
export function verifyMetaSignature(
  rawBody: Buffer | undefined,
  header: string | string[] | undefined,
  appSecret: string | undefined,
): boolean {
  if (!appSecret || !rawBody) return false;
  const sig = headerValue(header);
  if (!sig || !sig.startsWith("sha256=")) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");
  return safeEqual(expected, sig);
}

/** Meta GET handshake: balas challenge hanya jika mode+token cocok; selain itu null. */
export function metaHandshakeChallenge(
  query: Record<string, unknown>,
  verifyToken: string | undefined,
): string | null {
  if (!verifyToken) return null;
  if (query["hub.mode"] !== "subscribe") return null;
  const token = query["hub.verify_token"];
  const challenge = query["hub.challenge"];
  if (typeof token !== "string" || typeof challenge !== "string") return null;
  if (!safeEqual(token, verifyToken)) return null;
  return challenge;
}

/** Token statis di header (TikTok, Telegram secret_token). Secret kosong => selalu false. */
export function verifySharedToken(
  header: string | string[] | undefined,
  expected: string | undefined,
): boolean {
  if (!expected) return false;
  const got = headerValue(header);
  if (!got) return false;
  return safeEqual(got, expected);
}

/** Chatwoot: HMAC-SHA256 hex, opsional prefix `sha256=`. Secret kosong => false. */
export function verifyHmacSha256Hex(
  rawBody: Buffer | string | undefined,
  signature: string | undefined,
  secret: string | null | undefined,
): boolean {
  if (!secret || !signature || rawBody === undefined) return false;
  const provided = signature.startsWith("sha256=") ? signature.slice(7) : signature;
  if (!/^[0-9a-f]{64}$/i.test(provided)) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(provided, "hex"));
}

/** express.json `verify` hook: simpan raw body hanya untuk path webhook (hemat memori). */
export function captureWebhookRawBody(
  req: { originalUrl?: string; url?: string; rawBody?: Buffer },
  _res: unknown,
  buf: Buffer,
): void {
  const url = req.originalUrl ?? req.url ?? "";
  if (
    url.startsWith("/api/webhook/") ||
    url.startsWith("/api/integrations/chatwoot/webhook") ||
    url.startsWith("/api/telegram/webhook")
  ) {
    req.rawBody = buf;
  }
}
