#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
upstream="$root/build/vial-qmk"
pin=dd43959ae5c08d8a28d38a1acf7b04e86b14a344
mkdir -p "$root/build/artifacts"
if [[ ! -d "$upstream/.git" ]]; then
  git clone --no-checkout https://github.com/vial-kb/vial-qmk.git "$upstream"
fi
cd "$upstream"
git checkout --detach "$pin"
test "$(git rev-parse HEAD)" = "$pin"
modules=(lib/chibios lib/chibios-contrib lib/lufa lib/pico-sdk lib/printf)
pins=(8bd61b804303f1614d574546c2dd735eeabb09f5 3ac181e4ca5cafddaf8b472baa1d09c2b24c77b6 549b97320d515bfca2f95c145a67bd13be968faa d0c5cac430cc955b65efa0e899748853d9a80928 c2e3b4e10d281e7f0f694d3ecbd9f320977288cc)
# Fetch only the dependencies for this target, not unrelated nested vendor SDKs.
git submodule sync -- "${modules[@]}"
git submodule update --init -- "${modules[@]}"
for i in "${!modules[@]}"; do
  test "$(git -C "${modules[$i]}" rev-parse HEAD)" = "${pins[$i]}"
done
cp -R "$root/firmware/keyboards/handwired/corne_classic_deck" keyboards/handwired/
for side in left right; do
  make -j2 "handwired/corne_classic_deck/$side:deck_v4_oled_c" CONVERT_TO=rp2040_ce LTO_ENABLE=no SKIP_GIT=1
  cp "handwired_corne_classic_deck_${side}_deck_v4_oled_c_rp2040_ce.uf2" "$root/build/artifacts/corne-classic-$side-v4-oled-c-NOT-FLASHED.uf2"
done
(cd "$root/build/artifacts" && sha256sum *.uf2 > SHA256SUMS)
