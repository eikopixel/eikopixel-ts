//! wasm-bindgen bindings for `eikopixel`: the Eikogram Pixel Model — the
//! format-free raster super-model.
//!
//! A [`Surface`] is a decoded, format-free pixel surface: the pixel layout
//! (`ColorType`), colour space (`ColorSpace`), palette, embedded ICC profile
//! and row-major pixel buffer of a raster image. Format models (PNG, DIB, ...)
//! project to and from it through the Rust crate's `ToSurface` /
//! `FromSurface` traits; this crate only converts between JavaScript objects
//! and the core's data model.
//!
//! The public TypeScript entry point is the wrapper in `src/index.ts`; this
//! crate is the raw wasm surface it loads.

use eikopixel::{
    Animation as CoreAnimation, BlendOp as CoreBlendOp, ColorSpace as CoreColorSpace,
    ColorType as CoreColorType, DisposeOp as CoreDisposeOp, Frame as CoreFrame,
    FrameDelay as CoreFrameDelay, IccProfile as CoreIccProfile, LoopCount as CoreLoopCount,
    LossReport as CoreLossReport, PaletteEntry as CorePaletteEntry, Surface as CoreSurface,
};
use js_sys::Array;
use wasm_bindgen::prelude::*;

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/// A crate `LossReport` as a JavaScript error value: an array of loss
/// message strings. The TypeScript wrapper turns the array into an
/// `EikopixelError` carrying the structured `LossReport`.
fn loss_error(report: CoreLossReport) -> JsValue {
    let losses = Array::new();
    for loss in report.into_losses() {
        losses.push(&JsValue::from_str(&loss));
    }
    losses.into()
}

/// A wrapper-level argument error as a JavaScript error value.
fn argument_error(message: impl AsRef<str>) -> JsValue {
    loss_error(CoreLossReport::single(message.as_ref()))
}

/// Build the core palette entries from flattened RGBA bytes (four bytes per
/// entry: red, green, blue, alpha).
fn palette_entries(palette: &[u8]) -> Result<Vec<CorePaletteEntry>, JsValue> {
    if palette.len() % 4 != 0 {
        return Err(argument_error(format!(
            "palette must hold 4 bytes (red, green, blue, alpha) per entry, got {} bytes",
            palette.len()
        )));
    }
    Ok(palette
        .chunks_exact(4)
        .map(|entry| CorePaletteEntry {
            red: entry[0],
            green: entry[1],
            blue: entry[2],
            alpha: entry[3],
        })
        .collect())
}

/// Build a core ICC profile from raw bytes and an optional carried name.
fn icc_profile(data: &[u8], name: Option<String>) -> CoreIccProfile {
    match name {
        Some(name) => CoreIccProfile::named(name, data.to_vec()),
        None => CoreIccProfile::new(data.to_vec()),
    }
}

// ---------------------------------------------------------------------------
// ColorType — the pixel layout
// ---------------------------------------------------------------------------

/// The pixel layout of a `Surface`'s pixel buffer.
///
/// The 16-bit layouts store every channel as two bytes, most-significant byte
/// first (big-endian).
#[wasm_bindgen]
pub enum ColorType {
    /// Four 8-bit channels per pixel: red, green, blue, alpha.
    Rgba8 = "rgba8",
    /// Three 8-bit channels per pixel: red, green, blue.
    Rgb8 = "rgb8",
    /// One 8-bit palette index per pixel into `Surface.palette`.
    Indexed8 = "indexed8",
    /// One 8-bit luminance channel per pixel.
    Gray8 = "gray8",
    /// Two 8-bit channels per pixel: luminance, alpha.
    GrayAlpha8 = "gray_alpha8",
    /// Four 16-bit channels per pixel, big-endian: red, green, blue, alpha.
    Rgba16 = "rgba16",
    /// Three 16-bit channels per pixel, big-endian: red, green, blue.
    Rgb16 = "rgb16",
    /// One 16-bit big-endian luminance channel per pixel.
    Gray16 = "gray16",
    /// Two 16-bit channels per pixel, big-endian: luminance, alpha.
    GrayAlpha16 = "gray_alpha16",
    /// Four 8-bit channels per pixel: cyan, magenta, yellow, black.
    Cmyk8 = "cmyk8",
}

impl ColorType {
    fn from_core(color_type: CoreColorType) -> Self {
        match color_type {
            CoreColorType::Rgba8 => Self::Rgba8,
            CoreColorType::Rgb8 => Self::Rgb8,
            CoreColorType::Indexed8 => Self::Indexed8,
            CoreColorType::Gray8 => Self::Gray8,
            CoreColorType::GrayAlpha8 => Self::GrayAlpha8,
            CoreColorType::Rgba16 => Self::Rgba16,
            CoreColorType::Rgb16 => Self::Rgb16,
            CoreColorType::Gray16 => Self::Gray16,
            CoreColorType::GrayAlpha16 => Self::GrayAlpha16,
            CoreColorType::Cmyk8 => Self::Cmyk8,
        }
    }

    fn into_core(self) -> CoreColorType {
        match self {
            Self::Rgba8 => CoreColorType::Rgba8,
            Self::Rgb8 => CoreColorType::Rgb8,
            Self::Indexed8 => CoreColorType::Indexed8,
            Self::Gray8 => CoreColorType::Gray8,
            Self::GrayAlpha8 => CoreColorType::GrayAlpha8,
            Self::Rgba16 => CoreColorType::Rgba16,
            Self::Rgb16 => CoreColorType::Rgb16,
            Self::Gray16 => CoreColorType::Gray16,
            Self::GrayAlpha16 => CoreColorType::GrayAlpha16,
            Self::Cmyk8 => CoreColorType::Cmyk8,
            _ => unreachable!("invalid ColorType variant"),
        }
    }
}

/// Bytes per pixel in a tightly packed surface of this layout.
#[wasm_bindgen(js_name = "colorTypeBytesPerPixel")]
pub fn color_type_bytes_per_pixel(color_type: ColorType) -> u32 {
    color_type.into_core().bytes_per_pixel() as u32
}

/// Bits per channel: 8 or 16.
#[wasm_bindgen(js_name = "colorTypeChannelBits")]
pub fn color_type_channel_bits(color_type: ColorType) -> u8 {
    color_type.into_core().channel_bits()
}

/// Channels per pixel in the packed layout.
#[wasm_bindgen(js_name = "colorTypeChannels")]
pub fn color_type_channels(color_type: ColorType) -> u32 {
    color_type.into_core().channels() as u32
}

/// Whether pixels are indices into `Surface.palette`.
#[wasm_bindgen(js_name = "colorTypeIsIndexed")]
pub fn color_type_is_indexed(color_type: ColorType) -> bool {
    color_type.into_core().is_indexed()
}

/// Short label used in `LossReport` messages (for example `"RGBA-8"`).
#[wasm_bindgen(js_name = "colorTypeLabel")]
pub fn color_type_label(color_type: ColorType) -> String {
    color_type.into_core().label().to_string()
}

// ---------------------------------------------------------------------------
// ColorSpace — the colour semantics
// ---------------------------------------------------------------------------

/// The colour space of a `Surface`'s pixel values.
#[wasm_bindgen]
pub enum ColorSpace {
    /// Device RGB / sRGB, the default for decoded RGB surfaces.
    Srgb = "srgb",
    /// Device grayscale (luminance channels only).
    Gray = "gray",
    /// Device CMYK (cyan, magenta, yellow, black process inks).
    Cmyk = "cmyk",
    /// Unspecified or device-dependent colour space.
    Unspecified = "unspecified",
}

impl ColorSpace {
    fn from_core(color_space: CoreColorSpace) -> Self {
        match color_space {
            CoreColorSpace::Srgb => Self::Srgb,
            CoreColorSpace::Gray => Self::Gray,
            CoreColorSpace::Cmyk => Self::Cmyk,
            CoreColorSpace::Unspecified => Self::Unspecified,
        }
    }

    fn into_core(self) -> CoreColorSpace {
        match self {
            Self::Srgb => CoreColorSpace::Srgb,
            Self::Gray => CoreColorSpace::Gray,
            Self::Cmyk => CoreColorSpace::Cmyk,
            Self::Unspecified => CoreColorSpace::Unspecified,
            _ => unreachable!("invalid ColorSpace variant"),
        }
    }
}

// ---------------------------------------------------------------------------
// DisposeOp / BlendOp — the multi-frame framing enums
// ---------------------------------------------------------------------------

/// How the canvas is treated after a frame has been displayed.
#[wasm_bindgen]
pub enum DisposeOp {
    /// Leave the frame's pixels on the canvas.
    Keep = "keep",
    /// Clear the frame's rectangle to transparent black before the next frame.
    Background = "background",
    /// Restore the canvas to its state before the frame was drawn.
    Previous = "previous",
}

impl DisposeOp {
    fn from_core(dispose: CoreDisposeOp) -> Self {
        match dispose {
            CoreDisposeOp::Keep => Self::Keep,
            CoreDisposeOp::Background => Self::Background,
            CoreDisposeOp::Previous => Self::Previous,
        }
    }

    fn into_core(self) -> CoreDisposeOp {
        match self {
            Self::Keep => CoreDisposeOp::Keep,
            Self::Background => CoreDisposeOp::Background,
            Self::Previous => CoreDisposeOp::Previous,
            _ => unreachable!("invalid DisposeOp variant"),
        }
    }
}

/// How a frame's pixels are combined with the canvas.
#[wasm_bindgen]
pub enum BlendOp {
    /// Replace the canvas pixels with the frame's pixels.
    Source = "source",
    /// Composite the frame over the canvas (source-over).
    Over = "over",
}

impl BlendOp {
    fn from_core(blend: CoreBlendOp) -> Self {
        match blend {
            CoreBlendOp::Source => Self::Source,
            CoreBlendOp::Over => Self::Over,
        }
    }

    fn into_core(self) -> CoreBlendOp {
        match self {
            Self::Source => CoreBlendOp::Source,
            Self::Over => CoreBlendOp::Over,
            _ => unreachable!("invalid BlendOp variant"),
        }
    }
}

// ---------------------------------------------------------------------------
// Surface — the format-free raster surface
// ---------------------------------------------------------------------------

/// A decoded, format-free pixel surface.
///
/// Build one with the `Surface.from_*` constructors; instances are immutable.
/// `with_color_space` and `with_icc_profile` return a new `Surface` (matching
/// the Rust crate's by-value builder methods) and leave the original unchanged.
#[wasm_bindgen]
pub struct Surface {
    inner: CoreSurface,
}

#[wasm_bindgen]
impl Surface {
    /// Build a tightly packed RGBA-8 surface.
    #[wasm_bindgen(js_name = "fromRgba8")]
    pub fn from_rgba8(width: u32, height: u32, pixels: &[u8]) -> Result<Surface, JsValue> {
        CoreSurface::from_rgba8(width, height, pixels.to_vec())
            .map(|inner| Surface { inner })
            .map_err(loss_error)
    }

    /// Build a tightly packed RGB-8 surface.
    #[wasm_bindgen(js_name = "fromRgb8")]
    pub fn from_rgb8(width: u32, height: u32, pixels: &[u8]) -> Result<Surface, JsValue> {
        CoreSurface::from_rgb8(width, height, pixels.to_vec())
            .map(|inner| Surface { inner })
            .map_err(loss_error)
    }

    /// Build a tightly packed indexed-8 surface with its palette.
    ///
    /// `palette` is the palette flattened to four bytes (red, green, blue,
    /// alpha) per entry.
    #[wasm_bindgen(js_name = "fromIndexed8")]
    pub fn from_indexed8(
        width: u32,
        height: u32,
        pixels: &[u8],
        palette: &[u8],
    ) -> Result<Surface, JsValue> {
        let palette = palette_entries(palette)?;
        CoreSurface::from_indexed8(width, height, pixels.to_vec(), palette)
            .map(|inner| Surface { inner })
            .map_err(loss_error)
    }

    /// Build a tightly packed gray-8 surface.
    #[wasm_bindgen(js_name = "fromGray8")]
    pub fn from_gray8(width: u32, height: u32, pixels: &[u8]) -> Result<Surface, JsValue> {
        CoreSurface::from_gray8(width, height, pixels.to_vec())
            .map(|inner| Surface { inner })
            .map_err(loss_error)
    }

    /// Build a tightly packed gray+alpha-8 surface.
    #[wasm_bindgen(js_name = "fromGrayAlpha8")]
    pub fn from_gray_alpha8(width: u32, height: u32, pixels: &[u8]) -> Result<Surface, JsValue> {
        CoreSurface::from_gray_alpha8(width, height, pixels.to_vec())
            .map(|inner| Surface { inner })
            .map_err(loss_error)
    }

    /// Build a tightly packed RGBA-16 surface (channels big-endian).
    #[wasm_bindgen(js_name = "fromRgba16")]
    pub fn from_rgba16(width: u32, height: u32, pixels: &[u8]) -> Result<Surface, JsValue> {
        CoreSurface::from_rgba16(width, height, pixels.to_vec())
            .map(|inner| Surface { inner })
            .map_err(loss_error)
    }

    /// Build a tightly packed RGB-16 surface (channels big-endian).
    #[wasm_bindgen(js_name = "fromRgb16")]
    pub fn from_rgb16(width: u32, height: u32, pixels: &[u8]) -> Result<Surface, JsValue> {
        CoreSurface::from_rgb16(width, height, pixels.to_vec())
            .map(|inner| Surface { inner })
            .map_err(loss_error)
    }

    /// Build a tightly packed gray-16 surface (channel big-endian).
    #[wasm_bindgen(js_name = "fromGray16")]
    pub fn from_gray16(width: u32, height: u32, pixels: &[u8]) -> Result<Surface, JsValue> {
        CoreSurface::from_gray16(width, height, pixels.to_vec())
            .map(|inner| Surface { inner })
            .map_err(loss_error)
    }

    /// Build a tightly packed gray+alpha-16 surface (channels big-endian).
    #[wasm_bindgen(js_name = "fromGrayAlpha16")]
    pub fn from_gray_alpha16(width: u32, height: u32, pixels: &[u8]) -> Result<Surface, JsValue> {
        CoreSurface::from_gray_alpha16(width, height, pixels.to_vec())
            .map(|inner| Surface { inner })
            .map_err(loss_error)
    }

    /// Build a tightly packed CMYK-8 surface.
    #[wasm_bindgen(js_name = "fromCmyk8")]
    pub fn from_cmyk8(width: u32, height: u32, pixels: &[u8]) -> Result<Surface, JsValue> {
        CoreSurface::from_cmyk8(width, height, pixels.to_vec())
            .map(|inner| Surface { inner })
            .map_err(loss_error)
    }

    /// Return a copy of this surface with a different colour space, keeping
    /// the pixel layout.
    #[wasm_bindgen(js_name = "withColorSpace")]
    pub fn with_color_space(&self, color_space: ColorSpace) -> Surface {
        Surface {
            inner: self.inner.clone().with_color_space(color_space.into_core()),
        }
    }

    /// Return a copy of this surface carrying the given ICC profile.
    #[wasm_bindgen(js_name = "withIccProfile")]
    pub fn with_icc_profile(&self, data: &[u8], name: Option<String>) -> Surface {
        Surface {
            inner: self.inner.clone().with_icc_profile(icc_profile(data, name)),
        }
    }

    /// Surface width in pixels.
    pub fn width(&self) -> u32 {
        self.inner.width
    }

    /// Surface height in pixels.
    pub fn height(&self) -> u32 {
        self.inner.height
    }

    /// Bytes between the starts of consecutive rows in `pixels`.
    pub fn stride(&self) -> u32 {
        self.inner.stride as u32
    }

    /// The row-major pixel data (a copy).
    pub fn pixels(&self) -> Vec<u8> {
        self.inner.pixels.clone()
    }

    /// The palette entries flattened to four bytes (red, green, blue, alpha)
    /// per entry (empty unless indexed).
    pub fn palette(&self) -> Vec<u8> {
        let mut out = Vec::with_capacity(self.inner.palette.len() * 4);
        for entry in &self.inner.palette {
            out.extend_from_slice(&[entry.red, entry.green, entry.blue, entry.alpha]);
        }
        out
    }

    /// The pixel layout.
    #[wasm_bindgen(js_name = "colorType")]
    pub fn color_type(&self) -> ColorType {
        ColorType::from_core(self.inner.color_type)
    }

    /// The colour space.
    #[wasm_bindgen(js_name = "colorSpace")]
    pub fn color_space(&self) -> ColorSpace {
        ColorSpace::from_core(self.inner.color_space)
    }

    /// The embedded ICC colour profile bytes, if any.
    #[wasm_bindgen(js_name = "iccProfileData")]
    pub fn icc_profile_data(&self) -> Option<Vec<u8>> {
        self.inner
            .icc_profile
            .as_ref()
            .map(|profile| profile.data.clone())
    }

    /// The embedded ICC colour profile name, if any.
    #[wasm_bindgen(js_name = "iccProfileName")]
    pub fn icc_profile_name(&self) -> Option<String> {
        self.inner
            .icc_profile
            .as_ref()
            .and_then(|profile| profile.name.clone())
    }

    /// The tightly packed pixel bytes, if this surface has exactly
    /// `color_type`.
    #[wasm_bindgen(js_name = "pixelsAs")]
    pub fn pixels_as(&self, color_type: ColorType) -> Result<Vec<u8>, JsValue> {
        self.inner
            .pixels_as(color_type.into_core())
            .map(<[u8]>::to_vec)
            .map_err(loss_error)
    }

    /// The tightly packed RGBA-8 pixel bytes, if this surface is RGBA-8.
    #[wasm_bindgen(js_name = "rgba8Pixels")]
    pub fn rgba8_pixels(&self) -> Result<Vec<u8>, JsValue> {
        self.inner
            .rgba8_pixels()
            .map(<[u8]>::to_vec)
            .map_err(loss_error)
    }

    /// The tightly packed RGB-8 pixel bytes, if this surface is RGB-8.
    #[wasm_bindgen(js_name = "rgb8Pixels")]
    pub fn rgb8_pixels(&self) -> Result<Vec<u8>, JsValue> {
        self.inner
            .rgb8_pixels()
            .map(<[u8]>::to_vec)
            .map_err(loss_error)
    }

    /// The tightly packed index bytes, if this surface is indexed-8.
    #[wasm_bindgen(js_name = "indexed8Pixels")]
    pub fn indexed8_pixels(&self) -> Result<Vec<u8>, JsValue> {
        self.inner
            .indexed8_pixels()
            .map(<[u8]>::to_vec)
            .map_err(loss_error)
    }

    /// The tightly packed gray-8 pixel bytes, if this surface is gray-8.
    #[wasm_bindgen(js_name = "gray8Pixels")]
    pub fn gray8_pixels(&self) -> Result<Vec<u8>, JsValue> {
        self.inner
            .gray8_pixels()
            .map(<[u8]>::to_vec)
            .map_err(loss_error)
    }

    /// The tightly packed gray+alpha-8 pixel bytes, if this surface is
    /// gray+alpha-8.
    #[wasm_bindgen(js_name = "grayAlpha8Pixels")]
    pub fn gray_alpha8_pixels(&self) -> Result<Vec<u8>, JsValue> {
        self.inner
            .gray_alpha8_pixels()
            .map(<[u8]>::to_vec)
            .map_err(loss_error)
    }

    /// The tightly packed RGBA-16 pixel bytes (big-endian), if this surface
    /// is RGBA-16.
    #[wasm_bindgen(js_name = "rgba16Pixels")]
    pub fn rgba16_pixels(&self) -> Result<Vec<u8>, JsValue> {
        self.inner
            .rgba16_pixels()
            .map(<[u8]>::to_vec)
            .map_err(loss_error)
    }

    /// The tightly packed RGB-16 pixel bytes (big-endian), if this surface is
    /// RGB-16.
    #[wasm_bindgen(js_name = "rgb16Pixels")]
    pub fn rgb16_pixels(&self) -> Result<Vec<u8>, JsValue> {
        self.inner
            .rgb16_pixels()
            .map(<[u8]>::to_vec)
            .map_err(loss_error)
    }

    /// The tightly packed gray-16 pixel bytes (big-endian), if this surface
    /// is gray-16.
    #[wasm_bindgen(js_name = "gray16Pixels")]
    pub fn gray16_pixels(&self) -> Result<Vec<u8>, JsValue> {
        self.inner
            .gray16_pixels()
            .map(<[u8]>::to_vec)
            .map_err(loss_error)
    }

    /// The tightly packed gray+alpha-16 pixel bytes (big-endian), if this
    /// surface is gray+alpha-16.
    #[wasm_bindgen(js_name = "grayAlpha16Pixels")]
    pub fn gray_alpha16_pixels(&self) -> Result<Vec<u8>, JsValue> {
        self.inner
            .gray_alpha16_pixels()
            .map(<[u8]>::to_vec)
            .map_err(loss_error)
    }

    /// The tightly packed CMYK-8 pixel bytes, if this surface is CMYK-8.
    #[wasm_bindgen(js_name = "cmyk8Pixels")]
    pub fn cmyk8_pixels(&self) -> Result<Vec<u8>, JsValue> {
        self.inner
            .cmyk8_pixels()
            .map(<[u8]>::to_vec)
            .map_err(loss_error)
    }

    /// The pixel at `(x, y)` as four RGBA-8 channels, if this surface is
    /// RGBA-8.
    #[wasm_bindgen(js_name = "rgba8At")]
    pub fn rgba8_at(&self, x: u32, y: u32) -> Result<Vec<u8>, JsValue> {
        self.inner
            .rgba8_at(x, y)
            .map(|pixel| pixel.to_vec())
            .map_err(loss_error)
    }

    /// The pixel at `(x, y)` as four RGBA-16 channels (big-endian in the
    /// buffer), if this surface is RGBA-16.
    #[wasm_bindgen(js_name = "rgba16At")]
    pub fn rgba16_at(&self, x: u32, y: u32) -> Result<Vec<u16>, JsValue> {
        self.inner
            .rgba16_at(x, y)
            .map(|pixel| pixel.to_vec())
            .map_err(loss_error)
    }
}

// ---------------------------------------------------------------------------
// Frame
// ---------------------------------------------------------------------------

/// One frame of a multi-frame raster.
///
/// `Frame(surface)` is a full-canvas frame at the origin with no delay,
/// keeping its pixels and replacing the canvas. The `with_*` methods return a
/// new `Frame`, matching the Rust crate's by-value builder methods.
#[wasm_bindgen]
pub struct Frame {
    inner: CoreFrame,
}

#[wasm_bindgen]
impl Frame {
    /// A full-canvas frame at the origin with no delay, keeping its pixels
    /// and replacing the canvas.
    #[wasm_bindgen(constructor)]
    pub fn new(surface: &Surface) -> Frame {
        Frame {
            inner: CoreFrame::new(surface.inner.clone()),
        }
    }

    /// Return a copy of this frame placed at `(x, y)` on the canvas.
    #[wasm_bindgen(js_name = "withOffset")]
    pub fn with_offset(&self, x: u32, y: u32) -> Frame {
        Frame {
            inner: self.inner.clone().with_offset(x, y),
        }
    }

    /// Return a copy of this frame with the display delay after it.
    #[wasm_bindgen(js_name = "withDelay")]
    pub fn with_delay(&self, numerator: u32, denominator: u32) -> Frame {
        Frame {
            inner: self
                .inner
                .clone()
                .with_delay(CoreFrameDelay::new(numerator, denominator)),
        }
    }

    /// Return a copy of this frame with the disposal operation.
    #[wasm_bindgen(js_name = "withDispose")]
    pub fn with_dispose(&self, dispose: DisposeOp) -> Frame {
        Frame {
            inner: self.inner.clone().with_dispose(dispose.into_core()),
        }
    }

    /// Return a copy of this frame with the blend operation.
    #[wasm_bindgen(js_name = "withBlend")]
    pub fn with_blend(&self, blend: BlendOp) -> Frame {
        Frame {
            inner: self.inner.clone().with_blend(blend.into_core()),
        }
    }

    /// The frame's decoded pixels (a copy).
    pub fn surface(&self) -> Surface {
        Surface {
            inner: self.inner.surface.clone(),
        }
    }

    /// Canvas x position of the frame's top-left corner, in pixels.
    pub fn x(&self) -> u32 {
        self.inner.x
    }

    /// Canvas y position of the frame's top-left corner, in pixels.
    pub fn y(&self) -> u32 {
        self.inner.y
    }

    /// Numerator of the display delay fraction, in seconds.
    #[wasm_bindgen(js_name = "delayNumerator")]
    pub fn delay_numerator(&self) -> u32 {
        self.inner.delay.numerator
    }

    /// Denominator of the display delay fraction.
    #[wasm_bindgen(js_name = "delayDenominator")]
    pub fn delay_denominator(&self) -> u32 {
        self.inner.delay.denominator
    }

    /// How the canvas is treated after this frame is displayed.
    pub fn dispose(&self) -> DisposeOp {
        DisposeOp::from_core(self.inner.dispose)
    }

    /// How this frame's pixels are combined with the canvas.
    pub fn blend(&self) -> BlendOp {
        BlendOp::from_core(self.inner.blend)
    }
}

// ---------------------------------------------------------------------------
// Animation
// ---------------------------------------------------------------------------

/// A format-free multi-frame raster: an ordered run of `Frame`s composited
/// onto a shared canvas.
///
/// An `Animation` is mutable: `push_frame` appends to it. The `with_*`
/// builder methods set a field and return nothing, for the wrapper to chain.
#[wasm_bindgen]
pub struct Animation {
    inner: CoreAnimation,
}

#[wasm_bindgen]
impl Animation {
    /// An empty animation over a `width` x `height` canvas that plays once
    /// (`LoopCount::Times(1)`, `ColorSpace::Srgb`, no ICC profile, no poster).
    #[wasm_bindgen(constructor)]
    pub fn new(width: u32, height: u32) -> Animation {
        Animation {
            inner: CoreAnimation::new(width, height),
        }
    }

    /// Append a frame.
    #[wasm_bindgen(js_name = "pushFrame")]
    pub fn push_frame(&mut self, frame: &Frame) {
        self.inner.push_frame(frame.inner.clone());
    }

    /// The number of frames.
    #[wasm_bindgen(js_name = "frameCount")]
    pub fn frame_count(&self) -> u32 {
        self.inner.frame_count() as u32
    }

    /// Append a frame (builder form).
    #[wasm_bindgen(js_name = "withFrame")]
    pub fn with_frame(&mut self, frame: &Frame) {
        self.inner = self.inner.clone().with_frame(frame.inner.clone());
    }

    /// Set how often the sequence plays to a fixed count.
    #[wasm_bindgen(js_name = "withLoopCountTimes")]
    pub fn with_loop_count_times(&mut self, count: u32) {
        self.inner = self
            .inner
            .clone()
            .with_loop_count(CoreLoopCount::Times(count));
    }

    /// Set how often the sequence plays to repeat indefinitely.
    #[wasm_bindgen(js_name = "withLoopCountForever")]
    pub fn with_loop_count_forever(&mut self) {
        self.inner = self.inner.clone().with_loop_count(CoreLoopCount::Forever);
    }

    /// Set the colour space shared by the frames.
    #[wasm_bindgen(js_name = "withColorSpace")]
    pub fn with_color_space(&mut self, color_space: ColorSpace) {
        self.inner = self.inner.clone().with_color_space(color_space.into_core());
    }

    /// Attach an ICC colour profile shared by the frames.
    #[wasm_bindgen(js_name = "withIccProfile")]
    pub fn with_icc_profile(&mut self, data: &[u8], name: Option<String>) {
        self.inner = self.inner.clone().with_icc_profile(icc_profile(data, name));
    }

    /// Set the still image for decoders that do not play the sequence.
    #[wasm_bindgen(js_name = "withPoster")]
    pub fn with_poster(&mut self, poster: &Surface) {
        self.inner = self.inner.clone().with_poster(poster.inner.clone());
    }

    /// Canvas width in pixels.
    pub fn width(&self) -> u32 {
        self.inner.width
    }

    /// Canvas height in pixels.
    pub fn height(&self) -> u32 {
        self.inner.height
    }

    /// The frames in display order (fresh copies on every access).
    pub fn frames(&self) -> Vec<Frame> {
        self.inner
            .frames
            .iter()
            .cloned()
            .map(|inner| Frame { inner })
            .collect()
    }

    /// The number of plays, or `undefined` for `LoopCount::Forever`.
    #[wasm_bindgen(js_name = "loopTimes")]
    pub fn loop_times(&self) -> Option<u32> {
        match self.inner.loop_count {
            CoreLoopCount::Times(count) => Some(count),
            CoreLoopCount::Forever => None,
        }
    }

    /// The colour space shared by the frames.
    #[wasm_bindgen(js_name = "colorSpace")]
    pub fn color_space(&self) -> ColorSpace {
        ColorSpace::from_core(self.inner.color_space)
    }

    /// The embedded ICC colour profile bytes shared by the frames, if any.
    #[wasm_bindgen(js_name = "iccProfileData")]
    pub fn icc_profile_data(&self) -> Option<Vec<u8>> {
        self.inner
            .icc_profile
            .as_ref()
            .map(|profile| profile.data.clone())
    }

    /// The embedded ICC colour profile name shared by the frames, if any.
    #[wasm_bindgen(js_name = "iccProfileName")]
    pub fn icc_profile_name(&self) -> Option<String> {
        self.inner
            .icc_profile
            .as_ref()
            .and_then(|profile| profile.name.clone())
    }

    /// The still image for decoders that do not play the sequence, if any.
    pub fn poster(&self) -> Option<Surface> {
        self.inner.poster.clone().map(|inner| Surface { inner })
    }
}
