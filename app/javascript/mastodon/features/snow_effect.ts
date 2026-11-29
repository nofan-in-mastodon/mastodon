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
  root.append(canvas, button);
  document.body.append(root);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const labels = document.body.dataset;
  let enabled = true;
  let destroyed = false;
  let frame: number | undefined;
  let lastTime = 0;
  let width = 0;
  let height = 0;
  let particles: {
    x: number;
    y: number;
    radius: number;
    speed: number;
    drift: number;
  }[] = [];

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
    context.clearRect(0, 0, width, height);
    context.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const particle of particles) {
      particle.y += particle.speed * elapsed;
      particle.x += particle.drift * elapsed;
      if (particle.y > height + 5) particle.y = -5;
      if (particle.x > width + 5) particle.x = -5;
      if (particle.x < -5) particle.x = width + 5;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      context.fill();
    }
    frame = window.requestAnimationFrame(animate);
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    particles = Array.from({ length: width < 600 ? 30 : 70 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 1 + Math.random() * 2,
      speed: 12 + Math.random() * 24,
      drift: -6 + Math.random() * 12,
    }));
  }

  function update() {
    canvas.hidden = !enabled || reducedMotion.matches;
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
    button.removeEventListener('click', toggle);
    window.removeEventListener('resize', resize);
    window.removeEventListener('storage', syncPreference);
    document.removeEventListener('visibilitychange', update);
    reducedMotion.removeEventListener('change', update);
    root.remove();
  };
}
