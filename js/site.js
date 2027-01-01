/*
 * Site-wide behaviour: sticky header, mobile menu, scroll reveal, counters,
 * hero animation, mobile quote bar, call button, calculator offer modal, analytics.
 * No external libraries.
 *
 * ---------------------------------------------------------------- CONFIG ----
 * TRACKING_PHONE: leave "" until a partner contractor and a call-tracking number
 *   exist. While empty, every call button stays hidden and no number is shown.
 *   Format example: "+17405550100" (digits only after +1). Shown as (740) 555-0100.
 * GA4_ID: Google Analytics 4 measurement ID, e.g. "G-XXXXXXXXXX". Empty = not loaded.
 * CLARITY_ID: Microsoft Clarity project ID, e.g. "abcd1234ef". Empty = not loaded.
 *   Both load only on the live domain, so local tests are not counted as visits.
 *   privacy.html (built by build.py) describes GA4; update it before setting CLARITY_ID.
 */
var TRACKING_PHONE = "";
var GA4_ID = "G-TKET8NQ8BZ";
var CLARITY_ID = "";

(function () {
  "use strict";
  var doc = document.documentElement;
  doc.classList.add("js");
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Analytics (loads nothing while IDs are empty) ---------- */
  function loadScript(src) {
    var s = document.createElement("script");
    s.async = true; s.src = src;
    document.head.appendChild(s);
  }
  var live = /^(www\.)?lickingcountyconcretepumping\.com$/.test(location.hostname);
  if (live && GA4_ID) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", GA4_ID);
    loadScript("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA4_ID));
  }
  if (live && CLARITY_ID) {
    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    loadScript("https://www.clarity.ms/tag/" + encodeURIComponent(CLARITY_ID));
  }
  window.LCCP = window.LCCP || {};
  window.LCCP.track = function (name, params) {
    if (typeof window.gtag === "function") window.gtag("event", name, params || {});
  };

  /* ---------- Call buttons (hidden while TRACKING_PHONE is empty) ---------- */
  var digits = (TRACKING_PHONE || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.charAt(0) === "1") digits = digits.slice(1);
  if (digits.length === 10) {
    var pretty = "(" + digits.slice(0, 3) + ") " + digits.slice(3, 6) + "-" + digits.slice(6);
    Array.prototype.forEach.call(document.querySelectorAll("[data-call]"), function (a) {
      a.href = "tel:+1" + digits;
      var label = a.querySelector("[data-call-label]");
      if (label) label.textContent = pretty;
      a.hidden = false;
      a.addEventListener("click", function () { window.LCCP.track("call_click", { page: location.pathname }); });
    });
  }

  /* ---------- Sticky header shrink ---------- */
  var header = document.querySelector(".site-header");
  var bar = document.querySelector(".mobile-bar");
  var ticking = false;
  function onScroll() {
    var y = window.pageYOffset || doc.scrollTop;
    if (header) header.classList.toggle("is-scrolled", y > 40);
    if (bar) {
      var quote = document.getElementById("quote");
      var inQuote = false;
      if (quote) {
        var r = quote.getBoundingClientRect();
        inQuote = r.top < window.innerHeight && r.bottom > 0;
      }
      bar.classList.toggle("show", y > 320 && !inQuote);
    }
    ticking = false;
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  /* ---------- Mobile menu + dropdowns ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll(".nav-group > button"), function (btn) {
    btn.addEventListener("click", function () {
      var group = btn.parentNode;
      var open = !group.classList.contains("open");
      Array.prototype.forEach.call(document.querySelectorAll(".nav-group.open"), function (g) {
        g.classList.remove("open");
        g.querySelector("button").setAttribute("aria-expanded", "false");
      });
      group.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    Array.prototype.forEach.call(document.querySelectorAll(".nav-group.open"), function (g) {
      g.classList.remove("open");
      g.querySelector("button").setAttribute("aria-expanded", "false");
    });
  });
  document.addEventListener("click", function (e) {
    if (!e.target.closest || e.target.closest(".nav-group")) return;
    Array.prototype.forEach.call(document.querySelectorAll(".nav-group.open"), function (g) {
      g.classList.remove("open");
      g.querySelector("button").setAttribute("aria-expanded", "false");
    });
  });

  /* ---------- Smooth anchor scrolling ---------- */
  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest('a[href*="#"]') : null;
    if (!a) return;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    if (url.pathname !== location.pathname || !url.hash || url.hash.length < 2) return;
    var target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!target) return;
    e.preventDefault();
    if (nav) nav.classList.remove("open");
    target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    if (history.pushState) history.pushState(null, "", url.hash);
    if (url.hash === "#quote") {
      var first = target.querySelector(".form-step.active select, .form-step.active input");
      if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, reduceMotion ? 0 : 500);
    }
  });

  /* ---------- Scroll reveal + counters ---------- */
  var reveals = document.querySelectorAll(".reveal");
  var counters = document.querySelectorAll("[data-count]");

  function formatNum(n, decimals) {
    var s = n.toFixed(decimals);
    var parts = s.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }
  function runCounter(el) {
    var target = parseFloat(el.getAttribute("data-count"));
    var dec = parseInt(el.getAttribute("data-decimals") || "0", 10);
    var pre = el.getAttribute("data-prefix") || "";
    var suf = el.getAttribute("data-suffix") || "";
    var finalText = el.textContent;
    if (reduceMotion || isNaN(target)) return;
    var start = null, dur = 1600;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = pre + formatNum(target * eased, dec) + suf;
      if (p < 1) window.requestAnimationFrame(step);
      else el.textContent = finalText;
    }
    window.requestAnimationFrame(step);
  }

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("in");
        io.unobserve(en.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    Array.prototype.forEach.call(reveals, function (el) { io.observe(el); });

    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        runCounter(en.target);
        co.unobserve(en.target);
      });
    }, { threshold: 0.4 });
    Array.prototype.forEach.call(counters, function (el) { co.observe(el); });
  } else {
    Array.prototype.forEach.call(reveals, function (el) { el.classList.add("in"); });
  }

  /* ---------- Hero: drifting aggregate (stone) particles ---------- */
  var canvas = document.querySelector(".hero-canvas");
  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext("2d");
    var stones = [], w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), running = false, raf = 0;
    var palette = ["rgba(169,182,192,", "rgba(208,217,223,", "rgba(107,124,137,", "rgba(249,115,22,", "rgba(245,158,11,"];
    function makeStone() {
      var r = 2 + Math.random() * 7;
      var pts = [], n = 5 + Math.floor(Math.random() * 4);
      for (var i = 0; i < n; i++) {
        var ang = (i / n) * Math.PI * 2;
        pts.push([Math.cos(ang) * r * (0.7 + Math.random() * 0.5), Math.sin(ang) * r * (0.7 + Math.random() * 0.5)]);
      }
      var warm = Math.random() < 0.14;
      return {
        x: Math.random() * w, y: Math.random() * h, pts: pts,
        vx: (Math.random() - 0.5) * 0.18, vy: 0.08 + Math.random() * 0.22,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.004,
        color: palette[warm ? 3 + Math.floor(Math.random() * 2) : Math.floor(Math.random() * 3)],
        alpha: warm ? 0.55 : 0.12 + Math.random() * 0.25
      };
    }
    function resize() {
      var rect = canvas.getBoundingClientRect();
      w = rect.width; h = rect.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var count = Math.min(Math.round((w * h) / 14000), 90);
      stones = [];
      for (var i = 0; i < count; i++) stones.push(makeStone());
    }
    function draw() {
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < stones.length; i++) {
        var s = stones[i];
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.beginPath();
        ctx.moveTo(s.pts[0][0], s.pts[0][1]);
        for (var j = 1; j < s.pts.length; j++) ctx.lineTo(s.pts[j][0], s.pts[j][1]);
        ctx.closePath();
        ctx.fillStyle = s.color + s.alpha + ")";
        ctx.fill();
        ctx.restore();
      }
    }
    function tick() {
      for (var i = 0; i < stones.length; i++) {
        var s = stones[i];
        s.x += s.vx; s.y += s.vy; s.rot += s.vr;
        if (s.y > h + 12) { s.y = -12; s.x = Math.random() * w; }
        if (s.x < -12) s.x = w + 12; else if (s.x > w + 12) s.x = -12;
      }
      draw();
      if (running) raf = window.requestAnimationFrame(tick);
    }
    function start() { if (!running && !reduceMotion) { running = true; raf = window.requestAnimationFrame(tick); } }
    function stop() { running = false; window.cancelAnimationFrame(raf); }
    resize();
    draw();
    var rt;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { resize(); draw(); }, 200); });
    if (!reduceMotion) {
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (en) { if (en[0].isIntersecting) start(); else stop(); }).observe(canvas);
      } else start();
      document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else start(); });
    }
  }

  /* ---------- Desktop-only calculator offer (exit intent / scroll depth) ---------- */
  var modal = document.getElementById("calc-offer");
  var desktop = window.matchMedia && window.matchMedia("(min-width: 900px) and (pointer: fine)").matches;
  var KEY = "lccp_offer_seen";
  function seen() { try { return sessionStorage.getItem(KEY) === "1"; } catch (e) { return true; } }
  function markSeen() { try { sessionStorage.setItem(KEY, "1"); } catch (e) { /* ignore */ } }
  if (modal && desktop && !seen() && !document.body.hasAttribute("data-no-offer")) {
    var lastFocus = null, armed = false;
    setTimeout(function () { armed = true; }, 8000);
    function formStarted() {
      var f = document.querySelector("form.quote-form");
      if (!f) return false;
      return Array.prototype.some.call(f.elements, function (el) {
        return el.type !== "hidden" && el.type !== "checkbox" && el.name !== "company_website" && el.value;
      });
    }
    function openModal() {
      if (seen() || formStarted()) return;
      markSeen();
      lastFocus = document.activeElement;
      modal.hidden = false;
      window.requestAnimationFrame(function () { modal.classList.add("open"); });
      var btn = modal.querySelector(".btn");
      if (btn) btn.focus();
      window.LCCP.track("calc_offer_shown", {});
      document.removeEventListener("mouseout", onOut);
      window.removeEventListener("scroll", onDepth);
    }
    function closeModal() {
      modal.classList.remove("open");
      setTimeout(function () { modal.hidden = true; }, reduceMotion ? 0 : 250);
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    function onOut(e) {
      if (!armed) return;
      if (!e.relatedTarget && e.clientY <= 0) openModal();
    }
    function onDepth() {
      var max = doc.scrollHeight - window.innerHeight;
      if (armed && max > 0 && (window.pageYOffset / max) > 0.65) openModal();
    }
    document.addEventListener("mouseout", onOut);
    window.addEventListener("scroll", onDepth, { passive: true });
    modal.addEventListener("click", function (e) {
      if (e.target === modal || (e.target.closest && e.target.closest("[data-close]"))) closeModal();
    });
    modal.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeModal();
      if (e.key === "Tab") {
        var f = modal.querySelectorAll("a, button");
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }
})();
