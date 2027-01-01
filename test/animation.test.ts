import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  Animation,
  BlendOp,
  ColorSpace,
  DisposeOp,
  Frame,
  FrameDelay,
  IccProfile,
  LoopCount,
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

function rgba8Surface(): Surface {
  return Surface.fromRgba8(1, 1, [1, 2, 3, 4]);
}

function frameValue(frame: Frame) {
  const surface = frame.surface;
  try {
    return {
      x: frame.x,
      y: frame.y,
      delay: { numerator: frame.delay.numerator, denominator: frame.delay.denominator },
      dispose: frame.dispose.name,
      blend: frame.blend.name,
      pixels: Array.from(surface.pixels),
    };
  } finally {
    surface.free();
  }
}

describe("Frame", () => {
  it("has default framing", () => {
    const surface = rgba8Surface();
    const frame = new Frame(surface);
    assert.ok(frame instanceof Frame);
    assert.notEqual(frame.surface, surface);
    assert.deepEqual(frame.surface.pixels, surface.pixels);
    assert.equal(frame.x, 0);
    assert.equal(frame.y, 0);
    assert.equal(frame.delay.numerator, FrameDelay.ZERO.numerator);
    assert.equal(frame.delay.denominator, FrameDelay.ZERO.denominator);
    assert.equal(frame.dispose, DisposeOp.Keep);
    assert.equal(frame.blend, BlendOp.Source);
    frame.free();
    surface.free();
  });

  it("builders return new frames and leave the original", () => {
    const surface = rgba8Surface();
    const original = new Frame(surface);
    const moved = original.withOffset(2, 3);
    const delayed = original.withDelay(new FrameDelay(3, 100));
    const disposed = original.withDispose(DisposeOp.Background);
    const blended = original.withBlend(BlendOp.Over);

    assert.notEqual(moved, original);
    assert.deepEqual([moved.x, moved.y], [2, 3]);
    assert.deepEqual([original.x, original.y], [0, 0]);

    assert.equal(delayed.delay.numerator, 3);
    assert.equal(delayed.delay.denominator, 100);
    assert.equal(original.delay.denominator, 1);

    assert.equal(disposed.dispose, DisposeOp.Background);
    assert.equal(original.dispose, DisposeOp.Keep);

    assert.equal(blended.blend, BlendOp.Over);
    assert.equal(original.blend, BlendOp.Source);

    const chained = original
      .withOffset(2, 3)
      .withDelay(new FrameDelay(3, 100))
      .withDispose(DisposeOp.Background)
      .withBlend(BlendOp.Over);
    assert.equal(chained.x, 2);
    assert.equal(chained.y, 3);
    assert.equal(chained.delay.numerator, 3);
    assert.equal(chained.delay.denominator, 100);
    assert.equal(chained.dispose, DisposeOp.Background);
    assert.equal(chained.blend, BlendOp.Over);
    assert.deepEqual(chained.surface.pixels, surface.pixels);
    assert.equal(
      chained.toString(),
      "Frame(x=2, y=3, width=1, height=1, delay=FrameDelay(numerator=3, denominator=100), dispose=DisposeOp.Background, blend=BlendOp.Over)",
    );

    for (const frame of [original, moved, delayed, disposed, blended, chained]) {
      frame.free();
    }
    surface.free();
  });

  it("builders accept name spellings", () => {
    const surface = rgba8Surface();
    const frame = new Frame(surface);
    assert.equal(frame.withDispose("keep").dispose, DisposeOp.Keep);
    assert.equal(frame.withDispose("Background").dispose, DisposeOp.Background);
    assert.equal(frame.withDispose("previous").dispose, DisposeOp.Previous);
    assert.equal(frame.withBlend("source").blend, BlendOp.Source);
    assert.equal(frame.withBlend("Over").blend, BlendOp.Over);
    frame.free();
    surface.free();
  });

  it("builders reject invalid values", () => {
    const surface = rgba8Surface();
    const frame = new Frame(surface);

    const dispose = caught(() => frame.withDispose("erase"));
    assert.ok(dispose instanceof RangeError);
    assert.match(String(dispose.message), /unknown dispose operation/);
    assert.ok(caught(() => frame.withDispose(3 as unknown as string)) instanceof TypeError);

    const blend = caught(() => frame.withBlend("multiply"));
    assert.ok(blend instanceof RangeError);
    assert.match(String(blend.message), /unknown blend operation/);
    assert.ok(caught(() => frame.withBlend(3 as unknown as string)) instanceof TypeError);

    assert.ok(
      caught(() => frame.withDelay("0.03" as unknown as FrameDelay)) instanceof TypeError,
    );
    assert.ok(caught(() => frame.withDelay(3 as unknown as FrameDelay)) instanceof TypeError);

    assert.ok(caught(() => frame.withOffset(-1, 0)) instanceof RangeError);
    assert.ok(caught(() => frame.withOffset("2" as unknown as number, 3)) instanceof TypeError);

    frame.free();
    surface.free();
  });

  it("requires a Surface", () => {
    const wrong = caught(() => new Frame("surface" as unknown as Surface));
    assert.ok(wrong instanceof TypeError);
    assert.match(String(wrong.message), /surface must be a Surface/);
    const missing = caught(() => new Frame(undefined as unknown as Surface));
    assert.ok(missing instanceof TypeError);
  });

  it("free releases the wasm handle and is idempotent", () => {
    const surface = rgba8Surface();
    const frame = new Frame(surface);
    frame.free();
    frame.free();
    const error = caught(() => frame.x);
    assert.ok(error instanceof Error);
    assert.match(String(error.message), /Frame has been freed/);
    surface.free();
  });

  it("frames built from equal surfaces have equal values", () => {
    const firstSurface = rgba8Surface();
    const secondSurface = rgba8Surface();
    const first = new Frame(firstSurface)
      .withOffset(2, 3)
      .withDelay(new FrameDelay(3, 100))
      .withDispose(DisposeOp.Background)
      .withBlend(BlendOp.Over);
    const second = new Frame(secondSurface)
      .withOffset(2, 3)
      .withDelay(new FrameDelay(3, 100))
      .withDispose(DisposeOp.Background)
      .withBlend(BlendOp.Over);
    const moved = first.withOffset(0, 0);
    const recoloured = first.withBlend(BlendOp.Source);
    assert.deepEqual(frameValue(first), frameValue(second));
    assert.notDeepEqual(frameValue(first), frameValue(moved));
    assert.notDeepEqual(frameValue(first), frameValue(recoloured));
    for (const frame of [first, second, moved, recoloured]) frame.free();
    firstSurface.free();
    secondSurface.free();
  });
});

describe("Animation", () => {
  it("has default framing", () => {
    const animation = new Animation(4, 5);
    assert.ok(animation instanceof Animation);
    assert.equal(animation.width, 4);
    assert.equal(animation.height, 5);
    assert.deepEqual(animation.frames, []);
    assert.equal(animation.frameCount(), 0);
    assert.equal(animation.loopCount.isForever, false);
    assert.equal(animation.loopCount.count, 1);
    assert.equal(animation.loopCount.toString(), "LoopCount.times(1)");
    assert.equal(animation.colorSpace, ColorSpace.Srgb);
    assert.equal(animation.iccProfile, null);
    assert.equal(animation.poster, null);
    assert.equal(
      animation.toString(),
      "Animation(width=4, height=5, frames=0, loopCount=LoopCount.times(1))",
    );
    animation.free();
  });

  it("validates canvas dimensions", () => {
    assert.ok(caught(() => new Animation(-1, 2)) instanceof RangeError);
    assert.ok(caught(() => new Animation(1, 2 ** 40)) instanceof RangeError);
    assert.ok(caught(() => new Animation("4" as unknown as number, 5)) instanceof TypeError);
  });

  it("pushFrame mutates in place", () => {
    const surface = rgba8Surface();
    const animation = new Animation(4, 5);
    const frame = new Frame(surface).withOffset(2, 3);
    const result = animation.pushFrame(frame);
    assert.equal(result, undefined);
    assert.equal(animation.frameCount(), 1);
    const frames = animation.frames;
    assert.equal(frames.length, 1);
    assert.equal(frames[0].x, 2);
    assert.equal(frames[0].y, 3);
    assert.deepEqual(frameValue(frames[0]), frameValue(frame));
    for (const item of frames) item.free();
    frame.free();
    animation.free();
    surface.free();
  });

  it("frames is a fresh list of fresh copies on every access", () => {
    const surface = rgba8Surface();
    const frame = new Frame(surface);
    const animation = new Animation(1, 1).withFrame(frame);

    const frames = animation.frames;
    const copy = frames[0];
    frames.length = 0;
    assert.equal(animation.frameCount(), 1);
    const fresh = animation.frames;
    assert.notEqual(animation.frames, animation.frames);
    assert.notEqual(fresh[0], copy);
    assert.equal(fresh.length, 1);
    for (const item of [copy, ...fresh]) item.free();
    frame.free();
    animation.free();
    surface.free();
  });

  it("builders return the same animation and apply the change", () => {
    const surface = rgba8Surface();
    const animation = new Animation(4, 5);
    const frame = new Frame(surface);
    const profile = IccProfile.named("sRGB IEC61966-2.1", [0xde, 0xad]);
    const poster = Surface.fromGray8(1, 1, [9]);

    assert.equal(animation.withFrame(frame), animation);
    assert.equal(animation.frameCount(), 1);
    assert.equal(animation.frames.length, 1);
    assert.equal(animation.frames[0].x, 0);

    assert.equal(animation.withLoopCount(LoopCount.Forever), animation);
    assert.equal(animation.loopCount, LoopCount.Forever);
    assert.equal(animation.withLoopCount(LoopCount.times(3)), animation);
    assert.equal(animation.loopCount.count, 3);
    assert.equal(animation.loopCount.isForever, false);

    assert.equal(animation.withColorSpace(ColorSpace.Gray), animation);
    assert.equal(animation.colorSpace, ColorSpace.Gray);
    assert.equal(animation.withColorSpace("cmyk"), animation);
    assert.equal(animation.colorSpace, ColorSpace.Cmyk);

    assert.equal(animation.withIccProfile(profile), animation);
    const attached = animation.iccProfile;
    assert.ok(attached !== null);
    assert.equal(attached.name, profile.name);
    assert.deepEqual(attached.data, profile.data);

    assert.equal(animation.withPoster(poster), animation);
    const attachedPoster = animation.poster;
    assert.ok(attachedPoster !== null);
    assert.notEqual(attachedPoster, poster);
    assert.deepEqual(attachedPoster.pixels, poster.pixels);
    attachedPoster.free();

    assert.equal(
      animation.toString(),
      "Animation(width=4, height=5, frames=1, loopCount=LoopCount.times(3))",
    );

    for (const item of animation.frames) item.free();
    frame.free();
    poster.free();
    animation.free();
    surface.free();
  });

  it("builder failure leaves the animation unchanged", () => {
    const surface = rgba8Surface();
    const animation = new Animation(2, 2);
    const frame = new Frame(surface);

    const space = caught(() => animation.withColorSpace("adobe"));
    assert.ok(space instanceof RangeError);
    assert.match(String(space.message), /unknown color space/);

    assert.ok(
      caught(() => animation.withLoopCount(3 as unknown as LoopCount)) instanceof TypeError,
    );
    assert.ok(caught(() => animation.withFrame("frame" as unknown as Frame)) instanceof TypeError);
    assert.ok(
      caught(() => animation.withIccProfile("profile" as unknown as IccProfile)) instanceof TypeError,
    );
    assert.ok(caught(() => animation.withPoster("poster" as unknown as Surface)) instanceof TypeError);
    assert.ok(
      caught(() => animation.pushFrame("frame" as unknown as Frame)) instanceof TypeError,
    );

    assert.equal(animation.colorSpace, ColorSpace.Srgb);
    assert.equal(animation.loopCount.count, 1);
    assert.equal(animation.loopCount.isForever, false);
    assert.equal(animation.frameCount(), 0);
    assert.equal(animation.iccProfile, null);
    assert.equal(animation.poster, null);
    assert.deepEqual(frameValue(frame), {
      x: 0,
      y: 0,
      delay: { numerator: 0, denominator: 1 },
      dispose: "keep",
      blend: "source",
      pixels: [1, 2, 3, 4],
    });

    frame.free();
    animation.free();
    surface.free();
  });

  it("poster is a fresh Surface on every access", () => {
    const surface = rgba8Surface();
    const animation = new Animation(1, 1).withPoster(surface);
    const first = animation.poster;
    const second = animation.poster;
    assert.ok(first !== null && second !== null);
    assert.notEqual(first, second);
    assert.deepEqual(first.pixels, surface.pixels);
    first.free();
    second.free();
    animation.free();
    surface.free();
  });

  it("free releases the wasm handle and is idempotent", () => {
    const animation = new Animation(1, 1);
    animation.free();
    animation.free();
    const error = caught(() => animation.width);
    assert.ok(error instanceof Error);
    assert.match(String(error.message), /Animation has been freed/);
  });
});
