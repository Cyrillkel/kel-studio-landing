"use client";

import { useWebGLScene } from "../useWebGLScene";

const loadKnot = () => import("./knot").then((module) => module.createKnot);

export default function HeroKnot() {
  const ref = useWebGLScene(loadKnot);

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
