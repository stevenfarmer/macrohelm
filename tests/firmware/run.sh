#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -f "$tmp/test-left" "$tmp/test-right"; rmdir "$tmp"' EXIT
for side in left right; do
  n=0; [[ "$side" == right ]] && n=1
  cc -std=c11 -I"$root/tests/firmware" -I"$root/firmware/keyboards/handwired/corne_classic_deck/$side/keymaps/deck_v2_nav" -DDECK_SIDE=$n -DQMK_KEYBOARD_H='"mock_qmk.h"' "$root/tests/firmware/test_deck.c" -o "$tmp/test-$side"
  "$tmp/test-$side"
done
