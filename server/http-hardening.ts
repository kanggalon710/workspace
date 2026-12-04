// Header keamanan eksplisit + pesan error produksi (audit 2026-12-04). Sengaja tanpa
// dependency `helmet`: hanya 5 header, dan CSP tidak diaktifkan (lihat catatan di bawah).
//
// CSP SENGAJA TIDAK DIPASANG: SPA memuat Google Maps JS (key runtime dari
// /api/public-config), tile Leaflet, font, dan inline style Tailwind/Radix. Policy yang
// salah akan mematikan peta di produksi; perlu fase Report-Only dulu (lihat TODO).
import type { Request, Response, NextFunction } from "express";

/** geolocation/camera tetap boleh untuk origin sendiri: canvassing GPS + foto bukti. */
export const PERMISSIONS_POLICY = "geolocation=(self), camera=(self), microphone=(), payment=(), usb=()";

export function securityHeaders(opts: { isProd: boolean }) {
  return function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", PERMISSIONS_POLICY);
    // HSTS hanya di produksi: di dev http://localhost tidak boleh "dipaku" ke https.
    if (opts.isProd) res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    next();
  };
}

export const GENERIC_SERVER_ERROR = "Terjadi kesalahan pada server. Silakan coba lagi.";

/** Pesan yang boleh dikirim ke klien: 5xx di produksi jadi generik, detail hanya di log. */
export function clientErrorMessage(message: string, statusCode: number, isProd: boolean): string {
  if (isProd && statusCode >= 500) return GENERIC_SERVER_ERROR;
  return message;
}
