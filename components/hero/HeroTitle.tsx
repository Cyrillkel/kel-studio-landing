"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import { useTranslation } from "react-i18next";

export default function HeroTitle() {
  const { t, i18n } = useTranslation();
  const words = useMemo(() => t("hero.titleWords", { returnObjects: true }) as string[], [t]);
  const lines = t("hero.titleLines", { returnObjects: true, word: words[0] }) as string[];
  const [typed, setTyped] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const size = i18n.language === "ru" ? "text-[8.1cqw]" : "text-[9.8cqw]";

  useEffect(() => {
    const title = heading.current;
    if (!title) return;

    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      // Leave the complete server-rendered title in place during the intro.
      const cycle = gsap.timeline({ paused: true, delay: 0.8, repeat: -1 });
      let time = 0;
      words.forEach((word, index) => {
        if (index % 2 === 0) {
          cycle.fromTo(title, { "--shine": "-20%" }, {
            "--shine": "120%", duration: 1.6, ease: "power2.inOut",
          }, time + 0.2);
        }

        time += 2.2;
        for (let end = word.length - 1; end >= 0; end--) {
          cycle.call(setTyped, [word.slice(0, end)], time += 0.04);
        }
        time += 0.2;
        const next = words[(index + 1) % words.length];
        for (let end = 1; end <= next.length; end++) {
          cycle.call(setTyped, [next.slice(0, end)], time += gsap.utils.random(0.06, 0.12));
        }
      });

      const observer = new IntersectionObserver(([entry]) => {
        cycle.paused(!entry.isIntersecting);
        title.toggleAttribute("data-typing", entry.isIntersecting);
      });
      observer.observe(title);
      return () => {
        observer.disconnect();
        title.removeAttribute("data-typing");
        setTyped(null);
      };
    });
    return () => media.revert();
  }, [words]);

  return (
    <h1
      ref={heading}
      aria-label={lines.join(" ")}
      className={`hero-heading font-heading font-bold leading-[1.16] tracking-[-0.045em] text-white ${size}`}
    >
      {lines.map((line, index) => (
        <span key={line} className="-mb-[0.2em] block overflow-hidden pb-[0.2em]">
          <span className="hero-line block">
            {index === 1 ? (
              <span className="hero-word">{typed === null ? line : t("hero.titleLines.1", { word: typed })}</span>
            ) : line}
            {index < lines.length - 1 && " "}
          </span>
        </span>
      ))}
    </h1>
  );
}
