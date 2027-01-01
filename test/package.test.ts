import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { VERSION } from "../src/index.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
  name: string;
  version: string;
  license: string;
  main: string;
  types: string;
  exports: Record<string, { types: string; default: string }>;
  files: string[];
};
const cargo = readFileSync(join(root, "Cargo.toml"), "utf8");

describe("package", () => {
  it("declares the npm entry points and ships the wasm vendor tree", () => {
    assert.equal(pkg.name, "eikopixel");
    assert.equal(pkg.version, "0.1.0");
    assert.equal(pkg.license, "BSD-2-Clause");
    assert.equal(pkg.main, "dist/index.js");
    assert.equal(pkg.types, "dist/index.d.ts");
    assert.deepEqual(pkg.exports["."], {
      types: "./dist/index.d.ts",
      default: "./dist/index.js",
    });
    assert.ok(pkg.files.includes("dist/"));
    assert.ok(pkg.files.includes("vendor/eikopixel-wasm/"));

    // The build output the entry points name is present.
    assert.ok(existsSync(join(root, pkg.main)));
    assert.ok(existsSync(join(root, pkg.types)));
  });

  it("reports the package version as VERSION", () => {
    assert.equal(VERSION, pkg.version);
  });

  it("vendors the wasm build from the eikopixel version in Cargo.toml", () => {
    const vendor = join(root, "vendor", "eikopixel-wasm");
    for (const file of [
      "eikopixel.cjs",
      "eikopixel_bg.wasm",
      "eikopixel.d.ts",
      "eikopixel_bg.wasm.d.ts",
      "BUILT_FROM",
      "LICENSE",
    ]) {
      assert.ok(existsSync(join(vendor, file)), `missing vendor/eikopixel-wasm/${file}`);
    }
    const pinned = /^eikopixel\s*=\s*"([^"]+)"/m.exec(cargo)?.[1];
    assert.ok(pinned, "Cargo.toml must depend on an eikopixel crate version");
    const builtFrom = readFileSync(join(vendor, "BUILT_FROM"), "utf8").trim().split("\n");
    assert.equal(builtFrom[0], pinned);
    assert.equal(pinned, "0.2.0");
    assert.match(builtFrom[1] ?? "", /wasm-bindgen 0\.2\.132/);
    assert.match(builtFrom[1] ?? "", /eikopixel 0\.2\.0 from crates\.io/);
  });

  it("pins the wasm-bindgen crate to the version the vendored wasm was built with", () => {
    const pinned = /^wasm-bindgen\s*=\s*"=([^"]+)"/m.exec(cargo)?.[1];
    assert.equal(pinned, "0.2.132");
  });

  it("ships the license alongside the vendored wasm", () => {
    assert.equal(
      readFileSync(join(root, "vendor", "eikopixel-wasm", "LICENSE"), "utf8"),
      readFileSync(join(root, "LICENSE"), "utf8"),
    );
  });
});
