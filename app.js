(function () {
  "use strict";

  var DETAIL_SPECS = {
    kelch: {
      title: "Kelch & Turmkopf (Z = 580 bis 1000 mm):",
      body: "Aufgeweiteter Betonkelch (Ø 128,2 mm) trägt den konischen Glaskorb mit warmem Innenlicht, drei abgestufte Dachscheiben (Ø 158 / 130 / 106 mm) und die rot-weiße Antennenspitze."
    },
    achse: {
      title: "Geführte Lichtachse (Z = 22 bis 578 mm):",
      body: "Fünf passgenau gesteckte Lichtkanäle im 25-Millimeter-Schacht führen 41 NeoPixel-LEDs auf 0,00 Grad Achse hinter 43 Bullaugen — inklusive der zwei um ±20 Grad aufgefächerten Trennlicht-Paare."
    },
    sockel: {
      title: "Massiver Fuß & Sockel (Z = -15 bis 70 mm):",
      body: "Der 140-Millimeter-Betonfuß ruht auf dem 160-Millimeter-Sockel mit verdeckter Kabelführung und aufgeräumter ESP32-Steuerung für Bluetooth Low Energy und 2,4-GHz-WLAN."
    }
  };

  var state = {
    lightMode: "dezimaluhr",
    brightness: 85,
    time: "21:47:35",
    showDims: false,
    detailFocus: "achse",
    frameIndex: 0
  };

  var heroImg = document.querySelector("[data-hero-img]");
  var stageEl = document.querySelector("[data-turntable-stage]");
  var angleLabel = document.querySelector("[data-angle-label]");
  var brightInput = document.querySelector("[data-brightness]");
  var brightLabel = document.querySelector("[data-bright-label]");
  var rainbowBtn = document.querySelector("[data-rainbow-toggle]");
  var rainbowText = document.querySelector("[data-rainbow-text]");
  var captionEl = document.querySelector("[data-stage-caption]");
  var dimsEl = document.querySelector("[data-dims]");
  var dimToggle = document.querySelector("[data-dim-toggle]");
  var nowBtn = document.querySelector("[data-time-now]");
  var specEl = document.querySelector("[data-detail-spec]");

  var totalFrames = heroImg ? parseInt(heroImg.getAttribute("data-turntable-frames") || "36", 10) : 36;
  var pattern = heroImg ? heroImg.getAttribute("data-turntable-pattern") || "" : "";
  var preloaded = false;
  var preloadCache = [];

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function frameUrl(idx) {
    var norm = ((idx % totalFrames) + totalFrames) % totalFrames;
    return pattern.replace("{i}", pad2(norm));
  }

  function preloadTurntable() {
    if (preloaded || !pattern) return;
    preloaded = true;
    for (var i = 0; i < totalFrames; i++) {
      var img = new Image();
      img.decoding = "async";
      img.src = frameUrl(i);
      preloadCache.push(img);
    }
  }

  // Exact firmware 3-segment colour wheel (turmi-app colors.dart clockRainbowColor).
  function rainbowCss(pos) {
    var p = 255 - (pos & 255);
    var r = 0, g = 0, b = 0;
    if (p < 85) {
      r = 255 - p * 3;
      b = p * 3;
    } else if (p < 170) {
      p -= 85;
      g = p * 3;
      b = 255 - p * 3;
    } else {
      p -= 170;
      r = p * 3;
      g = 255 - p * 3;
    }
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function parseTime(str) {
    var m = /^([0-2]\d):([0-5]\d):([0-5]\d)$/.exec(str || "");
    if (!m) return [21, 47, 35];
    return [
      Math.min(23, parseInt(m[1], 10)),
      Math.min(59, parseInt(m[2], 10)),
      Math.min(59, parseInt(m[3], 10))
    ];
  }

  function berlinNowString() {
    try {
      var parts = new Intl.DateTimeFormat("de-DE", {
        timeZone: "Europe/Berlin",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      }).formatToParts(new Date());
      var h = "21", m = "47", s = "35";
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].type === "hour") h = parts[i].value;
        else if (parts[i].type === "minute") m = parts[i].value;
        else if (parts[i].type === "second") s = parts[i].value;
      }
      if (h === "24") h = "00";
      return h + ":" + m + ":" + s;
    } catch (_) {
      var d = new Date();
      return pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
    }
  }

  function renderDots(container, maxCount, litCount, baseLedIndex) {
    if (!container) return;
    container.innerHTML = "";
    for (var i = 0; i < maxCount; i++) {
      var dot = document.createElement("span");
      dot.className = "led";
      if (state.lightMode === "sternenfunkeln") {
        var col = rainbowCss(((baseLedIndex + i) * 256 / 41) | 0);
        dot.style.background = col;
        dot.style.borderColor = "#ffffff";
        dot.style.boxShadow = "0 0 7px " + col;
      } else if (i < litCount) {
        dot.setAttribute("data-on", "time");
      }
      container.appendChild(dot);
    }
  }

  function render() {
    var isRainbow = state.lightMode === "sternenfunkeln";
    var angleDeg = Math.round((state.frameIndex * 360) / totalFrames) % 360;

    if (heroImg) {
      var src;
      if (isRainbow) {
        src = heroImg.getAttribute("data-src-rainbow");
      } else if (state.frameIndex === 0) {
        src = heroImg.getAttribute("data-src-clock");
      } else {
        src = frameUrl(state.frameIndex);
      }
      if (src && heroImg.getAttribute("src") !== src) {
        heroImg.setAttribute("src", src);
      }
      var b = Math.max(5, Math.min(100, state.brightness));
      var filt = (0.58 + (b / 100) * 0.52).toFixed(2);
      heroImg.style.filter = "brightness(" + filt + ")";
    }

    if (brightLabel) brightLabel.textContent = state.brightness + " %";
    if (brightInput && Number(brightInput.value) !== state.brightness) {
      brightInput.value = String(state.brightness);
    }

    if (rainbowBtn) rainbowBtn.setAttribute("aria-pressed", isRainbow ? "true" : "false");
    if (rainbowText) {
      rainbowText.textContent = isRainbow ? "Sternenfunkeln stoppen" : "Sternenfunkeln starten";
    }

    if (angleLabel) {
      angleLabel.textContent = isRainbow ? "Sternenfunkeln · 0°" : "360° · " + angleDeg + "°";
    }

    var t = parseTime(state.time);
    var hh = t[0], mm = t[1], ss = t[2];
    if (captionEl) {
      captionEl.textContent = isRainbow
        ? "Sternenfunkeln · " + state.brightness + " %"
        : "Dezimaluhr · " + pad2(hh) + ":" + pad2(mm) + ":" + pad2(ss) + " · " + angleDeg + "°";
    }

    var showDimsNow = state.showDims && state.frameIndex === 0;
    if (dimsEl) dimsEl.setAttribute("data-visible", showDimsNow ? "true" : "false");
    if (dimToggle) dimToggle.setAttribute("aria-pressed", showDimsNow ? "true" : "false");

    var hhEl = document.querySelector("[data-hh]");
    var mmEl = document.querySelector("[data-mm]");
    var ssEl = document.querySelector("[data-ss]");
    if (hhEl) hhEl.textContent = pad2(hh);
    if (mmEl) mmEl.textContent = pad2(mm);
    if (ssEl) ssEl.textContent = pad2(ss);

    renderDots(document.querySelector('[data-dots="h10"]'), 2, Math.floor(hh / 10), 0);
    renderDots(document.querySelector('[data-dots="h1"]'), 9, hh % 10, 2);
    renderDots(document.querySelector('[data-dots="m10"]'), 5, Math.floor(mm / 10), 12);
    renderDots(document.querySelector('[data-dots="m1"]'), 9, mm % 10, 17);
    renderDots(document.querySelector('[data-dots="s10"]'), 5, Math.floor(ss / 10), 27);
    renderDots(document.querySelector('[data-dots="s1"]'), 9, ss % 10, 32);

    var presetBtns = document.querySelectorAll("[data-time]");
    var matchedPreset = false;
    for (var i = 0; i < presetBtns.length; i++) {
      var isMatch = presetBtns[i].getAttribute("data-time") === state.time;
      presetBtns[i].setAttribute("aria-pressed", isMatch ? "true" : "false");
      if (isMatch) matchedPreset = true;
    }
    if (nowBtn && matchedPreset) {
      nowBtn.setAttribute("aria-pressed", "false");
    }

    var detailCards = document.querySelectorAll("[data-detail]");
    for (var k = 0; k < detailCards.length; k++) {
      var isActive = detailCards[k].getAttribute("data-detail") === state.detailFocus;
      detailCards[k].setAttribute("aria-pressed", isActive ? "true" : "false");
    }
    if (specEl && DETAIL_SPECS[state.detailFocus]) {
      var spec = DETAIL_SPECS[state.detailFocus];
      specEl.textContent = "";
      var strong = document.createElement("strong");
      strong.textContent = spec.title + " ";
      specEl.appendChild(strong);
      specEl.appendChild(document.createTextNode(spec.body));
    }
  }

  function stepFrame(delta) {
    preloadTurntable();
    state.lightMode = "dezimaluhr";
    state.frameIndex = ((state.frameIndex + delta) % totalFrames + totalFrames) % totalFrames;
    if (state.frameIndex !== 0) state.showDims = false;
    render();
  }

  if (brightInput) {
    brightInput.addEventListener("input", function () {
      state.brightness = Math.max(5, Math.min(100, parseInt(brightInput.value, 10) || 85));
      render();
    });
  }

  if (rainbowBtn) {
    rainbowBtn.addEventListener("click", function () {
      if (state.lightMode === "sternenfunkeln") {
        state.lightMode = "dezimaluhr";
      } else {
        state.lightMode = "sternenfunkeln";
        state.frameIndex = 0;
      }
      render();
    });
  }

  if (dimToggle) {
    dimToggle.addEventListener("click", function () {
      if (state.frameIndex !== 0) {
        state.frameIndex = 0;
        state.showDims = true;
      } else {
        state.showDims = !state.showDims;
      }
      render();
    });
  }

  if (stageEl) {
    var dragging = false;
    var startX = 0;
    var startFrame = 0;

    stageEl.addEventListener("pointerenter", preloadTurntable, { once: true });

    stageEl.addEventListener("pointerdown", function (ev) {
      if (ev.button !== 0 && ev.pointerType === "mouse") return;
      preloadTurntable();
      dragging = true;
      startX = ev.clientX;
      startFrame = state.frameIndex;
      stageEl.classList.add("is-dragging");
      if (stageEl.setPointerCapture) {
        try { stageEl.setPointerCapture(ev.pointerId); } catch (_) {}
      }
    });

    stageEl.addEventListener("pointermove", function (ev) {
      if (!dragging) return;
      var dx = ev.clientX - startX;
      var stepPx = Math.max(8, stageEl.clientWidth / 28);
      var deltaFrames = Math.round(dx / stepPx);
      var nextFrame = ((startFrame + deltaFrames) % totalFrames + totalFrames) % totalFrames;
      if (nextFrame !== state.frameIndex || state.lightMode !== "dezimaluhr") {
        state.lightMode = "dezimaluhr";
        state.frameIndex = nextFrame;
        if (state.frameIndex !== 0) state.showDims = false;
        render();
      }
    });

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      stageEl.classList.remove("is-dragging");
    }
    stageEl.addEventListener("pointerup", endDrag);
    stageEl.addEventListener("pointercancel", endDrag);

    stageEl.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowRight") {
        ev.preventDefault();
        stepFrame(1);
      } else if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        stepFrame(-1);
      } else if (ev.key === "Home") {
        ev.preventDefault();
        state.frameIndex = 0;
        state.lightMode = "dezimaluhr";
        render();
      }
    });
  }

  document.addEventListener("click", function (ev) {
    var spinBtn = ev.target.closest("[data-spin]");
    if (spinBtn) {
      stepFrame(parseInt(spinBtn.getAttribute("data-spin"), 10) || 1);
      return;
    }

    if (ev.target.closest("[data-spin-reset]")) {
      state.frameIndex = 0;
      state.lightMode = "dezimaluhr";
      render();
      return;
    }

    var timeBtn = ev.target.closest("[data-time]");
    if (timeBtn) {
      state.time = timeBtn.getAttribute("data-time");
      state.lightMode = "dezimaluhr";
      render();
      return;
    }

    if (ev.target.closest("[data-time-now]")) {
      state.time = berlinNowString();
      state.lightMode = "dezimaluhr";
      if (nowBtn) nowBtn.setAttribute("aria-pressed", "true");
      render();
      return;
    }

    var incBtn = ev.target.closest("[data-inc]");
    if (incBtn) {
      var part = incBtn.getAttribute("data-inc");
      var t = parseTime(state.time);
      var h = t[0], m = t[1], s = t[2];
      if (part === "h10") {
        h = ((Math.floor(h / 10) + 1) % 3) * 10 + (h % 10);
        if (h > 23) h = h % 10;
      } else if (part === "h1") {
        var h10 = Math.floor(h / 10);
        var max1 = h10 === 2 ? 4 : 10;
        h = h10 * 10 + ((h % 10 + 1) % max1);
      } else if (part === "m10") {
        m = ((Math.floor(m / 10) + 1) % 6) * 10 + (m % 10);
      } else if (part === "m1") {
        m = Math.floor(m / 10) * 10 + ((m % 10 + 1) % 10);
      } else if (part === "s10") {
        s = ((Math.floor(s / 10) + 1) % 6) * 10 + (s % 10);
      } else if (part === "s1") {
        s = Math.floor(s / 10) * 10 + ((s % 10 + 1) % 10);
      }
      state.time = pad2(h) + ":" + pad2(m) + ":" + pad2(s);
      state.lightMode = "dezimaluhr";
      if (nowBtn) nowBtn.setAttribute("aria-pressed", "false");
      render();
      return;
    }

    var detailBtn = ev.target.closest("[data-detail]");
    if (detailBtn) {
      state.detailFocus = detailBtn.getAttribute("data-detail");
      render();
    }
  });

  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(preloadTurntable, { timeout: 2500 });
  } else {
    window.setTimeout(preloadTurntable, 1200);
  }

  render();
})();
