"use client";

import { useTranslation } from "react-i18next";
import { smoothNavigate } from "./smoothNavigate";
import { ButtonLink } from "./Button";
import HeroTitle from "./hero/HeroTitle";
import HeroKnot from "./hero/HeroKnot";

export default function Hero() {
  const { t } = useTranslation();

  const handleClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (smoothNavigate(href)) {
      e.preventDefault();
    }
  };

  return (
    <section className="relative flex min-h-svh items-center overflow-hidden bg-page">
      <div className="mx-auto grid w-full max-w-7xl items-center gap-y-7 px-5 pt-28 pb-10 sm:px-6 lg:grid-cols-[54%_46%] lg:pt-24 lg:pb-8">
        <div className="hero-content @container relative z-10 mx-auto w-full max-w-2xl">
          <HeroTitle />
          <p className="hero-subtitle mt-5 max-w-[26rem] text-base leading-relaxed text-balance text-gray-300 sm:mt-7 sm:text-xl">
            {t("hero.subtitle")}
          </p>
          <div className="mt-7 flex flex-wrap gap-3 sm:mt-10 sm:gap-4">
            <div className="hero-action flex grow flex-col sm:grow-0">
              <ButtonLink
                href="#contact"
                size="lg"
                className="max-sm:px-3 max-sm:text-sm"
                onClick={(e) => handleClick(e, "#contact")}
              >
                {t("hero.ctaPrimary")}
              </ButtonLink>
            </div>
            <div className="hero-action flex grow flex-col sm:grow-0">
              <ButtonLink
                href="#portfolio"
                variant="outline"
                size="lg"
                className="max-sm:px-3 max-sm:text-sm"
                onClick={(e) => handleClick(e, "#portfolio")}
              >
                {t("hero.ctaSecondary")}
              </ButtonLink>
            </div>
          </div>
        </div>
        <HeroKnot />
      </div>
    </section>
  );
}
