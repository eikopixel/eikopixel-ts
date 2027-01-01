import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ColorSpace,
  ColorType,
  EikopixelError,
  IccProfile,
  LossEntry,
  LossReport,
  PaletteEntry,
  Surface,
} from "../src/index.js";

function caught(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error("expected the call to throw");
}

function bytes(...values: number[]): Uint8Array {
  return Uint8Array.from(values);
}

interface PackedCase {
  name: string;
  construct: (width: number, height: number, pixels: Uint8Array) => Surface;
  colorType: ColorType;
  colorSpace: ColorSpace;
  bytesPerPixel: number;
  accessor: (surface: Surface) => Uint8Array;
}

const PACKED: readonly PackedCase[] = [
  {
    name: "fromRgba8",
    construct: (w, h, p) => Surface.fromRgba8(w, h, p),
    colorType: ColorType.Rgba8,
    colorSpace: ColorSpace.Srgb,
    bytesPerPixel: 4,
    accessor: (surface) => surface.rgba8Pixels(),
  },
  {
    name: "fromRgb8",
    construct: (w, h, p) => Surface.fromRgb8(w, h, p),
    colorType: ColorType.Rgb8,
    colorSpace: ColorSpace.Srgb,
    bytesPerPixel: 3,
    accessor: (surface) => surface.rgb8Pixels(),
  },
  {
    name: "fromGray8",
    construct: (w, h, p) => Surface.fromGray8(w, h, p),
    colorType: ColorType.Gray8,
    colorSpace: ColorSpace.Gray,
    bytesPerPixel: 1,
    accessor: (surface) => surface.gray8Pixels(),
  },
  {
    name: "fromGrayAlpha8",
    construct: (w, h, p) => Surface.fromGrayAlpha8(w, h, p),
    colorType: ColorType.GrayAlpha8,
    colorSpace: ColorSpace.Gray,
    bytesPerPixel: 2,
    accessor: (surface) => surface.grayAlpha8Pixels(),
  },
  {
    name: "fromRgba16",
    construct: (w, h, p) => Surface.fromRgba16(w, h, p),
    colorType: ColorType.Rgba16,
    colorSpace: ColorSpace.Srgb,
    bytesPerPixel: 8,
    accessor: (surface) => surface.rgba16Pixels(),
  },
  {
    name: "fromRgb16",
    construct: (w, h, p) => Surface.fromRgb16(w, h, p),
    colorType: ColorType.Rgb16,
    colorSpace: ColorSpace.Srgb,
    bytesPerPixel: 6,
    accessor: (surface) => surface.rgb16Pixels(),
  },
  {
    name: "fromGray16",
    construct: (w, h, p) => Surface.fromGray16(w, h, p),
    colorType: ColorType.Gray16,
    colorSpace: ColorSpace.Gray,
    bytesPerPixel: 2,
    accessor: (surface) => surface.gray16Pixels(),
  },
  {
    name: "fromGrayAlpha16",
    construct: (w, h, p) => Surface.fromGrayAlpha16(w, h, p),
    colorType: ColorType.GrayAlpha16,
    colorSpace: ColorSpace.Gray,
    bytesPerPixel: 4,
    accessor: (surface) => surface.grayAlpha16Pixels(),
  },
  {
    name: "fromCmyk8",
    construct: (w, h, p) => Surface.fromCmyk8(w, h, p),
    colorType: ColorType.Cmyk8,
    colorSpace: ColorSpace.Cmyk,
    bytesPerPixel: 4,
    accessor: (surface) => surface.cmyk8Pixels(),
  },
];

describe("Surface constructors", () => {
  it("fromRgba8 builds a tightly packed surface", () => {
    const pixels = bytes(1, 2, 3, 4, 5, 6, 7, 8);
    const surface = Surface.fromRgba8(2, 1, pixels);
    assert.ok(surface instanceof Surface);
    assert.equal(surface.width, 2);
    assert.equal(surface.height, 1);
    assert.equal(surface.stride, 8);
    assert.deepEqual(surface.pixels, pixels);
    assert.deepEqual(surface.palette, []);
    assert.equal(surface.iccProfile, null);
    assert.equal(surface.colorType, ColorType.Rgba8);
    assert.equal(surface.colorSpace, ColorSpace.Srgb);
    assert.deepEqual(surface.rgba8Pixels(), pixels);
    assert.equal(surface.toString().startsWith("Surface("), true);
    assert.match(surface.toString(), /width=2/);
    assert.match(surface.toString(), /height=1/);
    assert.match(surface.toString(), /stride=8/);
    assert.match(surface.toString(), /colorType=ColorType\.Rgba8/);
    assert.match(surface.toString(), /colorSpace=ColorSpace\.Srgb/);
    assert.match(surface.toString(), /pixels=8/);
    assert.match(surface.toString(), /iccProfile=false/);
    surface.free();
  });

  it("accepts Uint8Array and integer-array pixel buffers", () => {
    const expected = bytes(1, 2, 3, 4);
    for (const input of [expected, [1, 2, 3, 4]]) {
      const surface = Surface.fromRgba8(1, 1, input);
      assert.deepEqual(surface.pixels, expected);
      assert.deepEqual(surface.rgba8Pixels(), expected);
      surface.free();
    }
  });

  it("pixels is a copy", () => {
    const surface = Surface.fromRgba8(1, 1, bytes(1, 2, 3, 4));
    const pixels = surface.pixels;
    pixels[0] = 99;
    assert.deepEqual(surface.pixels, bytes(1, 2, 3, 4));
    assert.deepEqual(surface.rgba8Pixels(), bytes(1, 2, 3, 4));
    surface.free();
  });

  it("fromRgb8", () => {
    const surface = Surface.fromRgb8(2, 1, bytes(1, 2, 3, 4, 5, 6));
    assert.equal(surface.colorType, ColorType.Rgb8);
    assert.equal(surface.colorSpace, ColorSpace.Srgb);
    assert.equal(surface.stride, 6);
    assert.deepEqual(surface.rgb8Pixels(), bytes(1, 2, 3, 4, 5, 6));
    assert.deepEqual(surface.pixelsAs(ColorType.Rgb8), bytes(1, 2, 3, 4, 5, 6));
    assert.deepEqual(surface.pixelsAs("rgb8"), bytes(1, 2, 3, 4, 5, 6));
    surface.free();
  });

  it("fromIndexed8 keeps the palette in order", () => {
    const palette = [new PaletteEntry(10, 20, 30, 255), new PaletteEntry(40, 50, 60, 128)];
    const surface = Surface.fromIndexed8(2, 1, bytes(0, 1), palette);
    assert.equal(surface.colorType, ColorType.Indexed8);
    assert.equal(surface.colorSpace, ColorSpace.Srgb);
    assert.equal(surface.stride, 2);
    assert.deepEqual(surface.palette, palette);
    assert.deepEqual(surface.indexed8Pixels(), bytes(0, 1));
    assert.deepEqual(surface.pixelsAs(ColorType.Indexed8), bytes(0, 1));
    assert.deepEqual(surface.pixelsAs("indexed8"), bytes(0, 1));
    surface.free();
  });

  it("fromIndexed8 accepts 4-integer tuples and channel objects", () => {
    const surface = Surface.fromIndexed8(2, 1, bytes(0, 1), [
      [1, 2, 3, 255],
      { red: 4, green: 5, blue: 6, alpha: 128 },
    ]);
    assert.deepEqual(surface.palette, [
      new PaletteEntry(1, 2, 3, 255),
      new PaletteEntry(4, 5, 6, 128),
    ]);
    surface.free();
  });

  it("fromIndexed8 accepts an empty palette", () => {
    const surface = Surface.fromIndexed8(1, 1, bytes(0), []);
    assert.deepEqual(surface.palette, []);
    surface.free();
  });

  it("fromRgba16 validates and reads big-endian pixels", () => {
    const pixels = bytes(
      0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08,
      0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17, 0x18,
    );
    const surface = Surface.fromRgba16(2, 1, pixels);
    assert.equal(surface.colorType, ColorType.Rgba16);
    assert.equal(surface.colorSpace, ColorSpace.Srgb);
    assert.equal(surface.stride, 16);
    assert.deepEqual(surface.rgba16Pixels(), pixels);
    assert.deepEqual(surface.pixelsAs(ColorType.Rgba16), pixels);
    assert.deepEqual(surface.rgba16At(0, 0), [0x0102, 0x0304, 0x0506, 0x0708]);
    assert.deepEqual(surface.rgba16At(1, 0), [0x1112, 0x1314, 0x1516, 0x1718]);
    surface.free();
  });

  it("fromGray8, fromGrayAlpha8, fromRgb16, fromGray16, fromGrayAlpha16 and fromCmyk8", () => {
    const gray8 = Surface.fromGray8(2, 1, bytes(7, 9));
    assert.equal(gray8.colorSpace, ColorSpace.Gray);
    assert.equal(gray8.stride, 2);
    assert.deepEqual(gray8.gray8Pixels(), bytes(7, 9));
    gray8.free();

    const grayAlpha8 = Surface.fromGrayAlpha8(1, 1, bytes(7, 9));
    assert.equal(grayAlpha8.colorType, ColorType.GrayAlpha8);
    assert.equal(grayAlpha8.colorSpace, ColorSpace.Gray);
    assert.equal(grayAlpha8.stride, 2);
    assert.deepEqual(grayAlpha8.grayAlpha8Pixels(), bytes(7, 9));
    grayAlpha8.free();

    const rgb16 = Surface.fromRgb16(1, 1, bytes(0, 1, 2, 3, 4, 5));
    assert.equal(rgb16.colorType, ColorType.Rgb16);
    assert.equal(rgb16.stride, 6);
    assert.deepEqual(rgb16.rgb16Pixels(), bytes(0, 1, 2, 3, 4, 5));
    rgb16.free();

    const gray16 = Surface.fromGray16(2, 1, bytes(0x12, 0x34, 0x56, 0x78));
    assert.equal(gray16.colorType, ColorType.Gray16);
    assert.equal(gray16.colorSpace, ColorSpace.Gray);
    assert.equal(gray16.stride, 4);
    assert.deepEqual(gray16.gray16Pixels(), bytes(0x12, 0x34, 0x56, 0x78));
    gray16.free();

    const grayAlpha16 = Surface.fromGrayAlpha16(1, 1, bytes(0, 1, 2, 3));
    assert.equal(grayAlpha16.colorType, ColorType.GrayAlpha16);
    assert.equal(grayAlpha16.stride, 4);
    assert.deepEqual(grayAlpha16.grayAlpha16Pixels(), bytes(0, 1, 2, 3));
    grayAlpha16.free();

    const cmyk = Surface.fromCmyk8(1, 1, bytes(1, 2, 3, 4));
    assert.equal(cmyk.colorType, ColorType.Cmyk8);
    assert.equal(cmyk.colorSpace, ColorSpace.Cmyk);
    assert.equal(cmyk.stride, 4);
    assert.deepEqual(cmyk.cmyk8Pixels(), bytes(1, 2, 3, 4));
    assert.deepEqual(cmyk.pixelsAs(ColorType.Cmyk8), bytes(1, 2, 3, 4));
    cmyk.free();
  });

  for (const testCase of PACKED) {
    it(`${testCase.name} computes stride, defaults and pixel accessors`, () => {
      const pixels = Uint8Array.from({ length: 2 * testCase.bytesPerPixel }, (_, index) => index);
      const surface = testCase.construct(2, 1, pixels);
      assert.equal(surface.colorType, testCase.colorType);
      assert.equal(surface.colorSpace, testCase.colorSpace);
      assert.equal(surface.width, 2);
      assert.equal(surface.height, 1);
      assert.equal(surface.stride, 2 * testCase.bytesPerPixel);
      assert.deepEqual(surface.pixels, pixels);
      assert.deepEqual(surface.palette, []);
      assert.deepEqual(testCase.accessor(surface), pixels);
      assert.deepEqual(surface.pixelsAs(testCase.colorType), pixels);
      assert.deepEqual(surface.pixelsAs(testCase.colorType.label), pixels);
      surface.free();
    });

    it(`${testCase.name} rejects a short pixel buffer with the loss report`, () => {
      const error = caught(() => testCase.construct(2, 2, bytes(0, 0, 0)));
      assert.ok(error instanceof EikopixelError);
      const expectedBytes = 2 * 2 * testCase.bytesPerPixel;
      const expected = `${testCase.colorType.label} surface of 2x2 expects ${expectedBytes} bytes, got 3`;
      assert.equal(error.message, expected);
      assert.equal(error.name, "EikopixelError");
      assert.equal(error.loss.faithful, false);
      assert.equal(error.loss.isFaithful, false);
      assert.deepEqual(error.loss.losses, [expected]);
      const entry = error.loss.entries[0];
      assert.ok(entry instanceof LossEntry);
      assert.equal(entry.code, null);
      assert.equal(entry.detail, expected);
      assert.equal(error.report, error.loss);
      assert.equal(error.loss.toString(), expected);
    });
  }

  it("fromIndexed8 rejects a short pixel buffer", () => {
    const error = caught(() => Surface.fromIndexed8(2, 2, bytes(0, 0), []));
    assert.ok(error instanceof EikopixelError);
    assert.match(error.message, /indexed-8 surface of 2x2 expects 4 bytes, got 2/);
    assert.equal(error.loss.entries[0].detail, error.message);
  });

  it("allows a zero-sized surface", () => {
    const surface = Surface.fromRgba8(0, 0, []);
    assert.equal(surface.width, 0);
    assert.equal(surface.height, 0);
    assert.equal(surface.stride, 0);
    assert.equal(surface.pixels.length, 0);
    assert.equal(surface.rgba8Pixels().length, 0);
    surface.free();
  });
});

describe("Surface argument validation", () => {
  it("width and height must be unsigned 32-bit integers", () => {
    for (const dimension of ["width", "height"] as const) {
      const make = (value: unknown) =>
        dimension === "width"
          ? Surface.fromRgba8(value as number, 1, bytes(0, 0, 0, 0))
          : Surface.fromRgba8(1, value as number, bytes(0, 0, 0, 0));

      const negative = caught(() => make(-1));
      assert.ok(negative instanceof RangeError);
      assert.match(
        String(negative.message),
        new RegExp(`${dimension} must be an integer in 0\\.\\.4294967295, got -1`),
      );

      assert.ok(caught(() => make(2 ** 40)) instanceof RangeError);

      const text = caught(() => make("2"));
      assert.ok(text instanceof TypeError);
      assert.match(String(text.message), new RegExp(`${dimension} must be an integer in 0`));

      assert.ok(caught(() => make(1.5)) instanceof TypeError);
    }
  });

  it("pixel values must be integers in 0..255", () => {
    const high = caught(() => Surface.fromRgba8(1, 1, [1, 2, 3, 256]));
    assert.ok(high instanceof RangeError);
    assert.match(String(high.message), /pixels\[3\] must be an integer in 0\.\.255, got 256/);

    assert.ok(caught(() => Surface.fromRgba8(1, 1, [1, 2, 3, -1])) instanceof RangeError);
    assert.ok(caught(() => Surface.fromRgba8(1, 1, [1, 2, 3, 2 ** 80])) instanceof RangeError);

    const text = caught(() => Surface.fromRgba8(1, 1, [1, 2, 3, "x" as unknown as number]));
    assert.ok(text instanceof TypeError);
    assert.match(String(text.message), /pixels\[3\] must be an integer in 0\.\.255/);
  });

  it("pixels must be a Uint8Array or an integer array", () => {
    for (const bad of ["abcd", 5, null, undefined, 1.5, { a: 1 }]) {
      assert.ok(
        caught(() => Surface.fromRgba8(1, 1, bad as unknown as Uint8Array)) instanceof TypeError,
      );
    }
  });

  it("fromIndexed8 validates the palette", () => {
    assert.ok(
      caught(() => Surface.fromIndexed8(1, 1, bytes(0), "abcd" as unknown as [])) instanceof
        TypeError,
    );
    assert.ok(caught(() => Surface.fromIndexed8(1, 1, bytes(0), [1] as unknown as [])) instanceof TypeError);

    const short = caught(() => Surface.fromIndexed8(1, 1, bytes(0), [[1, 2, 3] as unknown as [number, number, number, number]]));
    assert.ok(short instanceof RangeError);
    assert.match(String(short.message), /palette\[0\] must have 4 components/);

    const badChannel = caught(() =>
      Surface.fromIndexed8(1, 1, bytes(0), [["a", 2, 3, 4] as unknown as [number, number, number, number]]),
    );
    assert.ok(badChannel instanceof TypeError);
    assert.match(String(badChannel.message), /palette\[0\]\.red must be an integer in 0\.\.255/);

    const highChannel = caught(() => Surface.fromIndexed8(1, 1, bytes(0), [[1, 2, 3, 256]]));
    assert.ok(highChannel instanceof RangeError);
    assert.match(String(highChannel.message), /palette\[0\]\.alpha must be an integer in 0\.\.255/);

    assert.ok(
      caught(() => Surface.fromIndexed8(1, 1, bytes(0), ["abcd" as unknown as PaletteEntry])) instanceof
        TypeError,
    );
    assert.ok(
      caught(() => Surface.fromIndexed8(1, 1, bytes(0), null as unknown as [])) instanceof TypeError,
    );
  });
});

describe("Surface pixel accessors", () => {
  it("pixelsAs and the dedicated accessors return bytes for the matching layout", () => {
    const indexed = Surface.fromIndexed8(1, 1, bytes(0), []);
    assert.deepEqual(indexed.indexed8Pixels(), bytes(0));
    assert.deepEqual(indexed.pixelsAs(ColorType.Indexed8), bytes(0));
    indexed.free();

    for (const testCase of PACKED) {
      const pixels = Uint8Array.from({ length: testCase.bytesPerPixel }, (_, index) => index);
      const surface = testCase.construct(1, 1, pixels);
      const result = testCase.accessor(surface);
      assert.ok(result instanceof Uint8Array);
      assert.deepEqual(result, pixels);
      assert.deepEqual(surface.pixelsAs(testCase.colorType), pixels);
      surface.free();
    }
  });

  it("pixelsAs reports a mismatched colour type", () => {
    const surface = Surface.fromRgba8(1, 1, bytes(1, 2, 3, 4));
    const error = caught(() => surface.pixelsAs(ColorType.Gray8));
    assert.ok(error instanceof EikopixelError);
    assert.equal(error.message, "surface colour type Rgba8 is not gray-8");
    assert.deepEqual(error.loss.losses, [error.message]);

    assert.ok(caught(() => surface.rgba16Pixels()) instanceof EikopixelError);

    const bogus = caught(() => surface.pixelsAs("bogus"));
    assert.ok(bogus instanceof RangeError);
    assert.match(String(bogus.message), /unknown color type/);

    assert.ok(caught(() => surface.pixelsAs(3 as unknown as string)) instanceof TypeError);
    surface.free();
  });

  it("every dedicated accessor rejects a mismatched surface", () => {
    const surface = Surface.fromGray8(1, 1, bytes(7));
    const accessors: readonly ((surface: Surface) => Uint8Array)[] = [
      (s) => s.rgba8Pixels(),
      (s) => s.rgb8Pixels(),
      (s) => s.indexed8Pixels(),
      (s) => s.grayAlpha8Pixels(),
      (s) => s.rgba16Pixels(),
      (s) => s.rgb16Pixels(),
      (s) => s.gray16Pixels(),
      (s) => s.grayAlpha16Pixels(),
      (s) => s.cmyk8Pixels(),
    ];
    for (const accessor of accessors) {
      assert.ok(caught(() => accessor(surface)) instanceof EikopixelError);
    }
    assert.deepEqual(surface.gray8Pixels(), bytes(7));
    surface.free();
  });

  it("rgba8At reads pixels and checks bounds and layout", () => {
    const surface = Surface.fromRgba8(2, 1, bytes(1, 2, 3, 4, 5, 6, 7, 8));
    assert.deepEqual(surface.rgba8At(0, 0), [1, 2, 3, 4]);
    assert.deepEqual(surface.rgba8At(1, 0), [5, 6, 7, 8]);

    const bounds = caught(() => surface.rgba8At(1, 1));
    assert.ok(bounds instanceof EikopixelError);
    assert.match(bounds.message, /out of bounds for 2x1 surface/);

    assert.ok(caught(() => surface.rgba8At(-1, 0)) instanceof RangeError);
    assert.ok(caught(() => surface.rgba8At("0" as unknown as number, 0)) instanceof TypeError);
    surface.free();

    const gray = Surface.fromGray8(1, 1, bytes(7));
    const wrongLayout = caught(() => gray.rgba8At(0, 0));
    assert.ok(wrongLayout instanceof EikopixelError);
    assert.match(wrongLayout.message, /is not RGBA-8/);
    gray.free();
  });

  it("rgba16At reads big-endian channels and checks layout", () => {
    const surface = Surface.fromRgba16(
      1,
      1,
      bytes(0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08),
    );
    assert.deepEqual(surface.rgba16At(0, 0), [0x0102, 0x0304, 0x0506, 0x0708]);
    assert.ok(caught(() => surface.rgba16At(1, 0)) instanceof EikopixelError);
    assert.ok(caught(() => surface.rgba16At(0, -1)) instanceof RangeError);
    surface.free();

    const rgba8 = Surface.fromRgba8(1, 1, bytes(1, 2, 3, 4));
    const wrongLayout = caught(() => rgba8.rgba16At(0, 0));
    assert.ok(wrongLayout instanceof EikopixelError);
    assert.match(wrongLayout.message, /is not RGBA-16/);
    rgba8.free();
  });
});

describe("Surface builders", () => {
  it("withColorSpace returns a new surface and leaves the original", () => {
    const surface = Surface.fromGray16(1, 1, bytes(0, 1));
    const recoloured = surface.withColorSpace(ColorSpace.Unspecified);
    assert.notEqual(recoloured, surface);
    assert.equal(recoloured.colorSpace, ColorSpace.Unspecified);
    assert.equal(recoloured.colorType, ColorType.Gray16);
    assert.deepEqual(recoloured.pixels, surface.pixels);
    assert.equal(recoloured.stride, surface.stride);
    assert.equal(surface.colorSpace, ColorSpace.Gray);
    recoloured.free();
    surface.free();
  });

  it("withColorSpace accepts names and variant spellings", () => {
    const surface = Surface.fromRgba8(1, 1, bytes(1, 2, 3, 4));
    const cases: readonly [string, ColorSpace][] = [
      ["srgb", ColorSpace.Srgb],
      ["Gray", ColorSpace.Gray],
      ["CMYK", ColorSpace.Cmyk],
      ["unspecified", ColorSpace.Unspecified],
      ["Unspecified", ColorSpace.Unspecified],
    ];
    for (const [name, expected] of cases) {
      const updated = surface.withColorSpace(name);
      assert.equal(updated.colorSpace, expected);
      updated.free();
    }
    surface.free();
  });

  it("withColorSpace rejects invalid values", () => {
    const surface = Surface.fromRgba8(1, 1, bytes(1, 2, 3, 4));
    const unknown = caught(() => surface.withColorSpace("adobe"));
    assert.ok(unknown instanceof RangeError);
    assert.match(String(unknown.message), /unknown color space "adobe"/);
    const wrongType = caught(() => surface.withColorSpace(3 as unknown as string));
    assert.ok(wrongType instanceof TypeError);
    assert.match(String(wrongType.message), /colorSpace must be a ColorSpace or a string/);
    surface.free();
  });

  it("withIccProfile returns a new surface and leaves the original", () => {
    const profile = IccProfile.named("sRGB IEC61966-2.1", bytes(0xde, 0xad));
    const surface = Surface.fromGray16(1, 1, bytes(0, 1));
    const profiled = surface.withIccProfile(profile);
    assert.notEqual(profiled, surface);
    const attached = profiled.iccProfile;
    assert.ok(attached instanceof IccProfile);
    assert.equal(attached.name, profile.name);
    assert.deepEqual(attached.data, profile.data);
    assert.notEqual(attached, profile);
    assert.equal(profiled.colorSpace, surface.colorSpace);
    assert.deepEqual(profiled.pixels, surface.pixels);
    assert.equal(surface.iccProfile, null);
    assert.match(profiled.toString(), /iccProfile=true/);
    profiled.free();
    surface.free();
  });

  it("withIccProfile attaches an unnamed profile", () => {
    const profile = new IccProfile(bytes(1, 2, 3));
    const surface = Surface.fromRgba8(1, 1, bytes(1, 2, 3, 4));
    const profiled = surface.withIccProfile(profile);
    const attached = profiled.iccProfile;
    assert.ok(attached !== null);
    assert.equal(attached.name, null);
    assert.deepEqual(attached.data, bytes(1, 2, 3));
    profiled.free();
    surface.free();
  });

  it("withIccProfile rejects non-profiles", () => {
    const surface = Surface.fromRgba8(1, 1, bytes(1, 2, 3, 4));
    assert.ok(
      caught(() => surface.withIccProfile("sRGB" as unknown as IccProfile)) instanceof TypeError,
    );
    assert.ok(
      caught(() => surface.withIccProfile(null as unknown as IccProfile)) instanceof TypeError,
    );
    surface.free();
  });
});

describe("Surface lifetime", () => {
  it("free releases the wasm handle and is idempotent", () => {
    const surface = Surface.fromRgba8(1, 1, bytes(1, 2, 3, 4));
    surface.free();
    surface.free();
    const error = caught(() => surface.width);
    assert.ok(error instanceof Error);
    assert.match(String(error.message), /Surface has been freed/);
    assert.ok(caught(() => surface.pixels) instanceof Error);
    assert.ok(caught(() => surface.rgba8Pixels()) instanceof Error);
  });

  it("freeing one surface does not affect another", () => {
    const first = Surface.fromRgba8(1, 1, bytes(1, 2, 3, 4));
    const second = Surface.fromRgba8(1, 1, bytes(5, 6, 7, 8));
    first.free();
    assert.deepEqual(second.rgba8Pixels(), bytes(5, 6, 7, 8));
    second.free();
  });
});
