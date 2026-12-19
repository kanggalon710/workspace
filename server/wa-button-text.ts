/**
 * Render WhatsApp "buttons" as plain text appended to a message.
 *
 * Why this exists: the MPWA gateway sends native buttons as an interactive message
 * (/send-button). WhatsApp Web and Desktop render it, the mobile app does not, so the
 * whole message (image included) vanished on phones. Broadcasts therefore send buttons
 * as text links inside an ordinary text/media message, which every client renders.
 *
 * Kept free of DB imports so it can be unit-tested and shared by mpwa.ts and wa-providers.ts.
 */

import { normalizePhone } from "./mpwa-client.js";

export interface MpwaButton {
  type: "reply" | "url" | "call" | "copy";
  displayText: string;
  // Per-type fields (sesuai MPWA spec)
  url?: string;
  phoneNumber?: string;
  copyText?: string;
  id?: string;
  // Legacy aliases (auto-resolve)
  label?: string;
  payload?: string;
}

/** Format buttons as text rendered in the message body. Empty list => "". */
export function renderButtonsAsText(buttons: MpwaButton[]): string {
  if (!buttons || buttons.length === 0) return "";
  const lines: string[] = ["", "---------------"];
  for (const b of buttons) {
    const label = b.displayText ?? b.label ?? "";
    let icon = "▫";
    let actionLine = "";
    if (b.type === "url") {
      icon = "";
      const u = b.url ?? b.payload;
      actionLine = u ? `\n   ${u}` : "";
    } else if (b.type === "call") {
      icon = "";
      const ph = b.phoneNumber ?? b.payload;
      const phone = ph ? normalizePhone(ph) : "";
      actionLine = phone ? `\n   https://wa.me/${phone}` : "";
    } else if (b.type === "copy") {
      icon = "";
      const c = b.copyText ?? b.payload;
      actionLine = c ? `\n   Kode: *${c}* _(copy manual)_` : "";
    } else {
      icon = "▶";
      const id = b.id ?? b.payload;
      actionLine = id ? `\n   _Balas: ${id}_` : "";
    }
    lines.push(`${icon} *${label}*${actionLine}`);
  }
  lines.push("---------------");
  return lines.join("\n");
}
