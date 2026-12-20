"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Each opaque section needs its own background. Share one set of flakes
// across the visible sections so they cross the seams without restarting.
type Flake = {
  x: number;
  y: number;
  r: number; // radius, px
  speed: number; // px per second, down
  sway: number; // px to each side
  freq: number; // sways per second
  phase: number;
  alpha: number;
};

const AREA_PER_FLAKE = 18_000; // px² of screen per flake
const MIN_FLAKES = 24;
const MAX_FLAKES = 80;
const WIND = 4; // px per second to the right, so the snow drifts a little

function makeFlake(width: number, height: number): Flake {
  const r = 1 + Math.random() ** 2 * 2; // 1-3 px, most of them small
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    r,
    speed: 12 + r * 8 + Math.random() * 8,
    sway: 6 + Math.random() * 18,
    freq: 0.12 + Math.random() * 0.22,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.22 + Math.random() * 0.34,
  };
}

// A soft round flake in the theme colour. The dot is drawn in white and then recoloured
// with "source-in", which keeps its alpha: a gradient to "transparent" would fade through
// transparent black and leave a grey rim.
function makeSprite(): HTMLCanvasElement {
  const color = getComputedStyle(document.documentElement).getPropertyValue("--snowflake").trim() || "#ffffff";
  const size = 32;
  const half = size / 2;
  const sprite = document.createElement("canvas");
  sprite.width = size;
  sprite.height = size;
  const ctx = sprite.getContext("2d");
  if (!ctx) return sprite;
  const glow = ctx.createRadialGradient(half, half, 0, half, half, half);
  glow.addColorStop(0, "rgb(255 255 255 / 1)");
  glow.addColorStop(0.4, "rgb(255 255 255 / 0.9)");
  glow.addColorStop(0.7, "rgb(255 255 255 / 0.35)");
  glow.addColorStop(1, "rgb(255 255 255 / 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  return sprite;
}

export default function Snowfall() {
  const pathname = usePathname();

  useEffect(() => {
    const content = document.getElementById("smooth-content");
    if (!content) return;

    // Sectioned pages, and the single main surface on blog and legal pages.
    const surfaces = content.querySelectorAll<HTMLElement>(
      ":scope > main > section, :scope > main > footer, :scope > div > main, :scope > div > footer"
    );
    const layers = new Map<Element, CanvasRenderingContext2D>();
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) {
          layers.get(target)?.canvas.remove();
          layers.delete(target);
          continue;
        }
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        canvas.setAttribute("aria-hidden", "true");
        canvas.className = "pointer-events-none absolute top-0 left-0 -z-1 w-full print:hidden";
        target.append(canvas);
        layers.set(target, ctx);
      }
    });
    for (const surface of surfaces) {
      surface.setAttribute("data-snow", "");
      observer.observe(surface);
    }

    let width = 0;
    let height = 0;
    const flakes: Flake[] = [];
    let sprite = makeSprite();
    let frame = 0;
    let last = performance.now();
    let time = 0;

    const resize = () => {
      // Keep the wrap distance stable while the mobile address bar slides.
      width = window.innerWidth;
      height = window.matchMedia("(pointer: coarse)").matches
        ? Math.max(window.innerHeight, window.screen.height)
        : window.innerHeight;
      const count = Math.round(Math.min(MAX_FLAKES, Math.max(MIN_FLAKES, (width * height) / AREA_PER_FLAKE)));
      while (flakes.length < count) flakes.push(makeFlake(width, height));
      flakes.length = count;
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      time += dt;
      // The transformed content tracks ScrollSmoother on desktop and native
      // scrolling on phones. Small, distant flakes travel less than near ones.
      const scroll = -content.getBoundingClientRect().top;
      const visible = Array.from(layers, ([surface, ctx]) => ({
        ctx, rect: surface.getBoundingClientRect(),
      }));
      const dpr = Math.min(window.devicePixelRatio, 1.5);
      for (const { ctx, rect } of visible) {
        // Bound the buffer to one viewport even on long articles.
        const h = Math.min(height, rect.height);
        const offset = Math.max(0, Math.min(-rect.top, rect.height - h));
        const { canvas } = ctx;
        const w = Math.round(rect.width * dpr);
        const rows = Math.round(h * dpr);
        if (canvas.width !== w || canvas.height !== rows) {
          canvas.width = w;
          canvas.height = rows;
          canvas.style.height = h + "px";
        }
        canvas.style.transform = "translateY(" + offset + "px)";
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, rect.width, h);
        ctx.translate(-rect.left, -rect.top - offset);
      }

      const period = height + 40;
      for (const flake of flakes) {
        flake.y += flake.speed * dt;
        flake.x += WIND * dt;
        if (flake.x > width + 20) flake.x -= width + 40;
        const x = flake.x + Math.sin(time * flake.freq * Math.PI * 2 + flake.phase) * flake.sway;
        const y = flake.y - scroll * (0.28 + flake.r * 0.18);
        const screenY = y - period * Math.floor((y + 20) / period);
        const size = flake.r * 4;
        for (const { ctx } of visible) {
          ctx.globalAlpha = flake.alpha;
          ctx.drawImage(sprite, x - size / 2, screenY - size / 2, size, size);
        }
      }
      frame = requestAnimationFrame(tick);
    };

    resize();
    frame = requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    const themeWatch = new MutationObserver(() => {
      sprite = makeSprite();
    });
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      themeWatch.disconnect();
      observer.disconnect();
      for (const { canvas } of layers.values()) canvas.remove();
      for (const surface of surfaces) surface.removeAttribute("data-snow");
    };
  }, [pathname]);

  return null;
}
