# eikopixel

TypeScript bindings for [eikopixel](https://github.com/eikopixel/eikopixel) —
the Eikogram Pixel Model, the format-free raster super-model — via
[wasm-bindgen](https://github.com/rustwasm/wasm-bindgen).

A `Surface` is a decoded, format-free pixel surface: the pixel layout
(`ColorType`), colour space (`ColorSpace`), palette, embedded ICC profile and
row-major pixel buffer of a raster image. `Animation`, `Frame`, `FrameDelay`,
`DisposeOp`, `BlendOp` and `LoopCount` carry the multi-frame framing facts
over the same `Surface` type. Format models (PNG, DIB, ...) project to and
from the surface through the Rust crate's `ToSurface` / `FromSurface` traits;
this repository owns only the TypeScript surface and the npm packaging.

## Install

    npm install eikopixel

## Usage

```ts
import { Surface, ColorType, ColorSpace, IccProfile } from "eikopixel";

const pixels = new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255]);
const surface = Surface.fromRgba8(2, 1, pixels);

surface.width;       // 2
surface.height;      // 1
surface.stride;      // 8 (bytes between the starts of consecutive rows)
surface.pixels;      // Uint8Array (a copy)
surface.colorType;   // ColorType.Rgba8
surface.colorSpace;  // ColorSpace.Srgb
surface.palette;     // [] (empty unless indexed)
surface.iccProfile;  // null

surface.rgba8Pixels();      // Uint8Array — the pixel bytes
surface.pixelsAs("rgba8");  // Uint8Array — also accepts ColorType values
surface.rgba8At(0, 0);      // [255, 0, 0, 255]
```

`Surface` instances are immutable. The `with*` builders return a new
`Surface`, matching the Rust crate's by-value builder methods, and leave the
original unchanged:

```ts
const profile = IccProfile.named("sRGB IEC61966-2.1", iccBytes);
const profiled = surface.withColorSpace("unspecified").withIccProfile(profile);
```

A `Surface`, `Frame` or `Animation` owns wasm memory. Call `free()` when you
are done with it (the call is idempotent; wasm-bindgen's finalization
registry also releases unfreed handles at garbage collection).

### Constructors

Each `Surface.from*` constructor builds a tightly packed surface (the stride
is the row width in bytes) and throws `EikopixelError` when `pixels` is not
the expected size:

| Constructor | `colorType` | `colorSpace` | Bytes per pixel |
| --- | --- | --- | --- |
| `Surface.fromRgba8(width, height, pixels)` | `Rgba8` | `Srgb` | 4 |
| `Surface.fromRgb8(width, height, pixels)` | `Rgb8` | `Srgb` | 3 |
| `Surface.fromIndexed8(width, height, pixels, palette)` | `Indexed8` | `Srgb` | 1 |
| `Surface.fromGray8(width, height, pixels)` | `Gray8` | `Gray` | 1 |
| `Surface.fromGrayAlpha8(width, height, pixels)` | `GrayAlpha8` | `Gray` | 2 |
| `Surface.fromRgba16(width, height, pixels)` | `Rgba16` | `Srgb` | 8 |
| `Surface.fromRgb16(width, height, pixels)` | `Rgb16` | `Srgb` | 6 |
| `Surface.fromGray16(width, height, pixels)` | `Gray16` | `Gray` | 2 |
| `Surface.fromGrayAlpha16(width, height, pixels)` | `GrayAlpha16` | `Gray` | 4 |
| `Surface.fromCmyk8(width, height, pixels)` | `Cmyk8` | `Cmyk` | 4 |

`pixels` is a `Uint8Array` or an array of integers in 0–255. `width` and
`height` are unsigned 32-bit integers. The 16-bit layouts store every channel
as two bytes, most-significant byte first (big-endian):

```ts
const surface = Surface.fromRgba16(2, 1, Uint8Array.from({ length: 16 }, (_, i) => i));
surface.rgba16At(0, 0); // [0x0001, 0x0203, 0x0405, 0x0607]
surface.rgba16At(1, 0); // [0x0809, 0x0a0b, 0x0c0d, 0x0e0f]
```

### ColorType and ColorSpace

`ColorType` names the pixel layout; its properties report the layout geometry:

```ts
const ct = ColorType.GrayAlpha16;
ct.name;           // "gray_alpha16"
ct.bytesPerPixel;  // 4
ct.channels;       // 2
ct.channelBits;    // 16
ct.isIndexed;      // false
ct.label;          // "gray+alpha-16" (used in LossReport messages)
```

| `ColorType` member | Pixel layout |
| --- | --- |
| `Rgba8` | four 8-bit channels: red, green, blue, alpha |
| `Rgb8` | three 8-bit channels: red, green, blue |
| `Indexed8` | one 8-bit palette index per pixel into `palette` |
| `Gray8` | one 8-bit luminance channel |
| `GrayAlpha8` | two 8-bit channels: luminance, alpha |
| `Rgba16` | four 16-bit big-endian channels: red, green, blue, alpha |
| `Rgb16` | three 16-bit big-endian channels: red, green, blue |
| `Gray16` | one 16-bit big-endian luminance channel |
| `GrayAlpha16` | two 16-bit big-endian channels: luminance, alpha |
| `Cmyk8` | four 8-bit channels: cyan, magenta, yellow, black |

`ColorSpace` members are `Srgb`, `Gray`, `Cmyk` and `Unspecified`.
`withColorSpace`, `pixelsAs`, `Animation.withColorSpace`, `Frame.withDispose`
and `Frame.withBlend` also accept names as strings, case-insensitively
(`"srgb"`, `"gray"`, `"cmyk"`, `"unspecified"`, and `"rgba8"`,
`"gray_alpha16"`, `"GrayAlpha16"`, `"gray-alpha-16"`, `"gray+alpha-16"`, ...
respectively). `ColorType.from(value)`, `ColorSpace.from(value)`,
`DisposeOp.from(value)` and `BlendOp.from(value)` coerce a value or a name to
the canonical member.

### Pixel accessors

`pixelsAs(colorType)` returns the tightly packed pixel bytes when the surface
has exactly that colour type; each layout also has a dedicated accessor:

```ts
surface.rgba8Pixels();        // RGBA-8
surface.rgb8Pixels();         // RGB-8
surface.indexed8Pixels();     // indexed-8 (the palette indices)
surface.gray8Pixels();        // gray-8
surface.grayAlpha8Pixels();   // gray+alpha-8
surface.rgba16Pixels();       // RGBA-16 (big-endian)
surface.rgb16Pixels();        // RGB-16 (big-endian)
surface.gray16Pixels();       // gray-16 (big-endian)
surface.grayAlpha16Pixels();  // gray+alpha-16 (big-endian)
surface.cmyk8Pixels();        // CMYK-8
```

Every accessor returns a fresh `Uint8Array` copy. Asking a surface for a
colour type it does not have throws `EikopixelError`:

```ts
import { EikopixelError, Surface } from "eikopixel";

try {
  Surface.fromRgba8(1, 1, [1, 2, 3, 4]).pixelsAs("gray8");
} catch (error) {
  if (error instanceof EikopixelError) {
    error.message;        // "surface colour type Rgba8 is not gray-8"
    error.loss.losses;    // ["surface colour type Rgba8 is not gray-8"]
  }
}
```

`rgba8At(x, y)` reads one RGBA-8 pixel as a 4-element array of channels and
`rgba16At(x, y)` reads one RGBA-16 pixel as a 4-element array of 16-bit
channel values; both throw `EikopixelError` when the surface has the wrong
colour type or `(x, y)` is outside the surface.

### PaletteEntry

```ts
import { PaletteEntry, Surface } from "eikopixel";

const entry = new PaletteEntry(255, 0, 0, 255);
entry.red; entry.green; entry.blue; entry.alpha; // 255, 0, 0, 255

const surface = Surface.fromIndexed8(
  2,
  1,
  [0, 1],
  [new PaletteEntry(255, 0, 0, 255), [0, 255, 0, 128]],
);
surface.palette; // [PaletteEntry(red=255, green=0, blue=0, alpha=255),
                 //  PaletteEntry(red=0, green=255, blue=0, alpha=128)]
```

`new PaletteEntry(red, green, blue, alpha)` stores one palette entry in
channel order, each channel 0–255. `fromIndexed8` accepts palette entries as
`PaletteEntry` objects, 4-integer `[red, green, blue, alpha]` tuples or
`{ red, green, blue, alpha }` objects.

### IccProfile

```ts
import { IccProfile } from "eikopixel";

const profile = new IccProfile(new Uint8Array(128));   // unnamed
profile.data;   // Uint8Array (a copy) — the raw ICC bytes
profile.name;   // null

const named = IccProfile.named("sRGB IEC61966-2.1", iccBytes);
named.name;     // "sRGB IEC61966-2.1"
const explicit = new IccProfile(iccBytes, "sRGB IEC61966-2.1"); // same
```

### Frames and animations

```ts
import {
  Animation, BlendOp, DisposeOp, Frame, FrameDelay, LoopCount, Surface,
} from "eikopixel";

const delay = new FrameDelay(3, 100);    // 3/100 seconds
delay.numerator; delay.denominator;      // 3, 100
delay.asSeconds();                       // 0.03
delay.isZero();                          // false
new FrameDelay();                        // 0/1 (same as FrameDelay.ZERO)
new FrameDelay(1, 0);                    // denominator 0 is normalized to 1

const frame = new Frame(surface)         // full-canvas frame at the origin
  .withOffset(2, 3)                      // canvas position of the top-left corner
  .withDelay(delay)
  .withDispose(DisposeOp.Background)
  .withBlend(BlendOp.Over);
frame.x; frame.y;                        // 2, 3
frame.surface;                           // the frame's Surface (a fresh copy)
frame.delay; frame.dispose; frame.blend; // FrameDelay, DisposeOp, BlendOp
```

`Frame` is immutable: `withOffset`, `withDelay`, `withDispose` and `withBlend`
return a new `Frame`. `withDispose` and `withBlend` also accept strings:
`"keep"`, `"background"`, `"previous"` and `"source"`, `"over"`. `DisposeOp`
members are `Keep`, `Background` and `Previous`; `BlendOp` members are
`Source` and `Over`.

`LoopCount` says how often an animation plays: `LoopCount.times(n)` (with
`count === n`, `isForever === false`) or `LoopCount.Forever` (`count === null`,
`isForever === true`).

```ts
const animation = new Animation(4, 5);   // canvas width x height
animation.width; animation.height;       // 4, 5
animation.frames;                        // []
animation.frameCount();                  // 0
animation.loopCount;                     // LoopCount.times(1)
animation.colorSpace;                    // ColorSpace.Srgb
animation.iccProfile;                    // null
animation.poster;                        // null

animation.pushFrame(frame);              // appends in place
animation.frameCount();                  // 1
```

An `Animation` is mutable: `pushFrame(frame)` appends to it, and the `with*`
builder methods set a field and return the same animation (for chaining):

```ts
const animation = new Animation(4, 5)
  .withFrame(frame)
  .withLoopCount(LoopCount.Forever)
  .withColorSpace("srgb")
  .withIccProfile(profile)
  .withPoster(surface);
animation.frameCount(); // 1
```

`Animation.withFrame` appends a frame, `withLoopCount` sets the loop policy,
`withColorSpace` and `withIccProfile` set the shared colour semantics, and
`withPoster` sets the still image for decoders that do not play the sequence.
`animation.frames`, `animation.poster` and `frame.surface` return fresh copies
on every access.

### Errors

Every failure from the model — a pixel buffer of the wrong size, pixels read
as the wrong colour type, a pixel coordinate out of bounds — throws
`EikopixelError`. It carries the `LossReport` in `.loss` (and its alias
`.report`):

```ts
import { EikopixelError, LossEntry, LossReport, Surface } from "eikopixel";

try {
  Surface.fromRgba8(2, 2, [0, 0, 0, 0]);
} catch (error) {
  if (error instanceof EikopixelError) {
    error.message;                  // "RGBA-8 surface of 2x2 expects 16 bytes, got 4"
    error.loss.faithful;            // false
    error.loss.entries;             // [LossEntry { code: null, detail: "RGBA-8 surface ..." }]
    error.loss.entries[0].detail;   // the message
    error.loss.losses;              // [the message]
  }
}
```

`LossReport` is empty when faithful and holds one message per loss otherwise.
It has `faithful` (and its alias `isFaithful`), `entries` (an array of
`LossEntry` objects with `code` and `detail`), `losses` (the message strings)
and a `LossReport.single(message)` factory; `new LossReport()` is the empty,
faithful report and `new LossReport(messages)` builds one from an array of
strings. The `eikopixel` 0.2.0 crate records losses as message strings only,
so `LossEntry.code` is `null` for crate-produced entries.

Invalid argument values (an unknown colour type name, a negative width, a
channel outside 0–255) throw `RangeError`; wrong argument types (a string for
`pixels`, a non-integer dimension) throw `TypeError`.

### Version

`VERSION` is the package version (`"0.1.0"`).

## API

| Member | Description |
| --- | --- |
| `VERSION` | Package version string |
| `Surface.fromRgba8(width, height, pixels)` | Tightly packed RGBA-8 surface |
| `Surface.fromRgb8(width, height, pixels)` | Tightly packed RGB-8 surface |
| `Surface.fromIndexed8(width, height, pixels, palette)` | Tightly packed indexed-8 surface with its palette |
| `Surface.fromGray8(width, height, pixels)` | Tightly packed gray-8 surface |
| `Surface.fromGrayAlpha8(width, height, pixels)` | Tightly packed gray+alpha-8 surface |
| `Surface.fromRgba16(width, height, pixels)` | Tightly packed RGBA-16 surface |
| `Surface.fromRgb16(width, height, pixels)` | Tightly packed RGB-16 surface |
| `Surface.fromGray16(width, height, pixels)` | Tightly packed gray-16 surface |
| `Surface.fromGrayAlpha16(width, height, pixels)` | Tightly packed gray+alpha-16 surface |
| `Surface.fromCmyk8(width, height, pixels)` | Tightly packed CMYK-8 surface |
| `Surface.withColorSpace(colorSpace)` | New surface with a different colour space |
| `Surface.withIccProfile(profile)` | New surface carrying an ICC profile |
| `Surface.width`, `.height`, `.stride` | Extent and row stride in pixels / bytes |
| `Surface.pixels` | Row-major pixel bytes (a copy) |
| `Surface.palette`, `.colorType`, `.colorSpace`, `.iccProfile` | Layout, colour semantics, palette, profile |
| `Surface.pixelsAs(colorType)` | Tightly packed pixel bytes for a colour type |
| `Surface.rgba8Pixels()` ... `.cmyk8Pixels()` | Per-layout packed pixel bytes |
| `Surface.rgba8At(x, y)`, `.rgba16At(x, y)` | One pixel as 4 channel values |
| `Surface.free()` | Release the wasm memory backing the surface |
| `Frame.free()`, `Animation.free()` | Release the wasm memory backing the frame / animation |
| `ColorType` | `Rgba8`, `Rgb8`, `Indexed8`, `Gray8`, `GrayAlpha8`, `Rgba16`, `Rgb16`, `Gray16`, `GrayAlpha16`, `Cmyk8`; `.name`, `.label`, `.bytesPerPixel`, `.channels`, `.channelBits`, `.isIndexed`, `.from(value)` |
| `ColorSpace` | `Srgb`, `Gray`, `Cmyk`, `Unspecified`; `.name`, `.from(value)` |
| `PaletteEntry(red, green, blue, alpha)` | Palette entry with `.red`, `.green`, `.blue`, `.alpha` |
| `IccProfile(data, name?)`, `IccProfile.named(name, data)` | Embedded ICC profile with `.data`, `.name` |
| `FrameDelay(numerator?, denominator?)`, `FrameDelay.ZERO` | Exact rational delay with `.numerator`, `.denominator`, `.asSeconds()`, `.isZero()` |
| `DisposeOp` | `Keep`, `Background`, `Previous`; `.name`, `.from(value)` |
| `BlendOp` | `Source`, `Over`; `.name`, `.from(value)` |
| `LoopCount.times(n)`, `LoopCount.Forever` | Loop policy with `.count`, `.isForever` |
| `new Frame(surface)` | Full-canvas frame; builders `.withOffset(x, y)`, `.withDelay(delay)`, `.withDispose(dispose)`, `.withBlend(blend)` return new frames |
| `Frame.surface`, `.x`, `.y`, `.delay`, `.dispose`, `.blend` | Frame fields |
| `new Animation(width, height)` | Empty animation over a canvas |
| `Animation.pushFrame(frame)`, `.frameCount()`, `.frames` | Frames in display order |
| `Animation.withFrame`, `.withLoopCount`, `.withColorSpace`, `.withIccProfile`, `.withPoster` | Fluent builders returning the same animation |
| `Animation.width`, `.height`, `.loopCount`, `.colorSpace`, `.iccProfile`, `.poster` | Framing fields |
| `LossReport` | `.faithful` (alias `.isFaithful`), `.entries` (`LossEntry.code`, `.detail`), `.losses`, `.single(message)`, `toString()` |
| `LossEntry` | One loss: `.code`, `.detail` |
| `EikopixelError` | Error thrown by the model, carrying `.loss` (alias `.report`) |

## Development

    npm install
    npm test            # build + compile tests + run the node:test suite
    npm run typecheck   # tsc --noEmit over src and tests
    npm run build-wasm  # rebuild vendor/eikopixel-wasm/ from the crate

Layout:

* `src/lib.rs` — wasm-bindgen crate (`eikopixel-wasm`, `cdylib` + `rlib`)
  exposing the eikopixel API as the raw wasm surface.
* `src/index.ts` — the TypeScript wrapper (`Surface`, `Frame`, `Animation`
  and the supporting value classes) that loads `vendor/eikopixel-wasm/`
  lazily.
* `vendor/eikopixel-wasm/` — the committed wasm build (`eikopixel.cjs`,
  `eikopixel_bg.wasm`, declarations, `BUILT_FROM`, `LICENSE`).
* `test/` — `node:test` suites: value types, surfaces, animation, package
  metadata.
* `scripts/build-wasm.sh` — rebuilds the vendored wasm.

`eikopixel` is a crates.io dependency in `Cargo.toml`.
`vendor/eikopixel-wasm/BUILT_FROM` records the crate version the committed
wasm was built from; `npm run build-wasm` rebuilds it. The build uses
rustup's 1.94.0 toolchain with the `wasm32-unknown-unknown` target and the
wasm-bindgen CLI matching the `wasm-bindgen` pin in `Cargo.toml` (0.2.132),
applying `wasm-opt` when it is available. Override the toolchain with
`EIKOPIXEL_RUST_TOOLCHAIN`, the bindgen binary with `WASM_BINDGEN`, and the
optimizer with `WASM_OPT`.

Bump the `eikopixel` version in `Cargo.toml` together with the rebuild.

## License

BSD-2-Clause — see [LICENSE](LICENSE).
