(() => {
  "use strict";

  const sections = Array.from(document.querySelectorAll("main > section[id]"));
  const navigationLinks = Array.from(
    document.querySelectorAll(".navegacion__enlace[href^='#']"),
  );
  const navigation = document.querySelector(".navegacion");
  const navigationIndicator = navigation.querySelector(
    ".navegacion__indicador",
  );
  const contactLink = document.querySelector(".encabezado__contacto[href^='#']");
  const header = document.querySelector(".encabezado");
  const sectionIds = new Set(sections.map((section) => section.id));
  const motionPreference = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  const reduceMotion = motionPreference.matches;
  const readingLineOffset = 32;
  let activeSectionId = null;
  let pendingNavigationTarget = null;
  let pendingNavigationTimer = 0;

  const clearPendingNavigation = () => {
    pendingNavigationTarget = null;
    window.clearTimeout(pendingNavigationTimer);
    pendingNavigationTimer = 0;
  };

  const moveNavigationIndicator = (activeLink, ensureVisible) => {
    if (!navigationIndicator) {
      return;
    }

    if (!activeLink) {
      navigationIndicator.classList.remove("is-visible");
      return;
    }

    const navigationBounds = navigation.getBoundingClientRect();
    const linkBounds = activeLink.getBoundingClientRect();
    const indicatorX =
      linkBounds.left - navigationBounds.left + navigation.scrollLeft;

    navigationIndicator.style.setProperty(
      "--indicador-x",
      `${indicatorX}px`,
    );
    navigationIndicator.style.setProperty(
      "--indicador-ancho",
      `${linkBounds.width}px`,
    );
    navigationIndicator.classList.add("is-visible");

    const visibleLeft = navigationBounds.left + navigation.clientLeft;
    const visibleRight = visibleLeft + navigation.clientWidth;
    let targetScrollLeft = navigation.scrollLeft;

    if (linkBounds.left < visibleLeft) {
      targetScrollLeft = indicatorX;
    } else if (linkBounds.right > visibleRight) {
      targetScrollLeft =
        indicatorX + linkBounds.width - navigation.clientWidth;
    }

    if (ensureVisible && targetScrollLeft !== navigation.scrollLeft) {
      navigation.scrollTo({
        left: Math.max(
          0,
          Math.min(targetScrollLeft, navigation.scrollWidth - navigation.clientWidth),
        ),
        behavior: motionPreference.matches ? "auto" : "smooth",
      });
    }
  };

  const setActiveSection = (sectionId, ensureIndicatorVisible) => {
    if (!sectionIds.has(sectionId)) {
      return;
    }

    const sectionChanged = activeSectionId !== sectionId;
    activeSectionId = sectionId;
    let activeLink = null;
    navigationLinks.forEach((link) => {
      if (link.hash.slice(1) === sectionId) {
        link.setAttribute("aria-current", "location");
        activeLink = link;
      } else {
        link.removeAttribute("aria-current");
      }
    });

    if (contactLink) {
      if (contactLink.hash.slice(1) === sectionId) {
        contactLink.setAttribute("aria-current", "location");
      } else {
        contactLink.removeAttribute("aria-current");
      }
    }

    moveNavigationIndicator(
      activeLink,
      sectionChanged || ensureIndicatorVisible,
    );
  };

  const findSectionAtReadingLine = () => {
    const readingLine =
      header.getBoundingClientRect().bottom + readingLineOffset;

    return sections.find((section) => {
      const bounds = section.getBoundingClientRect();
      return bounds.top <= readingLine && bounds.bottom > readingLine;
    });
  };

  const updateActiveSection = (ensureIndicatorVisible) => {
    const isAtPageBottom =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 1;
    const section = isAtPageBottom
      ? sections[sections.length - 1]
      : findSectionAtReadingLine();

    if (pendingNavigationTarget) {
      if (section && section.id === pendingNavigationTarget) {
        clearPendingNavigation();
      } else {
        setActiveSection(pendingNavigationTarget, ensureIndicatorVisible);
        return;
      }
    }

    if (section) {
      setActiveSection(section.id, ensureIndicatorVisible);
    }
  };

  const navigateToSection = (sectionId) => {
    if (!sectionIds.has(sectionId)) {
      return;
    }

    const currentSection = findSectionAtReadingLine();
    const isAtPageBottom =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 1;
    const lastSection = sections[sections.length - 1];
    const targetIsCurrent =
      (currentSection && currentSection.id === sectionId) ||
      (isAtPageBottom && lastSection && lastSection.id === sectionId);

    window.clearTimeout(pendingNavigationTimer);
    pendingNavigationTarget = targetIsCurrent ? null : sectionId;
    setActiveSection(sectionId, true);

    if (pendingNavigationTarget) {
      pendingNavigationTimer = window.setTimeout(() => {
        clearPendingNavigation();
        updateActiveSection();
      }, 2400);
    }
  };

  document.querySelectorAll("a[href^='#']").forEach((link) => {
    const sectionId = link.hash.slice(1);

    if (sectionIds.has(sectionId)) {
      link.addEventListener("click", () => navigateToSection(sectionId));
    }
  });

  let activeUpdateScheduled = false;
  const scheduleActiveSectionUpdate = () => {
    if (activeUpdateScheduled) {
      return;
    }

    activeUpdateScheduled = true;
    window.requestAnimationFrame(() => {
      updateActiveSection();
      activeUpdateScheduled = false;
    });

    if (pendingNavigationTarget) {
      window.clearTimeout(pendingNavigationTimer);
      pendingNavigationTimer = window.setTimeout(() => {
        clearPendingNavigation();
        updateActiveSection();
      }, 220);
    }
  };

  window.addEventListener("scroll", scheduleActiveSectionUpdate, {
    passive: true,
  });
  window.addEventListener("scrollend", () => {
    if (pendingNavigationTarget) {
      clearPendingNavigation();
      updateActiveSection();
    }
  });

  if ("IntersectionObserver" in window) {
    let activeSectionObserver;

    const observeActiveSection = () => {
      if (activeSectionObserver) {
        activeSectionObserver.disconnect();
      }

      const viewportHeight = window.innerHeight;
      const readingLine = Math.min(
        Math.ceil(header.getBoundingClientRect().bottom + readingLineOffset),
        viewportHeight - 1,
      );
      const bottomInset = Math.max(0, viewportHeight - readingLine - 1);

      activeSectionObserver = new IntersectionObserver(
        () => updateActiveSection(),
        {
          rootMargin: `-${readingLine}px 0px -${bottomInset}px 0px`,
          threshold: 0,
        },
      );

      sections.forEach((section) => activeSectionObserver.observe(section));
      updateActiveSection(true);
    };

    observeActiveSection();
    window.addEventListener("resize", observeActiveSection, { passive: true });
  } else {
    window.addEventListener("resize", scheduleActiveSectionUpdate, {
      passive: true,
    });
    updateActiveSection();
  }

  const initialSectionId = window.location.hash.slice(1);
  if (sectionIds.has(initialSectionId)) {
    setActiveSection(initialSectionId);
  } else {
    updateActiveSection();
  }

  const revealTargets = Array.from(document.querySelectorAll("[data-reveal]"));

  if (!reduceMotion && "IntersectionObserver" in window && revealTargets.length) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      {
        rootMargin: "0px 0px -8% 0px",
        threshold: 0.12,
      },
    );

    revealTargets.forEach((target) => revealObserver.observe(target));
    document.documentElement.classList.add("reveal-ready");
  }

  const splitHomeTitle = () => {
    const title = document.querySelector("[data-split-text]");

    if (!title || reduceMotion) {
      return;
    }

    const words = Array.from(title.querySelectorAll(".inicio__titulo-palabra"));
    const label = words.map((word) => word.textContent.trim()).join(" ");

    if (!words.length || !label) {
      return;
    }

    const fragment = document.createDocumentFragment();
    let letterIndex = 0;

    words.forEach((word, wordIndex) => {
      const wordElement = document.createElement("span");
      wordElement.className = word.className;
      wordElement.setAttribute("aria-hidden", "true");

      Array.from(word.textContent).forEach((character) => {
        const letter = document.createElement("span");
        letter.className = "inicio__titulo-letra";
        letter.style.setProperty("--retraso-letra", `${letterIndex * 32}ms`);
        letter.textContent = character;
        wordElement.appendChild(letter);
        letterIndex += 1;
      });

      fragment.appendChild(wordElement);
      if (wordIndex < words.length - 1) {
        fragment.appendChild(document.createTextNode(" "));
      }
    });

    title.setAttribute("aria-label", label);
    title.replaceChildren(fragment);
    title.classList.add("inicio__titulo--dividido");
  };

  const initializeThreads = () => {
    const hero = document.querySelector(".inicio");
    const canvas = hero && hero.querySelector(".inicio__hilos");
    const visual = hero && hero.querySelector(".inicio__visual");

    if (!hero || !canvas || !visual) {
      return;
    }

    const context = canvas.getContext("2d", { alpha: true });

    if (!context) {
      return;
    }

    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const heroBounds = hero.getBoundingClientRect();
    const state = {
      width: 0,
      height: 0,
      pixelRatio: 1,
      frameId: 0,
      resizeFrameId: 0,
      visibilityFrameId: 0,
      heroVisible:
        heroBounds.bottom > -100 && heroBounds.top < window.innerHeight + 100,
      reduceMotion: motionPreference.matches,
    };

    const drawThreads = (time) => {
      if (!state.width || !state.height) {
        return;
      }

      const left = 0;
      const top = 0;
      const width = state.width;
      const height = state.height;

      context.setTransform(state.pixelRatio, 0, 0, state.pixelRatio, 0, 0);
      context.clearRect(0, 0, state.width, state.height);

      if (width <= 0 || height <= 0) {
        return;
      }

      context.save();
      context.beginPath();
      context.rect(left, top, width, height);
      context.clip();

      const goldGradient = context.createLinearGradient(
        left,
        top,
        left + width,
        top + height,
      );
      goldGradient.addColorStop(0, "rgba(212, 175, 55, 0.03)");
      goldGradient.addColorStop(0.28, "rgba(212, 175, 55, 0.4)");
      goldGradient.addColorStop(0.7, "rgba(212, 175, 55, 0.28)");
      goldGradient.addColorStop(1, "rgba(212, 175, 55, 0.02)");

      const secondaryGradient = context.createLinearGradient(
        left,
        top + height,
        left + width,
        top,
      );
      secondaryGradient.addColorStop(0, "rgba(198, 166, 107, 0.02)");
      secondaryGradient.addColorStop(0.48, "rgba(198, 166, 107, 0.32)");
      secondaryGradient.addColorStop(1, "rgba(198, 166, 107, 0.03)");

      const spacing = width / Math.max(12, Math.round(width / 22));
      const threadCount = Math.max(12, Math.round(width / spacing));
      const timeOffset = time * 0.00016;
      const sampleCount = 24;

      context.lineCap = "round";
      context.shadowColor = "rgba(212, 175, 55, 0.2)";
      context.shadowBlur = 3;

      for (let index = 0; index < threadCount; index += 1) {
        const phase = index * 0.72;
        const baseX = left + spacing * (index + 0.5);
        const amplitude = Math.max(4, width * (0.018 + (index % 4) * 0.004));

        context.beginPath();

        for (let sample = 0; sample <= sampleCount; sample += 1) {
          const progress = sample / sampleCount;
          const y = top + height * progress;
          const wave =
            Math.sin(progress * Math.PI * 2.4 + phase + timeOffset) *
              amplitude +
            Math.sin(
              progress * Math.PI * 4.1 - phase * 1.35 - timeOffset * 0.68,
            ) *
              amplitude *
              0.32;
          const x = baseX + wave;

          if (sample === 0) {
            context.moveTo(x, y);
          } else {
            context.lineTo(x, y);
          }
        }

        context.strokeStyle = index % 5 === 0 ? secondaryGradient : goldGradient;
        context.globalAlpha = index % 4 === 0 ? 0.68 : 0.52;
        context.lineWidth = index % 5 === 0 ? 0.85 : 0.62;
        context.stroke();
      }

      context.restore();
      context.globalAlpha = 1;
    };

    const canAnimate = () =>
      !state.reduceMotion &&
      state.heroVisible &&
      document.visibilityState === "visible";

    const stopAnimation = () => {
      if (state.frameId) {
        window.cancelAnimationFrame(state.frameId);
        state.frameId = 0;
      }
    };

    const animate = (time) => {
      state.frameId = 0;

      if (!canAnimate()) {
        return;
      }

      drawThreads(time);
      state.frameId = window.requestAnimationFrame(animate);
    };

    const syncAnimation = () => {
      hero.classList.toggle("inicio--en-pausa", !canAnimate());

      if (state.reduceMotion) {
        stopAnimation();
        drawThreads(0);
      } else if (canAnimate() && !state.frameId) {
        state.frameId = window.requestAnimationFrame(animate);
      } else if (!canAnimate()) {
        stopAnimation();
      }
    };

    const resizeCanvas = () => {
      state.resizeFrameId = 0;
      const heroBounds = hero.getBoundingClientRect();
      const visualBounds = visual.getBoundingClientRect();
      state.width = visualBounds.width;
      state.height = visualBounds.height;
      state.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.style.left = `${visualBounds.left - heroBounds.left}px`;
      canvas.style.top = `${visualBounds.top - heroBounds.top}px`;
      canvas.style.width = `${state.width}px`;
      canvas.style.height = `${state.height}px`;
      canvas.width = Math.max(1, Math.round(state.width * state.pixelRatio));
      canvas.height = Math.max(1, Math.round(state.height * state.pixelRatio));
      canvas.classList.add("is-active");
      drawThreads(0);
      syncAnimation();
    };

    const scheduleResize = () => {
      if (!state.resizeFrameId) {
        state.resizeFrameId = window.requestAnimationFrame(resizeCanvas);
      }
    };

    const updateHeroVisibility = (isVisible) => {
      state.heroVisible = isVisible;
      syncAnimation();
    };

    const scheduleVisibilityCheck = () => {
      if (state.visibilityFrameId) {
        return;
      }

      state.visibilityFrameId = window.requestAnimationFrame(() => {
        state.visibilityFrameId = 0;
        const bounds = hero.getBoundingClientRect();
        updateHeroVisibility(
          bounds.bottom > -100 && bounds.top < window.innerHeight + 100,
        );
      });
    };

    const updateMotionPreference = (event) => {
      state.reduceMotion = event.matches;
      syncAnimation();
    };

    window.addEventListener("resize", scheduleResize, { passive: true });
    document.addEventListener("visibilitychange", syncAnimation);

    if ("ResizeObserver" in window) {
      const resizeObserver = new ResizeObserver(scheduleResize);
      resizeObserver.observe(hero);
      resizeObserver.observe(visual);
    }

    if ("IntersectionObserver" in window) {
      const visibilityObserver = new IntersectionObserver(
        (entries) => {
          updateHeroVisibility(entries.some((entry) => entry.isIntersecting));
        },
        { rootMargin: "100px 0px" },
      );
      visibilityObserver.observe(hero);
    } else {
      window.addEventListener("scroll", scheduleVisibilityCheck, {
        passive: true,
      });
    }

    if (typeof motionPreference.addEventListener === "function") {
      motionPreference.addEventListener("change", updateMotionPreference);
    } else if (typeof motionPreference.addListener === "function") {
      motionPreference.addListener(updateMotionPreference);
    }

    resizeCanvas();
  };

  splitHomeTitle();
  initializeThreads();
})();
