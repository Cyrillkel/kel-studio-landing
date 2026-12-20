import {
  DoubleSide,
  InstancedMesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  WebGLRenderer,
} from "three";
import { fragmentShader, vertexShader } from "./shaders";

export function createAtom(canvas: HTMLCanvasElement, context: WebGL2RenderingContext, mobile: boolean) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  const scene = new Scene();
  const camera = new PerspectiveCamera(33, 1, .1, 20);
  camera.position.z = 10;

  const time = { value: 0 };
  const pointer = new Vector2();
  const target = new Vector2();
  function material(part: "mark" | "electrons" | "paths") {
    const transparent = part === "paths";
    return new ShaderMaterial({
      vertexShader, fragmentShader,
      uniforms: {
        uTime: time, uPointer: { value: pointer },
        uMark: { value: part === "mark" }, uOrbit: { value: transparent },
      },
      transparent, depthWrite: !transparent,
      ...(transparent && { side: DoubleSide, forceSinglePass: true }),
    });
  }

  // The three trails and four halos share the depth buffer of the solid parts.
  const meshes = [
    new InstancedMesh(new PlaneGeometry(), material("mark"), 6),
    new InstancedMesh(new SphereGeometry(1, 36, 24), material("electrons"), 3),
    new InstancedMesh(new PlaneGeometry(1, 1, 160, 1), material("paths"), 7),
  ];
  for (const mesh of meshes) {
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  function resize() {
    const size = Math.min(canvas.clientWidth * 2, mobile ? 420 : 768);
    if (size && size !== canvas.width) renderer.setSize(size, size, false);
  }

  function move(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    const { left, top, width } = canvas.getBoundingClientRect();
    target.set(
      Math.tanh((event.clientX - left - width / 2) / width),
      Math.tanh((event.clientY - top - width / 2) / width)
    );
  }

  function reset() {
    target.set(0, 0);
  }

  const observer = new ResizeObserver(resize);
  const interval = 1000 / (mobile ? 30 : 60);
  let previous = 0;
  let frame = 0;
  let running = false;
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    if (previous && now - previous < interval - 1) return;
    const dt = previous ? Math.min(now - previous, 66) / 1000 : 0;
    pointer.lerp(target, 1 - Math.exp(-5 * dt));
    time.value += dt;
    renderer.render(scene, camera);
    if (!previous) canvas.style.backgroundImage = "none";
    previous = now;
  }

  function setActive(active: boolean) {
    if (running === active) return;
    running = active;
    if (active) {
      previous = 0;
      resize();
      observer.observe(canvas);
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("blur", reset);
      document.documentElement.addEventListener("pointerleave", reset);
      frame = requestAnimationFrame(draw);
    } else {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("blur", reset);
      document.documentElement.removeEventListener("pointerleave", reset);
      reset();
    }
  }

  return {
    setActive,
    dispose() {
      setActive(false);
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
      renderer.dispose();
    },
  };
}
