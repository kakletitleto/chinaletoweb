(function () {
  var burger = document.getElementById('burger-btn');
  var mnav = document.getElementById('mobile-nav');
  var backdrop = document.getElementById('mobile-backdrop');

  function setMenuOpen(open) {
    if (!burger || !mnav) return;
    mnav.classList.toggle('is-open', open);
    if (backdrop) backdrop.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.classList.toggle('nav-locked', open);
  }

  if (burger && mnav) {
    burger.addEventListener('click', function () {
      var isOpen = mnav.classList.contains('is-open');
      setMenuOpen(!isOpen);
    });
    if (backdrop) {
      backdrop.addEventListener('click', function () { setMenuOpen(false); });
    }
    mnav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () { setMenuOpen(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && mnav.classList.contains('is-open')) {
        setMenuOpen(false);
        burger.focus();
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 960 && mnav.classList.contains('is-open')) {
        setMenuOpen(false);
      }
    });
  }

  // Cookie banner
  var cookieBanner = document.getElementById('cookie-banner');
  var cookieBtn = document.getElementById('cookie-accept');
  try {
    if (cookieBanner && localStorage.getItem('chinaleto_cookies_ok') === '1') {
      cookieBanner.classList.add('is-hidden');
    }
  } catch (e) {}
  if (cookieBtn && cookieBanner) {
    cookieBtn.addEventListener('click', function () {
      cookieBanner.classList.add('is-hidden');
      try { localStorage.setItem('chinaleto_cookies_ok', '1'); } catch (e) {}
    });
  }

  // Contact form (matches real IDs in /contacts/)
  var form = document.getElementById('contact-form');
  var statusBox = document.getElementById('form-status');
  if (form && statusBox) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var nameEl = document.getElementById('f-name');
      var levelEl = document.getElementById('f-level');
      var name = nameEl ? nameEl.value.trim() : '';
      var level = levelEl ? levelEl.options[levelEl.selectedIndex].text : '';
      statusBox.textContent = (name ? name + ', ' : '') +
        'запрос зафиксирован (уровень: ' + level + '). Сайт работает в тестовом статическом режиме — чтобы точно не потеряться, напишите куратору в Telegram @chinaleto_pr.';
      statusBox.style.display = 'block';
      form.reset();
    });
  }

  // Payment mode toggle (Full vs 6-mo installment)
  var payBtns = document.querySelectorAll('[data-pay-mode]');
  if (payBtns.length) {
    payBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-pay-mode');
        payBtns.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        document.querySelectorAll('[data-price-full]').forEach(function (el) {
          var full = el.getAttribute('data-price-full');
          var inst = el.getAttribute('data-price-inst');
          var old = el.getAttribute('data-price-old');
          var subEl = el.parentElement.querySelector('[data-price-sub]');
          if (mode === 'inst') {
            el.textContent = inst + ' ₽ / мес';
            if (subEl) subEl.textContent = 'Рассрочка 6 мес (всего ' + full + ' ₽)';
          } else {
            el.textContent = full + ' ₽';
            if (old) {
              var oldSpan = document.createElement('span');
              oldSpan.className = 'price-old';
              oldSpan.textContent = old + ' ₽';
              el.appendChild(oldSpan);
            }
            if (subEl) subEl.textContent = 'или ' + inst + ' ₽/мес (рассрочка 6 мес)';
          }
        });
      });
    });
  }

  // Interactive level finder on /courses/
  var finderBtns = document.querySelectorAll('[data-finder-target]');
  var finderResult = document.getElementById('finder-result');
  var finderText = document.getElementById('finder-result-text');
  var finderLink = document.getElementById('finder-result-link');
  if (finderBtns.length && finderResult && finderText && finderLink) {
    var map = {
      beginner: {
        text: 'Рекомендуем «Азбуку китайского» (Beginner): 12 модулей с нуля, 500+ иероглифов, вся грамматика HSK 1 и постановка тонов.',
        href: '/courses/azbuka-kitayskogo/',
        label: 'Открыть программу «Азбуки»'
      },
      hsk: {
        text: 'Рекомендуем «Азбуку китайской грамматики» (HSK 1–3): 11 прикладных модулей для поездок и уверенных бытовых диалогов.',
        href: '/courses/grammatika-hsk-1-3/',
        label: 'Смотреть тарифы HSK 1–3'
      },
      travel: {
        text: 'Начните бесплатно с Telegram-бота @chinaletostart_bot — там собраны нужные фразы для поездок.',
        href: 'https://t.me/chinaletostart_bot',
        label: 'Запустить @chinaletostart_bot'
      }
    };
    finderBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-finder-target');
        var item = map[key];
        if (!item) return;
        finderBtns.forEach(function (b) { b.classList.toggle('is-selected', b === btn); });
        finderText.textContent = item.text;
        finderLink.setAttribute('href', item.href);
        finderLink.textContent = item.label;
        finderResult.classList.add('is-visible');
      });
    });
  }

  // Scroll to top button
  var topBtn = document.getElementById('scroll-top-btn');
  if (topBtn) {
    window.addEventListener('scroll', function () {
      topBtn.classList.toggle('is-visible', window.scrollY > 420);
    }, { passive: true });
    topBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Subtle reveal for cards/sections below fold (respects reduced motion)
  var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var revealEls = document.querySelectorAll('.reveal');
  if (!prefersReduced && 'IntersectionObserver' in window && revealEls.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }


  // Sticky mobile CTA bar on course pages (shows after scrolling past hero)
  var stickyBar = document.getElementById('sticky-cta-bar');
  if (stickyBar) {
    document.body.classList.add('has-sticky-cta');
    function updateSticky() {
      var show = window.innerWidth < 960 && window.scrollY > 380;
      stickyBar.classList.toggle('is-visible', show);
    }
    window.addEventListener('scroll', updateSticky, { passive: true });
    window.addEventListener('resize', updateSticky);
    updateSticky();
  }


  // Horizontal sliders (prev / next buttons)
  document.querySelectorAll('[data-slider-prev]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-slider-prev');
      var track = document.getElementById(id);
      if (track) track.scrollBy({ left: -Math.round(track.clientWidth * 0.8), behavior: 'smooth' });
    });
  });
  document.querySelectorAll('[data-slider-next]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-slider-next');
      var track = document.getElementById(id);
      if (track) track.scrollBy({ left: Math.round(track.clientWidth * 0.8), behavior: 'smooth' });
    });
  });

  // FAQ accordion (.faq-acc-btn)
  document.querySelectorAll('.faq-acc-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = btn.parentElement;
      var open = item.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      var icon = btn.querySelector('.faq-acc-icon');
      if (icon) icon.textContent = open ? '−' : '+';
    });
  });


  // v30: Apple-style interactive Before/After sliding toggle
  document.querySelectorAll('[data-ba-toggle]').forEach(function (root) {
    var btns = root.querySelectorAll('[data-ba-btn]');
    var thumb = root.querySelector('.ap-seg-thumb');
    var panels = root.querySelectorAll('[data-ba-panel]');
    btns.forEach(function (btn, idx) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-ba-btn');
        btns.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        if (thumb) thumb.style.transform = idx === 1 ? 'translateX(100%)' : 'translateX(0%)';
        panels.forEach(function (p) {
          p.classList.toggle('is-active', p.getAttribute('data-ba-panel') === mode);
        });
      });
    });
  });


  // v35: Repeatable graduation cap salute on scroll AND unlimited tap/click on 1 000+ card
  var capBurst = document.getElementById('ap-cap-burst');
  var capCard = document.getElementById('ap-cap-card');
  if (capBurst && !prefersReduced) {
    var capInView = false;
    var lastBurstTs = 0;
    function launchCaps(force) {
      var now = Date.now();
      if (!force && (now - lastBurstTs < 900)) return;
      lastBurstTs = now;
      var count = force ? 22 : 28;
      for (var i = 0; i < count; i++) {
        (function (idx) {
          var cap = document.createElement('span');
          cap.className = 'ap-flying-cap';
          cap.textContent = '🎓';
          var side = (idx % 2 === 0 ? -1 : 1);
          var spread = 0.2 + Math.random() * 0.9;
          var dx = side * (60 + Math.random() * 190) * spread;
          var dy = -(130 + Math.random() * 190);
          var rot = (Math.random() - 0.5) * 140;
          var scale = 0.95 + Math.random() * 0.65;
          cap.style.setProperty('--dx', dx.toFixed(1) + 'px');
          cap.style.setProperty('--dy', dy.toFixed(1) + 'px');
          cap.style.setProperty('--rot', rot.toFixed(0) + 'deg');
          cap.style.setProperty('--sc', scale.toFixed(2));
          cap.style.animationDelay = (idx * 0.025).toFixed(3) + 's';
          capBurst.appendChild(cap);
          setTimeout(function () { if (cap.parentNode) cap.parentNode.removeChild(cap); }, 2400);
        })(i);
      }
    }
    if ('IntersectionObserver' in window) {
      var capObs = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && !capInView) {
            capInView = true;
            launchCaps(false);
          } else if (!entry.isIntersecting) {
            capInView = false;
          }
        });
      }, { threshold: 0.35 });
      capObs.observe(capBurst);
    }
    if (capCard) {
      capCard.addEventListener('click', function () { launchCaps(true); });
      capCard.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          launchCaps(true);
        }
      });
    }
  }

  // v35+v40: Interactive HDR-glow pulse bar ("Фокус на практике") — auto-ignites on scroll-in + tap
  document.querySelectorAll('[data-ap-ignite]').forEach(function (card) {
    var wasVisible = false;
    function triggerIgnite() {
      card.classList.remove('is-ignited');
      void card.offsetWidth;
      card.classList.add('is-ignited');
    }
    if ('IntersectionObserver' in window) {
      var igniteObs = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && !wasVisible) {
            wasVisible = true;
            triggerIgnite();
          } else if (!entry.isIntersecting) {
            wasVisible = false;
          }
        });
      }, { threshold: 0.4 });
      igniteObs.observe(card);
    }
    card.addEventListener('click', triggerIgnite);
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerIgnite();
      }
    });
  });

  // v35: Real-time finger-draggable Before/After comparison slider
  document.querySelectorAll('[data-ap-compare]').forEach(function (root) {
    var range = root.querySelector('.ap-cmp-range');
    var beforeLayer = root.querySelector('.ap-cmp-before');
    var afterLayer = root.querySelector('.ap-cmp-after');
    var divider = root.querySelector('.ap-cmp-divider');
    var handle = root.querySelector('.ap-cmp-handle');
    if (!range || !afterLayer || !divider || !handle) return;
    function update(val) {
      var v = Math.max(0, Math.min(100, Number(val)));
      if (beforeLayer) {
        beforeLayer.style.clipPath = 'inset(0 ' + (100 - v) + '% 0 0)';
        beforeLayer.style.webkitClipPath = 'inset(0 ' + (100 - v) + '% 0 0)';
      }
      afterLayer.style.clipPath = 'inset(0 0 0 ' + v + '%)';
      afterLayer.style.webkitClipPath = 'inset(0 0 0 ' + v + '%)';
      divider.style.left = v + '%';
      handle.style.left = v + '%';
    }
    update(range.value);
    range.addEventListener('input', function () { update(range.value); });
    range.addEventListener('change', function () { update(range.value); });
  });

  // v34: Apple Spotlight Mode for "Главное о курсе"
  document.querySelectorAll('[data-ap-spotlight]').forEach(function (track) {
    var cards = Array.prototype.slice.call(track.querySelectorAll('.ap-hl-card'));
    if (!cards.length) return;
    function setSpot(idx) {
      cards.forEach(function (c, i) {
        c.classList.toggle('is-spotlight', i === idx);
      });
    }
    setSpot(0);
    cards.forEach(function (card, idx) {
      card.addEventListener('click', function () {
        setSpot(idx);
        if (window.innerWidth < 960) {
          track.scrollTo({ left: card.offsetLeft - track.offsetLeft, behavior: 'smooth' });
        }
      });
    });
    var raf = null;
    track.addEventListener('scroll', function () {
      if (window.innerWidth >= 960) return;
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        var center = track.scrollLeft + track.clientWidth * 0.42;
        var best = 0;
        var bestDist = Infinity;
        cards.forEach(function (c, i) {
          var cc = (c.offsetLeft - track.offsetLeft) + c.offsetWidth * 0.5;
          var d = Math.abs(cc - center);
          if (d < bestDist) { bestDist = d; best = i; }
        });
        setSpot(best);
      });
    }, { passive: true });
  });

  // v34: Interactive Deck of Cards for "Что такое — Азбука китайского"
  document.querySelectorAll('[data-ap-deck]').forEach(function (root) {
    var cards = Array.prototype.slice.call(root.querySelectorAll('.ap-wi-card'));
    var countEl = root.querySelector('[data-deck-count]');
    var toggleBtn = root.querySelector('[data-deck-all]');
    var stage = root.querySelector('.ap-deck-stage');
    if (!cards.length || !stage) return;
    var active = 0;
    var expanded = false;

    function sync() {
      stage.classList.toggle('is-expanded', expanded);
      cards.forEach(function (card, i) {
        if (expanded) {
          card.style.removeProperty('--stack-y');
          card.style.removeProperty('--stack-r');
          card.style.removeProperty('--stack-s');
          card.style.zIndex = '';
          card.classList.remove('is-dealt', 'is-top');
          return;
        }
        var offset = (i - active + cards.length) % cards.length;
        card.classList.toggle('is-top', offset === 0);
        card.style.zIndex = String(cards.length - offset);
        card.style.setProperty('--stack-y', (offset * 12) + 'px');
        card.style.setProperty('--stack-r', (offset === 0 ? 0 : (offset % 2 === 1 ? -1.8 : 1.8) * Math.min(offset, 2)) + 'deg');
        card.style.setProperty('--stack-s', (1 - offset * 0.035).toFixed(3));
      });
      if (countEl) countEl.textContent = (active + 1) + ' / ' + cards.length;
      if (toggleBtn) toggleBtn.textContent = expanded ? 'Собрать в колоду' : 'Раскрыть все';
    }

    cards.forEach(function (card) {
      card.addEventListener('click', function () {
        if (expanded) return;
        active = (active + 1) % cards.length;
        sync();
      });
    });
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        expanded = !expanded;
        sync();
      });
    }
    sync();
  });

  // v41: Clean click-only stepper ("Формат обучения" — rope removed)
  document.querySelectorAll('[data-ap-stepper]').forEach(function (stepper) {
    var rows = Array.prototype.slice.call(stepper.querySelectorAll('[data-step-idx]'));
    function setActive(activeIdx) {
      rows.forEach(function (row, i) {
        var on = (i === activeIdx);
        row.classList.toggle('is-active', on);
        row.classList.toggle('is-done', i <= activeIdx);
        row.setAttribute('aria-expanded', on ? 'true' : 'false');
      });
    }
    rows.forEach(function (row, i) {
      row.addEventListener('click', function () { setActive(i); });
      row.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setActive(i);
        }
      });
    });
  });

  // v41: Scroll-driven rotating Yin-Yang dividers between semantic blocks
  var yyIcons = Array.prototype.slice.call(document.querySelectorAll('.ap-yy-spin'));
  if (yyIcons.length && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    var yyTicking = false;
    function updateYinYang() {
      yyTicking = false;
      var deg = (window.scrollY || window.pageYOffset || 0) * 0.22;
      yyIcons.forEach(function (el, idx) {
        var dir = (idx % 2 === 0) ? 1 : -1;
        el.style.transform = 'rotate(' + (deg * dir).toFixed(1) + 'deg)';
      });
    }
    window.addEventListener('scroll', function () {
      if (!yyTicking) {
        yyTicking = true;
        window.requestAnimationFrame(updateYinYang);
      }
    }, { passive: true });
    updateYinYang();
  }

  // v41: Auto-scrolling reviews carousel every 3 seconds (pauses on hover/touch/focus)
  document.querySelectorAll('[data-ap-autoscroll]').forEach(function (track) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var delay = parseInt(track.getAttribute('data-ap-autoscroll'), 10) || 3000;
    var paused = false;
    var pauseTimer = null;

    function pauseBriefly(ms) {
      paused = true;
      clearTimeout(pauseTimer);
      if (ms) {
        pauseTimer = setTimeout(function () { paused = false; }, ms);
      }
    }

    track.addEventListener('mouseenter', function () { pauseBriefly(0); });
    track.addEventListener('mouseleave', function () { paused = false; });
    track.addEventListener('touchstart', function () { pauseBriefly(5000); }, { passive: true });
    track.addEventListener('pointerdown', function () { pauseBriefly(5000); }, { passive: true });
    track.addEventListener('focusin', function () { pauseBriefly(0); });
    track.addEventListener('focusout', function () { paused = false; });

    setInterval(function () {
      if (paused || document.hidden) return;
      var card = track.querySelector('.ak-rev-card');
      if (!card) return;
      var style = window.getComputedStyle(track);
      var gap = parseFloat(style.columnGap || style.gap || '16') || 16;
      var step = card.getBoundingClientRect().width + gap;
      var maxScroll = track.scrollWidth - track.clientWidth;
      if (maxScroll <= 10) return;
      if (track.scrollLeft + step >= maxScroll - 8) {
        track.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        track.scrollBy({ left: step, behavior: 'smooth' });
      }
    }, delay);
  });

  // v42: Mobile scroll spotlight on #authors cards (yellow highlight, one active at a time)
  var authorCards = Array.prototype.slice.call(document.querySelectorAll('#authors .author-card'));
  if (authorCards.length) {
    var mqlMobile = window.matchMedia ? window.matchMedia('(max-width: 768px)') : null;
    var auTick = false;

    function updateAuthorSpotlight() {
      auTick = false;
      if (mqlMobile && !mqlMobile.matches) {
        authorCards.forEach(function (c) { c.classList.remove('is-author-active'); });
        return;
      }
      var vh = window.innerHeight || document.documentElement.clientHeight || 800;
      var center = vh * 0.5;
      var bestIdx = -1;
      var bestDist = Infinity;

      authorCards.forEach(function (card, idx) {
        var r = card.getBoundingClientRect();
        var visible = (r.bottom > vh * 0.12 && r.top < vh * 0.88);
        if (!visible) return;
        var cardCenter = (r.top + r.bottom) * 0.5;
        var dist = Math.abs(cardCenter - center);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });

      authorCards.forEach(function (card, idx) {
        card.classList.toggle('is-author-active', idx === bestIdx);
      });
    }

    window.addEventListener('scroll', function () {
      if (!auTick) {
        auTick = true;
        window.requestAnimationFrame(updateAuthorSpotlight);
      }
    }, { passive: true });
    window.addEventListener('resize', updateAuthorSpotlight, { passive: true });
    if (mqlMobile && mqlMobile.addEventListener) {
      mqlMobile.addEventListener('change', updateAuthorSpotlight);
    }
    updateAuthorSpotlight();
  }
})();

/* === v69: Safe side-slide scroll reveal & Blog filters === */
(function () {
  function initSafeSideSlide() {
    var els = document.querySelectorAll('.slide-card');
    if (!els.length) return;
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return; // leave all cards 100% visible
    }
    var vh = window.innerHeight || document.documentElement.clientHeight || 800;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.05, rootMargin: '0px 0px -10px 0px' });

    els.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      // Only arm cards that start strictly BELOW the viewport fold
      if (rect.top > vh * 0.92) {
        el.classList.add('js-slide-armed');
        io.observe(el);
      }
    });

    // Safety net: ensure nothing stays hidden after scroll/resize
    setTimeout(function () {
      document.querySelectorAll('.slide-card.js-slide-armed:not(.is-visible)').forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < (window.innerHeight || 800) * 1.1) {
          el.classList.add('is-visible');
        }
      });
    }, 900);
  }

  function initBlogFilters() {
    var pills = document.querySelectorAll('.ed-filter-pill');
    var cards = document.querySelectorAll('.ed-blog-card');
    if (!pills.length || !cards.length) return;
    pills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        var cat = pill.getAttribute('data-blog-filter');
        pills.forEach(function (p) {
          var active = p === pill;
          p.classList.toggle('is-active', active);
          p.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        cards.forEach(function (card) {
          var match = (cat === 'all') || (card.getAttribute('data-blog-cat') === cat);
          card.classList.toggle('is-hidden', !match);
          if (match) card.classList.add('is-visible');
        });
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initSafeSideSlide(); initBlogFilters(); });
  } else {
    initSafeSideSlide();
    initBlogFilters();
  }
})();
