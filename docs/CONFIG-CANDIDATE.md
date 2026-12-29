# MacroHelm configuration and profile contract

**Status:** originally built in isolation using mocked HID. The merged private development candidate was subsequently used in attended v3 testing: both halves restored all 84 assignments, labels and timing from side-specific backups and matched after reconnect. OLED navigation, pause, layers and independent USB identities alongside a Keychron were confirmed by the owner. This does not certify advanced Vial definitions or actual shortcut emission; left OLED orientation was a known v3 issue, corrected and visually verified in the attended v4 update. The complete portable bundle and host integrations remain offline-qualified only. See the standalone preview scope.

## What is new

- A single browser page for selecting native key assignments, custom OLED labels, layer, and display rotation; zero mandatory dependencies beyond desktop Chromium WebHID. The same static files can run on a future HTTPS Pages deployment or local loopback static serving. No local or remote HTTP control API, external script, telemetry, or background service. Label editing remains compatible with current v2 firmware.
- Native read uses stock VIA command 0x04 plus independently read CDK label record. Native **writes** use new guarded CDK v1 op5, only when firmware capability byte14 bit0 is present. Current v2 firmware does not advertise it; native write controls are disabled and no downgrade/fallback write exists.
- Native choices: no action/transparent, ordinary letters/digits/function/navigation/keyboard modifiers and combinations (left or right Ctrl/Shift/Alt/GUI), media, layer TO/MO/TG 0–3, OLED Prev/Next. 3,472 16-bit codes in the intentional allowlist. Other Vial actions can be read/exported but are configured via stock Vial. Bootloader, reset, system power/sleep and unknown custom codes are excluded from MacroHelm assignment.
- Native reassignment clears the existing label on guarded firmware; user selects a replacement only after independent readback. Browser uses explicit confirm-and-save, no silent writes.
- Local browser JSON export/download, file/paste import, read-only preview, explicit Apply, verified per-write + full-device readback. CLI/SDK uses identical schema, whitelist, wire operations and preview/restore behavior. No actual integrations with OBS, soundboard, action engine or arbitrary applications are included in this candidate.

## Preserve configuration before flashing

This is **not a firmware migration bypass**. Pinned QMK/Vial includes randomized BUILD_ID and rebuilding can reset native Vial storage and CDK labels. Use *two* exports, separately for each physical half:

1. Export the full stock Vial `.vil` file in Vial (native keymap, plus advanced supported Vial features). Close Vial.
2. Open MacroHelm and export/download MacroHelm profile JSON. Profiles are side-bound; label/rotation storage plus all 84 physical raw native 16-bit keycodes only. They do **not** contain macro bodies, tap-dance/combos/overrides, QMK settings, layout options or other advanced definitions. Keep both files local and distinguish left/right.
3. After an attended authorized firmware update, first restore the matching .vil in stock Vial, verify mappings / advanced definitions, close Vial. Reconnect in MacroHelm and load the companion JSON. Choose **labels + timing only** (default). Preview requires every single one of all 84 native keycodes to match the archived profile. A difference blocks **all** mutation until native state is reconciled in stock Vial.
4. Physically unlock in this connection, release keys, wait for ready, preview, review diff and explicitly Apply. Label and timing writes independently read back; full final snapshot compared against target. UI relocks after bulk restore. Never blindly retry a partial restore; recover by fresh read/export and new preview. Confirm hardware behavior and native advanced actions independently.

The optional **native mode** is for supported changed mappings with op5-capable firmware. It refuses unsupported changed keycodes and legacy firmware before *any* write. It never restores arbitrary executors or advanced native definitions. It writes changed mappings first (each clears label), verifies all 84 native maps match, then applies labels, then timing; final snapshot must equal target. If a write fails, the user sees exactly how many prior writes independently verified and which last operation may have partially changed state. There is no transactional rollback or auto retry.

## Shared v1 JSON contract

```json
{
  "schema":"macrohelm.profile.v1",
  "hardware":"corne-classic-v2-splinky-rp2040",
  "side":"left",
  "rotationMs":2200,
  "entries":[{"l":0,"r":0,"c":0,"keycode":104,"label":"F13"}]
}
```

Example abbreviated for readability; valid profile must have all 84 distinct entries with no extras/unknown fields/duplicate JSON member names (including escaped aliases), strictly numeric integer values, printable ASCII <= 12 characters, 800–10000ms. Matrix coordinates are physical, not displayed grid columns; rows 0–2 c0–5 and row3 c3–5 on each half, layers 0–3. Side and hardware must match; canonical order is layer/row/column. Native code preserved as unsigned 16-bit value even when an unknown definition is configured by Vial. No host action keys/schema accepted. File/text length <=64KiB. File import/export stays on user's machine. There is no signature or authentication claim: review actual proposed changes, not file names or descriptions.

Export and preview require two complete, independently agreeing full snapshots (stock native + CDK labels). Neither is an atomic hardware transaction; close all other HID clients. Apply checks fresh baseline before confirmation and again after it. Each guarded mapping compares expected code in hardware; each label write compares expected keycode and validates physical lock and release in firmware. Independent reply nonce and native readback help detect stale/incorrect responses. Pinned upstream VIA directly echoes skipped CDK requests while Vial unlock is pending. All CDK echoes are rejected. For legacy op1-4, request byte31 uses sentinel 0x5A; old/new handlers zero it in valid responses. This also distinguishes legitimate left layer0 row0 col0 blank KC_NO responses from unchanged echoes. Op5 strict reserved bytes are zero; its mandatory side tag already provides nonzero request variation. Stock native reads do not carry a nonce; one request at a time and matching echoed location, plus CDK corroboration, do not make concurrent clients safe.

### CDK op5 interface (new candidate, negotiated)

- Caps response byte14 bit0 => op5 guarded mapping supported. Old firmware zeros this byte; never send op5 unless advertised.
- Request 32B: `D7 43 44 4B 01 05 L R C OLDlo OLDhi NEWlo NEWhi SIDE_TAG` then zeros, nonce bytes 24–27 LE, zeros to byte31. SIDE_TAG = 0xA0 on left, 0xA1 on right. Reject unsupported code, unbound/mismatched route, stale map, not armed, not unlocked, in-progress unlock, or keys not stably released. Independent C firmware agent is implementing/testing these checks; host fixture mirrors them.
- Reply same magic/op + status byte6, side byte7, actual keycode LE bytes8–9, label length byte10, max12 ASCII bytes11 onward, nonce echo. A different mapping must clear previous label and read back native map. Status3 means wait/release, reread and reconfirm; status4 may be a partial storage failure (e.g., cleared label even if map failed), not a promise no mutation occurred. Disconnection or unknown reply means inspect physical lock and read after reconnect.

### Threat model & trust boundary

WebHID picker requires explicit selected side, product/VID/PID/vendor interface and CDK capability/response checks; Python additionally uses exact fixed dev serial and one matching endpoint. These identifiers and side tag are not cryptographic identity or HID authorization. The current firmware is designed to retain stock Vial compatibility; stock Vial native write 0x05 is not guarded like CDK op5. Other granted local HID software can invoke stock mutation paths and race any configuration client. Treat dev board and host as trusted; use exactly one client, close Vial before MacroHelm, physically unlock only while editing, release keys, explicitly Lock or Disconnect when done. Browser bulk restore automatically attempts re-lock; pagehide lock is best-effort only. CLI relocks in finally if it physically unlocked and connection remains usable; on error warn if lock could not be verified. Neither host can guarantee a lock after unplug/crash. Use firmware re-lock behavior as separately tested; do not claim security against hostile local processes. No remote API listening surface, shell commands, macros executor, global key hook, host action config, or matrix-state/key logging.

Gemini design review was text-only, no project/media data provided. It timed out after partial output but raised concrete concerns about stock legacy Vial mutation coexistence, device-global unlock lifetime, and concurrent HID clients. We independently verified legacy mutator behavior in pinned via.c, elected *no unguarded write fallback*, documented the trust boundary, added stable double snapshots, automatic relock after browser bulk operation, uncertain-lock warning and negative tests. Firmware agent handles re-lock on suspend / stable release. No claim of authenticated hardware or atomic restoration.

## Windows local CLI/SDK

Run from `tools`; Python `hid` is optional for actual USB (not needed for tests). Use explicitly supported serial; do not run CLI with live hardware until attended approval. All below commands that operate hardware need Vial and other WebHID clients closed.

```powershell
python deck_api.py --serial vial:f64c2b3c-L caps
python deck_api.py --serial vial:f64c2b3c-L get 0 0 0
python deck_api.py --serial vial:f64c2b3c-L set-key 0 0 0 --expect-keycode 0x0004 --keycode 0x0068
# Apply only after checking dry-run actual expected label and code; requires physical unlock in this CLI connection.
python deck_api.py --serial vial:f64c2b3c-L set-key 0 0 0 --expect-keycode 0x0004 --expect-label "OLD" --keycode 0x0068 --apply
python deck_api.py --serial vial:f64c2b3c-L set-label 0 0 0 --expect-keycode 0x0068 --label "F13"
# Empty expected label is required after guarded remap; choose shell syntax that preserves empty string.
python deck_api.py --serial vial:f64c2b3c-L interval 3000 --expect 2200 --apply
python deck_api.py --serial vial:f64c2b3c-L profile-export --output left-profile.json
python deck_api.py --serial vial:f64c2b3c-L profile-preview left-profile.json --mode labels --output left-preview.json
# Review the full preview before this explicit action and hold the two physical unlock keys as prompted.
python deck_api.py --serial vial:f64c2b3c-L profile-apply left-preview.json --apply
```

All examples illustrative; replace expected codes, labels and interval with actual values. Existing output files are **not overwritten**. CLI `get` independently reads stock native and CDK data. A dry run never issues a write or unlock. Profile Preview prints complete old and desired snapshots, diffs and blockers. Python SDK calls `Deck.snapshot()`, `preview_profile(target, mode)`, `apply_profile(preview, confirm_callback)`, `set_mapping(...)`, `set_label(...)`. `Deck.unlock()` verifies physical hold on same connection; `Deck.lock()` verifies re-lock. CLI serializes requests, requires --apply and expected values, and uses physical unlock rather than bypassing it. Browser imports core.mjs; no separate network service.

## Verification and release handoff

Run only mock tests:
```powershell
Set-Location site/configurator
node --test test.mjs profile-test.mjs ui-test.mjs
Set-Location ../../tools
python -B -m unittest -v test_deck_api.py test_cli_and_contract.py
```

38 JS tests pass (existing plus native/side/downgrade/physical/stale/partial/profile/security and real UI event handlers mocked). 34 Python tests pass, including actual CLI argument path with fake HID; all 65,536 u16 keycodes compared JavaScript/Python and canonical profile ordering compared. Native firmware C harness validation is separate. No physical board has been touched. Actual browser WebHID behavior with op5 candidate, native key presses, profile writes across physical reset/reflash, concurrent Vial clients, Linux/macOS, and real JSON-file browser interaction need qualification.

Integrate only after reading parent firmware agent's wire/guard tests. Copy candidate `site/configurator/` and `tools/` into a clean release staging path, update CI to include profile-test.mjs and test_cli_and_contract.py (Node required for parity), update API docs and project description; keep previous working release. No credentials, native layouts, logs, .vil or personal profiles added. This folder is local-only and nothing has been committed/pushed/published.

