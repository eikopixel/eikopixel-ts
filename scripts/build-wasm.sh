#!/usr/bin/env bash
# Build the vendored wasm from the eikopixel crate version pinned in
# Cargo.toml, refresh vendor/eikopixel-wasm/, and update BUILT_FROM.
#
# Toolchain: rustup's 1.94.0 toolchain with the wasm32-unknown-unknown target
# (override with EIKOPIXEL_RUST_TOOLCHAIN). The wasm-bindgen CLI must match
# the wasm-bindgen crate version pinned in Cargo.toml: the cached binary from
# wasm-pack is used when present, else `wasm-bindgen` on PATH (override with
# WASM_BINDGEN). wasm-opt is applied when available (override with WASM_OPT);
# the build works without it.
set -eu

HERE="$(cd "$(dirname "$0")/.." && pwd)"
EIKOPIXEL_VERSION="$(sed -n 's/^eikopixel = "\([^"]*\)"/\1/p' "$HERE/Cargo.toml" | head -1)"
if [ -z "$EIKOPIXEL_VERSION" ]; then
  echo "eikopixel version not found in Cargo.toml" >&2
  exit 1
fi
WASM_BINDGEN_VERSION="$(sed -n 's/^wasm-bindgen = "=\{0,1\}\([^"]*\)"/\1/p' "$HERE/Cargo.toml" | head -1)"
if [ -z "$WASM_BINDGEN_VERSION" ]; then
  echo "wasm-bindgen version not found in Cargo.toml" >&2
  exit 1
fi

TOOLCHAIN="${EIKOPIXEL_RUST_TOOLCHAIN:-1.94.0}"
export PATH="$HOME/.cargo/bin:$PATH"

find_wasm_bindgen() {
  if [ -n "${WASM_BINDGEN:-}" ]; then
    echo "$WASM_BINDGEN"
    return 0
  fi
  for candidate in "$HOME/Library/Caches/.wasm-pack"/wasm-bindgen-*/wasm-bindgen; do
    if [ -x "$candidate" ] \
      && "$candidate" --version 2>/dev/null | grep -q "wasm-bindgen $WASM_BINDGEN_VERSION\$"; then
      echo "$candidate"
      return 0
    fi
  done
  if command -v wasm-bindgen >/dev/null 2>&1; then
    command -v wasm-bindgen
    return 0
  fi
  return 1
}

BINDGEN="$(find_wasm_bindgen)" || {
  echo "wasm-bindgen $WASM_BINDGEN_VERSION not found: install it with" >&2
  echo "  cargo install --locked wasm-bindgen-cli --version $WASM_BINDGEN_VERSION" >&2
  echo "or point WASM_BINDGEN at a matching binary" >&2
  exit 1
}
if ! "$BINDGEN" --version | grep -q "wasm-bindgen $WASM_BINDGEN_VERSION\$"; then
  echo "wasm-bindgen CLI at $BINDGEN must be version $WASM_BINDGEN_VERSION (Cargo.toml pin)" >&2
  echo "got: $("$BINDGEN" --version)" >&2
  exit 1
fi

cd "$HERE"
cargo "+$TOOLCHAIN" build --release --target wasm32-unknown-unknown

OUT_DIR="$HERE/pkg"
mkdir -p "$OUT_DIR"
"$BINDGEN" target/wasm32-unknown-unknown/release/eikopixel_wasm.wasm \
  --target nodejs --out-dir "$OUT_DIR" --out-name eikopixel

find_wasm_opt() {
  if [ -n "${WASM_OPT:-}" ]; then
    echo "$WASM_OPT"
    return 0
  fi
  if command -v wasm-opt >/dev/null 2>&1; then
    command -v wasm-opt
    return 0
  fi
  for candidate in "$HOME/Library/Caches/.wasm-pack"/wasm-opt-*/bin/wasm-opt; do
    if [ -x "$candidate" ]; then
      echo "$candidate"
      return 0
    fi
  done
  return 1
}

WASM_OPT_BIN="$(find_wasm_opt)" || WASM_OPT_BIN=""
if [ -n "$WASM_OPT_BIN" ]; then
  if "$WASM_OPT_BIN" -Oz \
    --enable-bulk-memory \
    --enable-multivalue \
    --enable-mutable-globals \
    --enable-nontrapping-float-to-int \
    --enable-reference-types \
    --enable-sign-ext \
    "$OUT_DIR/eikopixel_bg.wasm" -o "$OUT_DIR/eikopixel_bg.opt.wasm" 2>"$OUT_DIR/wasm-opt.log"; then
    mv "$OUT_DIR/eikopixel_bg.opt.wasm" "$OUT_DIR/eikopixel_bg.wasm"
    echo "optimized with wasm-opt ($("$WASM_OPT_BIN" --version))"
  else
    echo "wasm-opt failed; keeping the unoptimized wasm:" >&2
    cat "$OUT_DIR/wasm-opt.log" >&2
  fi
else
  echo "wasm-opt not found; skipping wasm optimization"
fi

VENDOR="$HERE/vendor/eikopixel-wasm"
mkdir -p "$VENDOR"
cp "$OUT_DIR/eikopixel_bg.wasm" "$VENDOR/eikopixel_bg.wasm"
cp "$OUT_DIR/eikopixel_bg.wasm.d.ts" "$VENDOR/eikopixel_bg.wasm.d.ts"
cp "$OUT_DIR/eikopixel.d.ts" "$VENDOR/eikopixel.d.ts"
cp "$OUT_DIR/eikopixel.js" "$VENDOR/eikopixel.cjs"
cp "$HERE/LICENSE" "$VENDOR/LICENSE"

{
  echo "$EIKOPIXEL_VERSION"
  echo "built with: wasm-bindgen $WASM_BINDGEN_VERSION (cargo +$TOOLCHAIN, wasm32-unknown-unknown) (eikopixel $EIKOPIXEL_VERSION from crates.io)"
} > "$VENDOR/BUILT_FROM"

echo "vendored wasm built from eikopixel $EIKOPIXEL_VERSION (rust $TOOLCHAIN, wasm-bindgen $WASM_BINDGEN_VERSION)"
