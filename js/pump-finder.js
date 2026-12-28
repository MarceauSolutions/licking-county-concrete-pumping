/*
 * Boom vs line pump finder. A short quiz that returns GENERAL GUIDANCE, not a site
 * assessment. Reach figures are example manufacturer specs cited on the page:
 *   Schwing S 28 X brochure:     27.71 m vertical, 23.65 m horizontal reach
 *   Schwing S 38 SX (HEG spec):  37.3 m vertical, 32.6 m horizontal, support width 6.95 m front / 7.3 m rear
 *   Schwing S 47 SX III brochure: 46.10 m vertical, 41.00 m horizontal, outriggers 8.95 m front / 9.30 m rear
 */
(function (root) {
  "use strict";
  var M_TO_FT = 3.28084;
  var BOOMS = [
    { cls: "28 m", model: "Schwing S 28 X", vert: 27.71, horiz: 23.65, support: null },
    { cls: "38 m", model: "Schwing S 38 SX", vert: 37.3, horiz: 32.6, support: [6.95, 7.3] },
    { cls: "47 m", model: "Schwing S 47 SX III", vert: 46.10, horiz: 41.00, support: [8.95, 9.30] }
  ];
  function ft(m) { return Math.round(m * M_TO_FT); }

  var QUESTIONS = [
    { id: "project", q: "What kind of project is it?", help: "Pick the closest match.", options: [
      ["home", "Home / residential", "House, garage, patio, addition"],
      ["commercial", "Commercial or industrial", "Building, warehouse, plant, data center"],
      ["farm", "Farm or rural", "Pole barn, shop floor, feed pad"],
      ["other", "Something else", "Not sure yet"] ] },
    { id: "distance", q: "How far is the farthest point of the pour from where a truck can park?", help: "Measure along the ground, straight line, from the street or drive to the far corner.", options: [
      ["lt60", "Under 60 ft", "Truck can get fairly close"],
      ["60to100", "60 to 100 ft", "Behind a house or across a yard"],
      ["100to125", "100 to 125 ft", "Deep lot or large site"],
      ["gt125", "Over 125 ft", "Long run from the road"] ] },
    { id: "height", q: "How high does the concrete have to go?", help: "Think about the highest point the hose has to reach, including going over a roof.", options: [
      ["below", "At or below ground", "Footers, basement walls, slabs on grade"],
      ["low", "Up to about 2 stories", "Or over a one-story house or garage"],
      ["high", "3 stories or more", "Elevated decks, tall walls, multi-story"] ] },
    { id: "access", q: "How much room is there where a pump truck would set up?", help: "Firm, fairly level ground with nothing overhead. Measure the width.", options: [
      ["wide", "Wide open (30 ft or more)", "Open lot, wide drive or job site"],
      ["medium", "About 23 to 30 ft", "A normal street or wide driveway"],
      ["narrow", "Under 23 ft, or only a gate", "Alley, side yard, fenced backyard"],
      ["unsure", "Not sure", "Haven't measured"] ] },
    { id: "yards", q: "About how many cubic yards?", help: "Use the concrete calculator if you are not sure.", options: [
      ["lt5", "Under 5 cu yd", "Small patio, footers for a deck"],
      ["5to20", "5 to 20 cu yd", "Driveway, garage slab, footers"],
      ["20to60", "20 to 60 cu yd", "Basement, large slab"],
      ["gt60", "Over 60 cu yd", "Commercial or very large pour"] ] },
    { id: "pour", q: "What are you pouring?", help: "", options: [
      ["flat", "Flatwork", "Slab, patio, driveway, floor"],
      ["walls", "Walls", "Basement or foundation walls"],
      ["footers", "Footers / footings", "Trenches and pads"],
      ["elevated", "Elevated deck or structural", "Above-grade slabs, columns"],
      ["grout", "Block fill / grout", "Filling masonry cores"] ] }
  ];

  function recommend(a) {
    var line = 0, boom = 0, notes = [];
    if (a.access === "narrow") line += 3;
    if (a.access === "wide") boom += 1;
    if (a.yards === "lt5") line += 2;
    if (a.yards === "5to20") line += 1;
    if (a.yards === "20to60") boom += 2;
    if (a.yards === "gt60") boom += 4;
    if (a.height === "below") line += 1;
    if (a.height === "low") boom += 2;
    if (a.height === "high") boom += 5;
    if (a.pour === "grout") line += 3;
    if (a.pour === "flat" && a.project === "home") line += 1;
    if (a.pour === "walls") boom += 2;
    if (a.pour === "elevated") boom += 3;
    if (a.project === "commercial") boom += 1;
    if (a.project === "home") line += 1;

    var type = boom > line ? "boom" : (line > boom ? "line" : "either");

    // Smallest example boom whose listed horizontal reach covers the distance band.
    var needFt = { lt60: 60, "60to100": 100, "100to125": 125, gt125: 140 }[a.distance] || 60;
    var pick = null;
    for (var i = 0; i < BOOMS.length; i++) {
      if (ft(BOOMS[i].horiz) >= needFt + 5) { pick = BOOMS[i]; break; }
    }
    if (a.height === "high" && pick === BOOMS[0]) pick = BOOMS[1];

    var res = { type: type, boom: pick, line: line, boomScore: boom, notes: notes };
    if (type !== "line") {
      if (pick) {
        notes.push("Example: the " + pick.model + " lists " + ft(pick.horiz) + " ft (" + pick.horiz.toFixed(2) + " m) of horizontal reach and " +
          ft(pick.vert) + " ft (" + pick.vert.toFixed(2) + " m) of vertical reach. Reach is measured from the center of the turret, and usable reach is less once the boom arcs over obstacles.");
      } else {
        notes.push("At over 125 ft, even the example 47 m-class boom (" + ft(BOOMS[2].horiz) + " ft listed horizontal reach) may not reach from one setup. Expect a larger boom, a second setup, or extra pipeline. The contractor will plan it.");
      }
      if (a.access === "narrow" || a.access === "medium") {
        notes.push("Setup room matters: the example 38 m-class boom lists a support width of " + ft(BOOMS[1].support[0]) + " ft front / " + ft(BOOMS[1].support[1]) +
          " ft rear, and the 47 m-class " + ft(BOOMS[2].support[0]) + " ft / " + ft(BOOMS[2].support[1]) + " ft. If you have less room, a smaller boom, a one-side setup or a line pump may be needed. The operator decides on site.");
      }
    }
    if (type !== "boom") {
      notes.push("A line pump pushes concrete through hose laid on the ground, so it can go through a gate or around a house. The crew moves the hose by hand, which suits smaller pours. Ask the contractor what mix the pump needs (often smaller aggregate).");
      if (a.distance === "gt125" || a.distance === "100to125") notes.push("For a long hose run, tell the contractor the exact distance so they bring enough hose.");
    }
    if (a.yards === "gt60") notes.push("Large pours depend on placing rate: share your yardage and finishing plan so the contractor can size the pump (or pumps).");
    return res;
  }

  var api = { recommend: recommend, QUESTIONS: QUESTIONS, BOOMS: BOOMS };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  /* ------------------------------------------------------------ UI ------ */
  var app = document.getElementById("finder-app");
  if (!app) return;
  var stage = app.querySelector(".finder-stage");
  var fill = app.querySelector(".progress-fill");
  var counter = app.querySelector(".finder-count");
  var backBtn = app.querySelector("[data-finder-back]");
  var answers = {}, idx = 0;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function label(qid, val) {
    var q = QUESTIONS.filter(function (x) { return x.id === qid; })[0];
    var o = q.options.filter(function (x) { return x[0] === val; })[0];
    return o ? o[1] : val;
  }

  function renderQuestion(initial) {
    var q = QUESTIONS[idx];
    fill.style.width = ((idx / QUESTIONS.length) * 100).toFixed(1) + "%";
    counter.textContent = "Question " + (idx + 1) + " of " + QUESTIONS.length;
    backBtn.hidden = idx === 0;
    var html = '<h2 class="quiz-q" id="fq" tabindex="-1">' + esc(q.q) + "</h2>" + (q.help ? '<p class="quiz-help">' + esc(q.help) + "</p>" : "") +
      '<div class="options" role="group" aria-labelledby="fq">';
    q.options.forEach(function (o) {
      html += '<button type="button" class="option" data-val="' + o[0] + '" aria-pressed="' + (answers[q.id] === o[0]) + '"><strong>' + esc(o[1]) + "</strong><span>" + esc(o[2]) + "</span></button>";
    });
    stage.innerHTML = html + "</div>";
    if (!initial) stage.querySelector("#fq").focus({ preventScroll: true });
  }

  function renderResult() {
    fill.style.width = "100%";
    counter.textContent = "Your result";
    backBtn.hidden = false;
    var r = recommend(answers);
    var title = r.type === "line" ? "A line pump is likely the fit" :
      r.type === "boom" ? "A boom pump" + (r.boom ? ", around the " + r.boom.cls + " class" : ", possibly larger than 47 m") + ", is likely the fit" :
      "Either could work: " + (r.boom ? "a " + r.boom.cls + "-class boom or a line pump" : "a line pump or a large boom");
    var html = '<div class="quiz-result"><span class="guidance">General guidance</span><h3 id="fq" tabindex="-1">' + esc(title) + "</h3><ul>";
    r.notes.forEach(function (n) { html += "<li>" + esc(n) + "</li>"; });
    html += "</ul><p>Your answers: " + QUESTIONS.map(function (q) { return esc(label(q.id, answers[q.id])); }).join(" &middot; ") + ".</p>" +
      '<p class="reviewed">This is a starting point based on your answers and example manufacturer specs listed in the sources below. The pump contractor confirms the pump size after seeing your site.</p>' +
      '<p><button type="button" class="btn" id="finder-send">Get a quote with this result</button> <button type="button" class="btn btn-ghost" id="finder-restart">Start over</button></p></div>';
    stage.innerHTML = html;
    stage.querySelector("#fq").focus({ preventScroll: true });
    if (root.LCCP && root.LCCP.track) root.LCCP.track("finder_result", { type: r.type, boom: r.boom ? r.boom.cls : "" });

    stage.querySelector("#finder-restart").addEventListener("click", function () { answers = {}; idx = 0; renderQuestion(); });
    stage.querySelector("#finder-send").addEventListener("click", function () {
      var typeMap = { walls: "Basement walls / foundation", footers: "Footers / footings", elevated: "Elevated deck / multi-story" };
      var t = typeMap[answers.pour];
      if (!t && answers.pour === "flat" && answers.project === "commercial") t = "Commercial slab / building";
      if (!t) t = "Not sure / other";
      var details = "From the pump finder: " + title.replace(" is likely the fit", "") + ". Answers: " +
        QUESTIONS.map(function (q) { return label(q.id, answers[q.id]); }).join("; ") + ".";
      if (root.LCCP && root.LCCP.prefill) root.LCCP.prefill({ type: t, details: details, source: "the pump finder" });
    });
  }

  stage.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest(".option") : null;
    if (!b) return;
    answers[QUESTIONS[idx].id] = b.getAttribute("data-val");
    if (idx === 0 && root.LCCP && root.LCCP.track) root.LCCP.track("finder_start", {});
    idx += 1;
    if (idx >= QUESTIONS.length) renderResult(); else renderQuestion();
  });
  backBtn.addEventListener("click", function () {
    idx = Math.max(0, idx - 1);
    renderQuestion();
  });
  renderQuestion(true); // do not take focus on page load
})(typeof window !== "undefined" ? window : this);
