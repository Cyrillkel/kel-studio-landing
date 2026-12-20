"use client";

import { useWebGLScene } from "./useWebGLScene";

const loadAtom = () => import("./atom/scene").then((module) => module.createAtom);

export default function AmbientAtom() {
  const ref = useWebGLScene(loadAtom);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative mx-auto mb-4 aspect-square w-40 sm:w-48 xl:absolute xl:top-12 xl:left-[max(0px,50%_-_54rem)] xl:w-[min(27rem,50%_-_27rem)]"
    >
      <canvas
        ref={ref}
        width={1}
        height={1}
        className="block size-full bg-[url('/contact-atom.webp')] bg-contain bg-no-repeat"
      />
    </div>
  );
}
