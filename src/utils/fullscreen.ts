// display modes (mutually exclusive): inline, full-window (css only), full-screen (fullscreen api)

// max-width/max-height: player containers have size limits (e.g. max-h-[75vh])
const FULL_WINDOW_STYLES: [string, string][] = [
  ["position", "fixed"],
  ["inset", "0"],
  ["width", "100%"],
  ["height", "100%"],
  ["max-width", "none"],
  ["max-height", "none"],
  ["z-index", "2147483647"],
  ["box-sizing", "border-box"],
];

type SavedStyles = {
  element: HTMLElement;
  elementCss: string;
  htmlCss: string;
  bodyCss: string;
  // ios may scroll the page under the full-window player, leaving it scrolled on exit
  scrollX: number;
  scrollY: number;
};

let savedStyles: SavedStyles | null = null;

export const DISPLAY_MODE_CHANGE = "hub.display_mode.change";

declare global {
  interface WindowEventMap {
    [DISPLAY_MODE_CHANGE]: Event;
  }
}

// fte resizes its framebuffer on window "resize" only
function notifyChange() {
  window.dispatchEvent(new Event("resize"));
  window.dispatchEvent(new Event(DISPLAY_MODE_CHANGE));
}

export function isFullWindow(): boolean {
  return savedStyles !== null;
}

export function isFullscreen(): boolean {
  return !isFullWindow() && Boolean(document.fullscreenElement);
}

// iphone safari has no element fullscreen (only <video>)
export function isFullscreenSupported(): boolean {
  return Boolean(document.fullscreenEnabled);
}

export function toggleFullscreen(elementId: string) {
  const element = document.getElementById(elementId);

  if (!element) {
    return;
  }

  // e.g. double tap on iphone: full-window is the closest it gets
  if (!isFullscreenSupported()) {
    toggleFullWindow(elementId);
    return;
  }

  try {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      return;
    }

    exitFullWindow();
    element.requestFullscreen().catch(() => {});
  } catch {
    // ignore
  }
}

export function toggleFullWindow(elementId: string) {
  if (isFullWindow()) {
    exitFullWindow();
  } else {
    enterFullWindow(elementId);
  }
}

function enterFullWindow(elementId: string) {
  const element = document.getElementById(elementId);

  if (!element) {
    return;
  }

  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }

  const html = document.documentElement;
  const body = document.body;
  savedStyles = {
    element,
    elementCss: element.style.cssText,
    htmlCss: html.style.cssText,
    bodyCss: body.style.cssText,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
  };

  // style the container, not the canvas: fte strips inline width/height from the canvas on resize
  for (const [property, value] of FULL_WINDOW_STYLES) {
    element.style.setProperty(property, value);
  }

  html.style.setProperty("overflow", "clip");
  body.style.setProperty("overflow", "clip");
  setViewportFitCover(true);
  notifyChange();
}

// restores the original inline styles exactly, also called on player unmount
export function exitFullWindow() {
  if (!savedStyles) {
    return;
  }

  const { element, elementCss, htmlCss, bodyCss, scrollX, scrollY } =
    savedStyles;
  savedStyles = null;
  element.style.cssText = elementCss;
  document.documentElement.style.cssText = htmlCss;
  document.body.style.cssText = bodyCss;
  window.scrollTo(scrollX, scrollY);
  setViewportFitCover(false);
  notifyChange();
}

// notched iphones in landscape: the viewport stops at the safe area, leaving black
// strips on both sides. full-window covers them (the notch may cover part of the hud)
const VIEWPORT_FIT_COVER = "viewport-fit=cover";

function setViewportFitCover(enabled: boolean) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');

  if (!meta) {
    return;
  }

  const parts = meta.content
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part && part !== VIEWPORT_FIT_COVER);

  if (enabled) {
    parts.push(VIEWPORT_FIT_COVER);
  }

  meta.content = parts.join(", ");
}
