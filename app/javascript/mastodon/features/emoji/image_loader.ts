// Per-picker scheduling, inspired by wxwmoe/mastodon's AGPL-3.0 picker loader.
// Keep the picker/category logic intact; only its image observer is replaced.
const MAX_PENDING = 16;
const MAX_BACKGROUND = 4;
const RETRY_DELAYS = [1000, 2000, 4000];

export function createPickerImageLoader() {
  let observer: IntersectionObserver | undefined;
  let scroll: HTMLElement | null = null;
  let stopped = false;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  const images = new Set<HTMLImageElement>();
  const visible = new Set<HTMLImageElement>();
  const completed = new WeakMap<HTMLImageElement, string>();
  const sources = new WeakMap<HTMLImageElement, string>();
  const pending = new Map<HTMLImageElement, () => void>();
  const retries = new Map<HTMLImageElement, { attempt: number; due: number }>();

  function clearIdle() {
    clearTimeout(idleTimer);
    idleTimer = undefined;
  }

  function schedule() {
    if (stopped || idleTimer !== undefined || document.hidden) return;
    idleTimer = setTimeout(() => {
      idleTimer = undefined;
      drain();
    }, 180);
  }

  function load(image: HTMLImageElement, background: boolean, attempt: number) {
    const url = image.dataset.src;
    if (!url || !image.isConnected || pending.has(image)) return;
    image.fetchPriority = background ? 'low' : 'auto';
    const finish = (success: boolean) => {
      if (pending.get(image) !== cleanup) return;
      cleanup();
      pending.delete(image);
      if (success || attempt >= RETRY_DELAYS.length) {
        retries.delete(image);
        completed.set(image, url);
        image.classList.remove('lazy');
        observer?.unobserve(image);
      } else {
        retries.set(image, {
          attempt: attempt + 1,
          due: Date.now() + (RETRY_DELAYS[attempt] ?? 4000),
        });
      }
      drain();
    };
    const onLoad = () => {
      void image.decode().then(
        () => { finish(true); },
        () => { finish(false); },
      );
    };
    const onError = () => {
      finish(false);
    };
    const cleanup = () => {
      image.removeEventListener('load', onLoad);
      image.removeEventListener('error', onError);
    };
    pending.set(image, cleanup);
    sources.set(image, url);
    image.addEventListener('load', onLoad);
    image.addEventListener('error', onError);
    // Retry the same resource without a cache-busting URL or extra requests.
    image.src = url;
    if (image.complete && image.naturalWidth > 0) onLoad();
  }

  function eligible(image: HTMLImageElement) {
    return (
      image.isConnected &&
      completed.get(image) !== image.dataset.src &&
      !pending.has(image)
    );
  }

  function drain() {
    if (stopped) return;
    for (const image of images) {
      if (!image.isConnected) {
        images.delete(image);
        visible.delete(image);
        retries.delete(image);
        observer?.unobserve(image);
      }
    }
    // New visible pictures take precedence over retries and all preloading.
    for (const image of visible) {
      if (pending.size >= MAX_PENDING) break;
      if (eligible(image) && !retries.has(image)) load(image, false, 0);
    }
    const view = scroll?.getBoundingClientRect();
    const connection = (
      navigator as Navigator & {
        connection?: { saveData?: boolean };
      }
    ).connection;
    if (view && !document.hidden) {
      for (const image of images) {
        if (pending.size >= MAX_BACKGROUND) break;
        if (!eligible(image)) continue;
        const rect = image.getBoundingClientRect();
        const nearby =
          rect.width > 0 &&
          rect.height > 0 &&
          rect.bottom > view.top &&
          rect.top < view.bottom + view.height;
        const retry = retries.get(image);
        if (retry) {
          if (retry.due <= Date.now() && (visible.has(image) || nearby)) {
            load(image, !visible.has(image), retry.attempt);
          }
        } else if (nearby && !connection?.saveData) {
          load(image, true, 0);
        }
      }
    }
    if (
      [...retries.keys()].some((image) => {
        if (!eligible(image)) return false;
        const rect = image.getBoundingClientRect();
        return (
          visible.has(image) ||
          (view &&
            rect.height > 0 &&
            rect.bottom > view.top &&
            rect.top < view.bottom + view.height)
        );
      })
    )
      schedule();
  }

  function start(image: HTMLImageElement) {
    if (observer) return;
    scroll = image.closest<HTMLElement>('.emoji-mart-scroll');
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const target = entry.target as HTMLImageElement;
          if (entry.isIntersecting) visible.add(target);
          else visible.delete(target);
        }
        drain();
        schedule();
      },
      { root: scroll },
    );
    scroll?.addEventListener('scroll', schedule, { passive: true });
    document.addEventListener('visibilitychange', schedule);
  }

  return {
    resume() {
      stopped = false;
    },
    observe(image: HTMLImageElement) {
      if (stopped || completed.get(image) === image.dataset.src) return;
      if (pending.has(image) && sources.get(image) !== image.dataset.src) {
        pending.get(image)?.();
        pending.delete(image);
        image.removeAttribute('src');
        retries.delete(image);
      }
      start(image);
      images.add(image);
      observer?.observe(image);
      schedule();
    },
    unobserve(image: HTMLImageElement) {
      observer?.unobserve(image);
      images.delete(image);
      visible.delete(image);
      // React updates may immediately re-observe the same image. Do not cancel
      // a live request just because a category rerendered.
      if (!pending.has(image)) retries.delete(image);
    },
    destroy() {
      stopped = true;
      clearIdle();
      observer?.disconnect();
      scroll?.removeEventListener('scroll', schedule);
      document.removeEventListener('visibilitychange', schedule);
      observer = undefined;
      scroll = null;
      for (const [image, cleanup] of pending) {
        cleanup();
        image.removeAttribute('src');
      }
      pending.clear();
      images.clear();
      visible.clear();
      retries.clear();
    },
  };
}
