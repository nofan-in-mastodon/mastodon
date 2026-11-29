import { createPickerImageLoader } from './image_loader';

describe('picker image scheduling', () => {
  let notify: IntersectionObserverCallback;
  let loader: ReturnType<typeof createPickerImageLoader>;
  let scroll: HTMLDivElement;

  const rect = (top: number, height = 20) =>
    ({
      top,
      bottom: top + height,
      left: 0,
      right: 20,
      width: 20,
      height,
    }) as DOMRect;

  function image(top: number) {
    const item = document.createElement('img');
    item.dataset.src = `https://media.example/${top}-${scroll.children.length}.png`;
    item.className = 'lazy';
    item.getBoundingClientRect = () => rect(top);
    item.decode = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(item, 'complete', { value: false });
    scroll.append(item);
    loader.observe(item);
    return item;
  }

  function visible(items: HTMLImageElement[]) {
    notify(
      items.map((target) => ({
        target,
        isIntersecting: true,
        boundingClientRect: rect(10),
        intersectionRatio: 1,
        intersectionRect: rect(10),
        rootBounds: rect(0, 100),
        time: 0,
      })),
      {} as IntersectionObserver,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'IntersectionObserver',
      vi.fn(function (callback: IntersectionObserverCallback) {
        notify = callback;
        return { observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() };
      }),
    );
    scroll = document.createElement('div');
    scroll.className = 'emoji-mart-scroll';
    scroll.getBoundingClientRect = () => rect(0, 100);
    document.body.append(scroll);
    loader = createPickerImageLoader();
  });

  afterEach(() => {
    loader.destroy();
    scroll.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('bounds requests across categories and starts the next visible image after a slot opens', async () => {
    const items = Array.from({ length: 20 }, () => image(10));
    visible(items);
    expect(items.filter((item) => item.hasAttribute('src'))).toHaveLength(16);
    items.at(0)?.dispatchEvent(new Event('load'));
    await Promise.resolve();
    expect(items.at(16)?.getAttribute('src')).toBe(items.at(16)?.dataset.src);
    expect(items.at(17)?.hasAttribute('src')).toBe(false);
  });

  it('preloads only the next screen with four slots, keeping room for visible images', () => {
    const near = Array.from({ length: 8 }, () => image(120));
    const far = image(1000);
    vi.advanceTimersByTime(180);
    expect(near.filter((item) => item.hasAttribute('src'))).toHaveLength(4);
    expect(far.hasAttribute('src')).toBe(false);
    const foreground = image(10);
    visible([foreground]);
    expect(foreground.getAttribute('src')).toBe(foreground.dataset.src);
  });

  it('does not preload nearby images when data saving is enabled', () => {
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { saveData: true },
    });
    const near = image(120);
    vi.advanceTimersByTime(180);
    expect(near.hasAttribute('src')).toBe(false);
    const foreground = image(10);
    visible([foreground]);
    expect(foreground.getAttribute('src')).toBe(foreground.dataset.src);
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: undefined,
    });
  });

  it('retries failed visible images after backoff, at most three times', () => {
    const item = image(10);
    visible([item]);
    for (const delay of [1000, 2000, 4000]) {
      item.dispatchEvent(new Event('error'));
      const setter = vi.spyOn(item, 'src', 'set');
      vi.advanceTimersByTime(delay - 1);
      expect(setter).not.toHaveBeenCalled();
      vi.advanceTimersByTime(181);
      expect(setter).toHaveBeenCalledOnce();
      setter.mockRestore();
    }
    item.dispatchEvent(new Event('error'));
    const setter = vi.spyOn(item, 'src', 'set');
    vi.advanceTimersByTime(10000);
    expect(setter).not.toHaveBeenCalled();
    setter.mockRestore();
  });

  it('cancels pending work on close and ignores late load callbacks', async () => {
    const items = [image(10), image(10), image(120)];
    visible(items.slice(0, 2));
    loader.destroy();
    items.at(0)?.dispatchEvent(new Event('load'));
    await Promise.resolve();
    vi.advanceTimersByTime(10000);
    expect(items.every((item) => !item.hasAttribute('src'))).toBe(true);
  });

  it('does not restart an in-flight image when a category rerenders', () => {
    const item = image(10);
    visible([item]);
    const setter = vi.spyOn(item, 'src', 'set');
    loader.unobserve(item);
    loader.observe(item);
    visible([item]);
    expect(setter).not.toHaveBeenCalled();
    setter.mockRestore();
  });

  it('loads a changed image URL on a reused category element', async () => {
    const item = image(10);
    visible([item]);
    item.dispatchEvent(new Event('load'));
    await Promise.resolve();
    item.dataset.src = 'https://media.example/replacement.png';
    loader.observe(item);
    visible([item]);
    expect(item.getAttribute('src')).toBe(item.dataset.src);
  });

  it('ignores a decode from a closed picker after it has been reopened', async () => {
    const item = image(10);
    let finishDecode: () => void = () => undefined;
    item.decode = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finishDecode = resolve;
          }),
      )
      .mockResolvedValue(undefined);
    visible([item]);
    item.dispatchEvent(new Event('load'));
    loader.destroy();
    loader.resume();
    loader.observe(item);
    visible([item]);
    finishDecode();
    await Promise.resolve();
    expect(item.classList.contains('lazy')).toBe(true);
    item.dispatchEvent(new Event('load'));
    await Promise.resolve();
    expect(item.classList.contains('lazy')).toBe(false);
  });
});
