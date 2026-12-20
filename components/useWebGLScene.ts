"use client";

import { useEffect, useRef } from "react";

type Scene = { setActive(active: boolean): void; dispose(): void };
type CreateScene = (canvas: HTMLCanvasElement, context: WebGL2RenderingContext, mobile: boolean) => Scene;

export function useWebGLScene(load: () => Promise<CreateScene>) {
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
    let scene: Scene | undefined;

    const update = () => {
      const active = visible && !document.hidden && motion.matches;
      if (scene) {
        scene.setActive(active);
      } else if (active && !started) {
        started = true;
        const context = canvas.getContext("webgl2", {
          alpha: true,
          antialias: true,
          powerPreference: "low-power",
          failIfMajorPerformanceCaveat: mobile,
        });
        if (!context) return;
        load().then((createScene) => {
          if (disposed || context.isContextLost()) return;
          scene = createScene(canvas, context, mobile);
          update();
        }).catch(() => {
          // The static first frame also covers a failed chunk or renderer load.
        });
      }
    };

    const lost = () => {
      scene?.setActive(false);
      canvas.style.removeProperty("background-image");
    };
    canvas.addEventListener("webglcontextlost", lost);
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
      canvas.removeEventListener("webglcontextlost", lost);
      scene?.dispose();
      canvas.style.removeProperty("background-image");
    };
  }, [load]);

  return ref;
}
