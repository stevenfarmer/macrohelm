# Installation and recovery

**Development preview only.** Confirm [hardware](HARDWARE.md): wired Corne Classic v2.0, Splinky RP2040 and SSD1306 OLED. Retain compatible original rollback firmware. A new firmware build can reset onboard mappings, macros and labels. Before updating, export a native Vial `.vil` and, if using MacroHelm, a profile from Profiles. [Complete backup guidance](COMPLETE-BACKUP.md).

## 1. Get compatible firmware

This initial public preview distributes source only. No UF2 firmware download is available yet. Check [MacroHelm releases](https://github.com/stevenfarmer/macrohelm/releases) for future matching left/right OLED-C v4 assets and SHA256SUMS. Do not download arbitrary builds or substitute historical candidates. If building from source, follow [the exact pinned build instructions](BUILD.md); newly generated artifacts are not the exact attended-qualified binaries and require separate validation. Before flashing, compare SHA256 with the matching published checksums (`Get-FileHash -Algorithm SHA256 <file>` in PowerShell, `sha256sum <file>` on Linux, `shasum -a 256 <file>` on macOS).

1. Keep your ordinary keyboard connected. Unplug both Corne halves, disconnect the inter-half cable, and connect only the intended half using a USB data cable.
2. Double-press reset on tested Splinky to enter bootloader. Verify the RPI-RP2 removable volume; if it does not appear or you are unsure of the physical side, stop.
3. Copy only the correct verified UF2 to RPI-RP2. It reboots automatically. Reconnect and verify the separate Corne Classic Deck Left/Right (dev) device.
4. If necessary recover with the original compatible firmware through the physical bootloader. Do not connect the TRRS cable in this independent-half mode.

## 2. Configure the keyboard

Open the [MacroHelm web configurator](https://stevenfarmer.github.io/macrohelm/configurator/) when Pages is available, or serve this checkout locally: `python -m http.server 8765 --bind 127.0.0.1 --directory site` then http://127.0.0.1:8765/configurator/. Use a desktop Chromium browser supporting WebHID; no installation for ordinary keys and labels. Select the physical side, click Connect keyboard, choose its device, click a key and draft its action or label. To save, click Unlock keyboard beside the save button and hold the highlighted physical keys until unlocked. Confirm & save once. After save, verify the action and label readback. Lock and disconnect. The editor's OLED is a simulation, not a live display mirror.

Initial keymaps are blank. Use [Vial Web](https://vial.rocks/) separately for advanced native actions. Under User are OLED Prev and OLED Next (first and second buttons; labels may clip). Assign them to the outer thumb keys; assign TG(1) to the middle thumb for persistent layer toggle, or MO(1) for a momentary layer. Set all three corresponding thumb positions on higher layers to Transparent (hollow downward triangle) to inherit the base controls. Both navigation keys together toggle pause, individual taps move pages, and the legend follows the active layer. Test with harmless actions first. Close Vial before reconnecting MacroHelm.

## 3. Display and backups

The tested OLED-top layout displays six three-key rows and the thumb page; L/M/R marks alpha keys and T/M/B marks thumb keys. The left default is Flipped (180 degrees), right Normal (0 degrees). Change rotation speed or orientation on Display, unlock and save; for an orientation change unplug/reconnect to apply the saved value. No reflash required. Labels are up to 12 printable ASCII characters. Reassigning a key clears its old label unless you explicitly edit a replacement; Transparent inherits the underlying action and label.

Use Profiles to capture and download your exact profile, then optionally package it alongside the separately exported native Vial .vil. Review proposed changes before restore. A profile does not replace the complete native Vial backup. Do not restore untrusted macros; see [backup instructions](COMPLETE-BACKUP.md).

If unlock times out, reconnect and check lock status. Closing a tab alone is not guaranteed to relock. The optional Windows companion (OBS, soundboard and application launching) is experimental and not downloadable in this release.
