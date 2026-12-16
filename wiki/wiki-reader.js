// Speech is opt-in and restricted to voices the browser marks as local.
(() => {
  "use strict";
  const panel = document.querySelector(".wiki-audio");
  const article = document.querySelector(".article-body");
  if (!panel || !article) return;

  const language = tag => tag.toLowerCase().split(/[-_]/)[0];
  const lang = language(document.documentElement.lang);
  const ui = {
    en: {
      label: "Read aloud", all: "Whole article", scene: "Fictional conversation",
      play: "Play", pause: "Pause", resume: "Resume", stop: "Stop",
      ready: "Uses a voice on this device. Closed sections are skipped.",
      reading: "Reading aloud", paused: "Paused", done: "Finished", stopped: "Stopped",
      missing: "No local English voice found. Install one in your device’s speech settings and reload.",
      unsupported: "Speech is unavailable in this browser. Try your device’s screen reader.",
      error: "Couldn’t read aloud. Check your device’s voice settings and try again.",
      empty: "No readable text in this selection."
    },
    ru: {
      label: "Что прочитать", all: "Вся статья", scene: "Вымышленный разговор",
      play: "Слушать", pause: "Пауза", resume: "Продолжить", stop: "Остановить",
      ready: "Текст читает голос на вашем устройстве. Закрытые разделы пропускаются.",
      reading: "Идёт чтение", paused: "Пауза", done: "Чтение завершено", stopped: "Чтение остановлено",
      missing: "Нет локального голоса для русского языка. Установите его в настройках речи устройства и обновите страницу.",
      unsupported: "Браузер не поддерживает озвучивание. Попробуйте экранный диктор устройства.",
      error: "Не удалось озвучить текст. Проверьте настройки речи устройства и попробуйте ещё раз.",
      empty: "В выбранном разделе нет текста для чтения."
    },
    uk: {
      label: "Що прочитати", all: "Уся стаття", scene: "Вигадана розмова",
      play: "Слухати", pause: "Пауза", resume: "Продовжити", stop: "Зупинити",
      ready: "Текст читає голос на вашому пристрої. Закриті розділи пропускаються.",
      reading: "Триває читання", paused: "Пауза", done: "Читання завершено", stopped: "Читання зупинено",
      missing: "Немає локального голосу для української мови. Установіть його в налаштуваннях мовлення пристрою й оновіть сторінку.",
      unsupported: "Браузер не підтримує озвучення. Спробуйте екранний диктор пристрою.",
      error: "Не вдалося озвучити текст. Перевірте налаштування мовлення пристрою й спробуйте ще раз.",
      empty: "У вибраному розділі немає тексту для читання."
    }
  }[lang];
  if (!ui) return;

  function element(tag, text = "", className = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  }

  // Preserve link labels and inline emphasis. Include only disclosures currently open.
  function prose(node) {
    if (node.nodeType === 3) return node.nodeValue.replace(/(?:https?:\/\/|www\.)\S+/gi, "").replace(/\s+/g, " ");
    if (node.nodeType !== 1 || node.matches(
      'nav, script, style, pre, button, [hidden], [aria-hidden="true"], .anchor-link, .callout-title'
    )) return "";
    if (node.tagName === "DETAILS" && !node.open) {
      // Closed choices still have visible labels. Never narrate hidden feedback.
      return node.matches(".choice") ? prose(node.firstElementChild) : "";
    }
    if (node.tagName === "BR") return "\n";
    if (node.tagName === "TABLE") {
      const [header, ...rows] = node.rows;
      if (!header) return "";
      const labels = Array.from(header.cells, prose);
      return rows.map(row => Array.from(row.cells, (cell, index) =>
        [labels[index], prose(cell)].filter(Boolean).join(", ")
      ).join(". ")).join("\n");
    }
    const text = Array.from(node.childNodes, prose).join("");
    if (node.tagName === "P" && /^(English|Русский|Українська)(\s*·\s*(English|Русский|Українська)){2}$/iu.test(text.trim())) return "";
    return node.matches("p, li, summary, h2, h3, h4, h5, h6, .turn-label, .lab label, .lab output span")
      ? text + "\n" : text;
  }

  function chunks(nodes) {
    const parts = [];
    const text = nodes.map(prose).join("\n");
    for (const line of text.split("\n")) {
      let rest = line.trim().replace(/\s+/g, " ");
      while (rest.length > 180) {
        const prefix = rest.slice(0, 180);
        const boundary = Math.max(...[". ", "? ", "! "].map(mark => prefix.lastIndexOf(mark)));
        const end = boundary >= 0 ? boundary + 1 : prefix.lastIndexOf(" ") > 0 ? prefix.lastIndexOf(" ") : 180;
        parts.push(rest.slice(0, end));
        rest = rest.slice(end).trimStart();
      }
      if (rest) parts.push(rest);
    }
    return parts;
  }

  const status = element("p", ui.unsupported, "audio-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  panel.append(status);
  panel.hidden = false;
  const speech = window.speechSynthesis;
  if (!speech || !window.SpeechSynthesisUtterance) return;

  const select = element("select");
  const blocks = Array.from(article.children);
  const title = document.querySelector(".article-header h1");
  const choices = [{label: panel.dataset?.turn || ui.all, nodes: title ? [title, ...blocks] : blocks}];
  const scene = article.querySelector(".reading-scene");
  if (scene) choices.push({label: ui.scene, nodes: [scene], scene});
  let section;
  for (const node of blocks) {
    if (node.tagName === "H2") {
      section = {label: prose(node).trim(), nodes: []};
      if (section.label) choices.push(section);
    }
    if (section) section.nodes.push(node);
  }
  for (const choice of choices) select.append(element("option", choice.label));
  const label = element("label", ui.label);
  label.append(select);
  if (panel.dataset?.turn) label.hidden = true;
  const play = element("button", ui.play, "audio-play");
  const stop = element("button", ui.stop, "audio-stop");
  play.type = stop.type = "button";
  const controls = element("div", "", "audio-controls");
  controls.append(label, play, stop);
  panel.insertBefore(controls, status);

  let voice;
  let current;
  let pending = [];
  let paused = false;

  function render(message) {
    play.disabled = !voice;
    play.textContent = paused ? ui.resume : current ? ui.pause : ui.play;
    stop.disabled = !current && !paused;
    status.textContent = message;
  }

  function cancel(message = ui.stopped) {
    const active = current || paused;
    // Invalidate handlers first because cancel() can itself trigger an error event.
    current = null;
    pending = [];
    paused = false;
    if (active) speech.cancel();
    render(message);
  }

  function refreshVoice() {
    const previous = voice;
    try {
      voice = speech.getVoices().find(v => v.localService === true && language(v.lang) === lang);
    } catch {
      voice = null;
    }
    if (!voice) cancel(ui.missing);
    else if (previous && previous.voiceURI !== voice.voiceURI) cancel(ui.ready);
    else if (!current && !paused) render(ui.ready);
  }

  function next() {
    if (paused) return;
    if (!pending.length) return render(ui.done);
    try {
      const utterance = new window.SpeechSynthesisUtterance(pending.shift());
      utterance.lang = voice.lang;
      utterance.voice = voice;
      current = utterance;
      utterance.onend = () => {
        if (current !== utterance) return;
        current = null;
        next();
      };
      utterance.onerror = () => {
        if (current === utterance) cancel(ui.error);
      };
      if (speech.paused) speech.resume();
      speech.speak(utterance);
    } catch {
      cancel(ui.error);
    }
  }

  function selection() {
    const choice = choices[select.selectedIndex];
    if (choice.scene) choice.scene.open = true;
    return choice.nodes;
  }

  play.addEventListener("click", () => {
    try {
      if (paused) {
        paused = false;
        if (current) speech.resume();
        else next();
      } else if (current) {
        paused = true;
        speech.pause();
      } else {
        refreshVoice();
        if (!voice) return;
        pending = chunks(selection());
        if (!pending.length) return render(ui.empty);
        next();
      }
      if (paused || current) render(paused ? ui.paused : ui.reading);
    } catch {
      cancel(ui.error);
    }
  });
  stop.addEventListener("click", () => cancel());
  select.addEventListener("change", () => {
    cancel(voice ? ui.ready : ui.missing);
    selection();
  });
  function stopIfActive() {
    if (current || paused) cancel();
  }
  panel.addEventListener("toggle", () => {
    if (panel.open) refreshVoice();
    else stopIfActive();
  });
  article.addEventListener("toggle", event => {
    if (!event.target.open) stopIfActive();
  }, true);
  window.addEventListener("pagehide", stopIfActive);
  if (panel.dataset?.turn) window.addEventListener("hashchange", stopIfActive);
  speech.addEventListener("voiceschanged", refreshVoice);
  refreshVoice();
})();
