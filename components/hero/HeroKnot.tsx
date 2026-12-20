"use client";

import { useEffect, useRef } from "react";
import type { createKnot } from "./knot";

export default function HeroKnot() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;

    const motion = matchMedia("(prefers-reduced-motion: no-preference)");
    const mobile = matchMedia("(pointer: coarse)").matches;
    const device = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    if (device.connection?.saveData || (mobile && (device.hardwareConcurrency <= 4 || (device.deviceMemory ?? 4) < 4))) {
      return;
    }

    let visible = false;
    let started = false;
    let disposed = false;
    let knot: ReturnType<typeof createKnot> | undefined;

    const update = () => {
      const active = visible && !document.hidden && motion.matches;
      if (knot) {
        knot.setActive(active);
      } else if (active && !started) {
        started = true;
        const context = canvas.getContext("webgl2", {
          alpha: true,
          antialias: true,
          powerPreference: "low-power",
          failIfMajorPerformanceCaveat: mobile,
        });
        if (!context) return;
        import("./knot").then(({ createKnot }) => {
          if (disposed || context.isContextLost()) return;
          knot = createKnot(canvas, context, mobile);
          update();
        }).catch(() => {
          // The static first frame also covers a failed chunk or renderer load.
        });
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(canvas);
    motion.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      disposed = true;
      observer.disconnect();
      motion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
      knot?.dispose();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative aspect-square w-[min(100%,44svh,28rem)] justify-self-center lg:w-[min(105%,76svh)]"
    >
      <div className="glow-wash absolute -inset-1/4 opacity-70 [--glow-end:65%]" />
      <canvas
        ref={ref}
        width={1}
        height={1}
        className="relative block size-full bg-[url('/hero-knot.webp')] bg-contain bg-no-repeat"
      />
    </div>
  );
}
