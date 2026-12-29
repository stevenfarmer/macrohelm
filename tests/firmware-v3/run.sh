#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
tests="$root/tests/firmware-v3"
kb="${MACROHELM_FIRMWARE_ROOT:-$root/firmware/keyboards}/handwired/corne_classic_deck"
tmp="$(mktemp -d)"
cleanup() {
  for name in normal-left normal-right info-demo-left info-demo-right legacy-left legacy-right; do
    rm -f "$tmp/$name" "$tmp/$name.exe"
  done
  rm -f "$tmp/negative.log"
  rmdir "$tmp"
}
trap cleanup EXIT
for side in left right; do
  n=0; [[ "$side" != right ]] || n=1
  for mode in normal info-demo; do
    extra=()
    if [[ "$mode" == info-demo ]]; then
      extra=(-DMACROHELM_INFO_PAGE '-DMACROHELM_SITE_LINE1="example.invalid"' '-DMACROHELM_SITE_LINE2="not-production"' '-DMACROHELM_SITE_LINE3="test only"')
    fi
    "${CC:-cc}" -std=c11 -Werror=implicit-function-declaration -I"$tests" -I"$kb/$side/keymaps/deck_v3_release" -DDECK_SIDE=$n '-DQMK_KEYBOARD_H="mock_qmk.h"' "${extra[@]}" "$tests/test_deck.c" -o "$tmp/$mode-$side"
    "$tmp/$mode-$side"
  done
  "${CC:-cc}" -std=c11 -I"$tests" -I"$kb/$side/keymaps/deck_v2_nav" -DDECK_SIDE=$n '-DQMK_KEYBOARD_H="mock_qmk.h"' "$tests/legacy_probe.c" -o "$tmp/legacy-$side"
  "$tmp/legacy-$side"
done
common=(-std=c11 -I"$tests" -I"$kb/left/keymaps/deck_v3_release" -DDECK_SIDE=0 '-DQMK_KEYBOARD_H="mock_qmk.h"' -fsyntax-only)
negative(){
 local expected="$1"; shift
 if "${CC:-cc}" "${common[@]}" "$@" "$tests/test_deck.c" > "$tmp/negative.log" 2>&1; then
   echo "Expected build rejection did not occur: $expected"; exit 1
 fi
 grep -F "$expected" "$tmp/negative.log" >/dev/null
 echo "PASS compile reject: $expected"
}
negative 'requires physical Vial unlock' -DVIAL_INSECURE
negative 'Supply all three verified URL line strings' -DMACROHELM_INFO_PAGE
negative 'URL line 1 exceeds 21 characters' -DMACROHELM_INFO_PAGE '-DMACROHELM_SITE_LINE1="1234567890123456789012"' '-DMACROHELM_SITE_LINE2="test"' '-DMACROHELM_SITE_LINE3="test"'
