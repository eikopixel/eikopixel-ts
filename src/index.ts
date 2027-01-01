//! TypeScript wrapper around the eikopixel wasm engine: the Eikogram Pixel
//! Model — format-free raster surfaces, colour spaces, palettes, ICC
//! profiles and multi-frame framing.
//!
//! The wasm build lives in `vendor/eikopixel-wasm/` (wasm-bindgen nodejs
//! target, built from the eikopixel crate version — see `BUILT_FROM`). This
//! module loads it lazily and exposes the camelCase package API: `Surface`
//! (with `ColorType`, `ColorSpace`, `PaletteEntry`, `IccProfile`),
//! `FrameDelay`, `DisposeOp`, `BlendOp`, `LoopCount`, `Frame`, `Animation`,
//! `LossReport`, `LossEntry` and `EikopixelError`.

import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The package version. */
export const VERSION = "0.1.0";

/** Raw bytes: a `Uint8Array` or an array of integers in 0..255. */
export type BytesLike = Uint8Array | readonly number[];

/** A four-channel palette tuple: red, green, blue, alpha in 0..255. */
export type PaletteTuple = readonly [number, number, number, number];

/** Canonical pixel layout names. */
export type ColorTypeName =
  | "rgba8"
  | "rgb8"
  | "indexed8"
  | "gray8"
  | "gray_alpha8"
  | "rgba16"
  | "rgb16"
  | "gray16"
  | "gray_alpha16"
  | "cmyk8";

/** Canonical colour space names. */
export type ColorSpaceName = "srgb" | "gray" | "cmyk" | "unspecified";

/** Canonical dispose-operation names. */
export type DisposeOpName = "keep" | "background" | "previous";

/** Canonical blend-operation names. */
export type BlendOpName = "source" | "over";

// ---------------------------------------------------------------------------
// Raw wasm surface (vendor/eikopixel-wasm/eikopixel.cjs, built by
// scripts/build-wasm.sh from src/lib.rs). The generated glue accepts and
// returns the canonical string names for the string enums.
// ---------------------------------------------------------------------------

interface WasmSurface {
  free(): void;
  width(): number;
  height(): number;
  stride(): number;
  pixels(): Uint8Array;
  palette(): Uint8Array;
  colorType(): ColorTypeName;
  colorSpace(): ColorSpaceName;
  iccProfileData(): Uint8Array | undefined;
  iccProfileName(): string | undefined;
  pixelsAs(colorType: ColorTypeName): Uint8Array;
  rgba8Pixels(): Uint8Array;
  rgb8Pixels(): Uint8Array;
  indexed8Pixels(): Uint8Array;
  gray8Pixels(): Uint8Array;
  grayAlpha8Pixels(): Uint8Array;
  rgba16Pixels(): Uint8Array;
  rgb16Pixels(): Uint8Array;
  gray16Pixels(): Uint8Array;
  grayAlpha16Pixels(): Uint8Array;
  cmyk8Pixels(): Uint8Array;
  rgba8At(x: number, y: number): Uint8Array;
  rgba16At(x: number, y: number): Uint16Array;
  withColorSpace(colorSpace: ColorSpaceName): WasmSurface;
  withIccProfile(data: Uint8Array, name?: string | null): WasmSurface;
}

interface WasmSurfaceConstructor {
  fromRgba8(width: number, height: number, pixels: Uint8Array): WasmSurface;
  fromRgb8(width: number, height: number, pixels: Uint8Array): WasmSurface;
  fromIndexed8(
    width: number,
    height: number,
    pixels: Uint8Array,
    palette: Uint8Array,
  ): WasmSurface;
  fromGray8(width: number, height: number, pixels: Uint8Array): WasmSurface;
  fromGrayAlpha8(width: number, height: number, pixels: Uint8Array): WasmSurface;
  fromRgba16(width: number, height: number, pixels: Uint8Array): WasmSurface;
  fromRgb16(width: number, height: number, pixels: Uint8Array): WasmSurface;
  fromGray16(width: number, height: number, pixels: Uint8Array): WasmSurface;
  fromGrayAlpha16(width: number, height: number, pixels: Uint8Array): WasmSurface;
  fromCmyk8(width: number, height: number, pixels: Uint8Array): WasmSurface;
}

interface WasmFrame {
  free(): void;
  withOffset(x: number, y: number): WasmFrame;
  withDelay(numerator: number, denominator: number): WasmFrame;
  withDispose(dispose: DisposeOpName): WasmFrame;
  withBlend(blend: BlendOpName): WasmFrame;
  surface(): WasmSurface;
  x(): number;
  y(): number;
  delayNumerator(): number;
  delayDenominator(): number;
  dispose(): DisposeOpName;
  blend(): BlendOpName;
}

interface WasmFrameConstructor {
  new (surface: WasmSurface): WasmFrame;
}

interface WasmAnimation {
  free(): void;
  pushFrame(frame: WasmFrame): void;
  frameCount(): number;
  withFrame(frame: WasmFrame): void;
  withLoopCountTimes(count: number): void;
  withLoopCountForever(): void;
  withColorSpace(colorSpace: ColorSpaceName): void;
  withIccProfile(data: Uint8Array, name?: string | null): void;
  withPoster(poster: WasmSurface): void;
  width(): number;
  height(): number;
  frames(): WasmFrame[];
  loopTimes(): number | undefined;
  colorSpace(): ColorSpaceName;
  iccProfileData(): Uint8Array | undefined;
  iccProfileName(): string | undefined;
  poster(): WasmSurface | undefined;
}

interface WasmAnimationConstructor {
  new (width: number, height: number): WasmAnimation;
}

interface WasmModule {
  Surface: WasmSurfaceConstructor;
  Frame: WasmFrameConstructor;
  Animation: WasmAnimationConstructor;
  colorTypeBytesPerPixel(colorType: ColorTypeName): number;
  colorTypeChannelBits(colorType: ColorTypeName): number;
  colorTypeChannels(colorType: ColorTypeName): number;
  colorTypeIsIndexed(colorType: ColorTypeName): boolean;
  colorTypeLabel(colorType: ColorTypeName): string;
}

/** Walk up from this module to the package root (which holds package.json). */
const packageRoot = (() => {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (; !existsSync(join(dir, "package.json")); dir = dirname(dir)) {
    if (dir === dirname(dir)) {
      throw new Error("package.json not found above the eikopixel module");
    }
  }
  return dir;
})();

const require = createRequire(import.meta.url);
let wasmModule: WasmModule | null = null;

function wasm(): WasmModule {
  if (wasmModule === null) {
    wasmModule = require(
      join(packageRoot, "vendor", "eikopixel-wasm", "eikopixel.cjs"),
    ) as WasmModule;
  }
  return wasmModule;
}

// ---------------------------------------------------------------------------
// Argument helpers
// ---------------------------------------------------------------------------

/**
 * Run a wasm call, converting a thrown loss report (an array of message
 * strings) into an {@link EikopixelError}. Any other error propagates.
 */
function wasmCall<T>(run: () => T): T {
  try {
    return run();
  } catch (error) {
    if (Array.isArray(error) && error.every((loss) => typeof loss === "string")) {
      throw new EikopixelError(new LossReport(error as string[]));
    }
    throw error;
  }
}

/** A name reduced to its lower-case letters and digits, so that
 * `"gray_alpha16"`, `"gray-alpha-16"`, `"gray+alpha-16"` and `"GrayAlpha16"`
 * all name the same value. */
function normalizeName(text: string): string {
  return text.toLowerCase().replace(/[_\-\+]/g, "");
}

function describe(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
    return String(value);
  }
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function integerInRange(value: unknown, name: string, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new TypeError(`${name} must be an integer in 0..${max}, got ${describe(value)}`);
  }
  if (value < 0 || value > max) {
    throw new RangeError(`${name} must be an integer in 0..${max}, got ${value}`);
  }
  return value;
}

function u8(value: unknown, name: string): number {
  return integerInRange(value, name, 255);
}

function u32(value: unknown, name: string): number {
  return integerInRange(value, name, 0xffffffff);
}

function toBytes(data: unknown, name: string): Uint8Array {
  if (data instanceof Uint8Array) return data;
  if (!Array.isArray(data)) {
    throw new TypeError(
      `${name} must be a Uint8Array or an array of integers in 0..255, got ${describe(data)}`,
    );
  }
  const bytes = new Uint8Array(data.length);
  for (let index = 0; index < data.length; index++) {
    bytes[index] = u8(data[index], `${name}[${index}]`);
  }
  return bytes;
}

// ---------------------------------------------------------------------------
// LossReport / LossEntry / EikopixelError
// ---------------------------------------------------------------------------

/**
 * One recorded loss: a stable machine-readable code (when the source report
 * carries one) and a human-readable detail.
 *
 * The `eikopixel` 0.2.0 crate records losses as message strings only, so
 * `code` is `null` for entries produced by the crate.
 */
export class LossEntry {
  /** The stable machine-readable loss code, or `null` for a message-only loss. */
  readonly code: string | null;
  /** The human-readable detail. */
  readonly detail: string;

  constructor(detail: string, code: string | null = null) {
    if (typeof detail !== "string") {
      throw new TypeError(`detail must be a string, got ${describe(detail)}`);
    }
    if (code !== null && typeof code !== "string") {
      throw new TypeError(`code must be a string or null, got ${describe(code)}`);
    }
    this.code = code;
    this.detail = detail;
    Object.freeze(this);
  }

  toString(): string {
    return this.detail;
  }
}

/**
 * What a projection lost or refused; empty when faithful.
 *
 * A surface that cannot be built, or whose pixels cannot be read as a
 * colour type, throws {@link EikopixelError} carrying this report in `loss`.
 * `faithful` is true when no loss was recorded; `entries` lists one
 * {@link LossEntry} per recorded loss, and `losses` lists the message
 * strings.
 */
export class LossReport {
  private readonly items: readonly string[];

  /** An empty, faithful report, or one holding the given loss messages. */
  constructor(messages: readonly string[] = []) {
    if (!Array.isArray(messages)) {
      throw new TypeError(
        "LossReport messages must be an array of strings (use LossReport.single(message) for one message)",
      );
    }
    const items: string[] = [];
    for (const message of messages) {
      if (typeof message !== "string") {
        throw new TypeError(`LossReport messages must be strings, got ${describe(message)}`);
      }
      items.push(message);
    }
    this.items = Object.freeze(items);
    Object.freeze(this);
  }

  /** A report holding one loss message. */
  static single(message: string): LossReport {
    if (typeof message !== "string") {
      throw new TypeError(`message must be a string, got ${describe(message)}`);
    }
    return new LossReport([message]);
  }

  /** Whether the report is faithful (no recorded losses). */
  get faithful(): boolean {
    return this.items.length === 0;
  }

  /** Alias of `faithful` (matching `is_faithful()` in the Rust crate). */
  get isFaithful(): boolean {
    return this.faithful;
  }

  /** The recorded losses in order. */
  get entries(): readonly LossEntry[] {
    return this.items.map((detail) => new LossEntry(detail));
  }

  /** The recorded loss messages as strings. */
  get losses(): readonly string[] {
    return this.items;
  }

  toString(): string {
    return this.items.length === 0 ? "no loss" : this.items.join("; ");
  }
}

/**
 * An error from eikopixel: a surface cannot be built or its pixels cannot be
 * read as the requested colour type.
 *
 * Carries the structured loss report in `loss` (and its alias `report`).
 */
export class EikopixelError extends Error {
  /** The loss report describing the failure. */
  readonly loss: LossReport;
  /** Alias of `loss`. */
  readonly report: LossReport;

  constructor(loss: LossReport | string | readonly string[]) {
    const report =
      loss instanceof LossReport
        ? loss
        : typeof loss === "string"
          ? LossReport.single(loss)
          : new LossReport(loss);
    super(report.toString());
    this.name = "EikopixelError";
    this.loss = report;
    this.report = report;
  }
}

// ---------------------------------------------------------------------------
// ColorType — the pixel layout
// ---------------------------------------------------------------------------

const COLOR_TYPE_VARIANTS: Record<ColorTypeName, string> = {
  rgba8: "Rgba8",
  rgb8: "Rgb8",
  indexed8: "Indexed8",
  gray8: "Gray8",
  gray_alpha8: "GrayAlpha8",
  rgba16: "Rgba16",
  rgb16: "Rgb16",
  gray16: "Gray16",
  gray_alpha16: "GrayAlpha16",
  cmyk8: "Cmyk8",
};

/**
 * The pixel layout of a `Surface`'s pixel buffer.
 *
 * The 16-bit layouts store every channel as two bytes, most-significant byte
 * first (big-endian).
 */
export class ColorType {
  /** Four 8-bit channels per pixel: red, green, blue, alpha. */
  static readonly Rgba8 = new ColorType("rgba8");
  /** Three 8-bit channels per pixel: red, green, blue. */
  static readonly Rgb8 = new ColorType("rgb8");
  /** One 8-bit palette index per pixel into `Surface.palette`. */
  static readonly Indexed8 = new ColorType("indexed8");
  /** One 8-bit luminance channel per pixel. */
  static readonly Gray8 = new ColorType("gray8");
  /** Two 8-bit channels per pixel: luminance, alpha. */
  static readonly GrayAlpha8 = new ColorType("gray_alpha8");
  /** Four 16-bit channels per pixel, big-endian: red, green, blue, alpha. */
  static readonly Rgba16 = new ColorType("rgba16");
  /** Three 16-bit channels per pixel, big-endian: red, green, blue. */
  static readonly Rgb16 = new ColorType("rgb16");
  /** One 16-bit big-endian luminance channel per pixel. */
  static readonly Gray16 = new ColorType("gray16");
  /** Two 16-bit channels per pixel, big-endian: luminance, alpha. */
  static readonly GrayAlpha16 = new ColorType("gray_alpha16");
  /** Four 8-bit channels per pixel: cyan, magenta, yellow, black. */
  static readonly Cmyk8 = new ColorType("cmyk8");

  /** The canonical layout name (`"rgba8"`, `"gray_alpha16"`, ...). */
  readonly name: ColorTypeName;

  private constructor(name: ColorTypeName) {
    this.name = name;
    Object.freeze(this);
  }

  /** Bytes per pixel in a tightly packed surface of this layout. */
  get bytesPerPixel(): number {
    return wasm().colorTypeBytesPerPixel(this.name);
  }

  /** Bits per channel: 8 or 16. */
  get channelBits(): number {
    return wasm().colorTypeChannelBits(this.name);
  }

  /** Channels per pixel in the packed layout. */
  get channels(): number {
    return wasm().colorTypeChannels(this.name);
  }

  /** Whether pixels are indices into `Surface.palette`. */
  get isIndexed(): boolean {
    return wasm().colorTypeIsIndexed(this.name);
  }

  /** Short label used in `LossReport` messages (for example `"RGBA-8"`). */
  get label(): string {
    return wasm().colorTypeLabel(this.name);
  }

  /** `"ColorType.Rgba8"`. */
  toString(): string {
    return `ColorType.${COLOR_TYPE_VARIANTS[this.name]}`;
  }

  /** The canonical layout name. */
  toJSON(): ColorTypeName {
    return this.name;
  }

  /**
   * Coerce a `ColorType` or a layout name to its canonical instance.
   *
   * Names are case-insensitive and may be spelled `"gray_alpha16"`,
   * `"gray-alpha-16"`, `"gray+alpha-16"` or `"GrayAlpha16"`.
   */
  static from(value: ColorType | string): ColorType {
    if (value instanceof ColorType) return value;
    if (typeof value !== "string") {
      throw new TypeError("colorType must be a ColorType or a string");
    }
    const canonical = COLOR_TYPE_BY_NORMALIZED.get(normalizeName(value));
    if (canonical === undefined) {
      throw new RangeError(
        `unknown color type ${JSON.stringify(value)} (expected one of 'rgba8', 'rgb8', 'indexed8', 'gray8', 'gray_alpha8', 'rgba16', 'rgb16', 'gray16', 'gray_alpha16', 'cmyk8')`,
      );
    }
    return canonical;
  }
}

const COLOR_TYPES: readonly ColorType[] = [
  ColorType.Rgba8,
  ColorType.Rgb8,
  ColorType.Indexed8,
  ColorType.Gray8,
  ColorType.GrayAlpha8,
  ColorType.Rgba16,
  ColorType.Rgb16,
  ColorType.Gray16,
  ColorType.GrayAlpha16,
  ColorType.Cmyk8,
];

const COLOR_TYPE_BY_NORMALIZED = new Map<string, ColorType>(
  COLOR_TYPES.map((colorType) => [normalizeName(colorType.name), colorType]),
);

// ---------------------------------------------------------------------------
// ColorSpace — the colour semantics
// ---------------------------------------------------------------------------

const COLOR_SPACE_VARIANTS: Record<ColorSpaceName, string> = {
  srgb: "Srgb",
  gray: "Gray",
  cmyk: "Cmyk",
  unspecified: "Unspecified",
};

/** The colour space of a `Surface`'s pixel values. */
export class ColorSpace {
  /** Device RGB / sRGB, the default for decoded RGB surfaces. */
  static readonly Srgb = new ColorSpace("srgb");
  /** Device grayscale (luminance channels only). */
  static readonly Gray = new ColorSpace("gray");
  /** Device CMYK (cyan, magenta, yellow, black process inks). */
  static readonly Cmyk = new ColorSpace("cmyk");
  /** Unspecified or device-dependent colour space. */
  static readonly Unspecified = new ColorSpace("unspecified");

  /** The canonical colour space name (`"srgb"`, `"gray"`, `"cmyk"` or `"unspecified"`). */
  readonly name: ColorSpaceName;

  private constructor(name: ColorSpaceName) {
    this.name = name;
    Object.freeze(this);
  }

  /** `"ColorSpace.Srgb"`. */
  toString(): string {
    return `ColorSpace.${COLOR_SPACE_VARIANTS[this.name]}`;
  }

  /** The canonical colour space name. */
  toJSON(): ColorSpaceName {
    return this.name;
  }

  /**
   * Coerce a `ColorSpace` or a colour space name to its canonical instance.
   *
   * Names are case-insensitive (`"srgb"`, `"Gray"`, `"CMYK"`, `"unspecified"`).
   */
  static from(value: ColorSpace | string): ColorSpace {
    if (value instanceof ColorSpace) return value;
    if (typeof value !== "string") {
      throw new TypeError("colorSpace must be a ColorSpace or a string");
    }
    const canonical = COLOR_SPACE_BY_NORMALIZED.get(normalizeName(value));
    if (canonical === undefined) {
      throw new RangeError(
        `unknown color space ${JSON.stringify(value)} (expected 'srgb', 'gray', 'cmyk' or 'unspecified')`,
      );
    }
    return canonical;
  }
}

const COLOR_SPACES: readonly ColorSpace[] = [
  ColorSpace.Srgb,
  ColorSpace.Gray,
  ColorSpace.Cmyk,
  ColorSpace.Unspecified,
];

const COLOR_SPACE_BY_NORMALIZED = new Map<string, ColorSpace>(
  COLOR_SPACES.map((colorSpace) => [normalizeName(colorSpace.name), colorSpace]),
);

// ---------------------------------------------------------------------------
// DisposeOp / BlendOp — the multi-frame framing enums
// ---------------------------------------------------------------------------

const DISPOSE_OP_VARIANTS: Record<DisposeOpName, string> = {
  keep: "Keep",
  background: "Background",
  previous: "Previous",
};

/** How the canvas is treated after a frame has been displayed. */
export class DisposeOp {
  /** Leave the frame's pixels on the canvas. */
  static readonly Keep = new DisposeOp("keep");
  /** Clear the frame's rectangle to transparent black before the next frame. */
  static readonly Background = new DisposeOp("background");
  /** Restore the canvas to its state before the frame was drawn. */
  static readonly Previous = new DisposeOp("previous");

  /** The canonical dispose-operation name. */
  readonly name: DisposeOpName;

  private constructor(name: DisposeOpName) {
    this.name = name;
    Object.freeze(this);
  }

  /** `"DisposeOp.Background"`. */
  toString(): string {
    return `DisposeOp.${DISPOSE_OP_VARIANTS[this.name]}`;
  }

  /** The canonical dispose-operation name. */
  toJSON(): DisposeOpName {
    return this.name;
  }

  /**
   * Coerce a `DisposeOp` or a dispose operation name (`"keep"`,
   * `"background"`, `"previous"`, case-insensitive) to its canonical instance.
   */
  static from(value: DisposeOp | string): DisposeOp {
    if (value instanceof DisposeOp) return value;
    if (typeof value !== "string") {
      throw new TypeError("dispose must be a DisposeOp or a string");
    }
    const canonical = DISPOSE_OP_BY_NORMALIZED.get(normalizeName(value));
    if (canonical === undefined) {
      throw new RangeError(
        `unknown dispose operation ${JSON.stringify(value)} (expected 'keep', 'background' or 'previous')`,
      );
    }
    return canonical;
  }
}

const DISPOSE_OPS: readonly DisposeOp[] = [
  DisposeOp.Keep,
  DisposeOp.Background,
  DisposeOp.Previous,
];

const DISPOSE_OP_BY_NORMALIZED = new Map<string, DisposeOp>(
  DISPOSE_OPS.map((disposeOp) => [normalizeName(disposeOp.name), disposeOp]),
);

const BLEND_OP_VARIANTS: Record<BlendOpName, string> = {
  source: "Source",
  over: "Over",
};

/** How a frame's pixels are combined with the canvas. */
export class BlendOp {
  /** Replace the canvas pixels with the frame's pixels. */
  static readonly Source = new BlendOp("source");
  /** Composite the frame over the canvas (source-over). */
  static readonly Over = new BlendOp("over");

  /** The canonical blend-operation name. */
  readonly name: BlendOpName;

  private constructor(name: BlendOpName) {
    this.name = name;
    Object.freeze(this);
  }

  /** `"BlendOp.Over"`. */
  toString(): string {
    return `BlendOp.${BLEND_OP_VARIANTS[this.name]}`;
  }

  /** The canonical blend-operation name. */
  toJSON(): BlendOpName {
    return this.name;
  }

  /**
   * Coerce a `BlendOp` or a blend operation name (`"source"`, `"over"`,
   * case-insensitive) to its canonical instance.
   */
  static from(value: BlendOp | string): BlendOp {
    if (value instanceof BlendOp) return value;
    if (typeof value !== "string") {
      throw new TypeError("blend must be a BlendOp or a string");
    }
    const canonical = BLEND_OP_BY_NORMALIZED.get(normalizeName(value));
    if (canonical === undefined) {
      throw new RangeError(
        `unknown blend operation ${JSON.stringify(value)} (expected 'source' or 'over')`,
      );
    }
    return canonical;
  }
}

const BLEND_OPS: readonly BlendOp[] = [BlendOp.Source, BlendOp.Over];

const BLEND_OP_BY_NORMALIZED = new Map<string, BlendOp>(
  BLEND_OPS.map((blendOp) => [normalizeName(blendOp.name), blendOp]),
);

// ---------------------------------------------------------------------------
// PaletteEntry
// ---------------------------------------------------------------------------

/** A palette entry, stored in channel order. */
export class PaletteEntry {
  /** The red channel (0..255). */
  readonly red: number;
  /** The green channel (0..255). */
  readonly green: number;
  /** The blue channel (0..255). */
  readonly blue: number;
  /** The alpha channel (0..255). */
  readonly alpha: number;

  /** Store one palette entry; each channel is an integer in 0..255. */
  constructor(red: number, green: number, blue: number, alpha: number) {
    this.red = u8(red, "red");
    this.green = u8(green, "green");
    this.blue = u8(blue, "blue");
    this.alpha = u8(alpha, "alpha");
    Object.freeze(this);
  }

  toString(): string {
    return `PaletteEntry(red=${this.red}, green=${this.green}, blue=${this.blue}, alpha=${this.alpha})`;
  }

  toJSON(): { red: number; green: number; blue: number; alpha: number } {
    return { red: this.red, green: this.green, blue: this.blue, alpha: this.alpha };
  }
}

/** A palette entry accepted by `Surface.fromIndexed8`. */
export type PaletteEntryLike =
  | PaletteEntry
  | PaletteTuple
  | {
      readonly red: number;
      readonly green: number;
      readonly blue: number;
      readonly alpha: number;
    };

/** The palette accepted by `Surface.fromIndexed8`. */
export type PaletteLike = readonly PaletteEntryLike[];

const CHANNEL_NAMES = ["red", "green", "blue", "alpha"] as const;

function paletteBytes(palette: unknown): Uint8Array {
  if (!Array.isArray(palette)) {
    throw new TypeError(
      "palette must be an array of PaletteEntry, 4-integer (red, green, blue, alpha) tuples or {red, green, blue, alpha} objects",
    );
  }
  const bytes = new Uint8Array(palette.length * 4);
  for (let index = 0; index < palette.length; index++) {
    const entry: unknown = palette[index];
    if (entry instanceof PaletteEntry) {
      bytes.set([entry.red, entry.green, entry.blue, entry.alpha], index * 4);
    } else if (Array.isArray(entry)) {
      if (entry.length !== 4) {
        throw new RangeError(
          `palette[${index}] must have 4 components (red, green, blue, alpha), got ${entry.length}`,
        );
      }
      for (let channel = 0; channel < 4; channel++) {
        bytes[index * 4 + channel] = u8(
          entry[channel],
          `palette[${index}].${CHANNEL_NAMES[channel]}`,
        );
      }
    } else if (entry !== null && typeof entry === "object") {
      const object = entry as Record<string, unknown>;
      for (let channel = 0; channel < 4; channel++) {
        const channelName = CHANNEL_NAMES[channel];
        bytes[index * 4 + channel] = u8(
          object[channelName],
          `palette[${index}].${channelName}`,
        );
      }
    } else {
      throw new TypeError(
        `palette[${index}] must be a PaletteEntry, a 4-integer (red, green, blue, alpha) tuple or an object with red, green, blue and alpha, got ${describe(entry)}`,
      );
    }
  }
  return bytes;
}

// ---------------------------------------------------------------------------
// IccProfile
// ---------------------------------------------------------------------------

/** An embedded ICC colour profile. */
export class IccProfile {
  private readonly dataBytes: Uint8Array;
  /** The carried profile name, if any. */
  readonly name: string | null;

  /**
   * Raw ICC profile bytes (starting with the 128-byte profile header) and an
   * optional carried name.
   */
  constructor(data: BytesLike, name: string | null = null) {
    if (name !== null && typeof name !== "string") {
      throw new TypeError(`name must be a string or null, got ${describe(name)}`);
    }
    this.dataBytes = toBytes(data, "data").slice();
    this.name = name;
    Object.freeze(this);
  }

  /** A profile with a carried name. */
  static named(name: string, data: BytesLike): IccProfile {
    if (typeof name !== "string") {
      throw new TypeError(`name must be a string, got ${describe(name)}`);
    }
    return new IccProfile(data, name);
  }

  /** The raw ICC profile bytes (a copy). */
  get data(): Uint8Array {
    return this.dataBytes.slice();
  }

  toString(): string {
    return this.name === null
      ? `IccProfile(data=${this.dataBytes.length} bytes)`
      : `IccProfile(name=${JSON.stringify(this.name)}, data=${this.dataBytes.length} bytes)`;
  }
}

// ---------------------------------------------------------------------------
// FrameDelay
// ---------------------------------------------------------------------------

/** The display delay of a `Frame`, as an exact rational number of seconds. */
export class FrameDelay {
  /** No delay (`0/1`). */
  static readonly ZERO = new FrameDelay(0, 1);

  /** Numerator of the delay fraction, in seconds. */
  readonly numerator: number;
  /** Denominator of the delay fraction. */
  readonly denominator: number;

  /**
   * A delay of `numerator / denominator` seconds. A zero denominator is
   * normalized to one; `new FrameDelay()` is no delay.
   */
  constructor(numerator: number = 0, denominator: number = 1) {
    this.numerator = u32(numerator, "numerator");
    const normalized = u32(denominator, "denominator");
    this.denominator = normalized === 0 ? 1 : normalized;
    Object.freeze(this);
  }

  /** The delay in seconds. */
  asSeconds(): number {
    return this.numerator / this.denominator;
  }

  /** Whether the delay is zero. */
  isZero(): boolean {
    return this.numerator === 0;
  }

  toString(): string {
    return `FrameDelay(numerator=${this.numerator}, denominator=${this.denominator})`;
  }
}

// ---------------------------------------------------------------------------
// LoopCount
// ---------------------------------------------------------------------------

/** How often a multi-frame sequence plays. */
export class LoopCount {
  /** Repeat the sequence indefinitely. */
  static readonly Forever = new LoopCount(null);

  private readonly times: number | null;

  private constructor(times: number | null) {
    this.times = times;
    Object.freeze(this);
  }

  /** Play the sequence `count` times (`LoopCount.times(1)` plays once). */
  static times(count: number): LoopCount {
    return new LoopCount(u32(count, "count"));
  }

  /** Whether the sequence repeats indefinitely. */
  get isForever(): boolean {
    return this.times === null;
  }

  /** The number of plays, or `null` for `LoopCount.Forever`. */
  get count(): number | null {
    return this.times;
  }

  toString(): string {
    return this.times === null ? "LoopCount.Forever" : `LoopCount.times(${this.times})`;
  }

  toJSON(): number | "forever" {
    return this.times === null ? "forever" : this.times;
  }
}

// ---------------------------------------------------------------------------
// Wasm handle plumbing
// ---------------------------------------------------------------------------

const surfaceHandles = new WeakMap<Surface, WasmSurface>();
const frameHandles = new WeakMap<Frame, WasmFrame>();
const animationHandles = new WeakMap<Animation, WasmAnimation>();

function surfaceWasm(surface: Surface): WasmSurface {
  const handle = surfaceHandles.get(surface);
  if (handle === undefined) throw new Error("Surface has been freed");
  return handle;
}

function frameWasm(frame: Frame): WasmFrame {
  const handle = frameHandles.get(frame);
  if (handle === undefined) throw new Error("Frame has been freed");
  return handle;
}

function animationWasm(animation: Animation): WasmAnimation {
  const handle = animationHandles.get(animation);
  if (handle === undefined) throw new Error("Animation has been freed");
  return handle;
}

// ---------------------------------------------------------------------------
// Surface — the format-free raster surface
// ---------------------------------------------------------------------------

/**
 * A decoded, format-free pixel surface.
 *
 * Build one with the `Surface.from*` constructors; instances are immutable.
 * `withColorSpace` and `withIccProfile` return a new `Surface` (matching the
 * Rust crate's by-value builder methods) and leave the original unchanged.
 *
 * A `Surface` owns wasm memory; call `free()` when you are done with it.
 */
export class Surface {
  private constructor() {}

  /** Build a tightly packed RGBA-8 surface. */
  static fromRgba8(width: number, height: number, pixels: BytesLike): Surface {
    const w = u32(width, "width");
    const h = u32(height, "height");
    const data = toBytes(pixels, "pixels");
    return wrapSurface(wasmCall(() => wasm().Surface.fromRgba8(w, h, data)));
  }

  /** Build a tightly packed RGB-8 surface. */
  static fromRgb8(width: number, height: number, pixels: BytesLike): Surface {
    const w = u32(width, "width");
    const h = u32(height, "height");
    const data = toBytes(pixels, "pixels");
    return wrapSurface(wasmCall(() => wasm().Surface.fromRgb8(w, h, data)));
  }

  /**
   * Build a tightly packed indexed-8 surface with its palette.
   *
   * `palette` is an array of `PaletteEntry` objects, 4-integer
   * `(red, green, blue, alpha)` tuples or `{ red, green, blue, alpha }`
   * objects.
   */
  static fromIndexed8(
    width: number,
    height: number,
    pixels: BytesLike,
    palette: PaletteLike,
  ): Surface {
    const w = u32(width, "width");
    const h = u32(height, "height");
    const data = toBytes(pixels, "pixels");
    const entries = paletteBytes(palette);
    return wrapSurface(
      wasmCall(() => wasm().Surface.fromIndexed8(w, h, data, entries)),
    );
  }

  /** Build a tightly packed gray-8 surface. */
  static fromGray8(width: number, height: number, pixels: BytesLike): Surface {
    const w = u32(width, "width");
    const h = u32(height, "height");
    const data = toBytes(pixels, "pixels");
    return wrapSurface(wasmCall(() => wasm().Surface.fromGray8(w, h, data)));
  }

  /** Build a tightly packed gray+alpha-8 surface. */
  static fromGrayAlpha8(width: number, height: number, pixels: BytesLike): Surface {
    const w = u32(width, "width");
    const h = u32(height, "height");
    const data = toBytes(pixels, "pixels");
    return wrapSurface(wasmCall(() => wasm().Surface.fromGrayAlpha8(w, h, data)));
  }

  /** Build a tightly packed RGBA-16 surface (channels big-endian). */
  static fromRgba16(width: number, height: number, pixels: BytesLike): Surface {
    const w = u32(width, "width");
    const h = u32(height, "height");
    const data = toBytes(pixels, "pixels");
    return wrapSurface(wasmCall(() => wasm().Surface.fromRgba16(w, h, data)));
  }

  /** Build a tightly packed RGB-16 surface (channels big-endian). */
  static fromRgb16(width: number, height: number, pixels: BytesLike): Surface {
    const w = u32(width, "width");
    const h = u32(height, "height");
    const data = toBytes(pixels, "pixels");
    return wrapSurface(wasmCall(() => wasm().Surface.fromRgb16(w, h, data)));
  }

  /** Build a tightly packed gray-16 surface (channel big-endian). */
  static fromGray16(width: number, height: number, pixels: BytesLike): Surface {
    const w = u32(width, "width");
    const h = u32(height, "height");
    const data = toBytes(pixels, "pixels");
    return wrapSurface(wasmCall(() => wasm().Surface.fromGray16(w, h, data)));
  }

  /** Build a tightly packed gray+alpha-16 surface (channels big-endian). */
  static fromGrayAlpha16(width: number, height: number, pixels: BytesLike): Surface {
    const w = u32(width, "width");
    const h = u32(height, "height");
    const data = toBytes(pixels, "pixels");
    return wrapSurface(wasmCall(() => wasm().Surface.fromGrayAlpha16(w, h, data)));
  }

  /** Build a tightly packed CMYK-8 surface. */
  static fromCmyk8(width: number, height: number, pixels: BytesLike): Surface {
    const w = u32(width, "width");
    const h = u32(height, "height");
    const data = toBytes(pixels, "pixels");
    return wrapSurface(wasmCall(() => wasm().Surface.fromCmyk8(w, h, data)));
  }

  /**
   * Return a copy of this surface with a different colour space, keeping the
   * pixel layout. This surface is unchanged.
   *
   * `colorSpace` is a `ColorSpace` or a name such as `"srgb"`, `"gray"`,
   * `"cmyk"` or `"unspecified"` (case-insensitive).
   */
  withColorSpace(colorSpace: ColorSpace | string): Surface {
    const space = ColorSpace.from(colorSpace);
    return wrapSurface(
      wasmCall(() => surfaceWasm(this).withColorSpace(space.name)),
    );
  }

  /**
   * Return a copy of this surface carrying `profile`. This surface is
   * unchanged.
   */
  withIccProfile(profile: IccProfile): Surface {
    if (!(profile instanceof IccProfile)) {
      throw new TypeError("profile must be an IccProfile");
    }
    const data = profile.data;
    const name = profile.name;
    return wrapSurface(
      wasmCall(() => surfaceWasm(this).withIccProfile(data, name)),
    );
  }

  /** Surface width in pixels. */
  get width(): number {
    return surfaceWasm(this).width();
  }

  /** Surface height in pixels. */
  get height(): number {
    return surfaceWasm(this).height();
  }

  /** Bytes between the starts of consecutive rows in `pixels`. */
  get stride(): number {
    return surfaceWasm(this).stride();
  }

  /** The row-major pixel data as a fresh `Uint8Array`. */
  get pixels(): Uint8Array {
    return surfaceWasm(this).pixels();
  }

  /**
   * The palette entries (empty unless `colorType` is `ColorType.Indexed8`).
   * A fresh list on every access.
   */
  get palette(): PaletteEntry[] {
    const bytes = surfaceWasm(this).palette();
    const palette: PaletteEntry[] = [];
    for (let offset = 0; offset < bytes.length; offset += 4) {
      palette.push(
        new PaletteEntry(
          bytes[offset],
          bytes[offset + 1],
          bytes[offset + 2],
          bytes[offset + 3],
        ),
      );
    }
    return palette;
  }

  /** The pixel layout. */
  get colorType(): ColorType {
    return ColorType.from(surfaceWasm(this).colorType());
  }

  /** The colour space. */
  get colorSpace(): ColorSpace {
    return ColorSpace.from(surfaceWasm(this).colorSpace());
  }

  /** The embedded ICC colour profile, if any. */
  get iccProfile(): IccProfile | null {
    const handle = surfaceWasm(this);
    const data = handle.iccProfileData();
    if (data === undefined) return null;
    const name = handle.iccProfileName();
    return new IccProfile(data, name ?? null);
  }

  /**
   * The tightly packed pixel bytes, if this surface has exactly
   * `colorType`.
   *
   * `colorType` is a `ColorType` or a name such as `"rgba8"` or
   * `"gray_alpha16"` (case-insensitive).
   */
  pixelsAs(colorType: ColorType | string): Uint8Array {
    const layout = ColorType.from(colorType);
    return wasmCall(() => surfaceWasm(this).pixelsAs(layout.name));
  }

  /** The tightly packed RGBA-8 pixel bytes, if this surface is RGBA-8. */
  rgba8Pixels(): Uint8Array {
    return wasmCall(() => surfaceWasm(this).rgba8Pixels());
  }

  /** The tightly packed RGB-8 pixel bytes, if this surface is RGB-8. */
  rgb8Pixels(): Uint8Array {
    return wasmCall(() => surfaceWasm(this).rgb8Pixels());
  }

  /** The tightly packed index bytes, if this surface is indexed-8. */
  indexed8Pixels(): Uint8Array {
    return wasmCall(() => surfaceWasm(this).indexed8Pixels());
  }

  /** The tightly packed gray-8 pixel bytes, if this surface is gray-8. */
  gray8Pixels(): Uint8Array {
    return wasmCall(() => surfaceWasm(this).gray8Pixels());
  }

  /** The tightly packed gray+alpha-8 pixel bytes, if this surface is
   * gray+alpha-8. */
  grayAlpha8Pixels(): Uint8Array {
    return wasmCall(() => surfaceWasm(this).grayAlpha8Pixels());
  }

  /** The tightly packed RGBA-16 pixel bytes (big-endian), if this surface is
   * RGBA-16. */
  rgba16Pixels(): Uint8Array {
    return wasmCall(() => surfaceWasm(this).rgba16Pixels());
  }

  /** The tightly packed RGB-16 pixel bytes (big-endian), if this surface is
   * RGB-16. */
  rgb16Pixels(): Uint8Array {
    return wasmCall(() => surfaceWasm(this).rgb16Pixels());
  }

  /** The tightly packed gray-16 pixel bytes (big-endian), if this surface is
   * gray-16. */
  gray16Pixels(): Uint8Array {
    return wasmCall(() => surfaceWasm(this).gray16Pixels());
  }

  /** The tightly packed gray+alpha-16 pixel bytes (big-endian), if this
   * surface is gray+alpha-16. */
  grayAlpha16Pixels(): Uint8Array {
    return wasmCall(() => surfaceWasm(this).grayAlpha16Pixels());
  }

  /** The tightly packed CMYK-8 pixel bytes, if this surface is CMYK-8. */
  cmyk8Pixels(): Uint8Array {
    return wasmCall(() => surfaceWasm(this).cmyk8Pixels());
  }

  /**
   * The pixel at `(x, y)` as four RGBA-8 channels, if this surface is
   * RGBA-8.
   */
  rgba8At(x: number, y: number): [number, number, number, number] {
    const px = u32(x, "x");
    const py = u32(y, "y");
    const pixel = wasmCall(() => surfaceWasm(this).rgba8At(px, py));
    return [pixel[0], pixel[1], pixel[2], pixel[3]];
  }

  /**
   * The pixel at `(x, y)` as four RGBA-16 channels (big-endian in the
   * buffer), if this surface is RGBA-16.
   */
  rgba16At(x: number, y: number): [number, number, number, number] {
    const px = u32(x, "x");
    const py = u32(y, "y");
    const pixel = wasmCall(() => surfaceWasm(this).rgba16At(px, py));
    return [pixel[0], pixel[1], pixel[2], pixel[3]];
  }

  toString(): string {
    return `Surface(width=${this.width}, height=${this.height}, stride=${this.stride}, colorType=${this.colorType}, colorSpace=${this.colorSpace}, pixels=${this.pixels.length}, palette=${this.palette.length}, iccProfile=${this.iccProfile !== null})`;
  }

  /** Release the wasm memory backing this surface. */
  free(): void {
    const handle = surfaceHandles.get(this);
    if (handle === undefined) return;
    surfaceHandles.delete(this);
    handle.free();
  }
}

// ---------------------------------------------------------------------------
// Frame
// ---------------------------------------------------------------------------

/**
 * One frame of a multi-frame raster.
 *
 * `new Frame(surface)` is a full-canvas frame at the origin with no delay,
 * keeping its pixels and replacing the canvas (`DisposeOp.Keep`,
 * `BlendOp.Source`). The `with*` methods return a new `Frame`, leaving the
 * original unchanged.
 */
export class Frame {
  /**
   * A full-canvas frame at the origin with no delay, keeping its pixels and
   * replacing the canvas.
   */
  constructor(surface: Surface) {
    if (!(surface instanceof Surface)) {
      throw new TypeError("surface must be a Surface");
    }
    frameHandles.set(
      this,
      wasmCall(() => new (wasm().Frame)(surfaceWasm(surface))),
    );
  }

  /** Return a copy of this frame placed at `(x, y)` on the canvas. */
  withOffset(x: number, y: number): Frame {
    const px = u32(x, "x");
    const py = u32(y, "y");
    return wrapFrame(wasmCall(() => frameWasm(this).withOffset(px, py)));
  }

  /** Return a copy of this frame with the display delay after it. */
  withDelay(delay: FrameDelay): Frame {
    if (!(delay instanceof FrameDelay)) {
      throw new TypeError("delay must be a FrameDelay");
    }
    return wrapFrame(
      wasmCall(() => frameWasm(this).withDelay(delay.numerator, delay.denominator)),
    );
  }

  /**
   * Return a copy of this frame with the disposal operation.
   *
   * `dispose` is a `DisposeOp` or a name such as `"keep"`, `"background"` or
   * `"previous"` (case-insensitive).
   */
  withDispose(dispose: DisposeOp | string): Frame {
    const op = DisposeOp.from(dispose);
    return wrapFrame(wasmCall(() => frameWasm(this).withDispose(op.name)));
  }

  /**
   * Return a copy of this frame with the blend operation.
   *
   * `blend` is a `BlendOp` or a name such as `"source"` or `"over"`
   * (case-insensitive).
   */
  withBlend(blend: BlendOp | string): Frame {
    const op = BlendOp.from(blend);
    return wrapFrame(wasmCall(() => frameWasm(this).withBlend(op.name)));
  }

  /** The frame's decoded pixels (a fresh copy on every access). */
  get surface(): Surface {
    return wrapSurface(wasmCall(() => frameWasm(this).surface()));
  }

  /** Canvas x position of the frame's top-left corner, in pixels. */
  get x(): number {
    return frameWasm(this).x();
  }

  /** Canvas y position of the frame's top-left corner, in pixels. */
  get y(): number {
    return frameWasm(this).y();
  }

  /** Display delay after this frame. */
  get delay(): FrameDelay {
    const handle = frameWasm(this);
    return new FrameDelay(handle.delayNumerator(), handle.delayDenominator());
  }

  /** How the canvas is treated after this frame is displayed. */
  get dispose(): DisposeOp {
    return DisposeOp.from(frameWasm(this).dispose());
  }

  /** How this frame's pixels are combined with the canvas. */
  get blend(): BlendOp {
    return BlendOp.from(frameWasm(this).blend());
  }

  toString(): string {
    const surface = this.surface;
    try {
      return `Frame(x=${this.x}, y=${this.y}, width=${surface.width}, height=${surface.height}, delay=${this.delay}, dispose=${this.dispose}, blend=${this.blend})`;
    } finally {
      surface.free();
    }
  }

  /** Release the wasm memory backing this frame. */
  free(): void {
    const handle = frameHandles.get(this);
    if (handle === undefined) return;
    frameHandles.delete(this);
    handle.free();
  }
}

// ---------------------------------------------------------------------------
// Animation
// ---------------------------------------------------------------------------

/**
 * A format-free multi-frame raster: an ordered run of `Frame` objects
 * composited onto a shared canvas.
 *
 * An `Animation` is mutable: `pushFrame` appends to it. The `with*` builder
 * methods set a field and return the same animation, for chaining.
 */
export class Animation {
  /**
   * An empty animation over a `width` x `height` canvas that plays once
   * (`LoopCount.times(1)`, `ColorSpace.Srgb`, no ICC profile, no poster).
   */
  constructor(width: number, height: number) {
    const w = u32(width, "width");
    const h = u32(height, "height");
    animationHandles.set(this, wasmCall(() => new (wasm().Animation)(w, h)));
  }

  /** Append a frame. */
  pushFrame(frame: Frame): void {
    if (!(frame instanceof Frame)) {
      throw new TypeError("frame must be a Frame");
    }
    wasmCall(() => animationWasm(this).pushFrame(frameWasm(frame)));
  }

  /** The number of frames. */
  frameCount(): number {
    return animationWasm(this).frameCount();
  }

  /** Set how often the sequence plays; returns this animation. */
  withLoopCount(loopCount: LoopCount): this {
    if (!(loopCount instanceof LoopCount)) {
      throw new TypeError("loopCount must be a LoopCount");
    }
    const handle = animationWasm(this);
    const count = loopCount.count;
    if (count === null) {
      wasmCall(() => handle.withLoopCountForever());
    } else {
      wasmCall(() => handle.withLoopCountTimes(count));
    }
    return this;
  }

  /** Append a frame; returns this animation. */
  withFrame(frame: Frame): this {
    if (!(frame instanceof Frame)) {
      throw new TypeError("frame must be a Frame");
    }
    wasmCall(() => animationWasm(this).withFrame(frameWasm(frame)));
    return this;
  }

  /**
   * Set the colour space shared by the frames; returns this animation.
   *
   * `colorSpace` is a `ColorSpace` or a name such as `"srgb"`, `"gray"`,
   * `"cmyk"` or `"unspecified"` (case-insensitive).
   */
  withColorSpace(colorSpace: ColorSpace | string): this {
    const space = ColorSpace.from(colorSpace);
    wasmCall(() => animationWasm(this).withColorSpace(space.name));
    return this;
  }

  /** Attach an ICC colour profile shared by the frames; returns this
   * animation. */
  withIccProfile(profile: IccProfile): this {
    if (!(profile instanceof IccProfile)) {
      throw new TypeError("profile must be an IccProfile");
    }
    const data = profile.data;
    const name = profile.name;
    wasmCall(() => animationWasm(this).withIccProfile(data, name));
    return this;
  }

  /** Set the still image for decoders that do not play the sequence; returns
   * this animation. */
  withPoster(poster: Surface): this {
    if (!(poster instanceof Surface)) {
      throw new TypeError("poster must be a Surface");
    }
    wasmCall(() => animationWasm(this).withPoster(surfaceWasm(poster)));
    return this;
  }

  /** Canvas width in pixels. */
  get width(): number {
    return animationWasm(this).width();
  }

  /** Canvas height in pixels. */
  get height(): number {
    return animationWasm(this).height();
  }

  /** The frames in display order (fresh copies on every access). */
  get frames(): Frame[] {
    return animationWasm(this)
      .frames()
      .map((handle) => wrapFrame(handle));
  }

  /** How often the sequence plays. */
  get loopCount(): LoopCount {
    const times = animationWasm(this).loopTimes();
    return times === undefined ? LoopCount.Forever : LoopCount.times(times);
  }

  /** The colour space shared by the frames. */
  get colorSpace(): ColorSpace {
    return ColorSpace.from(animationWasm(this).colorSpace());
  }

  /** The embedded ICC colour profile shared by the frames, if any. */
  get iccProfile(): IccProfile | null {
    const handle = animationWasm(this);
    const data = handle.iccProfileData();
    if (data === undefined) return null;
    const name = handle.iccProfileName();
    return new IccProfile(data, name ?? null);
  }

  /** The still image for decoders that do not play the sequence, if any. */
  get poster(): Surface | null {
    const handle = animationWasm(this).poster();
    return handle === undefined ? null : wrapSurface(handle);
  }

  toString(): string {
    return `Animation(width=${this.width}, height=${this.height}, frames=${this.frameCount()}, loopCount=${this.loopCount})`;
  }

  /** Release the wasm memory backing this animation. */
  free(): void {
    const handle = animationHandles.get(this);
    if (handle === undefined) return;
    animationHandles.delete(this);
    handle.free();
  }
}

// ---------------------------------------------------------------------------
// Internal wrappers: build a TS object around a wasm handle without running
// the public constructor.
// ---------------------------------------------------------------------------

function wrapSurface(handle: WasmSurface): Surface {
  const surface = Object.create(Surface.prototype) as Surface;
  surfaceHandles.set(surface, handle);
  return surface;
}

function wrapFrame(handle: WasmFrame): Frame {
  const frame = Object.create(Frame.prototype) as Frame;
  frameHandles.set(frame, handle);
  return frame;
}
