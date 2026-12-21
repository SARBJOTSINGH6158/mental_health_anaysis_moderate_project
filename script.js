(() => {
  "use strict";

  const API_BASE = "https://mental-health-anaysis-moderate-project-3.onrender.com";

  const form = document.getElementById("predict-form");
  const submitBtn = document.getElementById("submit-btn");
  const clearBtn = document.getElementById("clear-btn");
  const resetBtn = document.getElementById("reset-btn");
  const errorRetryBtn = document.getElementById("error-retry-btn");

  const apiStatusEl = document.getElementById("api-status");
  const apiStatusTextEl = document.getElementById("api-status-text");

  const progressCountEl = document.getElementById("progress-count");
  const progressFillEl = document.getElementById("progress-fill");
  const progressTrackEl = document.getElementById("progress-track");

  const stateIdle = document.getElementById("state-idle");
  const stateLoading = document.getElementById("state-loading");
  const stateResult = document.getElementById("state-result");
  const stateError = document.getElementById("state-error");

  const scoreNumberEl = document.getElementById("score-number");
  const scoreBandEl = document.getElementById("score-band");
  const scoreBandPillEl = document.getElementById("score-band-pill");
  const scoreContextEl = document.getElementById("score-context");
  const gaugeFill = document.getElementById("gauge-fill");
  const gaugeMarker = document.getElementById("gauge-marker");
  const gaugeMarkerHalo = document.getElementById("gauge-marker-halo");
  const snapSleepEl = document.getElementById("snap-sleep");
  const snapScreenEl = document.getElementById("snap-screen");
  const snapStressEl = document.getElementById("snap-stress");
  const errorLabelEl = document.getElementById("error-label");
  const errorCopyEl = document.getElementById("error-copy");

  const GAUGE_CX = 120;
  const GAUGE_CY = 140;
  const GAUGE_R = 96;
  const GAUGE_ARC_LENGTH = Math.PI * GAUGE_R; // ~301.59

  const REQUIRED_FIELDS = [
    "age",
    "gender",
    "country",
    "academic_level",
    "most_used_platform",
    "purpose_of_use",
    "avg_daily_usage_hours",
    "daily_unlocks",
    "study_hours",
    "physical_activity_hours",
    "sleep_hours_per_night",
    "stress_level",
  ];

  // ---------------------------------------------------------
  // Live API health indicator
  // ---------------------------------------------------------
  async function checkApiStatus() {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${API_BASE}/`, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        apiStatusEl.classList.add("online");
        apiStatusEl.classList.remove("offline");
        apiStatusTextEl.textContent = "Model online";
        return;
      }
    } catch (_) {
      // fall through to offline state
    }
    apiStatusEl.classList.add("offline");
    apiStatusEl.classList.remove("online");
    apiStatusTextEl.textContent = "API offline";
  }
  checkApiStatus();

  // ---------------------------------------------------------
  // Draw tick marks on both gauges (0..10, every 1 unit)
  // ---------------------------------------------------------
  function drawTicks() {
    document.querySelectorAll(".gauge-ticks").forEach((g) => {
      g.innerHTML = "";
      for (let i = 0; i <= 10; i += 1) {
        const isMajor = i % 2 === 0;
        const rOuter = GAUGE_R;
        const rInner = isMajor ? GAUGE_R - 11 : GAUGE_R - 6;
        const angle = Math.PI - (i / 10) * Math.PI;
        const x1 = GAUGE_CX + rOuter * Math.cos(angle);
        const y1 = GAUGE_CY - rOuter * Math.sin(angle);
        const x2 = GAUGE_CX + rInner * Math.cos(angle);
        const y2 = GAUGE_CY - rInner * Math.sin(angle);
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", x1.toFixed(1));
        line.setAttribute("y1", y1.toFixed(1));
        line.setAttribute("x2", x2.toFixed(1));
        line.setAttribute("y2", y2.toFixed(1));
        if (!isMajor) line.setAttribute("stroke-opacity", "0.45");
        g.appendChild(line);
      }
    });
  }
  drawTicks();

  // ---------------------------------------------------------
  // Profile completion progress meter
  // ---------------------------------------------------------
  function updateProgress() {
    let filled = 0;
    REQUIRED_FIELDS.forEach((key) => {
      const el = document.getElementById(key);
      if (el && String(el.value).trim() !== "") filled += 1;
    });
    const pct = (filled / REQUIRED_FIELDS.length) * 100;
    progressCountEl.textContent = `${filled} / ${REQUIRED_FIELDS.length}`;
    progressFillEl.style.width = `${pct}%`;
    progressTrackEl.setAttribute("aria-valuenow", String(filled));
  }
  updateProgress();

  // ---------------------------------------------------------
  // Segmented control (stress_level) wiring
  // ---------------------------------------------------------
  const segGroup = document.getElementById("stress_level_group");
  const stressHiddenInput = document.getElementById("stress_level");
  segGroup.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      segGroup.querySelectorAll(".seg-btn").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-pressed", "true");
      stressHiddenInput.value = btn.dataset.value;
      clearFieldError(stressHiddenInput);
      updateProgress();
    });
  });

  // ---------------------------------------------------------
  // Field-level error helpers
  // ---------------------------------------------------------
  function fieldWrapper(input) {
    return input.closest(".field");
  }

  function setFieldError(input, message) {
    const wrap = fieldWrapper(input);
    if (!wrap) return;
    wrap.classList.add("field-error");
    const msgEl = wrap.querySelector(".error-msg");
    if (msgEl) msgEl.textContent = message;
  }

  function clearFieldError(input) {
    const wrap = fieldWrapper(input);
    if (!wrap) return;
    wrap.classList.remove("field-error");
    const msgEl = wrap.querySelector(".error-msg");
    if (msgEl) msgEl.textContent = "";
  }

  function clearAllErrors() {
    form.querySelectorAll(".field").forEach((f) => f.classList.remove("field-error"));
    form.querySelectorAll(".error-msg").forEach((m) => (m.textContent = ""));
  }

  // ---------------------------------------------------------
  // Client-side validation mirroring the StudentData model
  // ---------------------------------------------------------
  function validate(payload) {
    const errors = [];

    const numericChecks = [
      ["age", 10, 100],
      ["avg_daily_usage_hours", 0, 24],
      ["daily_unlocks", 0, Infinity],
      ["study_hours", 0, 24],
      ["physical_activity_hours", 0, 24],
      ["sleep_hours_per_night", 0, 24],
    ];

    numericChecks.forEach(([key, min, max]) => {
      const input = document.getElementById(key);
      const val = payload[key];
      if (val === "" || val === null || Number.isNaN(val)) {
        errors.push([input, "This field is required."]);
      } else if (val < min || val > max) {
        errors.push([input, `Must be between ${min} and ${max === Infinity ? "0+" : max}.`]);
      }
    });

    ["gender", "country", "academic_level", "most_used_platform", "purpose_of_use"].forEach((key) => {
      const input = document.getElementById(key);
      if (!payload[key] || String(payload[key]).trim() === "") {
        errors.push([input, "This field is required."]);
      }
    });

    if (!payload.stress_level) {
      errors.push([stressHiddenInput, "Pick a stress level."]);
    }

    return errors;
  }

  // ---------------------------------------------------------
  // Gather form data into the exact StudentData shape
  // ---------------------------------------------------------
  function collectPayload() {
    const fd = new FormData(form);
    return {
      age: fd.get("age") === "" ? NaN : parseInt(fd.get("age"), 10),
      gender: fd.get("gender") || "",
      country: (fd.get("country") || "").trim(),
      academic_level: fd.get("academic_level") || "",
      most_used_platform: fd.get("most_used_platform") || "",
      purpose_of_use: fd.get("purpose_of_use") || "",
      avg_daily_usage_hours: fd.get("avg_daily_usage_hours") === "" ? NaN : parseFloat(fd.get("avg_daily_usage_hours")),
      daily_unlocks: fd.get("daily_unlocks") === "" ? NaN : parseInt(fd.get("daily_unlocks"), 10),
      study_hours: fd.get("study_hours") === "" ? NaN : parseFloat(fd.get("study_hours")),
      physical_activity_hours: fd.get("physical_activity_hours") === "" ? NaN : parseFloat(fd.get("physical_activity_hours")),
      sleep_hours_per_night: fd.get("sleep_hours_per_night") === "" ? NaN : parseFloat(fd.get("sleep_hours_per_night")),
      stress_level: fd.get("stress_level") || "",
    };
  }

  // ---------------------------------------------------------
  // UI state switching
  // ---------------------------------------------------------
  function showState(name) {
    [stateIdle, stateLoading, stateResult, stateError].forEach((el) => (el.hidden = true));
    ({ idle: stateIdle, loading: stateLoading, result: stateResult, error: stateError }[name]).hidden = false;
  }

  function setSubmitting(isSubmitting) {
    submitBtn.disabled = isSubmitting;
    submitBtn.classList.toggle("loading", isSubmitting);
  }

  function bandFor(score) {
    if (score < 4) {
      return {
        label: "Signal: strained",
        className: "band-strained",
        context: "Your responses suggest elevated strain right now. Small shifts in sleep or screen time can go a long way.",
      };
    }
    if (score < 7) {
      return {
        label: "Signal: balanced",
        className: "band-balanced",
        context: "Your rhythm looks fairly steady, with some room to recover, unplug, and reset.",
      };
    }
    return {
      label: "Signal: strong",
      className: "band-strong",
      context: "Your habits point to a well-supported, resilient baseline. Keep it up.",
    };
  }

  function animateValue(targetScore, duration = 950) {
    const start = performance.now();
    const clamped = Math.max(0, Math.min(10, targetScore));

    function frame(now) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = targetScore * eased;
      const clampedCurrent = clamped * eased;
      scoreNumberEl.textContent = current.toFixed(2);

      const offset = GAUGE_ARC_LENGTH * (1 - clampedCurrent / 10);
      gaugeFill.style.strokeDashoffset = offset.toFixed(1);

      const angle = Math.PI - (clampedCurrent / 10) * Math.PI;
      const mx = GAUGE_CX + GAUGE_R * Math.cos(angle);
      const my = GAUGE_CY - GAUGE_R * Math.sin(angle);
      gaugeMarker.setAttribute("cx", mx.toFixed(1));
      gaugeMarker.setAttribute("cy", my.toFixed(1));
      gaugeMarkerHalo.setAttribute("cx", mx.toFixed(1));
      gaugeMarkerHalo.setAttribute("cy", my.toFixed(1));

      if (progress < 1) {
        requestAnimationFrame(frame);
      } else {
        scoreNumberEl.textContent = targetScore.toFixed(2);
      }
    }

    requestAnimationFrame(frame);
  }

  function renderResult(score, payload) {
    const clamped = Math.max(0, Math.min(10, score));
    const { label, className, context } = bandFor(clamped);

    scoreBandEl.textContent = label;
    scoreBandPillEl.className = `score-band-pill ${className}`;
    scoreContextEl.textContent = context;

    snapSleepEl.textContent = `${payload.sleep_hours_per_night} hrs`;
    snapScreenEl.textContent = `${payload.avg_daily_usage_hours} hrs`;
    snapStressEl.textContent = payload.stress_level;

    // Reset then animate arc fill, marker dot, and numeric readout in lockstep
    gaugeFill.style.transition = "none";
    gaugeFill.style.strokeDasharray = String(GAUGE_ARC_LENGTH.toFixed(1));
    gaugeFill.style.strokeDashoffset = String(GAUGE_ARC_LENGTH.toFixed(1));
    gaugeMarker.style.opacity = "1";
    gaugeMarkerHalo.style.opacity = "1";

    showState("result");
    animateValue(score);
  }

  function renderError(label, copy) {
    errorLabelEl.textContent = label;
    errorCopyEl.textContent = copy;
    showState("error");
  }

  // ---------------------------------------------------------
  // Parse FastAPI / Pydantic 422 error responses into
  // field-level messages where possible
  // ---------------------------------------------------------
  function applyServerValidationErrors(detail) {
    if (!Array.isArray(detail)) return false;
    let matched = false;
    detail.forEach((err) => {
      const field = Array.isArray(err.loc) ? err.loc[err.loc.length - 1] : null;
      const input = field ? document.getElementById(field) : null;
      const target = field === "stress_level" ? stressHiddenInput : input;
      if (target) {
        setFieldError(target, err.msg || "Invalid value.");
        matched = true;
      }
    });
    return matched;
  }

  // ---------------------------------------------------------
  // Submit handler
  // ---------------------------------------------------------
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAllErrors();

    const payload = collectPayload();
    const clientErrors = validate(payload);

    if (clientErrors.length > 0) {
      clientErrors.forEach(([input, msg]) => input && setFieldError(input, msg));
      clientErrors[0][0]?.focus?.();
      return;
    }

    setSubmitting(true);
    showState("loading");

    try {
      const res = await fetch(`${API_BASE}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.status === 422) {
        const body = await res.json().catch(() => null);
        const matched = body && applyServerValidationErrors(body.detail);
        renderError(
          "Check your inputs",
          matched
            ? "The API rejected a few fields — details are marked on the form."
            : "The API rejected this submission. Please review your inputs and try again."
        );
        return;
      }

      if (!res.ok) {
        let detailMsg = `The API responded with status ${res.status}.`;
        const body = await res.json().catch(() => null);
        if (body && typeof body.detail === "string") detailMsg = body.detail;
        renderError("Prediction failed", detailMsg);
        return;
      }

      const data = await res.json();
      if (typeof data.predicted_mental_health_score !== "number") {
        renderError("Unexpected response", "The API responded, but the score was missing or malformed.");
        return;
      }

      checkApiStatus();
      renderResult(data.predicted_mental_health_score, payload);
    } catch (err) {
      checkApiStatus();
      renderError(
        "Can't reach the server",
        `Couldn't connect to ${API_BASE}. Make sure FastAPI is running (uvicorn main:app --reload) and reachable from this page.`
      );
    } finally {
      setSubmitting(false);
    }
  });

  // Live-clear errors and update completion progress as the user edits
  form.querySelectorAll("input, select").forEach((el) => {
    el.addEventListener("input", () => {
      clearFieldError(el);
      updateProgress();
    });
    el.addEventListener("change", () => {
      clearFieldError(el);
      updateProgress();
    });
  });

  clearBtn.addEventListener("click", () => {
    form.reset();
    stressHiddenInput.value = "";
    segGroup.querySelectorAll(".seg-btn").forEach((b) => {
      b.classList.remove("active");
      b.setAttribute("aria-pressed", "false");
    });
    clearAllErrors();
    updateProgress();
    showState("idle");
  });

  resetBtn.addEventListener("click", () => {
    showState("idle");
  });

  errorRetryBtn.addEventListener("click", () => {
    showState("idle");
  });
})();
