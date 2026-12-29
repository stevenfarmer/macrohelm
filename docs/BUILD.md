# Building and testing

Use a working QMK toolchain with RP2040 support (tested with QMK MSYS 1.12.0 on Windows). `bash firmware/build.sh` retrieves exact pinned Vial-QMK and the five pinned target submodules (without unrelated nested vendor SDKs), copies the overlay, and builds both v4 OLED-C halves. The build does not flash. This selective-fetch recipe is awaiting a fresh CI build; the original attended test used the pinned upstream tree. The exact previously attended-tested UF2s are retained privately pending a complete corresponding-source distribution. This initial preview is source-only. Check [releases](https://github.com/stevenfarmer/macrohelm/releases) for future binary assets. Rebuilds generate their own Vial build IDs and hashes, and require new hardware validation. The v2/v3 firmware source is included for regression tests, not as a recommended download.

```sh
node site/configurator/build-host-preview.mjs
node --test site/configurator/*test.mjs tools/bundle-cli-test.mjs site/demo.test.mjs
python -B -m unittest discover -s tools -p 'test_*.py'
bash tests/firmware/run.sh
bash tests/firmware-v3/run.sh
bash tests/firmware-v4-oled-c/run.sh
```

The browser harness `node tests/browser-ui-check.mjs` uses isolated local Chrome and synthetic USB only on Windows. CI runs the portable tests. Pages uploads only the explicit runtime asset allowlist; mock fixtures, source test files and generated offline previews are not deployed. No host runtime is distributed. Mocked checks do not replace physical hardware acceptance.
