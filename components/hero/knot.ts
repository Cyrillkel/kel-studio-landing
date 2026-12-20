import {
  InstancedMesh,
  MathUtils,
  PerspectiveCamera,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from "three";
import { fragmentShader, vertexShader } from "./knotShaders";

export function createKnot(canvas: HTMLCanvasElement, context: WebGL2RenderingContext, mobile: boolean) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  const camera = new PerspectiveCamera(32, 1, 0.1, 30);
  camera.position.z = 14.5;

  // One draw for five ribbons. The shader wraps the UV grid around the knot.
  const grid = new PlaneGeometry(1, 1, mobile ? 156 : 240, 24);
  const time = { value: 0 };
  const focus = { value: 0 };
  const pointer = new Vector2();
  const target = new Vector2();
  let targetFocus = 0;
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { uTime: time, uPointer: { value: pointer }, uFocus: focus },
  });
  const knot = new InstancedMesh(grid, material, 5);
  knot.frustumCulled = false;

  let frame = 0;
  let previous = 0;
  let running = false;
  let slowFrames = 0;
  let stopped = false;
  const reducedSize = 768;
  let limit = mobile ? reducedSize : 1200;
  let interval = 1000 / (mobile ? 30 : 60);
  // MSAA smooths triangle coverage. Supersample the reflections as well.
  const minRatio = context.getContextAttributes()?.antialias ? 1.5 : 2;

  function resize() {
    const pixels = Math.round(canvas.clientWidth * MathUtils.clamp(window.devicePixelRatio, minRatio, 2));
    const size = Math.min(pixels, limit);
    if (size && size !== canvas.width) renderer.setSize(size, size, false);
  }

  function move(event: PointerEvent) {
    // A swipe sends pointermove before the browser takes over scrolling.
    if (event.pointerType !== "mouse") return;
    const rect = canvas.getBoundingClientRect();
    const x = 2 * (event.clientX - rect.left) / rect.width - 1;
    const y = 2 * (event.clientY - rect.top) / rect.height - 1;
    // Keep a gentle response over the copy and a much wider arc over the knot.
    const viewportX = 2 * event.clientX / window.innerWidth - 1;
    target.set(0.67 * Math.tanh(1.4 * x) + 0.25 * viewportX, Math.tanh(1.2 * y));
    targetFocus = 1 - MathUtils.smoothstep(Math.hypot(x, y), 0.62, 1.35);
  }

  function reset() {
    target.set(0, 0);
    targetFocus = 0;
  }

  function leave(event: PointerEvent) {
    if (event.pointerType === "mouse") reset();
  }

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    const elapsed = previous ? now - previous : 0;
    if (previous && elapsed < interval - 1) return;
    previous = now;

    // Keep the drawing buffer larger than the displayed knot even at 30 fps.
    slowFrames = elapsed > 50 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames >= 18 && limit > reducedSize) {
      limit = reducedSize;
      interval = 1000 / 30;
      slowFrames = 0;
      resize();
    }

    const dt = Math.min(elapsed, 66) / 1000;
    time.value += dt;
    pointer.lerp(target, 1 - Math.exp(-7 * dt));
    focus.value = MathUtils.damp(focus.value, targetFocus, 4.5, dt);
    renderer.render(knot, camera);
    if (elapsed === 0) canvas.style.backgroundImage = "none";
  }

  const observer = new ResizeObserver(resize);
  function setActive(active: boolean) {
    if (stopped || active === running) return;
    running = active;
    if (active) {
      previous = 0;
      resize();
      observer.observe(canvas);
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("pointercancel", leave);
      window.addEventListener("blur", reset);
      document.documentElement.addEventListener("pointerleave", leave);
      frame = requestAnimationFrame(draw);
    } else {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointercancel", leave);
      window.removeEventListener("blur", reset);
      document.documentElement.removeEventListener("pointerleave", leave);
      reset();
    }
  }

  function stop() {
    setActive(false);
    stopped = true;
    canvas.style.removeProperty("background-image");
    canvas.width = 1;
    canvas.height = 1;
  }
  canvas.addEventListener("webglcontextlost", stop);

  return {
    setActive,
    dispose() {
      canvas.removeEventListener("webglcontextlost", stop);
      stop();
      knot.dispose();
      material.dispose();
      grid.dispose();
      renderer.dispose();
    },
  };
}
