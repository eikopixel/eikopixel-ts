/* @ts-self-types="./eikopixel.d.ts" */

/**
 * A format-free multi-frame raster: an ordered run of `Frame`s composited
 * onto a shared canvas.
 *
 * An `Animation` is mutable: `push_frame` appends to it. The `with_*`
 * builder methods set a field and return nothing, for the wrapper to chain.
 */
class Animation {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        AnimationFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_animation_free(ptr, 0);
    }
    /**
     * The colour space shared by the frames.
     * @returns {ColorSpace}
     */
    colorSpace() {
        const ret = wasm.animation_colorSpace(this.__wbg_ptr);
        return __wbindgen_enum_ColorSpace[ret];
    }
    /**
     * The number of frames.
     * @returns {number}
     */
    frameCount() {
        const ret = wasm.animation_frameCount(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * The frames in display order (fresh copies on every access).
     * @returns {Frame[]}
     */
    frames() {
        const ret = wasm.animation_frames(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Canvas height in pixels.
     * @returns {number}
     */
    height() {
        const ret = wasm.animation_height(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * The embedded ICC colour profile bytes shared by the frames, if any.
     * @returns {Uint8Array | undefined}
     */
    iccProfileData() {
        const ret = wasm.animation_iccProfileData(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v1;
    }
    /**
     * The embedded ICC colour profile name shared by the frames, if any.
     * @returns {string | undefined}
     */
    iccProfileName() {
        const ret = wasm.animation_iccProfileName(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getStringFromWasm0(ret[0], ret[1]);
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v1;
    }
    /**
     * The number of plays, or `undefined` for `LoopCount::Forever`.
     * @returns {number | undefined}
     */
    loopTimes() {
        const ret = wasm.animation_loopTimes(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
    /**
     * An empty animation over a `width` x `height` canvas that plays once
     * (`LoopCount::Times(1)`, `ColorSpace::Srgb`, no ICC profile, no poster).
     * @param {number} width
     * @param {number} height
     */
    constructor(width, height) {
        const ret = wasm.animation_new(width, height);
        this.__wbg_ptr = ret;
        AnimationFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * The still image for decoders that do not play the sequence, if any.
     * @returns {Surface | undefined}
     */
    poster() {
        const ret = wasm.animation_poster(this.__wbg_ptr);
        return ret === 0 ? undefined : Surface.__wrap(ret);
    }
    /**
     * Append a frame.
     * @param {Frame} frame
     */
    pushFrame(frame) {
        _assertClass(frame, Frame);
        wasm.animation_pushFrame(this.__wbg_ptr, frame.__wbg_ptr);
    }
    /**
     * Canvas width in pixels.
     * @returns {number}
     */
    width() {
        const ret = wasm.animation_width(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Set the colour space shared by the frames.
     * @param {ColorSpace} color_space
     */
    withColorSpace(color_space) {
        wasm.animation_withColorSpace(this.__wbg_ptr, (__wbindgen_enum_ColorSpace.indexOf(color_space) + 1 || 5) - 1);
    }
    /**
     * Append a frame (builder form).
     * @param {Frame} frame
     */
    withFrame(frame) {
        _assertClass(frame, Frame);
        wasm.animation_withFrame(this.__wbg_ptr, frame.__wbg_ptr);
    }
    /**
     * Attach an ICC colour profile shared by the frames.
     * @param {Uint8Array | number[]} data
     * @param {string | null} [name]
     */
    withIccProfile(data, name) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = isLikeNone(name) ? 0 : passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        wasm.animation_withIccProfile(this.__wbg_ptr, ptr0, len0, ptr1, len1);
    }
    /**
     * Set how often the sequence plays to repeat indefinitely.
     */
    withLoopCountForever() {
        wasm.animation_withLoopCountForever(this.__wbg_ptr);
    }
    /**
     * Set how often the sequence plays to a fixed count.
     * @param {number} count
     */
    withLoopCountTimes(count) {
        wasm.animation_withLoopCountTimes(this.__wbg_ptr, count);
    }
    /**
     * Set the still image for decoders that do not play the sequence.
     * @param {Surface} poster
     */
    withPoster(poster) {
        _assertClass(poster, Surface);
        wasm.animation_withPoster(this.__wbg_ptr, poster.__wbg_ptr);
    }
}
if (Symbol.dispose) Animation.prototype[Symbol.dispose] = Animation.prototype.free;
exports.Animation = Animation;

/**
 * One frame of a multi-frame raster.
 *
 * `Frame(surface)` is a full-canvas frame at the origin with no delay,
 * keeping its pixels and replacing the canvas. The `with_*` methods return a
 * new `Frame`, matching the Rust crate's by-value builder methods.
 */
class Frame {
    static __wrap(ptr) {
        const obj = Object.create(Frame.prototype);
        obj.__wbg_ptr = ptr;
        FrameFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        FrameFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_frame_free(ptr, 0);
    }
    /**
     * How this frame's pixels are combined with the canvas.
     * @returns {BlendOp}
     */
    blend() {
        const ret = wasm.frame_blend(this.__wbg_ptr);
        return __wbindgen_enum_BlendOp[ret];
    }
    /**
     * Denominator of the display delay fraction.
     * @returns {number}
     */
    delayDenominator() {
        const ret = wasm.frame_delayDenominator(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Numerator of the display delay fraction, in seconds.
     * @returns {number}
     */
    delayNumerator() {
        const ret = wasm.frame_delayNumerator(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * How the canvas is treated after this frame is displayed.
     * @returns {DisposeOp}
     */
    dispose() {
        const ret = wasm.frame_dispose(this.__wbg_ptr);
        return __wbindgen_enum_DisposeOp[ret];
    }
    /**
     * A full-canvas frame at the origin with no delay, keeping its pixels
     * and replacing the canvas.
     * @param {Surface} surface
     */
    constructor(surface) {
        _assertClass(surface, Surface);
        const ret = wasm.frame_new(surface.__wbg_ptr);
        this.__wbg_ptr = ret;
        FrameFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * The frame's decoded pixels (a copy).
     * @returns {Surface}
     */
    surface() {
        const ret = wasm.frame_surface(this.__wbg_ptr);
        return Surface.__wrap(ret);
    }
    /**
     * Return a copy of this frame with the blend operation.
     * @param {BlendOp} blend
     * @returns {Frame}
     */
    withBlend(blend) {
        const ret = wasm.frame_withBlend(this.__wbg_ptr, (__wbindgen_enum_BlendOp.indexOf(blend) + 1 || 3) - 1);
        return Frame.__wrap(ret);
    }
    /**
     * Return a copy of this frame with the display delay after it.
     * @param {number} numerator
     * @param {number} denominator
     * @returns {Frame}
     */
    withDelay(numerator, denominator) {
        const ret = wasm.frame_withDelay(this.__wbg_ptr, numerator, denominator);
        return Frame.__wrap(ret);
    }
    /**
     * Return a copy of this frame with the disposal operation.
     * @param {DisposeOp} dispose
     * @returns {Frame}
     */
    withDispose(dispose) {
        const ret = wasm.frame_withDispose(this.__wbg_ptr, (__wbindgen_enum_DisposeOp.indexOf(dispose) + 1 || 4) - 1);
        return Frame.__wrap(ret);
    }
    /**
     * Return a copy of this frame placed at `(x, y)` on the canvas.
     * @param {number} x
     * @param {number} y
     * @returns {Frame}
     */
    withOffset(x, y) {
        const ret = wasm.frame_withOffset(this.__wbg_ptr, x, y);
        return Frame.__wrap(ret);
    }
    /**
     * Canvas x position of the frame's top-left corner, in pixels.
     * @returns {number}
     */
    x() {
        const ret = wasm.frame_x(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Canvas y position of the frame's top-left corner, in pixels.
     * @returns {number}
     */
    y() {
        const ret = wasm.frame_y(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) Frame.prototype[Symbol.dispose] = Frame.prototype.free;
exports.Frame = Frame;

/**
 * A decoded, format-free pixel surface.
 *
 * Build one with the `Surface.from_*` constructors; instances are immutable.
 * `with_color_space` and `with_icc_profile` return a new `Surface` (matching
 * the Rust crate's by-value builder methods) and leave the original unchanged.
 */
class Surface {
    static __wrap(ptr) {
        const obj = Object.create(Surface.prototype);
        obj.__wbg_ptr = ptr;
        SurfaceFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SurfaceFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_surface_free(ptr, 0);
    }
    /**
     * The tightly packed CMYK-8 pixel bytes, if this surface is CMYK-8.
     * @returns {Uint8Array}
     */
    cmyk8Pixels() {
        const ret = wasm.surface_cmyk8Pixels(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The colour space.
     * @returns {ColorSpace}
     */
    colorSpace() {
        const ret = wasm.surface_colorSpace(this.__wbg_ptr);
        return __wbindgen_enum_ColorSpace[ret];
    }
    /**
     * The pixel layout.
     * @returns {ColorType}
     */
    colorType() {
        const ret = wasm.surface_colorType(this.__wbg_ptr);
        return __wbindgen_enum_ColorType[ret];
    }
    /**
     * Build a tightly packed CMYK-8 surface.
     * @param {number} width
     * @param {number} height
     * @param {Uint8Array | number[]} pixels
     * @returns {Surface}
     */
    static fromCmyk8(width, height, pixels) {
        const val2 = +width;
        const val3 = +height;
        const ptr0 = passArray8ToWasm0(pixels, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.surface_fromCmyk8(val2, val3, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Surface.__wrap(ret[0]);
    }
    /**
     * Build a tightly packed gray-16 surface (channel big-endian).
     * @param {number} width
     * @param {number} height
     * @param {Uint8Array | number[]} pixels
     * @returns {Surface}
     */
    static fromGray16(width, height, pixels) {
        const val2 = +width;
        const val3 = +height;
        const ptr0 = passArray8ToWasm0(pixels, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.surface_fromGray16(val2, val3, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Surface.__wrap(ret[0]);
    }
    /**
     * Build a tightly packed gray-8 surface.
     * @param {number} width
     * @param {number} height
     * @param {Uint8Array | number[]} pixels
     * @returns {Surface}
     */
    static fromGray8(width, height, pixels) {
        const val2 = +width;
        const val3 = +height;
        const ptr0 = passArray8ToWasm0(pixels, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.surface_fromGray8(val2, val3, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Surface.__wrap(ret[0]);
    }
    /**
     * Build a tightly packed gray+alpha-16 surface (channels big-endian).
     * @param {number} width
     * @param {number} height
     * @param {Uint8Array | number[]} pixels
     * @returns {Surface}
     */
    static fromGrayAlpha16(width, height, pixels) {
        const val2 = +width;
        const val3 = +height;
        const ptr0 = passArray8ToWasm0(pixels, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.surface_fromGrayAlpha16(val2, val3, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Surface.__wrap(ret[0]);
    }
    /**
     * Build a tightly packed gray+alpha-8 surface.
     * @param {number} width
     * @param {number} height
     * @param {Uint8Array | number[]} pixels
     * @returns {Surface}
     */
    static fromGrayAlpha8(width, height, pixels) {
        const val2 = +width;
        const val3 = +height;
        const ptr0 = passArray8ToWasm0(pixels, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.surface_fromGrayAlpha8(val2, val3, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Surface.__wrap(ret[0]);
    }
    /**
     * Build a tightly packed indexed-8 surface with its palette.
     *
     * `palette` is the palette flattened to four bytes (red, green, blue,
     * alpha) per entry.
     * @param {number} width
     * @param {number} height
     * @param {Uint8Array | number[]} pixels
     * @param {Uint8Array | number[]} palette
     * @returns {Surface}
     */
    static fromIndexed8(width, height, pixels, palette) {
        const val3 = +width;
        const val4 = +height;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray8ToWasm0(pixels, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray8ToWasm0(palette, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.surface_fromIndexed8(val3, val4, ptr0, len0, ptr1, len1);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Surface.__wrap(ret[0]);
    }
    /**
     * Build a tightly packed RGB-16 surface (channels big-endian).
     * @param {number} width
     * @param {number} height
     * @param {Uint8Array | number[]} pixels
     * @returns {Surface}
     */
    static fromRgb16(width, height, pixels) {
        const val2 = +width;
        const val3 = +height;
        const ptr0 = passArray8ToWasm0(pixels, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.surface_fromRgb16(val2, val3, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Surface.__wrap(ret[0]);
    }
    /**
     * Build a tightly packed RGB-8 surface.
     * @param {number} width
     * @param {number} height
     * @param {Uint8Array | number[]} pixels
     * @returns {Surface}
     */
    static fromRgb8(width, height, pixels) {
        const val2 = +width;
        const val3 = +height;
        const ptr0 = passArray8ToWasm0(pixels, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.surface_fromRgb8(val2, val3, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Surface.__wrap(ret[0]);
    }
    /**
     * Build a tightly packed RGBA-16 surface (channels big-endian).
     * @param {number} width
     * @param {number} height
     * @param {Uint8Array | number[]} pixels
     * @returns {Surface}
     */
    static fromRgba16(width, height, pixels) {
        const val2 = +width;
        const val3 = +height;
        const ptr0 = passArray8ToWasm0(pixels, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.surface_fromRgba16(val2, val3, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Surface.__wrap(ret[0]);
    }
    /**
     * Build a tightly packed RGBA-8 surface.
     * @param {number} width
     * @param {number} height
     * @param {Uint8Array | number[]} pixels
     * @returns {Surface}
     */
    static fromRgba8(width, height, pixels) {
        const val2 = +width;
        const val3 = +height;
        const ptr0 = passArray8ToWasm0(pixels, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.surface_fromRgba8(val2, val3, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Surface.__wrap(ret[0]);
    }
    /**
     * The tightly packed gray-16 pixel bytes (big-endian), if this surface
     * is gray-16.
     * @returns {Uint8Array}
     */
    gray16Pixels() {
        const ret = wasm.surface_gray16Pixels(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The tightly packed gray-8 pixel bytes, if this surface is gray-8.
     * @returns {Uint8Array}
     */
    gray8Pixels() {
        const ret = wasm.surface_gray8Pixels(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The tightly packed gray+alpha-16 pixel bytes (big-endian), if this
     * surface is gray+alpha-16.
     * @returns {Uint8Array}
     */
    grayAlpha16Pixels() {
        const ret = wasm.surface_grayAlpha16Pixels(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The tightly packed gray+alpha-8 pixel bytes, if this surface is
     * gray+alpha-8.
     * @returns {Uint8Array}
     */
    grayAlpha8Pixels() {
        const ret = wasm.surface_grayAlpha8Pixels(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * Surface height in pixels.
     * @returns {number}
     */
    height() {
        const ret = wasm.surface_height(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * The embedded ICC colour profile bytes, if any.
     * @returns {Uint8Array | undefined}
     */
    iccProfileData() {
        const ret = wasm.surface_iccProfileData(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v1;
    }
    /**
     * The embedded ICC colour profile name, if any.
     * @returns {string | undefined}
     */
    iccProfileName() {
        const ret = wasm.surface_iccProfileName(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getStringFromWasm0(ret[0], ret[1]);
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v1;
    }
    /**
     * The tightly packed index bytes, if this surface is indexed-8.
     * @returns {Uint8Array}
     */
    indexed8Pixels() {
        const ret = wasm.surface_indexed8Pixels(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The palette entries flattened to four bytes (red, green, blue, alpha)
     * per entry (empty unless indexed).
     * @returns {Uint8Array}
     */
    palette() {
        const ret = wasm.surface_palette(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The tightly packed pixel bytes, if this surface has exactly
     * `color_type`.
     * @param {ColorType} color_type
     * @returns {Uint8Array}
     */
    pixelsAs(color_type) {
        const ret = wasm.surface_pixelsAs(this.__wbg_ptr, (__wbindgen_enum_ColorType.indexOf(color_type) + 1 || 11) - 1);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The row-major pixel data (a copy).
     * @returns {Uint8Array}
     */
    pixels() {
        const ret = wasm.surface_pixels(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The tightly packed RGB-16 pixel bytes (big-endian), if this surface is
     * RGB-16.
     * @returns {Uint8Array}
     */
    rgb16Pixels() {
        const ret = wasm.surface_rgb16Pixels(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The tightly packed RGB-8 pixel bytes, if this surface is RGB-8.
     * @returns {Uint8Array}
     */
    rgb8Pixels() {
        const ret = wasm.surface_rgb8Pixels(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The pixel at `(x, y)` as four RGBA-16 channels (big-endian in the
     * buffer), if this surface is RGBA-16.
     * @param {number} x
     * @param {number} y
     * @returns {Uint16Array}
     */
    rgba16At(x, y) {
        const ret = wasm.surface_rgba16At(this.__wbg_ptr, x, y);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU16FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 2, 2);
        return v1;
    }
    /**
     * The tightly packed RGBA-16 pixel bytes (big-endian), if this surface
     * is RGBA-16.
     * @returns {Uint8Array}
     */
    rgba16Pixels() {
        const ret = wasm.surface_rgba16Pixels(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The pixel at `(x, y)` as four RGBA-8 channels, if this surface is
     * RGBA-8.
     * @param {number} x
     * @param {number} y
     * @returns {Uint8Array}
     */
    rgba8At(x, y) {
        const ret = wasm.surface_rgba8At(this.__wbg_ptr, x, y);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The tightly packed RGBA-8 pixel bytes, if this surface is RGBA-8.
     * @returns {Uint8Array}
     */
    rgba8Pixels() {
        const ret = wasm.surface_rgba8Pixels(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * Bytes between the starts of consecutive rows in `pixels`.
     * @returns {number}
     */
    stride() {
        const ret = wasm.surface_stride(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Surface width in pixels.
     * @returns {number}
     */
    width() {
        const ret = wasm.surface_width(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Return a copy of this surface with a different colour space, keeping
     * the pixel layout.
     * @param {ColorSpace} color_space
     * @returns {Surface}
     */
    withColorSpace(color_space) {
        const ret = wasm.surface_withColorSpace(this.__wbg_ptr, (__wbindgen_enum_ColorSpace.indexOf(color_space) + 1 || 5) - 1);
        return Surface.__wrap(ret);
    }
    /**
     * Return a copy of this surface carrying the given ICC profile.
     * @param {Uint8Array | number[]} data
     * @param {string | null} [name]
     * @returns {Surface}
     */
    withIccProfile(data, name) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = isLikeNone(name) ? 0 : passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.surface_withIccProfile(this.__wbg_ptr, ptr0, len0, ptr1, len1);
        return Surface.__wrap(ret);
    }
}
if (Symbol.dispose) Surface.prototype[Symbol.dispose] = Surface.prototype.free;
exports.Surface = Surface;

/**
 * Bytes per pixel in a tightly packed surface of this layout.
 * @param {ColorType} color_type
 * @returns {number}
 */
function colorTypeBytesPerPixel(color_type) {
    const ret = wasm.colorTypeBytesPerPixel((__wbindgen_enum_ColorType.indexOf(color_type) + 1 || 11) - 1);
    return ret >>> 0;
}
exports.colorTypeBytesPerPixel = colorTypeBytesPerPixel;

/**
 * Bits per channel: 8 or 16.
 * @param {ColorType} color_type
 * @returns {number}
 */
function colorTypeChannelBits(color_type) {
    const ret = wasm.colorTypeChannelBits((__wbindgen_enum_ColorType.indexOf(color_type) + 1 || 11) - 1);
    return ret;
}
exports.colorTypeChannelBits = colorTypeChannelBits;

/**
 * Channels per pixel in the packed layout.
 * @param {ColorType} color_type
 * @returns {number}
 */
function colorTypeChannels(color_type) {
    const ret = wasm.colorTypeChannels((__wbindgen_enum_ColorType.indexOf(color_type) + 1 || 11) - 1);
    return ret >>> 0;
}
exports.colorTypeChannels = colorTypeChannels;

/**
 * Whether pixels are indices into `Surface.palette`.
 * @param {ColorType} color_type
 * @returns {boolean}
 */
function colorTypeIsIndexed(color_type) {
    const ret = wasm.colorTypeIsIndexed((__wbindgen_enum_ColorType.indexOf(color_type) + 1 || 11) - 1);
    return ret !== 0;
}
exports.colorTypeIsIndexed = colorTypeIsIndexed;

/**
 * Short label used in `LossReport` messages (for example `"RGBA-8"`).
 * @param {ColorType} color_type
 * @returns {string}
 */
function colorTypeLabel(color_type) {
    let deferred1_0;
    let deferred1_1;
    try {
        const ret = wasm.colorTypeLabel((__wbindgen_enum_ColorType.indexOf(color_type) + 1 || 11) - 1);
        deferred1_0 = ret[0];
        deferred1_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
}
exports.colorTypeLabel = colorTypeLabel;
function __wbg_get_imports() {
    const import0 = {
        __proto__: null,
        __wbg___wbindgen_throw_5fdf39e2e70b75b3: function(arg0, arg1) {
            throw new Error(getStringFromWasm0(arg0, arg1));
        },
        __wbg_frame_new: function(arg0) {
            const ret = Frame.__wrap(arg0);
            return ret;
        },
        __wbg_new_60348465cee0d6ac: function() {
            const ret = new Array();
            return ret;
        },
        __wbg_push_8026389f4b07dd0c: function(arg0, arg1) {
            const ret = arg0.push(arg1);
            return ret;
        },
        __wbindgen_generic_0000000000000001: function(arg0, arg1) {
            // Cast intrinsic for `Ref(String) -> Externref`.
            const ret = getStringFromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_init_externref_table: function() {
            const table = wasm.__wbindgen_externrefs;
            table.set(0, undefined);
            table.set(1024, undefined);
            table.set(1025, null);
            table.set(1026, true);
            table.set(1027, false);
        },
    };
    return {
        __proto__: null,
        "./eikopixel_bg.js": import0,
    };
}

const __wbindgen_enum_BlendOp = ["source", "over"];


const __wbindgen_enum_ColorSpace = ["srgb", "gray", "cmyk", "unspecified"];


const __wbindgen_enum_ColorType = ["rgba8", "rgb8", "indexed8", "gray8", "gray_alpha8", "rgba16", "rgb16", "gray16", "gray_alpha16", "cmyk8"];


const __wbindgen_enum_DisposeOp = ["keep", "background", "previous"];
const AnimationFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_animation_free(ptr, 1));
const FrameFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_frame_free(ptr, 1));
const SurfaceFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_surface_free(ptr, 1));

function _assertClass(instance, klass) {
    if (!(instance instanceof klass)) {
        throw new Error(`expected instance of ${klass.name}`);
    }
}

function getArrayJsValueFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    const mem = getDataViewMemory0();
    const result = [];
    for (let i = ptr; i < ptr + 4 * len; i += 4) {
        result.push(wasm.__wbindgen_externrefs.get(mem.getUint32(i, true)));
    }
    wasm.__externref_drop_slice(ptr, len);
    return result;
}

function getArrayU16FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint16ArrayMemory0().subarray(ptr / 2, ptr / 2 + len);
}

function getArrayU8FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
}

let cachedDataViewMemory0 = null;
function getDataViewMemory0() {
    if (cachedDataViewMemory0 === null || cachedDataViewMemory0.buffer.detached === true || (cachedDataViewMemory0.buffer.detached === undefined && cachedDataViewMemory0.buffer !== wasm.memory.buffer)) {
        cachedDataViewMemory0 = new DataView(wasm.memory.buffer);
    }
    return cachedDataViewMemory0;
}

function getStringFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    if (len <= 12) {
        const mem = getUint8ArrayMemory0();
        const end = ptr + len;
        let str = '';
        let i = ptr;
        for (; i + 4 <= end; i += 4) {
            const a = mem[i], b = mem[i + 1], c = mem[i + 2], d = mem[i + 3];
            if ((a | b | c | d) > 0x7F) break;
            str += String.fromCharCode(a, b, c, d);
        }
        for (; i < end; i++) {
            if (mem[i] > 0x7F) break;
            str += String.fromCharCode(mem[i]);
        }
        if (i === end) return str;
    }
    return decodeText(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

let cachedUint16ArrayMemory0 = null;
function getUint16ArrayMemory0() {
    if (cachedUint16ArrayMemory0 === null || cachedUint16ArrayMemory0.byteLength === 0) {
        cachedUint16ArrayMemory0 = new Uint16Array(wasm.memory.buffer);
    }
    return cachedUint16ArrayMemory0;
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function isLikeNone(x) {
    return x === undefined || x === null;
}

function passArray8ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 1, 1) >>> 0;
    getUint8ArrayMemory0().set(arg, ptr / 1);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passStringToWasm0(arg, malloc, realloc) {
    if (realloc === undefined) {
        const buf = cachedTextEncoder.encode(arg);
        const ptr = malloc(buf.length, 1) >>> 0;
        getUint8ArrayMemory0().subarray(ptr, ptr + buf.length).set(buf);
        WASM_VECTOR_LEN = buf.length;
        return ptr;
    }

    let len = arg.length;
    let ptr = malloc(len, 1) >>> 0;

    const mem = getUint8ArrayMemory0();

    let offset = 0;

    for (; offset < len; offset++) {
        const code = arg.charCodeAt(offset);
        if (code > 0x7F) break;
        mem[ptr + offset] = code;
    }
    if (offset !== len) {
        if (offset !== 0) {
            arg = arg.slice(offset);
        }
        ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
        const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
        const ret = cachedTextEncoder.encodeInto(arg, view);

        offset += ret.written;
        ptr = realloc(ptr, len, offset, 1) >>> 0;
    }

    WASM_VECTOR_LEN = offset;
    return ptr;
}

function takeFromExternrefTable0(idx) {
    const value = wasm.__wbindgen_externrefs.get(idx);
    wasm.__externref_table_dealloc(idx);
    return value;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
cachedTextDecoder.decode();
function decodeText(bytes) {
    return cachedTextDecoder.decode(bytes);
}

const cachedTextEncoder = new TextEncoder();

if (!('encodeInto' in cachedTextEncoder)) {
    cachedTextEncoder.encodeInto = function (arg, view) {
        const buf = cachedTextEncoder.encode(arg);
        view.set(buf);
        return {
            read: arg.length,
            written: buf.length
        };
    };
}

let WASM_VECTOR_LEN = 0;

const wasmPath = `${__dirname}/eikopixel_bg.wasm`;
const wasmBytes = require('fs').readFileSync(wasmPath);
const wasmModule = new WebAssembly.Module(wasmBytes);
let wasmInstance = new WebAssembly.Instance(wasmModule, __wbg_get_imports());
let wasm = wasmInstance.exports;
wasm.__wbindgen_start();
