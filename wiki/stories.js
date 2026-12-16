"use strict";

// Differences are signed: a negative change means a shorter switching delay.
function outcome(which, amount) {
  if (which === "pair") {
    const signed = value => value > 0 ? "+" + value : String(value).replace("-", "−");
    return [signed(amount), signed(-40 - amount), 0];
  }
  if (which === "bus") {
    const minute = 7 + amount;
    return [amount, "22:" + String(minute).padStart(2, "0"), 1 + Math.sign(minute - 10)];
  }
  const total = 2400 + amount;
  return [amount, total, 1 + Math.sign(total - 2500)];
}

// The static document works as a series of disclosures. Enhance it one turn at a time.
function setupStories() {
  const pages = Array.from(document.querySelectorAll(".article-body > section"));
  if (!pages.length) return;
  const stages = pages.filter(page => page.classList.contains("stage"));
  const links = document.querySelectorAll(".languages a");
  const counter = document.querySelector(".progress");
  // Store only turn IDs within the tab. No responses, timings or slider values.
  const key = "bwb.storyTurns.v1";
  const explored = new Set();
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (Array.isArray(saved)) {
      for (const stage of stages) if (saved.includes(stage.id)) explored.add(stage.id);
    }
  } catch { /* Storage is optional. */ }
  let active;

  const track = document.querySelector(".track");
  function updateTrack() {
    track.hidden = !active || !active.classList.contains("stage");
    Array.from(track.children).forEach((tick, i) => {
      const first = stages[i * 2], second = stages[i * 2 + 1];
      tick.classList.toggle("current", active === first || active === second);
      tick.classList.toggle("done", explored.has(first.id) && explored.has(second.id));
    });
  }

  function showPage() {
    const previous = active;
    active = pages.find(p => p.id === location.hash.slice(1)) || pages[0];
    for (const page of pages) page.hidden = page !== active;
    for (const link of links) link.hash = active.id;
    updateTrack();
    const title = active.querySelector("h2");
    document.title = title.textContent + " · Before We Build";
    const player = document.querySelector(".wiki-audio");
    player.open = false;
    player.classList.toggle("offstage", !active.classList.contains("stage"));
    if (previous && active !== previous) title.focus({preventScroll: true});
    // An anchor in the static fallback would otherwise skip the toolbar.
    window.scrollTo(0, 0);
  }

  function progress() {
    updateTrack();
    counter.querySelector("b").textContent = explored.size;
    const resume = document.querySelector(".resume");
    const next = stages.find(stage => !explored.has(stage.id)) || document.querySelector("#recap");
    resume.hidden = !explored.size;
    resume.href = "#" + next.id;
    resume.querySelector("span").textContent = next.querySelector("h2").textContent;
    for (const link of document.querySelectorAll(".directory a")) {
      const id = link.hash.slice(1);
      link.classList.toggle("explored", explored.has(id) && explored.has(id + "-2"));
    }
  }

  function remember() {
    try {
      if (explored.size) sessionStorage.setItem(key, JSON.stringify([...explored]));
      else sessionStorage.removeItem(key);
    } catch { /* No storage access needed to complete the stories. */ }
    progress();
  }

  for (const stage of stages) {
    const answers = Array.from(stage.querySelectorAll(".choice"));
    const compare = stage.querySelector(".compare");
    const takeaway = stage.querySelector(".takeaway");
    compare.hidden = false;

    function refresh() {
      const opened = answers.filter(answer => answer.open);
      if (takeaway) takeaway.hidden = !opened.length;
      compare.textContent = opened.length === answers.length ? compare.dataset.hide : compare.dataset.show;
      if (opened.length && !explored.has(stage.id)) {
        explored.add(stage.id);
        remember();
      }
    }

    compare.addEventListener("click", () => {
      const expand = !answers.every(answer => answer.open);
      for (const answer of answers) answer.open = expand;
      refresh();
    });
    for (const answer of answers) {
      answer.addEventListener("toggle", refresh);
    }
    refresh();
  }

  for (const lab of document.querySelectorAll(".lab")) {
    const slider = lab.querySelector("input");
    function recalculate() {
      const [amount, result, message] = outcome(lab.dataset.lab, Number(slider.value));
      lab.querySelector("label b").textContent = amount;
      lab.querySelector("output b").textContent = result;
      lab.querySelectorAll(".message").forEach((line, index) => {
        line.hidden = index !== message;
      });
    }
    slider.addEventListener("input", recalculate);
    slider.addEventListener("change", recalculate);
    recalculate();
    lab.hidden = false;
  }

  document.querySelector(".replay").addEventListener("click", () => {
    for (const details of document.querySelectorAll(".article-body details")) details.open = false;
    for (const slider of document.querySelectorAll(".lab input")) {
      slider.value = slider.defaultValue;
      slider.dispatchEvent(new Event("input"));
    }
    explored.clear();
    remember();
  });

  // A deliberate horizontal swipe is optional. Vertical scrolling and pinch zoom stay native.
  const book = document.querySelector(".article-body");
  let start = null;
  book.addEventListener("touchstart", event => {
    start = event.touches.length === 1 && !event.target.closest("button, a, summary, .lab")
      ? event.touches[0] : null;
  }, {passive: true});
  book.addEventListener("touchcancel", () => { start = null; });
  book.addEventListener("touchend", event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) < 80 || Math.abs(dx) < 2 * Math.abs(dy) || window.getSelection()?.toString()) return;
    const target = active.querySelector(dx < 0 ? ".forward" : ".back");
    if (target) location.hash = target.hash;
  }, {passive: true});

  window.addEventListener("hashchange", showPage);
  window.addEventListener("pageshow", showPage);
  progress();
  counter.hidden = false;
  document.body.classList.add("interactive");
  showPage();
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {outcome};
} else {
  setupStories();
}
