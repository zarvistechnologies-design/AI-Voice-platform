"use client";

import { useEffect } from "react";

export function HomeRevealObserver() {
  useEffect(() => {
    const root = document.querySelector(".home-design-four");
    if (!root || typeof window === "undefined") return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sections = [...root.querySelectorAll<HTMLElement>("main > section:not(.home-design-four__hero)")];
    if (!sections.length) return;

    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      sections.forEach((section) => {
        section.dataset.reveal = "visible";
      });
      return;
    }

    root.classList.add("has-reveal");

    const revealInViewOrAbove = () => {
      const viewportThreshold = window.innerHeight * 0.94;
      for (const section of sections) {
        if (section.dataset.reveal === "visible") continue;
        if (section.getBoundingClientRect().top <= viewportThreshold) {
          section.dataset.reveal = "visible";
          observer.unobserve(section);
        }
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const target = entry.target as HTMLElement;
          target.dataset.reveal = "visible";
          observer.unobserve(target);
        }
      },
      { rootMargin: "0px 0px -4% 0px", threshold: 0.02 },
    );

    const viewportThreshold = window.innerHeight * 0.94;
    sections.forEach((section) => {
      const rect = section.getBoundingClientRect();
      if (rect.top <= viewportThreshold) {
        section.dataset.reveal = "visible";
      } else {
        section.dataset.reveal = "pending";
        observer.observe(section);
      }
    });

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        revealInViewOrAbove();
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
      sections.forEach((section) => {
        if (section.dataset.reveal !== "visible") {
          section.dataset.reveal = "visible";
        }
      });
    };
  }, []);

  return null;
}
