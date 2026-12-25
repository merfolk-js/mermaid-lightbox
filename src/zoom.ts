import type { LightboxShown, LightboxZoom } from './lightbox';
import { type ZoomRange, canZoom, clampScale, stepScale, zoomRange } from './zoom-scale';

export interface ZoomText {
  /** Accessible name of the group of buttons. */
  group: string;
  zoomIn: string;
  zoomOut: string;
  fit: string;
  /** What a screen reader hears after a zoom: the scale as a percentage of the natural size. */
  level: (percent: number) => string;
}

export interface ZoomOptions {
  /** The largest scale the reader can zoom to. An image stops at 1. Default 4. */
  max?: number;
  text?: Partial<ZoomText>;
}

const DEFAULT_TEXT: ZoomText = {
  group: 'Zoom',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fit: 'Fit to view',
  level: (percent) => `${percent}%`,
};

const DEFAULT_MAX = 4;

/** How long a button or key press takes to reach its scale, in milliseconds. */
const GLIDE = 180;

/** A pause this long means the zoom has settled, so a run of presses is announced once. */
const SETTLE = 400;

/** Scales this close look the same, so there is nothing to glide between. */
const SAME_SCALE = 0.0005;

/** Close enough to fit that the fit button would seem to do nothing. */
const AT_FIT = 0.005;

/** A point of the content, as fractions of its width and height. */
interface Anchor {
  fx: number;
  fy: number;
}

/**
 * Zoom for the enlarged view: pass `zoom()` as the `zoom` option of
 * `enhanceMermaid()`, `enhanceImages()` or `enhanceLightbox()`, and load
 * `zoom.css` beside `style.css`.
 */
export function zoom(options: ZoomOptions = {}): LightboxZoom {
  const text = { ...DEFAULT_TEXT, ...options.text };

  return (dialog) => {
    const doc = dialog.ownerDocument;
    const view = doc.defaultView ?? globalThis;
    const inner = dialog.querySelector<HTMLElement>('.mermaid-lightbox-inner')!;

    // What is open, and what the reader has done to it. `scale` is the scale on
    // screen; `goal` is the one being glided to, and the same when nothing glides.
    let shown: LightboxShown | null = null;
    let range: ZoomRange | null = null;
    let scale = 0;
    let goal = 0;
    let zoomed = false;

    let glideFrame = 0;
    let levelTimer: ReturnType<typeof setTimeout> | undefined;

    const addButton = (part: string, name: string, onPress: () => void) => {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = `mermaid-lightbox-zoom-${part}`;
      button.setAttribute('aria-label', name);
      button.title = name;
      button.addEventListener('click', () => {
        if (button.getAttribute('aria-disabled') !== 'true') onPress();
      });
      group.append(button);
      return button;
    };

    const canZoomNow = () => range !== null && canZoom(range);

    /** Dim a button without `disabled`, which would drop its focus and the keys with it. */
    const dim = (button: HTMLElement, dimmed: boolean) => {
      if (dimmed) button.setAttribute('aria-disabled', 'true');
      else button.removeAttribute('aria-disabled');
    };

    const updateButtons = () => {
      const zoomable = canZoomNow();
      dialog.classList.toggle('mermaid-lightbox-zoomable', zoomable);
      group.hidden = !zoomable;
      if (!range) return;
      dim(outButton, goal <= range.floor);
      dim(fitButton, Math.abs(goal - range.fit) <= AT_FIT);
      dim(inButton, goal >= range.ceiling);
    };

    const announceSoon = () => {
      view.clearTimeout(levelTimer);
      levelTimer = view.setTimeout(() => {
        level.textContent = text.level(Math.round(scale * 100));
      }, SETTLE);
    };

    const stopGlide = () => view.cancelAnimationFrame(glideFrame);

    /** Back to how it is before anything opens. */
    const reset = () => {
      stopGlide();
      view.clearTimeout(levelTimer);
      level.textContent = '';
      shown = range = null;
      zoomed = false;
    };

    /** Client (x, y), or the middle of the view for whichever isn't given. */
    const viewPoint = (x?: number, y?: number) => {
      const box = inner.getBoundingClientRect();
      return { x: x ?? box.left + box.width / 2, y: y ?? box.top + box.height / 2 };
    };

    /** The point of the content at client (x, y); null when it has no layout. */
    const anchorAt = (x?: number, y?: number): Anchor | null => {
      const box = shown?.node.getBoundingClientRect();
      if (!box?.width || !box.height) return null;
      const point = viewPoint(x, y);
      return { fx: (point.x - box.left) / box.width, fy: (point.y - box.top) / box.height };
    };

    /** Show the content at `next`, scrolled so that `anchor` is at client (x, y). */
    const apply = (next: number, anchor: Anchor | null, x?: number, y?: number) => {
      if (!shown) return;
      const { node, natural } = shown;
      node.style.width = `${natural.width * next}px`;
      node.style.height = `${natural.height * next}px`;
      if (next !== scale) announceSoon();
      scale = next;
      if (!anchor) return;
      const box = node.getBoundingClientRect();
      const point = viewPoint(x, y);
      inner.scrollLeft += box.left + anchor.fx * box.width - point.x;
      inner.scrollTop += box.top + anchor.fy * box.height - point.y;
    };

    /**
     * Zoom to `target`, keeping the point at client (x, y), or the middle of the
     * view, where it is. `anchor` is the point of the content to put there
     * instead. Every zoom goes through here.
     */
    const zoomTo = (
      target: number,
      x?: number,
      y?: number,
      glide = false,
      anchor: Anchor | null = anchorAt(x, y),
    ) => {
      if (!range || !canZoomNow()) return;
      stopGlide();
      const from = scale;
      const next = clampScale(target, range);
      if (next !== goal) zoomed = true;
      goal = next;
      updateButtons();

      const still = view.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      // The glide multiplies, so it can't start from 0.
      if (!glide || still || from <= 0 || Math.abs(from - next) < SAME_SCALE) {
        apply(next, anchor, x, y);
        return;
      }
      const start = performance.now();
      const step = (now: number) => {
        const progress = Math.min(1, Math.max(0, (now - start) / GLIDE));
        const eased = 1 - (1 - progress) ** 3;
        // The end is set as it is, so rounding can't leave it a hair off.
        apply(progress < 1 ? from * (next / from) ** eased : next, anchor, x, y);
        if (progress < 1) glideFrame = view.requestAnimationFrame(step);
      };
      glideFrame = view.requestAnimationFrame(step);
    };

    // From the goal, so two quick presses make two steps.
    const stepTo = (direction: 1 | -1) => {
      if (range) zoomTo(stepScale(goal, direction, range), undefined, undefined, true);
    };
    const zoomIn = () => stepTo(1);
    const zoomOut = () => stepTo(-1);
    const zoomToFit = () => {
      if (range) zoomTo(range.fit, undefined, undefined, true);
    };

    /** Whether a key pressed on `el` types into it or changes its value. */
    const takesTyping = (el: HTMLElement) =>
      el.isContentEditable || el.closest('input, select, textarea') !== null;

    const onKey = (event: KeyboardEvent) => {
      // With a modifier these are the browser's own zoom.
      if (event.ctrlKey || event.metaKey || event.altKey || !canZoomNow()) return;
      // The enlarged content can be a copy of anything, form controls included.
      if (takesTyping(event.target as HTMLElement)) return;
      if (event.key === '+' || event.key === '=') zoomIn();
      else if (event.key === '-') zoomOut();
      else if (event.key === '0') zoomToFit();
      else return;
      event.preventDefault();
    };

    const group = doc.createElement('div');
    group.className = 'mermaid-lightbox-zoom';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', text.group);
    group.hidden = true;
    const outButton = addButton('out', text.zoomOut, zoomOut);
    const fitButton = addButton('fit', text.fit, zoomToFit);
    const inButton = addButton('in', text.zoomIn, zoomIn);
    const level = doc.createElement('span');
    level.className = 'mermaid-lightbox-zoom-level';
    level.setAttribute('aria-live', 'polite');
    group.append(level);
    inner.after(group);

    dialog.addEventListener('keydown', onKey);
    dialog.addEventListener('close', () => {
      // Browsers fire `close` late, so it can land after the next opening.
      if (dialog.open) return;
      reset();
      updateButtons();
    });

    return (content, available, opening) => {
      stopGlide();
      // The core passes a new object each time it opens, and the same one on a resize.
      if (content !== shown) {
        reset();
        shown = content;
      }
      const cap = content.node.tagName === 'IMG' ? 1 : (options.max ?? DEFAULT_MAX);
      range = zoomRange(content.natural, available, content.limits, opening, cap);
      if (!canZoomNow()) zoomed = false;
      goal = zoomed ? clampScale(goal, range) : opening;
      if (zoomed && goal !== scale) announceSoon();
      scale = goal;
      updateButtons();
      return scale;
    };
  };
}
