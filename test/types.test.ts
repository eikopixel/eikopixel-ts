import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as eikopixel from "../src/index.js";
import {
  BlendOp,
  ColorSpace,
  ColorType,
  DisposeOp,
  EikopixelError,
  FrameDelay,
  IccProfile,
  LossEntry,
  LossReport,
  LoopCount,
  PaletteEntry,
  VERSION,
} from "../src/index.js";

function caught(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error("expected the call to throw");
}

describe("module surface", () => {
  it("exports the version constant and the public API", () => {
    assert.equal(VERSION, "0.1.0");
    assert.deepEqual(
      Object.keys(eikopixel).sort(),
      [
        "Animation",
        "BlendOp",
        "ColorSpace",
        "ColorType",
        "DisposeOp",
        "EikopixelError",
        "Frame",
        "FrameDelay",
        "IccProfile",
        "LoopCount",
        "LossEntry",
        "LossReport",
        "PaletteEntry",
        "Surface",
        "VERSION",
      ],
    );
  });

  it("EikopixelError is an Error subclass", () => {
    const error = new EikopixelError("boom");
    assert.ok(error instanceof Error);
    assert.ok(error instanceof EikopixelError);
    assert.equal(error.name, "EikopixelError");
    assert.equal(error.message, "boom");
    assert.equal(error.loss.toString(), "boom");
    assert.equal(error.report, error.loss);
  });
});

describe("ColorType", () => {
  const colorTypes = [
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

  it("has ten distinct value members", () => {
    assert.equal(colorTypes.length, 10);
    assert.equal(new Set(colorTypes).size, 10);
    for (const member of colorTypes) {
      assert.ok(member instanceof ColorType);
      assert.equal(member, member);
      assert.ok(member.toString().startsWith("ColorType."));
      assert.equal(Object.isFrozen(member), true);
    }
    assert.notEqual(ColorType.Rgba8, ColorType.Rgba16);
    assert.equal(ColorType.Rgba8.name, "rgba8");
    assert.equal(String(ColorType.GrayAlpha16), "ColorType.GrayAlpha16");
    assert.equal(JSON.stringify(ColorType.GrayAlpha16), '"gray_alpha16"');
  });

  const geometry: readonly [ColorType, number, number, number, string][] = [
    [ColorType.Rgba8, 4, 4, 8, "RGBA-8"],
    [ColorType.Rgb8, 3, 3, 8, "RGB-8"],
    [ColorType.Indexed8, 1, 1, 8, "indexed-8"],
    [ColorType.Gray8, 1, 1, 8, "gray-8"],
    [ColorType.GrayAlpha8, 2, 2, 8, "gray+alpha-8"],
    [ColorType.Rgba16, 8, 4, 16, "RGBA-16"],
    [ColorType.Rgb16, 6, 3, 16, "RGB-16"],
    [ColorType.Gray16, 2, 1, 16, "gray-16"],
    [ColorType.GrayAlpha16, 4, 2, 16, "gray+alpha-16"],
    [ColorType.Cmyk8, 4, 4, 8, "CMYK-8"],
  ];

  for (const [colorType, bytesPerPixel, channels, channelBits, label] of geometry) {
    it(`reports the geometry of ${colorType.name}`, () => {
      assert.equal(colorType.bytesPerPixel, bytesPerPixel);
      assert.equal(colorType.channels, channels);
      assert.equal(colorType.channelBits, channelBits);
      assert.equal(colorType.label, label);
      assert.equal(colorType.isIndexed, colorType === ColorType.Indexed8);
    });
  }

  it("coerces canonical names, aliases and variant spellings", () => {
    assert.equal(ColorType.from(ColorType.Rgba8), ColorType.Rgba8);
    assert.equal(ColorType.from("rgba8"), ColorType.Rgba8);
    assert.equal(ColorType.from("RGBA8"), ColorType.Rgba8);
    assert.equal(ColorType.from("RGBA-8"), ColorType.Rgba8);
    assert.equal(ColorType.from("gray_alpha8"), ColorType.GrayAlpha8);
    assert.equal(ColorType.from("gray-alpha-8"), ColorType.GrayAlpha8);
    assert.equal(ColorType.from("gray+alpha-8"), ColorType.GrayAlpha8);
    assert.equal(ColorType.from("GrayAlpha8"), ColorType.GrayAlpha8);
    assert.equal(ColorType.from("gray-alpha-16"), ColorType.GrayAlpha16);
    assert.equal(ColorType.from("gray+alpha-16"), ColorType.GrayAlpha16);
    assert.equal(ColorType.from("GrayAlpha16"), ColorType.GrayAlpha16);
    assert.equal(ColorType.from("INDEXED-8"), ColorType.Indexed8);
    assert.equal(ColorType.from("cmyk-8"), ColorType.Cmyk8);
    for (const colorType of colorTypes) {
      assert.equal(ColorType.from(colorType.label), colorType);
    }
  });

  it("rejects unknown names and non-string values", () => {
    const unknown = caught(() => ColorType.from("bogus"));
    assert.ok(unknown instanceof RangeError);
    assert.match(String(unknown.message), /unknown color type "bogus"/);

    const wrongType = caught(() => ColorType.from(3 as unknown as string));
    assert.ok(wrongType instanceof TypeError);
    assert.match(String(wrongType.message), /colorType must be a ColorType or a string/);
  });
});

describe("ColorSpace", () => {
  it("has four distinct value members", () => {
    const spaces = [ColorSpace.Srgb, ColorSpace.Gray, ColorSpace.Cmyk, ColorSpace.Unspecified];
    assert.equal(new Set(spaces).size, 4);
    for (const member of spaces) {
      assert.ok(member instanceof ColorSpace);
      assert.ok(member.toString().startsWith("ColorSpace."));
    }
    assert.equal(ColorSpace.Srgb.name, "srgb");
    assert.equal(String(ColorSpace.Unspecified), "ColorSpace.Unspecified");
    assert.notEqual(ColorSpace.Srgb, ColorSpace.Gray);
  });

  it("coerces names case-insensitively", () => {
    assert.equal(ColorSpace.from(ColorSpace.Gray), ColorSpace.Gray);
    assert.equal(ColorSpace.from("srgb"), ColorSpace.Srgb);
    assert.equal(ColorSpace.from("Gray"), ColorSpace.Gray);
    assert.equal(ColorSpace.from("CMYK"), ColorSpace.Cmyk);
    assert.equal(ColorSpace.from("unspecified"), ColorSpace.Unspecified);
    assert.equal(ColorSpace.from("Unspecified"), ColorSpace.Unspecified);
  });

  it("rejects unknown names and non-string values", () => {
    const unknown = caught(() => ColorSpace.from("adobe"));
    assert.ok(unknown instanceof RangeError);
    assert.match(String(unknown.message), /unknown color space "adobe"/);

    const wrongType = caught(() => ColorSpace.from(3 as unknown as string));
    assert.ok(wrongType instanceof TypeError);
    assert.match(String(wrongType.message), /colorSpace must be a ColorSpace or a string/);
  });
});

describe("DisposeOp and BlendOp", () => {
  it("have distinct value members", () => {
    const disposeOps = [DisposeOp.Keep, DisposeOp.Background, DisposeOp.Previous];
    const blendOps = [BlendOp.Source, BlendOp.Over];
    assert.equal(new Set(disposeOps).size, 3);
    assert.equal(new Set(blendOps).size, 2);
    assert.equal(String(DisposeOp.Background), "DisposeOp.Background");
    assert.equal(String(BlendOp.Over), "BlendOp.Over");
    assert.notEqual(DisposeOp.Keep, BlendOp.Source);
  });

  it("coerces names case-insensitively", () => {
    assert.equal(DisposeOp.from("keep"), DisposeOp.Keep);
    assert.equal(DisposeOp.from("Background"), DisposeOp.Background);
    assert.equal(DisposeOp.from("previous"), DisposeOp.Previous);
    assert.equal(BlendOp.from("source"), BlendOp.Source);
    assert.equal(BlendOp.from("Over"), BlendOp.Over);
    assert.equal(DisposeOp.from(DisposeOp.Previous), DisposeOp.Previous);
    assert.equal(BlendOp.from(BlendOp.Over), BlendOp.Over);
  });

  it("rejects unknown names and non-string values", () => {
    const dispose = caught(() => DisposeOp.from("erase"));
    assert.ok(dispose instanceof RangeError);
    assert.match(String(dispose.message), /unknown dispose operation "erase"/);
    assert.ok(caught(() => DisposeOp.from(3 as unknown as string)) instanceof TypeError);

    const blend = caught(() => BlendOp.from("multiply"));
    assert.ok(blend instanceof RangeError);
    assert.match(String(blend.message), /unknown blend operation "multiply"/);
    assert.ok(caught(() => BlendOp.from(3 as unknown as string)) instanceof TypeError);
  });
});

describe("PaletteEntry", () => {
  it("stores channels in order", () => {
    const entry = new PaletteEntry(255, 0, 128, 64);
    assert.equal(entry.red, 255);
    assert.equal(entry.green, 0);
    assert.equal(entry.blue, 128);
    assert.equal(entry.alpha, 64);
    assert.equal(
      entry.toString(),
      "PaletteEntry(red=255, green=0, blue=128, alpha=64)",
    );
    assert.deepEqual(entry.toJSON(), { red: 255, green: 0, blue: 128, alpha: 64 });
    assert.equal(Object.isFrozen(entry), true);
  });

  it("validates channels", () => {
    const low = caught(() => new PaletteEntry(-1, 0, 0, 0));
    assert.ok(low instanceof RangeError);
    assert.match(String(low.message), /red must be an integer in 0\.\.255, got -1/);

    const high = caught(() => new PaletteEntry(0, 0, 0, 256));
    assert.ok(high instanceof RangeError);
    assert.match(String(high.message), /alpha must be an integer in 0\.\.255, got 256/);

    const wrongType = caught(() => new PaletteEntry(0, 0, 0, "255" as unknown as number));
    assert.ok(wrongType instanceof TypeError);
    assert.match(String(wrongType.message), /alpha must be an integer in 0\.\.255/);

    assert.ok(caught(() => new PaletteEntry(1.5, 0, 0, 0)) instanceof TypeError);
  });
});

describe("IccProfile", () => {
  it("holds data and an optional carried name", () => {
    const profile = new IccProfile([1, 2, 3]);
    assert.deepEqual(profile.data, Uint8Array.from([1, 2, 3]));
    assert.equal(profile.name, null);
    assert.equal(profile.toString(), "IccProfile(data=3 bytes)");

    const named = IccProfile.named("sRGB IEC61966-2.1", [0xde, 0xad]);
    assert.deepEqual(named.data, Uint8Array.from([0xde, 0xad]));
    assert.equal(named.name, "sRGB IEC61966-2.1");
    assert.equal(
      named.toString(),
      'IccProfile(name="sRGB IEC61966-2.1", data=2 bytes)',
    );

    const explicit = new IccProfile(Uint8Array.from([0xde, 0xad]), "sRGB IEC61966-2.1");
    assert.equal(explicit.name, named.name);
    assert.deepEqual(explicit.data, named.data);
  });

  it("returns a copy of its data", () => {
    const source = Uint8Array.from([1, 2, 3]);
    const profile = new IccProfile(source);
    source[0] = 99;
    assert.deepEqual(profile.data, Uint8Array.from([1, 2, 3]));
    const copy = profile.data;
    copy[0] = 42;
    assert.deepEqual(profile.data, Uint8Array.from([1, 2, 3]));
  });

  it("validates input", () => {
    assert.ok(caught(() => new IccProfile("not bytes" as unknown as Uint8Array)) instanceof TypeError);
    const badByte = caught(() => new IccProfile([256]));
    assert.ok(badByte instanceof RangeError);
    assert.match(String(badByte.message), /data\[0\] must be an integer in 0\.\.255, got 256/);
    assert.ok(
      caught(() => new IccProfile([0], 5 as unknown as string)) instanceof TypeError,
    );
    assert.ok(
      caught(() => IccProfile.named(5 as unknown as string, [0])) instanceof TypeError,
    );
  });
});

describe("FrameDelay", () => {
  it("is an exact rational number of seconds", () => {
    const delay = new FrameDelay(3, 100);
    assert.equal(delay.numerator, 3);
    assert.equal(delay.denominator, 100);
    assert.ok(Math.abs(delay.asSeconds() - 0.03) < 1e-12);
    assert.equal(delay.isZero(), false);
    assert.equal(delay.toString(), "FrameDelay(numerator=3, denominator=100)");
  });

  it("has zero and default values", () => {
    assert.deepEqual(
      { numerator: FrameDelay.ZERO.numerator, denominator: FrameDelay.ZERO.denominator },
      { numerator: 0, denominator: 1 },
    );
    const noArgs = new FrameDelay();
    assert.equal(noArgs.numerator, 0);
    assert.equal(noArgs.denominator, 1);
    assert.equal(FrameDelay.ZERO.isZero(), true);
    assert.equal(FrameDelay.ZERO.asSeconds(), 0);
  });

  it("normalizes a zero denominator", () => {
    const delay = new FrameDelay(1, 0);
    assert.equal(delay.numerator, 1);
    assert.equal(delay.denominator, 1);
    assert.equal(delay.asSeconds(), 1);
  });

  it("validates rational components", () => {
    const negative = caught(() => new FrameDelay(-1, 1));
    assert.ok(negative instanceof RangeError);
    assert.match(String(negative.message), /numerator must be an integer in 0\.\.4294967295/);

    assert.ok(caught(() => new FrameDelay(1, 2 ** 40)) instanceof RangeError);
    assert.ok(caught(() => new FrameDelay("1" as unknown as number, 2)) instanceof TypeError);
  });
});

describe("LoopCount", () => {
  it("represents times and forever", () => {
    const times = LoopCount.times(3);
    const forever = LoopCount.Forever;
    assert.equal(times.count, 3);
    assert.equal(times.isForever, false);
    assert.equal(times.toString(), "LoopCount.times(3)");
    assert.equal(forever.count, null);
    assert.equal(forever.isForever, true);
    assert.equal(forever.toString(), "LoopCount.Forever");
    assert.notEqual(times, forever);
    assert.equal(LoopCount.times(1).count, 1);
  });

  it("validates the repeat count", () => {
    const negative = caught(() => LoopCount.times(-1));
    assert.ok(negative instanceof RangeError);
    assert.match(String(negative.message), /count must be an integer in 0\.\.4294967295/);
    assert.ok(caught(() => LoopCount.times(2 ** 40)) instanceof RangeError);
    assert.ok(caught(() => LoopCount.times("3" as unknown as number)) instanceof TypeError);
  });
});

describe("LossReport and LossEntry", () => {
  it("is faithful when empty", () => {
    const report = new LossReport();
    assert.equal(report.faithful, true);
    assert.equal(report.isFaithful, true);
    assert.deepEqual(report.entries, []);
    assert.deepEqual(report.losses, []);
    assert.equal(report.toString(), "no loss");
  });

  it("carries one entry for single()", () => {
    const report = LossReport.single("surface pixel buffer size overflows");
    assert.equal(report.faithful, false);
    assert.equal(report.isFaithful, false);
    assert.deepEqual(report.losses, ["surface pixel buffer size overflows"]);
    assert.equal(report.toString(), "surface pixel buffer size overflows");
    const entry = report.entries[0];
    assert.ok(entry instanceof LossEntry);
    assert.equal(entry.code, null);
    assert.equal(entry.detail, "surface pixel buffer size overflows");
    assert.equal(String(entry), "surface pixel buffer size overflows");
  });

  it("holds messages in order", () => {
    const report = new LossReport(["first", "second"]);
    assert.equal(report.faithful, false);
    assert.deepEqual(report.losses, ["first", "second"]);
    assert.deepEqual(
      report.entries.map((entry) => entry.detail),
      ["first", "second"],
    );
    assert.deepEqual(
      report.entries.map((entry) => entry.code),
      [null, null],
    );
    assert.equal(report.toString(), "first; second");
    assert.equal(Object.isFrozen(report.losses), true);
  });

  it("validates messages", () => {
    const single = caught(() => new LossReport("abc" as unknown as string[]));
    assert.ok(single instanceof TypeError);
    assert.match(String(single.message), /use LossReport\.single\(message\)/);
    assert.ok(caught(() => new LossReport(["ok", 3 as unknown as string])) instanceof TypeError);
    assert.ok(caught(() => new LossReport(5 as unknown as string[])) instanceof TypeError);
    assert.ok(caught(() => LossReport.single(3 as unknown as string)) instanceof TypeError);
  });
});

describe("EikopixelError", () => {
  it("constructs from a report, a message or a message list", () => {
    const report = LossReport.single("first");
    assert.equal(new EikopixelError(report).loss, report);
    assert.equal(new EikopixelError("first").loss.toString(), "first");
    const fromList = new EikopixelError(["first", "second"]);
    assert.equal(fromList.message, "first; second");
    assert.equal(fromList.loss.losses.length, 2);
    assert.equal(fromList.report, fromList.loss);
  });
});
