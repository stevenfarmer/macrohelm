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
git submodule sync --recursive
git submodule update --init --recursive
cp -R "$root/firmware/keyboards/handwired/corne_classic_deck" keyboards/handwired/
for side in left right; do
  make -j2 "handwired/corne_classic_deck/$side:deck_v4_oled_c" CONVERT_TO=rp2040_ce LTO_ENABLE=no
  cp "handwired_corne_classic_deck_${side}_deck_v4_oled_c_rp2040_ce.uf2" "$root/build/artifacts/corne-classic-$side-v4-oled-c-NOT-FLASHED.uf2"
done
(cd "$root/build/artifacts" && sha256sum *.uf2 > SHA256SUMS)
