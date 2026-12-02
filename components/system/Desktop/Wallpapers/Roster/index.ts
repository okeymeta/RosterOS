/**
 * Our wallpaper: ember light on a warm dark field, moving slowly.
 *
 * 2D canvas on purpose. The stock galaxy is WebGL with a full shader pipeline
 * and a particle simulation, which is why a desktop sat at high GPU for an idle
 * screen. This paints a handful of soft blobs over a gradient at a capped frame
 * rate, stops when the tab is hidden, and stops entirely under reduced motion.
 * It runs on the device it is displayed on, so it costs us nothing to serve.
 */
const EMBERS = 34;

const Roster = async (el?: HTMLElement | null): Promise<void> => {
  if (!el) return;

  const canvas = document.createElement("canvas");

  canvas.height = window.innerHeight;
  canvas.width = window.innerWidth;
  canvas.style.height = "100%";
  canvas.style.inset = "0";
  canvas.style.position = "absolute";
  canvas.style.width = "100%";
  el.appendChild(canvas);

  const context = canvas.getContext("2d");

  if (!context) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const speed = reduced ? 0 : 1;
  const embers = Array.from({ length: EMBERS }, () => ({
    drift: 0.25 + Math.random() * 0.55,
    radius: 60 + Math.random() * 220,
    x: Math.random(),
    y: Math.random(),
  }));

  let frame = 0;
  let raf = 0;

  const paint = (): void => {
    const { height, width } = canvas;

    context.clearRect(0, 0, width, height);
    context.fillStyle = "#0B0908";
    context.fillRect(0, 0, width, height);

    const t = frame / 60;

    embers.forEach((ember, i) => {
      const x = (((ember.x + t * 0.006 * ember.drift) % 1) + 1) % 1;
      const y = ember.y + Math.sin(t * 0.12 * ember.drift + i) * 0.02;
      const grd = context.createRadialGradient(x * width, y * height, 0, x * width, y * height, ember.radius);

      grd.addColorStop(0, i % 3 === 0 ? "rgba(228,87,63,0.34)" : "rgba(186,104,66,0.20)");
      grd.addColorStop(1, "rgba(11,9,8,0)");
      context.fillStyle = grd;
      context.beginPath();
      context.arc(x * width, y * height, ember.radius, 0, Math.PI * 2);
      context.fill();
    });
  };

  const loop = (): void => {
    paint();
    frame += 1 * speed;
    raf = window.requestAnimationFrame(loop);
  };

  const start = (): void => {
    if (!raf) loop();
  };

  const stop = (): void => {
    window.cancelAnimationFrame(raf);
    raf = 0;
  };

  const onVisibility = (): void => {
    if (document.hidden) stop();
    else start();
  };

  paint();

  if (!reduced) {
    start();
    document.addEventListener("visibilitychange", onVisibility);
  }

  window.WallpaperDestroy = () => {
    stop();
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.remove();
  };
};

export default Roster;
