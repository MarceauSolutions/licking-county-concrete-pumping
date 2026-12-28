/*
 * Multi-step quote form handler (3 steps: project, details, contact).
 * FORM_ENDPOINT is filled in by  lead-hub/crm.py activate  (shared Lead Hub backend). Until then the form validates
 * but tells the visitor it is not connected yet, and nothing is sent.
 *
 * Pre-fill: the calculator and pump finder call window.LCCP.prefill({...}) on the
 * same page, or link to a page with ?yards=..&type=..&town=..&details=.. in the URL.
 * A pre-fill is also kept in localStorage ("lccp_prefill", 24 h) so it follows the
 * visitor to the next page with a form.
 */
var FORM_ENDPOINT = "https://script.google.com/macros/s/AKfycbz9M86ck4pap5ND_3jIT0ea6uA7B4gmXHyBogQZgk5834bqBXxmJw0PL9AxYFUsHt6rjw/exec";
var SITE_ID = "licking-concrete"; // must match the Sites tab of the CRM Sheet

(function () {
  "use strict";
  window.LCCP = window.LCCP || {};
  var PREFILL_KEY = "lccp_prefill";
  var forms = document.querySelectorAll("form.quote-form");

  function todayISO() {
    var d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }

  function setError(form, name, msg) {
    var field = form.elements[name];
    var out = form.querySelector('[data-error-for="' + name + '"]');
    if (field && field.setAttribute) {
      if (msg) field.setAttribute("aria-invalid", "true");
      else field.removeAttribute("aria-invalid");
    }
    if (out) out.textContent = msg || "";
    return !msg;
  }

  function val(form, n) { return (form.elements[n] && form.elements[n].value || "").trim(); }

  var CHECKS = {
    town: function (f) { return !val(f, "town") ? "Please choose the project town." : ""; },
    project_type: function (f) { return !val(f, "project_type") ? "Please choose a project type." : ""; },
    cubic_yards: function (f) {
      var y = val(f, "cubic_yards");
      return (y && (isNaN(Number(y)) || Number(y) <= 0 || Number(y) > 20000)) ? "Enter an approximate number of cubic yards, or leave blank if unsure." : "";
    },
    desired_date: function (f) { var d = val(f, "desired_date"); return d && d < todayISO() ? "Please choose a date that is not in the past." : ""; },
    details: function (f) { return val(f, "details").length > 3000 ? "Please keep details under 3,000 characters." : ""; },
    name: function (f) { return val(f, "name").length < 2 ? "Please enter your name." : ""; },
    phone: function (f) {
      var digits = val(f, "phone").replace(/\D/g, "");
      if (digits.length === 11 && digits.charAt(0) === "1") digits = digits.slice(1);
      return digits.length !== 10 ? "Please enter a 10-digit phone number." : "";
    },
    email: function (f) { return !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val(f, "email")) ? "Please enter a valid email address." : ""; },
    consent: function (f) { var c = f.elements["consent"]; return c && !c.checked ? "Please confirm so we can pass your request to the contractor." : ""; }
  };

  function validateFields(form, names) {
    var ok = true;
    names.forEach(function (n) { if (CHECKS[n]) ok = setError(form, n, CHECKS[n](form)) && ok; });
    return ok;
  }

  function stepFields(step) {
    var names = [];
    Array.prototype.forEach.call(step.querySelectorAll("input, select, textarea"), function (el) {
      if (el.name && el.name !== "company_website" && names.indexOf(el.name) < 0) names.push(el.name);
    });
    return names;
  }

  function showThanks(form) {
    var panel = form.closest(".form-panel");
    var thanks = panel && panel.querySelector(".thanks");
    form.hidden = true;
    try { localStorage.removeItem(PREFILL_KEY); } catch (e) { /* ignore */ }
    if (thanks) {
      thanks.hidden = false;
      thanks.setAttribute("tabindex", "-1");
      thanks.focus();
    }
  }

  function setupForm(form) {
    var steps = form.querySelectorAll(".form-step");
    var fill = form.querySelector(".progress-fill");
    var labels = form.querySelectorAll(".progress-steps li");
    var back = form.querySelector("[data-back]");
    var next = form.querySelector("[data-next]");
    var submit = form.querySelector('button[type="submit"]');
    var status = form.querySelector(".form-status");
    var current = 0;
    var dateField = form.elements["desired_date"];
    if (dateField) dateField.setAttribute("min", todayISO());

    function show(i, focus) {
      current = i;
      Array.prototype.forEach.call(steps, function (s, k) {
        s.classList.toggle("active", k === i);
        s.setAttribute("aria-hidden", k === i ? "false" : "true");
      });
      Array.prototype.forEach.call(labels, function (l, k) {
        l.classList.toggle("active", k === i);
        l.classList.toggle("done", k < i);
      });
      if (fill) fill.style.width = (((i + 1) / steps.length) * 100).toFixed(1) + "%";
      if (back) back.hidden = i === 0;
      if (next) next.hidden = i === steps.length - 1;
      if (submit) submit.hidden = i !== steps.length - 1;
      if (status) { status.textContent = ""; status.className = "form-status"; }
      if (focus) {
        var first = steps[i].querySelector("input:not([type=hidden]), select, textarea");
        if (first) first.focus({ preventScroll: true });
      }
    }

    if (next) next.addEventListener("click", function () {
      if (!validateFields(form, stepFields(steps[current]))) {
        var bad = steps[current].querySelector('[aria-invalid="true"]');
        if (bad) bad.focus();
        return;
      }
      if (current === 0 && window.LCCP.track) window.LCCP.track("quote_step", { step: 2 });
      show(Math.min(current + 1, steps.length - 1), true);
    });
    if (back) back.addEventListener("click", function () { show(Math.max(current - 1, 0), true); });

    // Enter key in a text input moves to the next step instead of submitting early.
    form.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.tagName === "INPUT" && current < steps.length - 1) {
        e.preventDefault();
        if (next) next.click();
      }
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (status) { status.textContent = ""; status.className = "form-status"; }

      // Honeypot: real visitors never see or fill this field.
      if (form.elements["company_website"] && form.elements["company_website"].value) {
        showThanks(form);
        return;
      }

      // Validate every step; jump to the first step with a problem.
      for (var i = 0; i < steps.length; i++) {
        if (!validateFields(form, stepFields(steps[i]))) {
          show(i, false);
          var firstBad = steps[i].querySelector('[aria-invalid="true"]');
          if (firstBad) firstBad.focus();
          if (status) { status.textContent = "Please fix the highlighted fields."; status.className = "form-status error"; }
          return;
        }
      }

      if (!FORM_ENDPOINT || FORM_ENDPOINT.indexOf("REPLACE_WITH") === 0) {
        if (status) {
          status.textContent = "This form is not connected yet, so your request was not sent. Please check back soon.";
          status.className = "form-status error";
        }
        return;
      }

      var data = { site: SITE_ID, page: window.location.pathname };
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name) return;
        data[el.name] = el.type === "checkbox" ? (el.checked ? "yes" : "no") : el.value.trim();
      });
      var q = new URLSearchParams(window.location.search);
      data.ref = q.get("ref") || q.get("utm_source") || "";

      if (submit) { submit.disabled = true; submit.textContent = "Sending..."; }

      // text/plain avoids a CORS preflight. Thank the visitor only after the backend
      // confirms the row was saved; anything else shows the error so no lead is lost silently.
      fetch(FORM_ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(data) })
        .then(function (res) { return res.json(); })
        .then(function (r) {
          if (!r || r.ok !== true) throw new Error("not saved");
          if (window.LCCP.track) window.LCCP.track("generate_lead", { page: location.pathname });
          showThanks(form);
        })
        .catch(function () {
          if (submit) { submit.disabled = false; submit.textContent = "Get my free quote"; }
          if (status) {
            status.textContent = "Something went wrong sending your request. Please try again in a few minutes.";
            status.className = "form-status error";
          }
        });
    });

    form._lccpShow = show;
    show(0, false);
  }

  function selectHas(sel, value) {
    return Array.prototype.some.call(sel.options, function (o) { return o.value === value; });
  }

  // Apply pre-fill data {yards, type, town, details, source} to every quote form on the page.
  function applyPrefill(p, persist) {
    if (!p) return false;
    var applied = false;
    Array.prototype.forEach.call(forms, function (form) {
      var y = form.elements["cubic_yards"], t = form.elements["project_type"], tw = form.elements["town"], d = form.elements["details"];
      if (p.yards && y && !isNaN(Number(p.yards)) && Number(p.yards) > 0) { y.value = String(Math.round(Number(p.yards) * 10) / 10); applied = true; }
      if (p.type && t && selectHas(t, p.type)) { t.value = p.type; applied = true; }
      if (p.town && tw && selectHas(tw, p.town)) { tw.value = p.town; applied = true; }
      if (p.details && d) {
        var text = String(p.details).slice(0, 1500);
        if (d.value.indexOf(text) < 0) d.value = (text + (d.value ? "\n\n" + d.value : "")).slice(0, 3000);
        applied = true;
      }
      var note = form.querySelector(".prefill-note");
      if (applied && note) {
        note.textContent = "Filled in from " + (p.source || "your planning tool") + ". Check the details, then continue.";
        note.hidden = false;
      }
    });
    if (persist) {
      try { localStorage.setItem(PREFILL_KEY, JSON.stringify({ p: p, t: Date.now() })); } catch (e) { /* ignore */ }
    }
    return applied;
  }

  window.LCCP.prefill = function (p) {
    var ok = applyPrefill(p, true);
    var target = document.getElementById("quote");
    if (target) {
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }
    return ok;
  };

  Array.prototype.forEach.call(forms, setupForm);
  if (!forms.length) return;

  // URL parameters take priority, then a recent stored pre-fill.
  var params = new URLSearchParams(window.location.search);
  var fromUrl = {};
  ["yards", "type", "town", "details", "source"].forEach(function (k) { if (params.get(k)) fromUrl[k] = params.get(k); });
  if (Object.keys(fromUrl).length) {
    applyPrefill(fromUrl, true);
  } else {
    try {
      var stored = JSON.parse(localStorage.getItem(PREFILL_KEY) || "null");
      if (stored && stored.p && Date.now() - stored.t < 864e5) applyPrefill(stored.p, false);
    } catch (e) { /* ignore */ }
  }
})();
