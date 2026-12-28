(function () {
  const CART_KEY = "chinaleto_tea_cart_v2";
  let config = null;
  let activeCategory = "Все";
  let activePromoCode = "";
  let selectedWeightMult = {}; // weight pill multiplier (1, 2, or 3 base packs)
  let selectedCount = {};      // inline (-) [count] (+) stepper on each card
  let cart = loadCart();       // { productId: totalBasePacks }
  let drawerStep = "cart";

  function loadCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (_) {
      return {};
    }
  }
  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (_) {}
  }
  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function safeUrl(u) {
    const s = String(u ?? "").trim();
    if (/^\//.test(s)) return escapeHtml(s);
    if (/^https:\/\//i.test(s)) return escapeHtml(s);
    return "#";
  }

  function fmt(n) {
    return new Intl.NumberFormat("ru-RU").format(Math.round(n)) + " ₽";
  }

  function getQty(id) {
    return Math.max(0, parseInt(cart[id] || 0, 10));
  }
  function setQty(id, qty, pulse) {
    if (qty <= 0) delete cart[id];
    else cart[id] = Math.min(99, qty);
    saveCart();
    renderProducts();
    renderDrawer();
    updateFabBadge(pulse);
  }
  function addPacks(id, packs) {
    setQty(id, getQty(id) + packs, true);
  }

  function getWeightMult(p) {
    if (p.mode !== "weight") return 1;
    return selectedWeightMult[p.id] || 1;
  }
  function getCount(id) {
    return Math.max(1, selectedCount[id] || 1);
  }

  function discountRate(product, basePacks) {
    if (!product.volume_discount) return 0;
    if (basePacks >= 3) return 0.10;
    if (basePacks === 2) return 0.05;
    return 0;
  }

  function weightLabel(product, basePacks) {
    if (product.mode === "weight" && product.step_g) {
      return `${basePacks * product.step_g} г`;
    }
    return `${basePacks} шт.`;
  }

  function matchesCategory(p, cat) {
    if (cat === "Все") return true;
    return Array.isArray(p.categories) ? p.categories.includes(cat) : p.category === cat;
  }

  function calcTotals() {
    const items = [];
    let subtotal = 0;
    let totalDiscount = 0;
    let totalUnits = 0;

    for (const p of config.products) {
      const q = getQty(p.id);
      if (!q) continue;
      totalUnits += q;
      const raw = p.price * q;
      const rate = discountRate(p, q);
      const disc = Math.round(raw * rate);
      subtotal += raw;
      totalDiscount += disc;
      items.push({
        product: p,
        qty: q,
        raw,
        rate,
        disc,
        lineFinal: raw - disc,
        wLabel: weightLabel(p, q),
      });
    }

    let promoNote = "";
    if (activePromoCode && Array.isArray(config.promo_codes)) {
      const pc = config.promo_codes.find(
        (c) => c.active && c.code.toUpperCase() === activePromoCode.toUpperCase()
      );
      if (pc && subtotal >= (pc.min_subtotal || 0)) {
        const afterVol = subtotal - totalDiscount;
        const d = pc.type === "percent" ? Math.round(afterVol * (pc.value / 100)) : Math.min(afterVol, pc.value);
        if (d > 0) {
          totalDiscount += d;
          promoNote = `Промокод ${pc.code} (−${fmt(d)})`;
        }
      }
    }

    const total = Math.max(0, subtotal - totalDiscount);
    const threshold = config.free_shipping_threshold || 10000;
    const freeShipping = total >= threshold;
    const shippingLeft = Math.max(0, threshold - total);

    return { items, totalUnits, subtotal, totalDiscount, promoNote, total, threshold, freeShipping, shippingLeft };
  }

  function updateFabBadge(pulse) {
    const t = calcTotals();
    const badge = document.getElementById("mc-fab-badge");
    const fabTotal = document.getElementById("mc-fab-total");
    if (!badge) return;
    badge.textContent = String(t.totalUnits);
    badge.classList.toggle("is-on", t.totalUnits > 0);
    if (fabTotal) fabTotal.textContent = t.totalUnits > 0 ? fmt(t.total) : "Корзина";
    if (pulse && t.totalUnits > 0) {
      badge.classList.remove("is-pulse");
      void badge.offsetWidth;
      badge.classList.add("is-pulse");
    }
  }

  function openDrawer(step) {
    drawerStep = step || "cart";
    renderDrawer();
    document.getElementById("mc-drawer").classList.add("is-open");
    const _cb = document.getElementById("mc-drawer-close"); if (_cb) setTimeout(() => _cb.focus(), 60);
    document.getElementById("mc-drawer-backdrop").classList.add("is-open");
    document.body.style.overflow = "hidden";
  }
  function closeDrawer() {
    document.getElementById("mc-drawer").classList.remove("is-open");
    document.getElementById("mc-drawer-backdrop").classList.remove("is-open");
    const _fab = document.getElementById("mc-fab-cart"); if (_fab) _fab.focus();
    document.body.style.overflow = "";
  }

  function buildCarouselHtml(p) {
    const imgs = Array.isArray(p.images) && p.images.length ? p.images : [p.image];
    if (imgs.length === 1) {
      return `<div class="mc-slide"><img src="${safeUrl(imgs[0])}" alt="${escapeHtml(p.name)}" loading="lazy" decoding="async" /></div>`;
    }
    const slides = imgs
      .map((src, i) => `<div class="mc-slide"><img src="${safeUrl(src)}" alt="${escapeHtml(p.name)} — фото ${i + 1}" loading="lazy" decoding="async" /></div>`)
      .join("");
    const dots = imgs
      .map((_, i) => `<button type="button" class="mc-dot${i === 0 ? " is-active" : ""}" data-dot="${i}" aria-label="Фото ${i + 1}"></button>`)
      .join("");
    return `
      <div class="mc-carousel">
        <div class="mc-track">${slides}</div>
        <button type="button" class="mc-car-btn mc-car-prev" data-car-prev aria-label="Предыдущее фото">‹</button>
        <button type="button" class="mc-car-btn mc-car-next" data-car-next aria-label="Следующее фото">›</button>
        <div class="mc-dots">${dots}</div>
      </div>
    `;
  }

  function wireCarousels(container) {
    container.querySelectorAll(".mc-carousel").forEach((car) => {
      const track = car.querySelector(".mc-track");
      const dots = Array.from(car.querySelectorAll(".mc-dot"));
      const total = dots.length;
      if (!track || total < 2) return;

      function idx() { return Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); }
      function goTo(i) {
        const c = ((i % total) + total) % total;
        track.scrollTo({ left: c * track.clientWidth, behavior: "smooth" });
      }
      function sync() {
        const ci = Math.max(0, Math.min(total - 1, idx()));
        dots.forEach((d, i) => d.classList.toggle("is-active", i === ci));
      }

      const prev = car.querySelector("[data-car-prev]");
      const next = car.querySelector("[data-car-next]");
      if (prev) prev.addEventListener("click", (e) => { e.stopPropagation(); goTo(idx() - 1); });
      if (next) next.addEventListener("click", (e) => { e.stopPropagation(); goTo(idx() + 1); });
      dots.forEach((d, i) => d.addEventListener("click", (e) => { e.stopPropagation(); goTo(i); }));
      track.addEventListener("scroll", () => requestAnimationFrame(sync), { passive: true });
    });
  }

  function announce(msg) {
    const el = document.getElementById("mc-sr-live");
    if (!el) return;
    el.textContent = "";
    setTimeout(() => { el.textContent = msg; }, 30);
  }

  function renderFilters() {
    const el = document.getElementById("mc-filters");
    if (!el) return;
    el.innerHTML = "";
    for (const cat of config.categories) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mc-filter-btn" + (cat === activeCategory ? " is-active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", cat === activeCategory ? "true" : "false");
      btn.textContent = cat;
      btn.addEventListener("click", () => {
        activeCategory = cat;
        renderFilters();
        renderProducts();
      });
      el.appendChild(btn);
    }
  }

  function renderProducts() {
    const grid = document.getElementById("mc-grid");
    if (!grid) return;
    const list = config.products.filter((p) => matchesCategory(p, activeCategory));
    grid.innerHTML = "";

    for (const p of list) {
      const wMult = getWeightMult(p);
      const count = getCount(p.id);
      const previewPacks = wMult * count;
      const rate = discountRate(p, previewPacks);
      const rawPrice = p.price * previewPacks;
      const finalPrice = Math.round(rawPrice * (1 - rate));
      const oldTotal = typeof p.old_price === "number" ? p.old_price * previewPacks : null;
      const inCartQty = getQty(p.id);

      let pillsHtml = "";
      if (p.mode === "weight") {
        pillsHtml = `<div class="mc-weights">` + [1, 2, 3].map((k) => {
          const isActive = wMult === k;
          const off = k === 2 ? `<span class="mc-w-off">−5%</span>` : k === 3 ? `<span class="mc-w-off">−10%</span>` : "";
          return `<button type="button" class="mc-w-pill${isActive ? " is-active" : ""}" data-wpill="${escapeHtml(p.id)}" data-wqty="${k}">${k * p.step_g} г${off}</button>`;
        }).join("") + `</div>`;
      }

      const card = document.createElement("article");
      card.className = "mc-card";
      card.innerHTML = `
        <div class="mc-media">
          ${buildCarouselHtml(p)}
          ${p.badge ? `<span class="mc-badge">${escapeHtml(p.badge)}</span>` : ""}
        </div>
        <div class="mc-body">
          <div class="mc-cat">${p.categories.map(escapeHtml).join(" / ")} &bull; ${escapeHtml(p.unit_label)}</div>
          <h3 class="mc-title">${escapeHtml(p.name)}</h3>
          <p class="mc-desc">${escapeHtml(p.description)}</p>
          ${pillsHtml}
          <div class="mc-price-line">
            <span class="mc-price">${fmt(finalPrice)}</span>
            ${rate > 0 ? `<span class="mc-price-old">${fmt(rawPrice)}</span><span class="mc-disc-chip">−${Math.round(rate * 100)}%</span>` : (oldTotal ? `<span class="mc-price-old">${fmt(oldTotal)}</span>` : "")}
          </div>
          <div class="mc-buy-row">
            <div class="mc-qty-inline" aria-label="Количество">
              <button type="button" class="mc-q-circle" data-qdec="${escapeHtml(p.id)}" aria-label="Уменьшить">−</button>
              <span class="mc-q-val">${count}</span>
              <button type="button" class="mc-q-circle" data-qinc="${escapeHtml(p.id)}" aria-label="Увеличить">+</button>
            </div>
            <button type="button" class="mc-add-pill" data-add="${escapeHtml(p.id)}">В корзину</button>
          </div>
          ${inCartQty > 0 ? `<div class="mc-in-cart-hint">В корзине: ${weightLabel(p, inCartQty)}</div>` : ""}
        </div>
      `;
      grid.appendChild(card);
    }

    wireCarousels(grid);

    grid.querySelectorAll("[data-wpill]").forEach((b) => {
      b.addEventListener("click", () => {
        selectedWeightMult[b.dataset.wpill] = parseInt(b.dataset.wqty, 10);
        renderProducts();
      });
    });
    grid.querySelectorAll("[data-qinc]").forEach((b) => {
      b.addEventListener("click", () => {
        const id = b.dataset.qinc;
        selectedCount[id] = Math.min(20, getCount(id) + 1);
        renderProducts();
      });
    });
    grid.querySelectorAll("[data-qdec]").forEach((b) => {
      b.addEventListener("click", () => {
        const id = b.dataset.qdec;
        selectedCount[id] = Math.max(1, getCount(id) - 1);
        renderProducts();
      });
    });
    grid.querySelectorAll("[data-add]").forEach((b) => {
      b.addEventListener("click", () => {
        const id = b.dataset.add;
        const p = config.products.find((x) => x.id === id);
        if (!p) return;
        addPacks(id, getWeightMult(p) * getCount(id));
      });
    });
  }

  function buildOrderText(formData, t) {
    const lines = [
      "Новый заказ чая Chinaleto",
      "",
      ...t.items.map(
        (it) =>
          `• ${it.product.name} — ${it.wLabel} (${it.qty} шт.) = ${fmt(it.lineFinal)}` +
          (it.rate > 0 ? ` [скидка −${Math.round(it.rate * 100)}%]` : "")
      ),
      "",
      `Товары без скидки: ${fmt(t.subtotal)}`,
    ];
    if (t.totalDiscount > 0) lines.push(`Скидка: −${fmt(t.totalDiscount)}`);
    if (t.promoNote) lines.push(t.promoNote);
    lines.push(`Итого: ${fmt(t.total)}`);
    lines.push(`Доставка: ${t.freeShipping ? "Бесплатно (от 10 000 ₽)" : "рассчитаем"}`);
    lines.push("");
    lines.push(`Имя: ${formData.name}`);
    lines.push(`Контакт (TG / тел): ${formData.contact}`);
    if (formData.city) lines.push(`Город: ${formData.city}`);
    if (formData.comment) lines.push(`Комментарий: ${formData.comment}`);
    return lines.join("\n");
  }

  function renderDrawer() {
    const body = document.getElementById("mc-drawer-body");
    const foot = document.getElementById("mc-drawer-foot");
    const title = document.getElementById("mc-drawer-title");
    if (!body || !foot) return;
    const t = calcTotals();

    if (drawerStep === "checkout" && t.items.length > 0) {
      title.textContent = "Оформление заказа";
      body.innerHTML = `
        <button type="button" class="mc-back-link" id="mc-back-cart">← Вернуться в корзину</button>
        <p style="font-size:13px;color:#555;margin:0 0 14px;">Заполните контакты — заказ сразу прилетит в наш Telegram, и я свяжусь с вами для подтверждения и оплаты.</p>
        <form id="mc-checkout-form" class="tea-form" style="margin-top:0;border-top:0;padding-top:0;" novalidate>
          <div>
            <label for="tea-name">Имя *</label>
            <input id="tea-name" type="text" required placeholder="Как к вам обращаться" />
          </div>
          <div>
            <label for="tea-contact">Telegram или телефон *</label>
            <input id="tea-contact" type="text" required placeholder="@username или +7..." />
          </div>
          <div>
            <label for="tea-city">Город</label>
            <input id="tea-city" type="text" placeholder="Например, Москва" />
          </div>
          <div>
            <label for="tea-comment">Комментарий</label>
            <textarea id="tea-comment" rows="2" placeholder="Пожелания к заказу"></textarea>
          </div>
          <input id="tea-hp" class="tea-hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />
          <div id="mc-order-msg" class="tea-order-msg" style="display:none;"></div>
        </form>
      `;
      foot.innerHTML = `
        <div class="tea-total-row is-final" style="margin-bottom:10px;"><span>К оплате</span><span>${fmt(t.total)}</span></div>
        <button type="button" id="mc-submit-btn" class="btn-red" style="width:100%;border-radius:999px;">Отправить заказ</button>
      `;
      document.getElementById("mc-back-cart").addEventListener("click", () => {
        drawerStep = "cart";
        renderDrawer();
      });
      document.getElementById("mc-submit-btn").addEventListener("click", submitOrder);
      return;
    }

    title.textContent = t.totalUnits > 0 ? `Корзина (${t.totalUnits})` : "Корзина";
    if (t.items.length === 0) {
      body.innerHTML = `<p class="tea-empty" style="padding:24px 0;text-align:center;">Корзина пока пуста.<br>Выберите чай, граммовку и количество.</p>`;
      foot.innerHTML = `<button type="button" class="mc-add-pill" style="width:100%;height:44px;" id="mc-go-shop">Выбрать чай</button>`;
      document.getElementById("mc-go-shop").addEventListener("click", closeDrawer);
      return;
    }

    const shipPct = Math.min(100, Math.round((t.total / t.threshold) * 100));
    const shipText = t.freeShipping
      ? `Бесплатная доставка активирована ✓`
      : `До бесплатной доставки осталось ${fmt(t.shippingLeft)}`;

    body.innerHTML = `
      <div class="tea-ship-box">
        <div>${shipText}</div>
        <div class="tea-ship-bar"><div class="tea-ship-fill" style="width:${shipPct}%;"></div></div>
      </div>
      <div>
        ${t.items.map((it) => `
          <div class="mc-cart-row">
            <div class="mc-cart-thumb"><img src="${safeUrl(it.product.image)}" alt="${escapeHtml(it.product.name)}" /></div>
            <div>
              <div class="mc-cart-name">${escapeHtml(it.product.name)}</div>
              <div class="mc-cart-sub">${escapeHtml(it.wLabel)} (${escapeHtml(it.product.unit_label)} × ${it.qty})</div>
              ${it.rate > 0 ? `<span class="mc-cart-disc">−${Math.round(it.rate * 100)}% (−${fmt(it.disc)})</span>` : ""}
              <div>
                <div class="tea-mini-qty">
                  <button type="button" data-ddec="${escapeHtml(it.product.id)}">−</button>
                  <span>${it.qty}</span>
                  <button type="button" data-dinc="${escapeHtml(it.product.id)}">+</button>
                </div>
              </div>
            </div>
            <div style="text-align:right;font-weight:700;font-size:14px;">
              ${fmt(it.lineFinal)}
              ${it.disc > 0 ? `<div style="font-size:12px;color:#999;text-decoration:line-through;font-weight:400;">${fmt(it.raw)}</div>` : ""}
            </div>
          </div>
        `).join("")}
      </div>
      <div class="tea-promo-input-row" style="margin-top:16px;">
        <input id="mc-promo-input" type="text" aria-label="Промокод" placeholder="Промокод (если есть)" value="${escapeHtml(activePromoCode)}" />
        <button id="mc-promo-btn" type="button">OK</button>
      </div>
      ${t.promoNote ? `<div class="tea-promo-applied">✓ ${escapeHtml(t.promoNote)}</div>` : ""}
    `;

    foot.innerHTML = `
      <div class="tea-totals" style="border-top:0;padding-top:0;margin-top:0;margin-bottom:12px;">
        <div class="tea-total-row"><span>Товары</span><span>${fmt(t.subtotal)}</span></div>
        ${t.totalDiscount > 0 ? `<div class="tea-total-row" style="color:#1B5E20;"><span>Скидка</span><span>−${fmt(t.totalDiscount)}</span></div>` : ""}
        <div class="tea-total-row"><span>Доставка</span><span>${t.freeShipping ? "Бесплатно" : "рассчитаем"}</span></div>
        <div class="tea-total-row is-final"><span>Итого</span><span>${fmt(t.total)}</span></div>
      </div>
      <button type="button" id="mc-to-checkout" class="btn-red" style="width:100%;border-radius:999px;">Перейти к оформлению</button>
    `;

    body.querySelectorAll("[data-dinc]").forEach((b) =>
      b.addEventListener("click", () => setQty(b.dataset.dinc, getQty(b.dataset.dinc) + 1, true))
    );
    body.querySelectorAll("[data-ddec]").forEach((b) =>
      b.addEventListener("click", () => setQty(b.dataset.ddec, getQty(b.dataset.ddec) - 1, false))
    );
    document.getElementById("mc-promo-btn").addEventListener("click", () => {
      activePromoCode = document.getElementById("mc-promo-input").value.trim();
      renderDrawer();
      updateFabBadge(false);
    });
    document.getElementById("mc-to-checkout").addEventListener("click", () => {
      drawerStep = "checkout";
      renderDrawer();
    });
  }

  async function submitOrder() {
    const msgEl = document.getElementById("mc-order-msg");
    const submitBtn = document.getElementById("mc-submit-btn");
    const t = calcTotals();
    if (!t.items.length) return;

    const formData = {
      name: document.getElementById("tea-name").value.trim(),
      contact: document.getElementById("tea-contact").value.trim(),
      city: document.getElementById("tea-city").value.trim(),
      comment: document.getElementById("tea-comment").value.trim(),
      website: document.getElementById("tea-hp").value.trim(),
      promoCode: activePromoCode.slice(0, 40),
      turnstileToken: (document.querySelector('[name="cf-turnstile-response"]') || {}).value || "",
      items: t.items.map((it) => ({ id: it.product.id, qty: it.qty })),
    };

    if (!formData.name || !formData.contact) {
      msgEl.className = "tea-order-msg";
      msgEl.style.display = "block";
      msgEl.setAttribute("role", "alert");
      msgEl.textContent = "Укажите имя и Telegram или телефон, чтобы мы могли связаться.";
      announce(msgEl.textContent);
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Отправляем…";

    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Ошибка");

      msgEl.className = "tea-order-msg is-ok";
      msgEl.style.display = "block";
      msgEl.setAttribute("role", "status");
      msgEl.textContent = `Заказ ${data.orderId || ""} отправлен! Скоро свяжусь с вами в Telegram.`;
      announce(msgEl.textContent);
      cart = {};
      saveCart();
      renderProducts();
      updateFabBadge(false);
    } catch (_) {
      const orderText = buildOrderText(formData, t);
      msgEl.className = "tea-order-msg";
      msgEl.style.display = "block";
      msgEl.innerHTML =
        `<strong>Не удалось отправить заказ прямо сейчас.</strong>\n` +
        `Скопируйте текст и отправьте в <a href="${safeUrl(config.telegram_fallback)}" target="_blank" rel="noopener noreferrer">@chinaleto_pr</a>:\n\n` +
        escapeHtml(orderText);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Отправить заказ";
    }
  }

  async function init() {
    const res = await fetch("/assets/tea-data.json");
    config = await res.json();
    renderFilters();
    renderProducts();
    updateFabBadge(false);

    document.getElementById("mc-fab-cart").addEventListener("click", () => openDrawer("cart"));
    document.getElementById("mc-drawer-close").addEventListener("click", closeDrawer);
    document.getElementById("mc-drawer-backdrop").addEventListener("click", closeDrawer);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeDrawer();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
