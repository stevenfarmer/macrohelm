#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
tests="$root/tests/firmware-v4-oled-c"
fw="${MACROHELM_FIRMWARE_ROOT:-$root/firmware/keyboards}"
kb="$fw/handwired/corne_classic_deck"
font="${MACROHELM_QMK_FONT_DIR:-$tests/font}"
test -f "$font/glcdfont.c" || { echo "Set MACROHELM_QMK_FONT_DIR to pinned QMK drivers/oled" >&2; exit 1; }
tmp="$(mktemp -d)"
cleanup(){ for f in "$tmp"/*.exe "$tmp"/negative.log; do [[ ! -f "$f" ]] || rm -f "$f"; done; rmdir "$tmp"; }
trap cleanup EXIT
for side in left right; do
 n=0; [[ "$side" != right ]] || n=1
 for cw in 0 1; do for tr in 0 1; do for mode in normal info; do
  extra=()
  if [[ "$mode" == info ]]; then extra=(-DMACROHELM_INFO_PAGE '-DMACROHELM_SITE_LINE1="example.invalid"' '-DMACROHELM_SITE_LINE2="not-production"' '-DMACROHELM_SITE_LINE3="test only"'); fi
  "${CC:-cc}" -std=c11 -Werror=implicit-function-declaration -I"$tests" -I"$font" -I"$kb/$side/keymaps/deck_v4_oled_c" -DDECK_SIDE=$n -DDECK_TOP_CLOCKWISE=$cw -DDECK_TOP_THUMB_REVERSE=$tr '-DQMK_KEYBOARD_H="mock_qmk.h"' "${extra[@]}" "$tests/test_deck.c" -o "$tmp/$side-$cw-$tr-$mode.exe"
  "$tmp/$side-$cw-$tr-$mode.exe"
 done; done; done
 "${CC:-cc}" -std=c11 -I"$tests" -I"$kb/$side/keymaps/deck_v2_nav" -DDECK_SIDE=$n '-DQMK_KEYBOARD_H="mock_qmk.h"' "$tests/legacy_probe.c" -o "$tmp/legacy-$side.exe"
 "$tmp/legacy-$side.exe"
done
common=(-std=c11 -I"$tests" -I"$font" -I"$kb/left/keymaps/deck_v4_oled_c" -DDECK_SIDE=0 '-DQMK_KEYBOARD_H="mock_qmk.h"' -fsyntax-only)
negative(){ local expected="$1"; shift
 if "${CC:-cc}" "${common[@]}" "$@" "$tests/test_deck.c" > "$tmp/negative.log" 2>&1; then echo "Unexpected compile success: $expected"; exit 1; fi
 grep -F "$expected" "$tmp/negative.log" >/dev/null; echo "PASS compile reject: $expected"
}
flags=(-DDECK_TOP_CLOCKWISE=0 -DDECK_TOP_THUMB_REVERSE=1)
negative 'Confirm physical top-OLED mapping before building'
negative 'top-OLED direction flags must be 0 or 1' -DDECK_TOP_CLOCKWISE=2 -DDECK_TOP_THUMB_REVERSE=1
negative 'requires physical Vial unlock' "${flags[@]}" -DVIAL_INSECURE
negative 'Supply all three verified URL line strings' "${flags[@]}" -DMACROHELM_INFO_PAGE
negative 'URL line 1 exceeds 21 characters' "${flags[@]}" -DMACROHELM_INFO_PAGE '-DMACROHELM_SITE_LINE1="1234567890123456789012"' '-DMACROHELM_SITE_LINE2="test"' '-DMACROHELM_SITE_LINE3="test"'
