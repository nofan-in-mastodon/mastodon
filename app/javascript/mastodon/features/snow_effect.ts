import type { Snowflake } from './snow_effect_webgpu';
import { createWebGpuSnow } from './snow_effect_webgpu';

import './snow_effect.scss';

const PREFERENCE_KEY = 'snowVisible';
const ROOT_ID = 'nofan-snow';

export function setupSnowEffect() {
  if (
    document.body.dataset.nofanSnowEnabled !== 'true' ||
    document.getElementById(ROOT_ID)
  ) {
    return () => undefined;
  }

  const canvas = document.createElement('canvas');
  const maybeContext = canvas.getContext('2d');
  if (!maybeContext) return () => undefined;
  const context = maybeContext;

  const root = document.createElement('div');
  root.id = ROOT_ID;
  root.className = 'nofan-snow';
  canvas.className = 'nofan-snow__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'nofan-snow__toggle';
  button.textContent = '❄️';
  const gpuCanvas = canvas.cloneNode() as HTMLCanvasElement;
  root.append(canvas, gpuCanvas, button);
  document.body.append(root);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const labels = document.body.dataset;
  let enabled = true;
  let destroyed = false;
  let frame: number | undefined;
  let lastTime = 0;
  let width = 0;
  let height = 0;
  let particles: Snowflake[] = [];
  let sprites: HTMLCanvasElement[] | undefined;
  let gpu: Awaited<ReturnType<typeof createWebGpuSnow>>;
  let triedGpu = false;
  let simulationTime = 0;

  function createSprites() {
    return Array.from({ length: 33 }, (_, i) => {
      const depth = 1 + i / 4;
      const sprite = document.createElement('canvas');
      sprite.width = sprite.height = 40;
      const brush = sprite.getContext('2d');
      if (!brush) return sprite;
      const gradient = brush.createRadialGradient(20, 20, 0, 20, 20, 20);
      for (let step = 0; step <= 12; step++) {
        const distance = step / 12;
        const alpha = (1 - distance ** depth) * (1 - depth / 9);
        gradient.addColorStop(distance, `rgba(255, 255, 255, ${alpha})`);
      }
      brush.fillStyle = gradient;
      brush.fillRect(0, 0, 40, 40);
      return sprite;
    });
  }

  function switchToCanvas() {
    const renderer = gpu;
    gpu = undefined;
    renderer?.destroy();
    update();
  }

  async function startGpu() {
    triedGpu = true;
    try {
      const renderer = await createWebGpuSnow(gpuCanvas);
      if (!renderer) return;
      if (destroyed) {
        renderer.destroy();
        return;
      }
      gpu = renderer;
      renderer.setParticles(particles);
      void renderer.lost.then(() => {
        if (gpu === renderer) switchToCanvas();
      });
      update();
    } catch {
      switchToCanvas();
    }
  }

  function readPreference() {
    try {
      return localStorage.getItem(PREFERENCE_KEY) !== '0';
    } catch {
      return true;
    }
  }

  function active() {
    return !destroyed && enabled && !reducedMotion.matches && !document.hidden;
  }

  function stop() {
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    frame = undefined;
    lastTime = 0;
  }

  function animate(now: number) {
    frame = undefined;
    if (!active()) return;
    const elapsed = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0;
    lastTime = now;
    simulationTime += elapsed;
    const wind = Math.sin(simulationTime / 11.905) * 0.03;

    if (gpu) {
      try {
        gpu.draw(width, height, elapsed, wind);
      } catch {
        switchToCanvas();
      }
    } else {
      const images = (sprites ??= createSprites());
      context.clearRect(0, 0, width, height);
      for (const flake of particles) {
        flake.vx += wind * elapsed;
        flake.x += flake.vx * elapsed;
        flake.y += flake.vy * elapsed;
        if (flake.y > height + flake.diameter) flake.y = -flake.diameter;
        if (flake.x > width + flake.diameter) flake.x = -flake.diameter;
        if (flake.x < -flake.diameter) flake.x = width + flake.diameter;
        const sprite = images[Math.round((flake.depth - 1) * 4)];
        if (sprite) {
          const radius = flake.diameter / 2;
          context.drawImage(
            sprite,
            flake.x - radius,
            flake.y - radius,
            flake.diameter,
            flake.diameter,
          );
        }
      }
    }
    frame ??= window.requestAnimationFrame(animate);
  }

  function resize() {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    for (const layer of [canvas, gpuCanvas]) {
      layer.width = Math.round(width * scale);
      layer.height = Math.round(height * scale);
    }
    context.setTransform(scale, 0, 0, scale, 0, 0);
    const count = Math.min(
      440,
      Math.max(24, Math.round(width * height * 0.0006)),
    );
    particles = Array.from({ length: count }, () => {
      const depth =
        Math.random() > 0.95 ? 1 + Math.random() : 6 + Math.random() * 3;
      const large = Math.random() > 0.92;
      const size = large ? 10 + Math.random() * 5 : 5 + Math.random() * 3.5;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: Math.random() * 20 - 10,
        vy: 12 + Math.random() * 24,
        diameter: (size * (1 + depth / 90)) / 2,
        depth,
      };
    });
    try {
      gpu?.setParticles(particles);
    } catch {
      switchToCanvas();
    }
  }

  function update() {
    const show = enabled && !reducedMotion.matches;
    canvas.hidden = !show || Boolean(gpu);
    gpuCanvas.hidden = !show || !gpu;
    button.disabled = reducedMotion.matches;
    button.setAttribute(
      'aria-pressed',
      String(enabled && !reducedMotion.matches),
    );
    const label = reducedMotion.matches
      ? (labels.nofanSnowReducedMotion ??
        'Snow is paused because reduced motion is enabled.')
      : enabled
        ? (labels.nofanSnowDisable ?? 'Disable snow')
        : (labels.nofanSnowEnable ?? 'Enable snow');
    button.setAttribute('aria-label', label);
    button.title = label;
    if (active()) {
      if (!triedGpu) void startGpu();
      frame ??= window.requestAnimationFrame(animate);
    } else {
      stop();
    }
  }

  function toggle() {
    enabled = !enabled;
    try {
      localStorage.setItem(PREFERENCE_KEY, enabled ? '1' : '0');
    } catch {
      // The switch still works when browser storage is unavailable.
    }
    update();
  }

  function syncPreference(event: StorageEvent) {
    if (event.key === PREFERENCE_KEY || event.key === null) {
      enabled = readPreference();
      update();
    }
  }

  enabled = readPreference();
  resize();
  update();
  button.addEventListener('click', toggle);
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('storage', syncPreference);
  document.addEventListener('visibilitychange', update);
  reducedMotion.addEventListener('change', update);

  return () => {
    destroyed = true;
    stop();
    const renderer = gpu;
    gpu = undefined;
    renderer?.destroy();
    button.removeEventListener('click', toggle);
    window.removeEventListener('resize', resize);
    window.removeEventListener('storage', syncPreference);
    document.removeEventListener('visibilitychange', update);
    reducedMotion.removeEventListener('change', update);
    root.remove();
  };
}
