# Complete portable backup candidate

Development branch, offline-tested. Section 6 bundles local files only; no HID writes or live native hardware validation.

## User flow
1. In stock Vial, connect only the desired half and save the full native .vil export. Close Vial; do not edit between snapshots.
2. In MacroHelm section 5 export and download the current profile JSON (84 raw native codes, labels, timing).
3. Section 6: select both files; optionally select host portable intent metadata v2 and deliberately opt in to selected WAV clips. Validate/build, review coverage, download one bundle.
4. Restore: inspect the bundle, extract the native .vil, review and restore it in stock Vial; close Vial. Stage the MacroHelm profile (v1 without orientation or v2 with explicit saved OLED orientation) in section 5 labels-only mode. Connect correct side, physically unlock, release keys, preview and apply. All 84 codes must match before any label writes; final readback and relock.
5. Extract host metadata and individual clips if desired. Independently rebind local OBS, audio and application resources and authorize on this machine. Imported intent files never grant execution permission.

## Scope/security
Exact .vil bytes preserved with SHA-256 + length. Strict Vial v1 JSON/protocol 6/VIA9, uint64 half UID (lossless parsing), matrix physical shape, native sections present. Native .vil is user-supplied, not independently verified as matching the current device or semantically validated. Macros may contain private text or commands; review before restoring. SHA is corruption detection, not authentication. Keep backups private. The file is not encrypted. Other boards/protocols blocked.

Host metadata v2: event 0..31, unique event, bounded alias, kind, explicit mute boolean/retrigger where applicable. No paths, ports, credentials, pairing, target names or grants. Runtime v1 parser does not accept this schema; future local binding UI needed. Audio is default off, only deliberate selected files, 16-bit classic PCM WAV mono/stereo 8-48kHz, 8MiB each/16MiB total, up to 16 clips and 120 sec each. Exact fmt and data chunks; no trailing bytes or metadata. Each alias must match sound intent. No execution, autoplay, automatic extraction or install.

## CLI (local Node 24, no network)
node tools/bundle_cli.mjs create left-profile.json left-native.vil left.bundle.json
node tools/bundle_cli.mjs create left-profile.json left-native.vil left.bundle.json --host host-intents.json --include-audio ding=ding.wav
node tools/bundle_cli.mjs inspect left.bundle.json
node tools/bundle_cli.mjs extract left.bundle.json native restored-left.vil
node tools/bundle_cli.mjs extract left.bundle.json profile restored-left-profile.json
node tools/bundle_cli.mjs extract left.bundle.json host restored-intents.json
node tools/bundle_cli.mjs extract left.bundle.json audio ding restored-ding.wav

CLI uses same JS SDK as browser and no HID. Create/extract refuse overwriting. Use deck_api.py profile-export for live MacroHelm snapshot. No service, backend, runtime dependency packages, or remote API.

## Native advanced protocol investigation
Pinned firmware source: vial-qmk-pinned-20261228 quantum/vial.h, vial.c, via.h, via.c, qmk_settings.c. Exact protocol Vial 6 / VIA 9. Official GUI pinned source https://github.com/vial-kb/vial-gui/blob/aef8222a2d0429a183b2ed692d5f9efcfd383f08/src/main/python/protocol/keyboard_comm.py and protocol/macro.py, tap_dance.py, combo.py, key_override.py, alt_repeat_key.py, macro/macro_action.py. Upstream GPL-2.0-or-later. Vialite (https://github.com/tcyeee/vialite) already implements .vil serializer/export and advanced editor; relevant GPL protocol code for later reuse, no code copied in this candidate.
Verified read commands: VIA 0x01 protocol; 0x02/0x02 layout options; 0x0C macro count, 0x0D buffer size, 0x0E chunks (28 bytes); 0x11 layers. Vial 0xFE/0x00 UID/protocol; 0xFE/0x0D subop 0 counts and odd 1/3/5/7 get tap dance, combo, override, alt repeat (10/10/10/6-byte entries); 0xFE/0x09 sorted QSID list, 0xFE/0x0A settings get. No write, unlock or live matrix read used.
Native-read.mjs is offline-tested read-only evidence prototype, locked state + identity/protocol verified before/after, two identical passes, bounded counts, rejects echo, corruption, stale snapshot. Captures active NUL-separated macro slots only, excludes old unused EEPROM bytes. QSID response includes trailing unchanged request bytes; evidence only, not typed normalized settings.
Not wired into browser/CLI or bundle: further attended hardware qualification and canonical Vial serialization (keycode names, macro actions, typed settings) are required. No claim of one-click advanced export or automatic advanced restore. Stock Vial native mutators bypass our guarded custom protocol, so automatic advanced write path requires explicit separate security review. Current user-supplied native export can be bundled without new unsafe write path.

## Tests
cd site/configurator
node --test test.mjs profile-test.mjs ui-test.mjs bundle-test.mjs native-read-test.mjs bundle-ui-test.mjs
cd ../../tools
node --test bundle-cli-test.mjs
python -B -m unittest -v test_deck_api.py test_cli_and_contract.py
Synthetic files/mocked devices only. Bundle tests are integrated; full advanced Vial and complete bundle restoration remain to be qualified. The public web UI hides host/audio creation and extraction controls; keyboard-only restore from validated bundles remains available.
