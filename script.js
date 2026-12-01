(() => {
  "use strict";

  const THEME_KEY = "khoipm06-theme";
  const html = document.documentElement;
  const toggle = document.getElementById("themeToggle");
  const ambientGlow = document.querySelector(".ambient-glow");
  const pageContainer = document.querySelector(".container");
  let activeAnim = null;
  let activeLayer = null;
  let pendingTheme = null;
  let hasToggled = false;
  let warmedUp = false;

  function setTheme(theme) {
    html.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {}
  }

  function supportsClipReveal() {
    return (
      typeof Element.prototype.animate === "function" &&
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("clip-path", "circle(0px at 0px 0px)")
    );
  }

  function getToggleOrigin() {
    const rect = toggle.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const vw = Math.max(window.innerWidth, document.documentElement.clientWidth);
    const vh = Math.max(window.innerHeight, document.documentElement.clientHeight);
    const endRadius = Math.hypot(Math.max(cx, vw - cx), Math.max(cy, vh - cy));
    return { cx, cy, endRadius };
  }

  function cleanupReveal() {
    if (activeAnim) {
      activeAnim.cancel();
      activeAnim = null;
    }
    if (activeLayer) {
      activeLayer.remove();
      activeLayer = null;
    }
    // Flush computed styles while transition: none !important is active so theme tokens settle without flashing.
    void html.offsetHeight;
    html.classList.remove("vt-running");
  }

  // Silently prime Chromium's clip-path shader on a tiny off-screen element without full-viewport snapshots.
  function warmupClipPath() {
    if (
      warmedUp ||
      hasToggled ||
      activeLayer ||
      document.visibilityState !== "visible" ||
      !supportsClipReveal() ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    warmedUp = true;

    const probe = document.createElement("div");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText =
      "position:fixed;top:0;left:0;width:2px;height:2px;opacity:0.001;pointer-events:none;will-change:clip-path;background:#fff;";
    document.body.appendChild(probe);

    try {
      const anim = probe.animate(
        [
          { clipPath: "circle(0px at 1px 1px)" },
          { clipPath: "circle(2px at 1px 1px)" },
        ],
        { duration: 16 },
      );
      anim.finished.catch(() => {}).finally(() => probe.remove());
    } catch {
      probe.remove();
    }
  }

  function scheduleWarmup() {
    const idleRun = () => {
      if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(warmupClipPath, { timeout: 1500 });
      } else {
        window.setTimeout(warmupClipPath, 200);
      }
    };
    const fontsReady =
      document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    fontsReady.then(() => window.setTimeout(idleRun, 700));
  }

  if (document.readyState === "complete") {
    scheduleWarmup();
  } else {
    window.addEventListener("load", scheduleWarmup, { once: true });
  }

  toggle.addEventListener("mousedown", (e) => {
    if (e.detail > 1) e.preventDefault();
  });

  toggle.addEventListener("selectstart", (e) => {
    e.preventDefault();
  });

  toggle.addEventListener("click", () => {
    hasToggled = true;
    closeMenu();
    const { cx, cy, endRadius } = getToggleOrigin();

    const current = pendingTheme ?? html.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      cleanupReveal();
      pendingTheme = null;
      setTheme(next);
      return;
    }

    if (!supportsClipReveal() || !ambientGlow || !pageContainer) {
      cleanupReveal();
      pendingTheme = null;
      html.classList.add("theme-transitioning");
      setTheme(next);
      setTimeout(() => html.classList.remove("theme-transitioning"), 400);
      return;
    }

    if (activeLayer) {
      setTheme(current);
      cleanupReveal();
    }
    pendingTheme = next;

    html.classList.add("vt-running");

    const layer = document.createElement("div");
    layer.className = "theme-reveal-layer";
    layer.setAttribute("data-theme", next);
    layer.setAttribute("aria-hidden", "true");

    const glowClone = ambientGlow.cloneNode(true);
    const containerClone = pageContainer.cloneNode(true);
    containerClone.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    if (window.scrollY !== 0) {
      containerClone.style.transform = `translateY(${-window.scrollY}px)`;
    }

    const toggleClone = containerClone.querySelector(".theme-toggle");
    if (toggleClone && toggle.matches(":hover")) {
      toggleClone.classList.add("is-hovered");
    }

    layer.appendChild(glowClone);
    layer.appendChild(containerClone);
    document.body.appendChild(layer);
    activeLayer = layer;

    let anim;
    try {
      anim = layer.animate(
        [
          { clipPath: `circle(0px at ${cx}px ${cy}px)` },
          { clipPath: `circle(${endRadius}px at ${cx}px ${cy}px)` },
        ],
        {
          duration: 1300,
          easing: "cubic-bezier(0.4, 0, 0.2, 1)",
          fill: "both",
        },
      );
    } catch {
      pendingTheme = null;
      cleanupReveal();
      setTheme(next);
      return;
    }
    activeAnim = anim;

    anim.finished
      .then(() => {
        if (activeAnim !== anim) return;
        setTheme(next);
        pendingTheme = null;
        cleanupReveal();
      })
      .catch(() => {});
  });

  window
  .matchMedia("(prefers-color-scheme: dark)")
  .addEventListener("change", (e) => {
    if (!localStorage.getItem(THEME_KEY)) {
      setTheme(e.matches ? "dark" : "light");
    }
  });

  // Action menu for Discord and Email
  const popupMenu = document.createElement("div");
  popupMenu.className = "action-menu";
  document.body.appendChild(popupMenu);

  let currentActiveLink = null;

  function closeMenu() {
    popupMenu.classList.remove("active");
    currentActiveLink = null;
  }

  document.addEventListener("click", (e) => {
    if (
      !popupMenu.contains(e.target) &&
      !e.target.closest(".social-link[data-copy]")
    ) {
      closeMenu();
    }
  });

  document.querySelectorAll(".social-link[data-copy]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();

      if (currentActiveLink === link) {
        closeMenu();
        return;
      }

      currentActiveLink = link;
      const copyText = link.getAttribute("data-copy");
      const url = link.getAttribute("data-url") || link.getAttribute("href");
      const label = link.getAttribute("aria-label");

      popupMenu.innerHTML = `
        <button class="action-menu-btn" id="menuOpenBtn">Open ${label}</button>
        <button class="action-menu-btn" id="menuCopyBtn">Copy (${copyText})</button>
      `;

      document.getElementById("menuOpenBtn").addEventListener("click", () => {
        window.open(url, label === "Email" ? "_self" : "_blank");
        closeMenu();
      });

      document.getElementById("menuCopyBtn").addEventListener("click", () => {
        if (!navigator.clipboard) return;
        navigator.clipboard
          .writeText(copyText)
          .then(() => {
            const copyBtn = document.getElementById("menuCopyBtn");
            if (copyBtn) {
              copyBtn.textContent = "Copied!";
              copyBtn.style.color = "#a6e3a1";
            }
            setTimeout(closeMenu, 1500);
          })
          .catch(() => {});
      });

      const rect = link.getBoundingClientRect();
      popupMenu.style.top = `${rect.bottom + window.scrollY + 12}px`;

      popupMenu.classList.add("active");

      requestAnimationFrame(() => {
        const menuRect = popupMenu.getBoundingClientRect();
        let leftPos =
          rect.left + window.scrollX + rect.width / 2 - menuRect.width / 2;
        if (leftPos < 16) leftPos = 16;
        if (leftPos + menuRect.width > window.innerWidth - 16)
          leftPos = window.innerWidth - menuRect.width - 16;
        popupMenu.style.left = `${leftPos}px`;
      });
    });
  });
})();
