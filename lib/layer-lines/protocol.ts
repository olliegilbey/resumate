/**
 * The messages between the layer-line runtime (main thread) and its worker.
 *
 * Each canvas's control is handed to the worker once
 * (`transferControlToOffscreen`), so the worker sizes and draws it, and its
 * frames reach the screen without the main thread. The main thread measures
 * the page and places each canvas (CSS top and height). Each frame it asks for
 * the windows it needs ({@link DrawMsg}); the worker draws them and answers
 * with the windows it drew ({@link DoneMsg}). Only then does the main thread
 * move a canvas to its new window. The quarter-screen margin covers the gap.
 *
 * Types only: nothing here reaches either bundle.
 */
import type { Box } from "./field";

/**
 * Main to worker: canvases handed over, each with the id the main thread
 * gave it. Sent with the canvases transferred.
 *
 * @example
 * const msg: CanvasMsg = { c: [0, 1], o: [cv0.transferControlToOffscreen(), cv1.transferControlToOffscreen()] };
 */
export interface CanvasMsg {
  c: number[];
  o: OffscreenCanvas[];
}

/**
 * One ply as the worker needs it: its card's `Box`, the ply's own top and
 * bottom (page y, measured from `.lines-root`), and its canvas's id. An
 * `over` of 0 means the card sets none; the worker uses `OVER`. `up` says
 * which edge of the canvas's window the worker must keep when it draws the
 * layout at once: the bottom when true (the main thread has hung the canvas
 * from its bottom), else the top.
 *
 * @example
 * const ply: PlyBox = { left: 44, inkBottom: 610, over: 10, top: 420, bottom: 640, id: 3 };
 */
export interface PlyBox extends Box {
  top: number;
  bottom: number;
  id: number;
  up?: boolean;
}

/**
 * Main to worker: which canvases are still on the page. The worker empties
 * every canvas it holds that no ply draws, and forgets those not in `keep`.
 * `keep: null` is a release, sent when a run stops: every canvas is emptied
 * and none forgotten, since React may keep the same canvases for the next run.
 *
 * @example
 * const msg: KeepMsg = { keep: [0, 1, 2] };
 */
export interface KeepMsg {
  keep: number[] | null;
}

/**
 * Main to worker: the page was measured. Starts layout generation `g`. As a
 * {@link KeepMsg}, it empties every canvas not in `plies`, and forgets those
 * not in `keep`.
 *
 * @example
 * const msg: LayoutMsg = { g: 1, W: 1280, still: false, dpr: 2, paper: "#f4f0e4",
 *   ink: "#4d699b", plies, keep: [0, 1, 2, 3] };
 */
export interface LayoutMsg extends KeepMsg {
  /** Layout generation; later messages echo it. */
  g: number;
  /** Page width in CSS px. */
  W: number;
  /** Reduced motion. */
  still: boolean;
  /** Device pixels per CSS px, at most 2. */
  dpr: number;
  /** The `--paper` and `--wave` tokens. */
  paper: string;
  ink: string;
  /** The sky first, the tail last. */
  plies: PlyBox[];
  /** Ids of every canvas still on the page, sticky plies' included. */
  keep: number[];
}

/**
 * The page-y span a ply's lines need, first crest (`a`) to last trough (`z`),
 * or `null` when the ply draws no lines.
 *
 * @example
 * const span: Span = [380, 1712];
 */
export type Span = [a: number, z: number] | null;

/**
 * Worker to main: the lines for layout `g` are ready; one span per ply. `f`
 * names the windows the worker drew at once with the new layout: each canvas
 * whose last window still fits its span. The main thread sets those canvases
 * and asks only for the rest.
 *
 * @example
 * const msg: SpansMsg = { g: 1, s: [null, [380, 1712], [1650, 2300]], f: [[1, 400, 1200]] };
 */
export interface SpansMsg {
  g: number;
  s: Span[];
  f: Job[];
}

/**
 * One window: ply index `k`, and the page y and height (CSS px) of its
 * canvas. Height 0 empties the canvas.
 *
 * @example
 * const job: Job = [3, 1200, 1600];
 */
export type Job = [k: number, y: number, h: number];

/**
 * Main to worker: draw these windows at time `t` (seconds), for screen top
 * `st` and screen height `vh`.
 *
 * @example
 * const msg: DrawMsg = { g: 1, f: [[3, 1200, 1600]], st: 1600, vh: 800, t: 12.3 };
 */
export interface DrawMsg {
  g: number;
  f: Job[];
  st: number;
  vh: number;
  t: number;
}

/**
 * Worker to main: the windows it drew, and its script time for the frame in
 * ms. The main thread now moves each canvas to its window.
 *
 * @example
 * const msg: DoneMsg = { g: 1, f: [[3, 1200, 1600]], ms: 3.1 };
 */
export interface DoneMsg {
  g: number;
  f: Job[];
  ms: number;
}

/**
 * Main to worker, e2e probe only: query `q`. Reads the device-pixel rect
 * `[id, x, y, w, h]` of a canvas (`w` or `h` 0: to the edge), or `null` for
 * no read.
 *
 * @example
 * const msg: ReadMsg = { q: 7, r: [3, 640, 0, 1, 0] };
 */
export interface ReadMsg {
  q: number;
  r: [id: number, x: number, y: number, w: number, h: number] | null;
}

/**
 * Worker to main, e2e probe only: the pixels read (`null` if the canvas is
 * empty or unknown), and the summed area of every canvas it holds, in device px.
 *
 * @example
 * const msg: ReadReply = { q: 7, d: null, a: 5_439_360 };
 */
export interface ReadReply {
  q: number;
  d: ImageData | null;
  a: number;
}

/**
 * Any message from the worker. `{ fail: 1 }` means it could not draw (no 2D
 * context, or a throw); the main thread then takes the lines away.
 *
 * @example
 * const msg: FromWorker = { fail: 1 };
 */
export type FromWorker = SpansMsg | DoneMsg | ReadReply | { fail: 1 };

/**
 * Any message to the worker.
 *
 * @example
 * const msg: ToWorker = { g: 1, f: [], st: 0, vh: 800, t: 0 };
 */
export type ToWorker = CanvasMsg | KeepMsg | LayoutMsg | DrawMsg | ReadMsg;
