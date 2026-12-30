(() => {
  "use strict";

  const sections = Array.from(document.querySelectorAll("main > section[id]"));
  const navigationLinks = Array.from(
    document.querySelectorAll(".navegacion a[href^='#']"),
  );
  const header = document.querySelector(".encabezado");
  const sectionIds = new Set(sections.map((section) => section.id));

  const setActiveSection = (sectionId) => {
    if (!sectionIds.has(sectionId)) {
      return;
    }

    navigationLinks.forEach((link) => {
      if (link.hash.slice(1) === sectionId) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  };

  const findSectionAtReadingLine = () => {
    const readingLine = header.getBoundingClientRect().bottom + 24;

    return sections.find((section) => {
      const bounds = section.getBoundingClientRect();
      return bounds.top <= readingLine && bounds.bottom > readingLine;
    });
  };

  const updateActiveSection = () => {
    const isAtPageBottom =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 1;
    const section = isAtPageBottom
      ? sections[sections.length - 1]
      : findSectionAtReadingLine();

    if (section) {
      setActiveSection(section.id);
    }
  };

  document.querySelectorAll("a[href^='#']").forEach((link) => {
    const sectionId = link.hash.slice(1);

    if (sectionIds.has(sectionId)) {
      link.addEventListener("click", () => setActiveSection(sectionId));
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
  };

  window.addEventListener("scroll", scheduleActiveSectionUpdate, {
    passive: true,
  });

  if ("IntersectionObserver" in window) {
    let activeSectionObserver;

    const observeActiveSection = () => {
      if (activeSectionObserver) {
        activeSectionObserver.disconnect();
      }

      const viewportHeight = window.innerHeight;
      const readingLine = Math.min(
        Math.ceil(header.getBoundingClientRect().height + 24),
        viewportHeight - 1,
      );
      const bottomInset = Math.max(0, viewportHeight - readingLine - 1);

      activeSectionObserver = new IntersectionObserver(updateActiveSection, {
        rootMargin: `-${readingLine}px 0px -${bottomInset}px 0px`,
        threshold: 0,
      });

      sections.forEach((section) => activeSectionObserver.observe(section));
      updateActiveSection();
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

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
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

    document.documentElement.classList.add("reveal-ready");
    revealTargets.forEach((target) => revealObserver.observe(target));
  }
})();
