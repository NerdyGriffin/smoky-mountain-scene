/** This file's version, the same wherever it has been copied. */
export declare const VERSION: string
/** The picture's size in its own units: hosts scale it up without smoothing. */
export declare const WIDTH: number
export declare const HEIGHT: number
/** The moon's phase is drawn in this many steps, about one a day. */
export declare const PHASE_STEPS: number
/** Each season is drawn in this many steps. */
export declare const SEASON_STEPS: number

export type Hemisphere = 'north' | 'south'

export type SceneOptions = {
  /** Fixes where the clouds, stars and the rest fall. A new one is drawn otherwise. */
  seed?: number
  /** `'south'` turns the seasons half a year about and lights the moon from the other side. */
  hemisphere?: Hemisphere
  /** `'inline'` writes each color onto its shape, for renderers that read no style sheet. */
  styles?: 'css' | 'inline'
  /** Seconds between one picture and the next: 60 unless set. */
  stepSeconds?: number
  /**
   * How fast what drifts and falls goes against the clock: 1 (the default) is its own
   * pace, a cloud one unit a minute; 30 is thirty times that; `'step'` is one unit for
   * every change of picture.
   */
  motionSpeed?: number | 'step'
}

export type Drawn = {
  /**
   * `HHMM-PP-SS`: the time of day, the moon's phase step and the season's step; or
   * `HHMMSS-PP-SS` from a scene whose pictures change more often than minutes come.
   */
  key: string
  /** Minutes since midnight by the local clock. */
  minutes: number
  /** The moon's phase: 0 new, 0.5 full. */
  phase: number
  /** 0 winter, 1 spring, 2 summer, 3 autumn; a fraction is part way to the next. */
  season: number
  /** The picture: one SVG string. */
  svg: string
  /** The picture in words. */
  description: string
}

export type Frame = Drawn & {
  /** When the picture next changes, in epoch milliseconds. */
  nextAt: number
}

/** One layer of the picture, for a host that animates between pictures. */
export type Layer = {
  /** Which layer this is, the same from call to call. */
  id: string
  /** Changes when `svg` does: the image need only be made again then. */
  key: string
  /** The layer: one SVG string, `width` by `height` units. */
  svg: string
  width: number
  height: number
  /** Where its top left corner is at `at`, in the picture's units. */
  x: number
  y: number
  /** How it moves from there, in units a second. */
  vx: number
  vy: number
  /** It repeats every `width` across, or every `height` down, to fill the picture. */
  repeatX: boolean
  repeatY: boolean
  /**
   * On a layer that moves or flickers: the moment its numbers are for. Such a layer
   * carries more that `place` reads (what it does, the motion reached, the seed); a
   * host need only pass the layer to `place`.
   */
  at?: number
  [more: string]: unknown
}

export type Layers = {
  /** `HHMM-PP-SS` for the moment. */
  key: string
  /** The moment asked for, which the layers' positions are for. */
  at: number
  /** When to ask for the layers again: the start of the next minute. */
  nextAt: number
  width: number
  height: number
  description: string
  /** Back to front. */
  layers: Layer[]
}

export type Scene = {
  scene(minutes: number, phase?: number, season?: number, motion?: number): string
  draw(key: string): Drawn | null
  frame(epochMs: number): Frame
  layers(epochMs: number): Layers
  keyAt(epochMs: number): string
  nextAt(epochMs: number): number
  stepSeconds: number
  motionSpeed: number
  seed: number
}

/** Makes a scene with its own seed, hemisphere or way of writing colors. */
export declare function create(options?: SceneOptions): Scene

/**
 * The view at a time of day, `minutes` since midnight by the local clock, with the moon
 * at `phase` (0 new, 0.5 full), in a `season` (0 winter, 1 spring, 2 summer, 3 autumn;
 * a fraction is part way to the next): one SVG string.
 */
export declare function scene(minutes: number, phase?: number, season?: number, motion?: number): string
/** The picture for a key from `keyAt`, or nothing if the text is not one. */
export declare function draw(key: string): Drawn | null
/** The picture for a moment, with its key, its description and when to ask again. */
export declare function frame(epochMs: number): Frame
/** The picture for a moment in layers, for a host that animates between pictures. */
export declare function layers(epochMs: number): Layers
/**
 * How a layer is drawn at a moment: its top left corner in the picture's units, wrapped
 * into its repeat, and how strongly it shows. Everything changes on one beat, the step
 * of motion, and stays on whole units; `smooth` slides clouds, mist and snow by
 * fractions instead.
 */
export declare function place(layer: Layer, epochMs: number, smooth?: boolean): { x: number; y: number; opacity: number }
/** The key of the picture for a moment by the local clock. */
export declare function keyAt(epochMs: number, hemisphere?: Hemisphere): string
/** When the picture next changes: the start of the next minute. */
export declare function nextAt(epochMs: number): number
/** The picture in words, for a screen reader or a caption. */
export declare function describe(minutes: number, phase: number, season: number): string
/** How far through the lunar month a moment is, from 0 (new) through 0.5 (full) to 1. */
export declare function moonPhase(epochMs: number): number
/** The season at a moment by the local calendar, from 0 to 4, as `scene` takes it. */
export declare function seasonAt(epochMs: number, hemisphere?: Hemisphere): number
