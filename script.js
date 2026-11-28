(() => {
  "use strict";

  const THEME_KEY = "khoipm06-theme";
  const html = document.documentElement;
  const toggle = document.getElementById("themeToggle");
  let activeTransition = null;
  let pendingTheme = null;
  let hasToggled = false;
  let warmedUp = false;

  function setTheme(theme) {
    html.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {}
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

  // Silently prime View Transition GPU surfaces & clip-path shader on idle so the user's first toggle runs warm.
  function warmupViewTransition() {
    if (
      warmedUp ||
      hasToggled ||
      activeTransition ||
      document.visibilityState !== "visible" ||
      typeof document.startViewTransition !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    warmedUp = true;
    const { cx, cy, endRadius } = getToggleOrigin();
    html.style.setProperty("--vt-x", `${cx}px`);
    html.style.setProperty("--vt-y", `${cy}px`);

    let transition;
    try {
      transition = document.startViewTransition(() => {});
    } catch {
      return;
    }
    activeTransition = transition;

    transition.ready
      .then(() => {
        if (activeTransition !== transition) return;
        document.documentElement.animate(
          [
            { clipPath: `circle(0px at ${cx}px ${cy}px)` },
            { clipPath: `circle(${endRadius}px at ${cx}px ${cy}px)` },
          ],
          {
            duration: 1,
            fill: "both",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {});

    transition.finished
      .finally(() => {
        if (activeTransition === transition) {
          activeTransition = null;
        }
      })
      .catch(() => {});
  }

  function scheduleWarmup() {
    const idleRun = () => {
      if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(warmupViewTransition, { timeout: 1500 });
      } else {
        window.setTimeout(warmupViewTransition, 200);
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
    const { cx, cy, endRadius } = getToggleOrigin();

    const current = pendingTheme ?? html.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    pendingTheme = next;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      pendingTheme = null;
      setTheme(next);
      return;
    }

    if (!document.startViewTransition) {
      pendingTheme = null;
      html.classList.add("theme-transitioning");
      setTheme(next);
      setTimeout(() => html.classList.remove("theme-transitioning"), 400);
      return;
    }

    if (activeTransition) {
      activeTransition.skipTransition();
      activeTransition = null;
    }

    html.style.setProperty("--vt-x", `${cx}px`);
    html.style.setProperty("--vt-y", `${cy}px`);

    let transition;
    try {
      transition = document.startViewTransition(() => {
        if (pendingTheme === next) {
          pendingTheme = null;
        }
        html.classList.add("vt-running");
        setTheme(next);
      });
    } catch {
      pendingTheme = null;
      html.classList.remove("vt-running");
      setTheme(next);
      return;
    }
    activeTransition = transition;

    transition.ready
      .then(() => {
        if (activeTransition !== transition) return;
        document.documentElement.animate(
          [
            { clipPath: `circle(0px at ${cx}px ${cy}px)` },
            { clipPath: `circle(${endRadius}px at ${cx}px ${cy}px)` },
          ],
          {
            duration: 1300,
            easing: "cubic-bezier(0.4, 0, 0.2, 1)",
            fill: "both",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {});

    transition.finished
      .finally(() => {
        if (activeTransition === transition) {
          activeTransition = null;
          html.classList.remove("vt-running");
        }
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
