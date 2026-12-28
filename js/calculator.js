/*
 * Concrete calculator (slabs, footings, walls, columns/sonotubes, stairs).
 * Imperial inputs; output in cubic feet and cubic yards (27 cu ft = 1 cu yd).
 * Bag yields: QUIKRETE Concrete Mix data sheet (80 lb = 0.60 cu ft, 60 lb = 0.45, 40 lb = 0.30).
 * Truck capacity 8-12 cu yd and 4-10% over-order: NRMCA CIP 31. Sources are listed on the page.
 */
(function (root) {
  "use strict";

  var BAG_YIELD = { 80: 0.60, 60: 0.45, 40: 0.30 }; // cu ft per bag (QUIKRETE data sheet)
  var TRUCK_MIN = 8, TRUCK_MAX = 12;                 // cu yd per truck mixer (NRMCA CIP 31)

  function num(v) { var n = parseFloat(v); return isFinite(n) && n > 0 ? n : 0; }

  // Volume in cubic feet for one shape. All lengths in the units named.
  var SHAPES = {
    slab: function (d) { return num(d.length_ft) * num(d.width_ft) * (num(d.thickness_in) / 12) * (num(d.qty) || 1); },
    footing: function (d) { return num(d.length_ft) * (num(d.width_in) / 12) * (num(d.depth_in) / 12) * (num(d.qty) || 1); },
    wall: function (d) { return num(d.length_ft) * num(d.height_ft) * (num(d.thickness_in) / 12) * (num(d.qty) || 1); },
    column: function (d) {
      var r = num(d.diameter_in) / 24; // radius in feet
      return Math.PI * r * r * num(d.height_ft) * (num(d.qty) || 1);
    },
    // Solid stairs poured on grade: step k (1..n) is k risers tall, so
    // volume = width * rise * run * n(n+1)/2, plus an optional top landing.
    stairs: function (d) {
      var n = Math.floor(num(d.steps));
      var rise = num(d.rise_in) / 12, run = num(d.run_in) / 12, width = num(d.width_ft);
      var stairs = width * rise * run * n * (n + 1) / 2;
      var landing = width * (num(d.landing_in) / 12) * rise * n;
      return stairs + landing;
    }
  };

  function compute(shape, d, wastePct) {
    var cuft = SHAPES[shape] ? SHAPES[shape](d) : 0;
    var waste = Math.max(0, num(wastePct)) / 100;
    var cuyd = cuft / 27;
    var orderCuft = cuft * (1 + waste);
    var orderYd = orderCuft / 27;
    return {
      cuft: cuft,
      cuyd: cuyd,
      orderCuft: orderCuft,
      orderYd: orderYd,
      bags80: Math.ceil(orderCuft / BAG_YIELD[80] - 1e-9),
      bags60: Math.ceil(orderCuft / BAG_YIELD[60] - 1e-9),
      trucksMin: orderYd > 0 ? Math.ceil(orderYd / TRUCK_MAX - 1e-9) : 0,
      trucksMax: orderYd > 0 ? Math.ceil(orderYd / TRUCK_MIN - 1e-9) : 0
    };
  }

  var api = { compute: compute, SHAPES: SHAPES, BAG_YIELD: BAG_YIELD };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  root.LCCPCalc = api;

  /* ------------------------------------------------------------ UI ------ */
  var app = document.getElementById("calc-app");
  if (!app) return;

  var LABELS = { slab: "Slab", footing: "Footing", wall: "Wall", column: "Column / sonotube", stairs: "Stairs" };
  var TYPES = { footing: "Footers / footings", wall: "Basement walls / foundation" };
  var tabs = app.querySelectorAll('[role="tab"]');
  var panels = app.querySelectorAll(".calc-panel");
  var current = "slab";
  var out = {
    big: document.getElementById("calc-yards"),
    cuft: document.getElementById("calc-cuft"),
    raw: document.getElementById("calc-raw"),
    b80: document.getElementById("calc-b80"),
    b60: document.getElementById("calc-b60"),
    trucks: document.getElementById("calc-trucks"),
    supply: document.getElementById("calc-supply"),
    pump: document.getElementById("calc-pump"),
    send: document.getElementById("calc-send")
  };
  var wasteSel = document.getElementById("calc-waste");
  var accessSel = document.getElementById("calc-access");

  function fmt(n, d) { return n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }); }

  function readPanel(shape) {
    var data = {};
    var panel = app.querySelector('.calc-panel[data-shape="' + shape + '"]');
    Array.prototype.forEach.call(panel.querySelectorAll("input"), function (el) { data[el.name] = el.value; });
    return data;
  }

  function describe(shape, d) {
    switch (shape) {
      case "slab": return "Slab " + d.length_ft + " ft x " + d.width_ft + " ft x " + d.thickness_in + " in" + (num(d.qty) > 1 ? " (x" + d.qty + ")" : "");
      case "footing": return "Footing " + d.length_ft + " ft long x " + d.width_in + " in wide x " + d.depth_in + " in deep" + (num(d.qty) > 1 ? " (x" + d.qty + ")" : "");
      case "wall": return "Wall " + d.length_ft + " ft long x " + d.height_ft + " ft high x " + d.thickness_in + " in thick" + (num(d.qty) > 1 ? " (x" + d.qty + ")" : "");
      case "column": return (num(d.qty) || 1) + " column(s) " + d.diameter_in + " in diameter x " + d.height_ft + " ft";
      case "stairs": return "Stairs: " + d.steps + " steps, " + d.rise_in + " in rise, " + d.run_in + " in run, " + d.width_ft + " ft wide" + (num(d.landing_in) ? ", " + d.landing_in + " in landing" : "");
    }
    return LABELS[shape];
  }

  var last = null;
  function update() {
    var d = readPanel(current);
    var r = compute(current, d, wasteSel.value);
    last = { shape: current, d: d, r: r };
    out.big.innerHTML = fmt(r.orderYd, 2) + " <small>cu yd</small>";
    out.cuft.textContent = fmt(r.orderCuft, 1) + " cu ft";
    out.raw.textContent = fmt(r.cuyd, 2) + " cu yd";
    out.b80.textContent = r.orderCuft ? fmt(r.bags80, 0) : "0";
    out.b60.textContent = r.orderCuft ? fmt(r.bags60, 0) : "0";
    out.trucks.textContent = r.orderYd ? (r.trucksMin === r.trucksMax ? r.trucksMin : r.trucksMin + "-" + r.trucksMax) : "0";

    var y = r.orderYd, msg;
    if (!y) msg = "<strong>Enter your dimensions</strong> to see bag and truck guidance.";
    else if (y <= 1) msg = "<strong>Bags can work.</strong> At this size, mixing " + fmt(r.bags80, 0) + " bags of 80 lb mix by hand or in a small mixer is realistic for a small crew.";
    else if (y <= 3) msg = "<strong>Bags or a small truck load.</strong> " + fmt(r.bags80, 0) + " bags of 80 lb mix is a lot of hand mixing. Ask a ready-mix supplier about small-load charges before deciding.";
    else msg = "<strong>Order ready-mix.</strong> " + fmt(r.bags80, 0) + " bags is not practical. Plan on about " + out.trucks.textContent + " truck load(s).";
    out.supply.innerHTML = msg + ' <span class="guidance">General guidance</span>';

    var access = accessSel.value, pmsg;
    if (!y) pmsg = "";
    else if (access === "no") pmsg = "<strong>A pump makes sense.</strong> The truck cannot reach every form, so the choice is a pump or moving " + fmt(y, 1) + " cu yd by wheelbarrow. A loaded truck mixer weighs about 80,000 lb and may not cross loose dirt or residential curbs (NRMCA). Try the <a href=\"pump-finder.html\">pump finder</a>.";
    else if (access === "unsure") pmsg = "<strong>Maybe.</strong> If any form is beyond the truck chute, behind the house, uphill or above grade, a pump usually saves time and labor. The <a href=\"pump-finder.html\">pump finder</a> walks through it.";
    else pmsg = "<strong>You may not need a pump</strong> if the truck can chute straight into every form. A pump can still speed up a large pour.";
    out.pump.innerHTML = pmsg ? pmsg + ' <span class="guidance">General guidance</span>' : "";
    out.pump.hidden = !pmsg;
    out.send.disabled = !y;
  }

  function select(shape) {
    current = shape;
    Array.prototype.forEach.call(tabs, function (t) {
      var on = t.getAttribute("data-shape") === shape;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    Array.prototype.forEach.call(panels, function (p) { p.hidden = p.getAttribute("data-shape") !== shape; });
    update();
  }

  Array.prototype.forEach.call(tabs, function (t, i) {
    t.addEventListener("click", function () { select(t.getAttribute("data-shape")); });
    t.addEventListener("keydown", function (e) {
      var k = e.key, n = tabs.length, j = -1;
      if (k === "ArrowRight") j = (i + 1) % n;
      if (k === "ArrowLeft") j = (i - 1 + n) % n;
      if (j >= 0) { e.preventDefault(); tabs[j].focus(); select(tabs[j].getAttribute("data-shape")); }
    });
  });
  app.addEventListener("input", update);
  app.addEventListener("change", update);

  out.send.addEventListener("click", function () {
    if (!last || !last.r.orderYd) return;
    var details = "From the concrete calculator: " + describe(last.shape, last.d) + " = " + fmt(last.r.cuyd, 2) +
      " cu yd, " + fmt(last.r.orderYd, 2) + " cu yd with " + wasteSel.value + "% extra.";
    if (accessSel.value === "no") details += " The ready-mix truck cannot reach every form.";
    var payload = { yards: Math.ceil(last.r.orderYd * 2) / 2, details: details, source: "the concrete calculator" };
    if (TYPES[last.shape]) payload.type = TYPES[last.shape];
    if (root.LCCP && root.LCCP.track) root.LCCP.track("calc_send", { shape: last.shape, yards: payload.yards });
    if (root.LCCP && root.LCCP.prefill) root.LCCP.prefill(payload);
  });

  select("slab");
})(typeof window !== "undefined" ? window : this);
