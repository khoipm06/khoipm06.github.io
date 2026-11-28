(() => {
  "use strict";

  const THEME_KEY = "khoipm06-theme";
  const html = document.documentElement;
  const toggle = document.getElementById("themeToggle");
  let activeTransition = null;
  let pendingTheme = null;

  function setTheme(theme) {
    html.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {}
  }

  toggle.addEventListener("mousedown", (e) => {
    if (e.detail > 1) e.preventDefault();
  });

  toggle.addEventListener("selectstart", (e) => {
    e.preventDefault();
  });

  toggle.addEventListener("click", () => {
    const rect = toggle.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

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
      toggle.classList.remove("vt-hold-hover");
    }

    const wasHovered = toggle.matches(":hover");

    // Radius that fully covers the viewport from the click origin
    const vw = Math.max(window.innerWidth, document.documentElement.clientWidth);
    const vh = Math.max(window.innerHeight, document.documentElement.clientHeight);
    const dx = Math.max(cx, vw - cx);
    const dy = Math.max(cy, vh - cy);
    const endRadius = Math.hypot(dx, dy);

    html.style.setProperty("--vt-x", `${cx}px`);
    html.style.setProperty("--vt-y", `${cy}px`);

    let transition;
    try {
      transition = document.startViewTransition(() => {
        if (pendingTheme === next) {
          pendingTheme = null;
        }
        html.classList.add("vt-running");
        if (wasHovered) {
          toggle.classList.add("vt-hold-hover");
        }
        setTheme(next);
      });
    } catch {
      pendingTheme = null;
      html.classList.remove("vt-running");
      toggle.classList.remove("vt-hold-hover");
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
          window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => {
              toggle.classList.remove("vt-hold-hover");
            });
          });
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
