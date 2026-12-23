(() => {
  // Clean / Professional Mode toggle (persisted in localStorage)
  const root = document.documentElement;
  const modeToggle = document.getElementById("mode-toggle");
  const MODE_KEY = "aisre_display_mode";

  const applyMode = (mode) => {
    const isClean = mode === "clean";
    if (isClean) root.dataset.mode = "clean";
    else delete root.dataset.mode;
    if (modeToggle) {
      modeToggle.setAttribute("aria-pressed", String(isClean));
      modeToggle.textContent = isClean ? "Terminal Mode" : "Clean Mode";
    }
  };

  try {
    applyMode(localStorage.getItem(MODE_KEY) || "terminal");
  } catch {
    applyMode("terminal");
  }

  modeToggle?.addEventListener("click", () => {
    const next = root.dataset.mode === "clean" ? "terminal" : "clean";
    applyMode(next);
    try {
      localStorage.setItem(MODE_KEY, next);
    } catch {}
  });

  // Executive Marketing One-Pager PDF download (uses dedicated 1-page print stylesheet)
  const triggerOnePagerPrint = () => {
    root.dataset.printMode = "onepager";
    window.print();
  };

  window.addEventListener("afterprint", () => {
    delete root.dataset.printMode;
  });

  document.querySelectorAll("[data-download-onepager]").forEach((btn) => {
    btn.addEventListener("click", triggerOnePagerPrint);
  });

  // Progressive scroll-hide fallback where scroll-state container queries are unsupported
  if (!CSS.supports("container-type", "scroll-state")) {
    const bar = document.querySelector(".top-bar");
    let lastY = window.scrollY;
    window.addEventListener(
      "scroll",
      () => {
        const y = Math.max(
          0,
          Math.min(window.scrollY, document.documentElement.scrollHeight - window.innerHeight),
        );
        if (y === lastY) return;
        bar?.classList.toggle("is-hidden", y > lastY && y > bar.offsetHeight);
        lastY = y;
      },
      { passive: true },
    );
  }

  // Tier CTA pre-selection
  const tierSelect = document.getElementById("f-tier");
  document.querySelectorAll("[data-select-tier]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const value = btn.getAttribute("data-select-tier");
      if (tierSelect && value) {
        tierSelect.value = value;
      }
    });
  });

  // Accessible :user-invalid ARIA sync & fallback
  const form = document.getElementById("scope-form");
  const statusEl = document.getElementById("form-status");
  const copyBtn = document.getElementById("copy-brief-btn");
  if (!form) return;

  const supportsUserInvalid = CSS.supports("selector(:user-invalid)");
  const dirtyState = new WeakMap();
  const flagged = new WeakSet();

  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  };

  const syncField = (el) => {
    if (!el.matches?.("input, select, textarea")) return;
    const invalid = supportsUserInvalid
      ? el.matches(":user-invalid")
      : !el.validity.valid && Boolean(dirtyState.get(el)?.hasBlurred);

    if (!supportsUserInvalid) {
      el.classList.toggle("user-invalid-fallback", invalid);
    }

    if (invalid) {
      el.setAttribute("aria-invalid", "true");
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
      el.setAttribute("aria-invalid", "false");
      linkError(el, false);
      flagged.delete(el);
    }
  };

  form.querySelectorAll("input, select, textarea").forEach((el) => {
    el.setAttribute("aria-invalid", "false");
  });

  form.addEventListener(
    "blur",
    (e) => {
      const el = e.target;
      if (!el.matches?.("input, select, textarea")) return;
      const st = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
      st.hasBlurred = true;
      dirtyState.set(el, st);
      syncField(el);
    },
    true,
  );

  form.addEventListener("input", (e) => {
    const el = e.target;
    if (!el.matches?.("input, select, textarea")) return;
    const st = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
    st.hasInteracted = true;
    dirtyState.set(el, st);
    if (el.hasAttribute("aria-invalid")) syncField(el);
  });

  form.addEventListener(
    "invalid",
    (e) => {
      const el = e.target;
      dirtyState.set(el, { hasInteracted: true, hasBlurred: true });
      syncField(el);
    },
    true,
  );

  const TIER_META = {
    diagnostic_review: {
      label: "AI & SRE Architecture Review (1-2 wk Fixed Fee)",
      fee_band_usd: [2500, 5000],
      billing_model: "fixed_fee",
      entity_route: "ai-sre.dev",
    },
    fractional_ai_vsre: {
      label: "Fractional AI Architect / Virtual SRE (5-10 hrs/mo)",
      fee_band_usd: [3000, 6000],
      billing_model: "monthly_retainer",
      entity_route: "ai-sre.dev",
    },
    fractional_vciso: {
      label: "Fractional vCISO & AI Security Governance (5-15 hrs/mo)",
      fee_band_usd: [2000, 5000],
      billing_model: "monthly_retainer",
      entity_route: "secunit.io",
    },
  };

  const buildBrief = () => {
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const company = String(data.get("company") || "").trim();
    const sector = String(data.get("sector") || "other").trim();
    const tierCode = String(data.get("tier") || "diagnostic_review").trim();
    const timeline = String(data.get("timeline") || "this_quarter").trim();
    const context = String(data.get("context") || "").trim();
    const tierInfo = TIER_META[tierCode] || TIER_META.diagnostic_review;
    const now = new Date();
    const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, "");
    const rand = Math.random().toString(36).slice(2, 6);
    const leadId = `aisre-${dateStamp}-${rand}`;

    const agentPayload = {
      schema: "ai-sre.dev/intake/v1",
      lead_id: leadId,
      submitted_at: now.toISOString(),
      source: "ai-sre.dev",
      legal_entity: "secunit, llc",
      contact: {
        name,
        email,
        company: company || null,
        sector,
      },
      engagement: {
        tier_code: tierCode,
        tier_label: tierInfo.label,
        billing_model: tierInfo.billing_model,
        fee_band_usd: tierInfo.fee_band_usd,
        entity_route: tierInfo.entity_route,
        timeline,
      },
      context,
      routing: {
        booking_url:
          "https://calendar.proton.me/bookings#56ol5O7F5ohweF0c3F_Ggfrg6NcUnUvWIMvfutfiZW4=",
        coi_excluded_sectors: ["utility", "energy"],
      },
    };

    const subjectTag = company ? `${company} (${name})` : name;
    return {
      subject: `[AI-SRE-INTAKE][${tierCode}] ${subjectTag}`,
      body: [
        `Name: ${name}`,
        `Email: ${email}`,
        company ? `Company: ${company}` : null,
        `Sector: ${sector}`,
        `Engagement: ${tierInfo.label}`,
        `Timeline: ${timeline}`,
        "",
        "Stack & Primary Challenge:",
        context,
        "",
        "--- BEGIN AGENT_INTAKE_V1 ---",
        JSON.stringify(agentPayload, null, 2),
        "--- END AGENT_INTAKE_V1 ---",
      ]
        .filter((line) => line !== null)
        .join("\n"),
    };
  };

  const validateAll = () => {
    const fields = [...form.querySelectorAll("input, select, textarea")];
    let firstInvalid = null;
    for (const el of fields) {
      if (!el.validity.valid) {
        dirtyState.set(el, { hasInteracted: true, hasBlurred: true });
        if (!supportsUserInvalid) el.classList.add("user-invalid-fallback");
        el.setAttribute("aria-invalid", "true");
        linkError(el, true);
        flagged.add(el);
        if (!firstInvalid) firstInvalid = el;
      } else {
        syncField(el);
      }
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return false;
    }
    return true;
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validateAll()) {
      if (statusEl) statusEl.textContent = "Please complete the highlighted fields first.";
      return;
    }
    const { subject, body } = buildBrief();
    const mailto = `mailto:matt@secunit.io?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailto;
    if (statusEl) {
      statusEl.textContent = "Email draft opened in your default mail client.";
    }
  });

  copyBtn?.addEventListener("click", async () => {
    if (!validateAll()) {
      if (statusEl) statusEl.textContent = "Please complete the highlighted fields first.";
      return;
    }
    const { subject, body } = buildBrief();
    const text = `Subject: ${subject}\n\n${body}`;
    try {
      await navigator.clipboard.writeText(text);
      if (statusEl) statusEl.textContent = "Scope brief copied to clipboard.";
    } catch {
      if (statusEl) statusEl.textContent = "Clipboard blocked — use Open Pre-Filled Email instead.";
    }
  });
})();
