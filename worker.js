// Cloudflare Pages Function: POST /api/order
// Required Environment Variables in Cloudflare Pages (Secrets):
//   TELEGRAM_BOT_TOKEN    (from @BotFather)
//   TELEGRAM_CHAT_ID      (numeric ID of your private orders channel, e.g. -1001234567890)
// Optional Environment Variable (recommended against AI/bot spam):
//   TURNSTILE_SECRET_KEY  (from Cloudflare Turnstile; validated automatically when set)

const MAX_BODY_BYTES = 16384; // 16 KB
const MAX_ITEMS = 30;

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanLine(s, maxLen) {
  return String(s ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[\x00-\x1F\x7F]/g, "")
    .trim()
    .slice(0, maxLen);
}

function cleanMultiline(s, maxLen) {
  return String(s ?? "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .trim()
    .slice(0, maxLen);
}

function jsonRes(payload, status = 200) {
  return Response.json(payload, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function fmt(n) {
  return new Intl.NumberFormat("ru-RU").format(Math.round(n)) + " ₽";
}

function discountRate(product, qty) {
  if (!product.volume_discount) return 0;
  if (qty >= 3) return 0.10;
  if (qty === 2) return 0.05;
  return 0;
}

async function handleOrderPost(context) {
  const { request, env } = context;

  try {
    // Reject cross-origin POSTs when Origin header is present
    const origin = request.headers.get("Origin");
    if (origin) {
      let allowed = false;
      try {
        allowed = new URL(origin).origin === new URL(request.url).origin;
      } catch {
        allowed = false;
      }
      if (!allowed) {
        return jsonRes({ ok: false, error: "Forbidden origin" }, 403);
      }
    }

    // Require JSON content type
    const ct = (request.headers.get("Content-Type") || "").toLowerCase();
    if (!ct.includes("application/json")) {
      return jsonRes({ ok: false, error: "Unsupported media type" }, 415);
    }

    // Enforce body size limit before parsing
    const cl = parseInt(request.headers.get("Content-Length") || "0", 10);
    if (cl > MAX_BODY_BYTES) {
      return jsonRes({ ok: false, error: "Payload too large" }, 413);
    }

    const rawText = await request.text();
    if (new TextEncoder().encode(rawText).byteLength > MAX_BODY_BYTES) {
      return jsonRes({ ok: false, error: "Payload too large" }, 413);
    }

    let body;
    try {
      body = JSON.parse(rawText);
    } catch {
      return jsonRes({ ok: false, error: "Invalid JSON" }, 400);
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonRes({ ok: false, error: "Invalid payload" }, 400);
    }

    // Honeypot trap for simple bots
    if (body.website) {
      return jsonRes({ ok: true, orderId: "CL-OK" }, 200);
    }

    // Optional Cloudflare Turnstile verification (active when TURNSTILE_SECRET_KEY is set)
    if (env.TURNSTILE_SECRET_KEY) {
      const turnstileToken = cleanLine(body.turnstileToken, 2048);
      if (!turnstileToken) {
        return jsonRes({ ok: false, error: "Verification required" }, 403);
      }
      const form = new FormData();
      form.append("secret", env.TURNSTILE_SECRET_KEY);
      form.append("response", turnstileToken);
      const clientIp = request.headers.get("CF-Connecting-IP");
      if (clientIp) form.append("remoteip", clientIp);

      const verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        body: form,
      });
      if (!verifyRes.ok) {
        return jsonRes({ ok: false, error: "Verification unavailable" }, 502);
      }
      const verifyData = await verifyRes.json();
      if (!verifyData.success) {
        return jsonRes({ ok: false, error: "Verification failed" }, 403);
      }
    }

    const name = cleanLine(body.name, 120);
    const contact = cleanLine(body.contact, 120);
    const city = cleanLine(body.city, 120);
    const comment = cleanMultiline(body.comment, 600);
    const promoCode = cleanLine(body.promoCode, 40).toUpperCase();
    const reqItems = Array.isArray(body.items) ? body.items : [];

    if (!name || !contact || reqItems.length === 0) {
      return jsonRes({ ok: false, error: "Missing required fields" }, 400);
    }
    if (reqItems.length > MAX_ITEMS) {
      return jsonRes({ ok: false, error: "Too many items" }, 400);
    }

    const dataRes = await env.ASSETS.fetch(new URL("/assets/tea-data.json", request.url));
    if (!dataRes.ok) {
      return jsonRes({ ok: false, error: "Catalog unavailable" }, 500);
    }
    const config = await dataRes.json();

    let subtotal = 0;
    let totalDiscount = 0;
    const resolved = [];
    const seen = new Map();

    for (const ri of reqItems) {
      if (!ri || typeof ri !== "object" || typeof ri.id !== "string") continue;
      const qty = Math.max(0, Math.min(99, parseInt(ri.qty, 10) || 0));
      if (!qty) continue;
      seen.set(ri.id, Math.min(99, (seen.get(ri.id) || 0) + qty));
    }

    for (const [id, qty] of seen.entries()) {
      const product = config.products.find((p) => p.id === id && p.in_stock);
      if (!product) continue;
      const raw = product.price * qty;
      const rate = discountRate(product, qty);
      const disc = Math.round(raw * rate);
      subtotal += raw;
      totalDiscount += disc;
      const wLabel = product.mode === "weight" && product.step_g ? `${qty * product.step_g} г` : `${qty} шт.`;
      resolved.push({ product, qty, wLabel, raw, rate, disc, lineFinal: raw - disc });
    }
    if (resolved.length === 0) {
      return jsonRes({ ok: false, error: "Empty cart" }, 400);
    }

    let promoLine = "";
    if (promoCode && Array.isArray(config.promo_codes)) {
      const pc = config.promo_codes.find((c) => c.active && String(c.code || "").toUpperCase() === promoCode);
      if (pc && subtotal >= (pc.min_subtotal || 0)) {
        const afterVol = subtotal - totalDiscount;
        const d = pc.type === "percent" ? Math.round(afterVol * (pc.value / 100)) : Math.min(afterVol, pc.value);
        if (d > 0) {
          totalDiscount += d;
          promoLine = `Промокод ${pc.code}: −${fmt(d)}`;
        }
      }
    }

    const total = Math.max(0, subtotal - totalDiscount);
    const freeShipping = total >= (config.free_shipping_threshold || 10000);
    const orderId = "#CL-" + crypto.randomUUID().slice(0, 6).toUpperCase();

    const lines = [
      `<b>Новый заказ чая ${escapeHtml(orderId)}</b>`,
      "",
      ...resolved.map(
        (it) =>
          `• ${escapeHtml(it.product.name)} — ${escapeHtml(it.wLabel)} (${it.qty} шт.) = ${escapeHtml(fmt(it.lineFinal))}` +
          (it.rate > 0 ? ` <i>[−${Math.round(it.rate * 100)}%]</i>` : "")
      ),
      "",
      `<b>Сумма:</b> ${escapeHtml(fmt(subtotal))}`,
    ];
    if (totalDiscount > 0) lines.push(`<b>Скидка:</b> −${escapeHtml(fmt(totalDiscount))}`);
    if (promoLine) lines.push(`✓ ${escapeHtml(promoLine)}`);
    lines.push(`<b>Итого:</b> ${escapeHtml(fmt(total))}`);
    lines.push(`<b>Доставка:</b> ${freeShipping ? "Бесплатно (от 10 000 ₽)" : "рассчитать"}`);
    lines.push("");
    lines.push(`<b>Имя:</b> ${escapeHtml(name)}`);
    lines.push(`<b>Контакт:</b> ${escapeHtml(contact)}`);
    if (city) lines.push(`<b>Город:</b> ${escapeHtml(city)}`);
    if (comment) lines.push(`<b>Комментарий:</b> ${escapeHtml(comment)}`);

    const token = env.TELEGRAM_BOT_TOKEN;
    const chatId = env.TELEGRAM_CHAT_ID;
    if (!token || !chatId) {
      return jsonRes({ ok: false, error: "Server Telegram credentials missing" }, 500);
    }

    const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: lines.join("\n"),
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });
    if (!tgRes.ok) {
      return jsonRes({ ok: false, error: "Telegram API error" }, 502);
    }
    return jsonRes({ ok: true, orderId }, 200);
  } catch {
    return jsonRes({ ok: false, error: "Internal server error" }, 500);
  }
}


export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/order") {
      if (request.method === "POST") {
        return handleOrderPost({ request, env, ctx });
      }
      return jsonRes({ ok: false, error: "Method not allowed" }, 405);
    }
    return env.ASSETS.fetch(request);
  },
};
