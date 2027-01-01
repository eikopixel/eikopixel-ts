/* tslint:disable */
/* eslint-disable */
/**
 * How a frame's pixels are combined with the canvas.
 */

export type BlendOp = "source" | "over";
/**
 * The colour space of a `Surface`'s pixel values.
 */

export type ColorSpace = "srgb" | "gray" | "cmyk" | "unspecified";
/**
 * The pixel layout of a `Surface`'s pixel buffer.
 *
 * The 16-bit layouts store every channel as two bytes, most-significant byte
 * first (big-endian).
 */

export type ColorType = "rgba8" | "rgb8" | "indexed8" | "gray8" | "gray_alpha8" | "rgba16" | "rgb16" | "gray16" | "gray_alpha16" | "cmyk8";
/**
 * How the canvas is treated after a frame has been displayed.
 */

export type DisposeOp = "keep" | "background" | "previous";

/**
 * A format-free multi-frame raster: an ordered run of `Frame`s composited
 * onto a shared canvas.
 *
 * An `Animation` is mutable: `push_frame` appends to it. The `with_*`
 * builder methods set a field and return nothing, for the wrapper to chain.
 */
export class Animation {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The colour space shared by the frames.
     */
    colorSpace(): ColorSpace;
    /**
     * The number of frames.
     */
    frameCount(): number;
    /**
     * The frames in display order (fresh copies on every access).
     */
    frames(): Frame[];
    /**
     * Canvas height in pixels.
     */
    height(): number;
    /**
     * The embedded ICC colour profile bytes shared by the frames, if any.
     */
    iccProfileData(): Uint8Array | undefined;
    /**
     * The embedded ICC colour profile name shared by the frames, if any.
     */
    iccProfileName(): string | undefined;
    /**
     * The number of plays, or `undefined` for `LoopCount::Forever`.
     */
    loopTimes(): number | undefined;
    /**
     * An empty animation over a `width` x `height` canvas that plays once
     * (`LoopCount::Times(1)`, `ColorSpace::Srgb`, no ICC profile, no poster).
     */
    constructor(width: number, height: number);
    /**
     * The still image for decoders that do not play the sequence, if any.
     */
    poster(): Surface | undefined;
    /**
     * Append a frame.
     */
    pushFrame(frame: Frame): void;
    /**
     * Canvas width in pixels.
     */
    width(): number;
    /**
     * Set the colour space shared by the frames.
     */
    withColorSpace(color_space: ColorSpace): void;
    /**
     * Append a frame (builder form).
     */
    withFrame(frame: Frame): void;
    /**
     * Attach an ICC colour profile shared by the frames.
     */
    withIccProfile(data: Uint8Array | number[], name?: string | null): void;
    /**
     * Set how often the sequence plays to repeat indefinitely.
     */
    withLoopCountForever(): void;
    /**
     * Set how often the sequence plays to a fixed count.
     */
    withLoopCountTimes(count: number): void;
    /**
     * Set the still image for decoders that do not play the sequence.
     */
    withPoster(poster: Surface): void;
}

/**
 * One frame of a multi-frame raster.
 *
 * `Frame(surface)` is a full-canvas frame at the origin with no delay,
 * keeping its pixels and replacing the canvas. The `with_*` methods return a
 * new `Frame`, matching the Rust crate's by-value builder methods.
 */
export class Frame {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * How this frame's pixels are combined with the canvas.
     */
    blend(): BlendOp;
    /**
     * Denominator of the display delay fraction.
     */
    delayDenominator(): number;
    /**
     * Numerator of the display delay fraction, in seconds.
     */
    delayNumerator(): number;
    /**
     * How the canvas is treated after this frame is displayed.
     */
    dispose(): DisposeOp;
    /**
     * A full-canvas frame at the origin with no delay, keeping its pixels
     * and replacing the canvas.
     */
    constructor(surface: Surface);
    /**
     * The frame's decoded pixels (a copy).
     */
    surface(): Surface;
    /**
     * Return a copy of this frame with the blend operation.
     */
    withBlend(blend: BlendOp): Frame;
    /**
     * Return a copy of this frame with the display delay after it.
     */
    withDelay(numerator: number, denominator: number): Frame;
    /**
     * Return a copy of this frame with the disposal operation.
     */
    withDispose(dispose: DisposeOp): Frame;
    /**
     * Return a copy of this frame placed at `(x, y)` on the canvas.
     */
    withOffset(x: number, y: number): Frame;
    /**
     * Canvas x position of the frame's top-left corner, in pixels.
     */
    x(): number;
    /**
     * Canvas y position of the frame's top-left corner, in pixels.
     */
    y(): number;
}

/**
 * A decoded, format-free pixel surface.
 *
 * Build one with the `Surface.from_*` constructors; instances are immutable.
 * `with_color_space` and `with_icc_profile` return a new `Surface` (matching
 * the Rust crate's by-value builder methods) and leave the original unchanged.
 */
export class Surface {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The tightly packed CMYK-8 pixel bytes, if this surface is CMYK-8.
     */
    cmyk8Pixels(): Uint8Array;
    /**
     * The colour space.
     */
    colorSpace(): ColorSpace;
    /**
     * The pixel layout.
     */
    colorType(): ColorType;
    /**
     * Build a tightly packed CMYK-8 surface.
     */
    static fromCmyk8(width: number, height: number, pixels: Uint8Array | number[]): Surface;
    /**
     * Build a tightly packed gray-16 surface (channel big-endian).
     */
    static fromGray16(width: number, height: number, pixels: Uint8Array | number[]): Surface;
    /**
     * Build a tightly packed gray-8 surface.
     */
    static fromGray8(width: number, height: number, pixels: Uint8Array | number[]): Surface;
    /**
     * Build a tightly packed gray+alpha-16 surface (channels big-endian).
     */
    static fromGrayAlpha16(width: number, height: number, pixels: Uint8Array | number[]): Surface;
    /**
     * Build a tightly packed gray+alpha-8 surface.
     */
    static fromGrayAlpha8(width: number, height: number, pixels: Uint8Array | number[]): Surface;
    /**
     * Build a tightly packed indexed-8 surface with its palette.
     *
     * `palette` is the palette flattened to four bytes (red, green, blue,
     * alpha) per entry.
     */
    static fromIndexed8(width: number, height: number, pixels: Uint8Array | number[], palette: Uint8Array | number[]): Surface;
    /**
     * Build a tightly packed RGB-16 surface (channels big-endian).
     */
    static fromRgb16(width: number, height: number, pixels: Uint8Array | number[]): Surface;
    /**
     * Build a tightly packed RGB-8 surface.
     */
    static fromRgb8(width: number, height: number, pixels: Uint8Array | number[]): Surface;
    /**
     * Build a tightly packed RGBA-16 surface (channels big-endian).
     */
    static fromRgba16(width: number, height: number, pixels: Uint8Array | number[]): Surface;
    /**
     * Build a tightly packed RGBA-8 surface.
     */
    static fromRgba8(width: number, height: number, pixels: Uint8Array | number[]): Surface;
    /**
     * The tightly packed gray-16 pixel bytes (big-endian), if this surface
     * is gray-16.
     */
    gray16Pixels(): Uint8Array;
    /**
     * The tightly packed gray-8 pixel bytes, if this surface is gray-8.
     */
    gray8Pixels(): Uint8Array;
    /**
     * The tightly packed gray+alpha-16 pixel bytes (big-endian), if this
     * surface is gray+alpha-16.
     */
    grayAlpha16Pixels(): Uint8Array;
    /**
     * The tightly packed gray+alpha-8 pixel bytes, if this surface is
     * gray+alpha-8.
     */
    grayAlpha8Pixels(): Uint8Array;
    /**
     * Surface height in pixels.
     */
    height(): number;
    /**
     * The embedded ICC colour profile bytes, if any.
     */
    iccProfileData(): Uint8Array | undefined;
    /**
     * The embedded ICC colour profile name, if any.
     */
    iccProfileName(): string | undefined;
    /**
     * The tightly packed index bytes, if this surface is indexed-8.
     */
    indexed8Pixels(): Uint8Array;
    /**
     * The palette entries flattened to four bytes (red, green, blue, alpha)
     * per entry (empty unless indexed).
     */
    palette(): Uint8Array;
    /**
     * The tightly packed pixel bytes, if this surface has exactly
     * `color_type`.
     */
    pixelsAs(color_type: ColorType): Uint8Array;
    /**
     * The row-major pixel data (a copy).
     */
    pixels(): Uint8Array;
    /**
     * The tightly packed RGB-16 pixel bytes (big-endian), if this surface is
     * RGB-16.
     */
    rgb16Pixels(): Uint8Array;
    /**
     * The tightly packed RGB-8 pixel bytes, if this surface is RGB-8.
     */
    rgb8Pixels(): Uint8Array;
    /**
     * The pixel at `(x, y)` as four RGBA-16 channels (big-endian in the
     * buffer), if this surface is RGBA-16.
     */
    rgba16At(x: number, y: number): Uint16Array;
    /**
     * The tightly packed RGBA-16 pixel bytes (big-endian), if this surface
     * is RGBA-16.
     */
    rgba16Pixels(): Uint8Array;
    /**
     * The pixel at `(x, y)` as four RGBA-8 channels, if this surface is
     * RGBA-8.
     */
    rgba8At(x: number, y: number): Uint8Array;
    /**
     * The tightly packed RGBA-8 pixel bytes, if this surface is RGBA-8.
     */
    rgba8Pixels(): Uint8Array;
    /**
     * Bytes between the starts of consecutive rows in `pixels`.
     */
    stride(): number;
    /**
     * Surface width in pixels.
     */
    width(): number;
    /**
     * Return a copy of this surface with a different colour space, keeping
     * the pixel layout.
     */
    withColorSpace(color_space: ColorSpace): Surface;
    /**
     * Return a copy of this surface carrying the given ICC profile.
     */
    withIccProfile(data: Uint8Array | number[], name?: string | null): Surface;
}

/**
 * Bytes per pixel in a tightly packed surface of this layout.
 */
export function colorTypeBytesPerPixel(color_type: ColorType): number;

/**
 * Bits per channel: 8 or 16.
 */
export function colorTypeChannelBits(color_type: ColorType): number;

/**
 * Channels per pixel in the packed layout.
 */
export function colorTypeChannels(color_type: ColorType): number;

/**
 * Whether pixels are indices into `Surface.palette`.
 */
export function colorTypeIsIndexed(color_type: ColorType): boolean;

/**
 * Short label used in `LossReport` messages (for example `"RGBA-8"`).
 */
export function colorTypeLabel(color_type: ColorType): string;
