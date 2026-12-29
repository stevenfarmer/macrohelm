# Web configurator

The [project configurator](https://stevenfarmer.github.io/macrohelm/configurator/) is a static, no-account web app (desktop Chromium WebHID; HTTPS or localhost). No internet service is used to read or write the keyboard. Select a physical Corne half and authorize its browser device picker. Close any other HID editor (including Vial) first.

## Keys

Select any of 21 physically mirrored OLED-top keys on layers 0-3. The inspector shows current action and label, native action choices, shortcut modifiers and one Confirm & save button. Draft without unlocking; the physical keyboard only changes when you save. Unlock keyboard is available near connection status or beside the save button. One inline diagram and countdown identify the required keys. Hold them until unlocked, then Confirm & save. Each change is read back. If a combined key mapping and label write is interrupted, the editor reports partial progress; review before retrying. The OLED preview and its buttons simulate navigation, pause and layer behavior, never send input or write device state.

## Display

Set automatic page timing or the stored per-half 180-degree orientation. Save requires physical unlock. The saved orientation becomes active after a physical USB reconnect; no firmware flash. Left defaults Flipped, right Normal. Older firmware without the orientation capability remains supported for timing/labels, with flip unavailable.

## Profiles

Capture and download all 84 physical assignments, custom labels and timing (and v4 stored orientation). Preview all changes before restore; older profile files preserve the current orientation, while orientation-bearing profiles require a capable device. A complete keyboard backup combines this profile and a separately exported native Vial `.vil`; restore advanced native features manually in stock Vial. Opening a bundle stages a review, not writes. The web page does not create or extract host integration resources. A complete bundle containing such resources can still be inspected and used for its keyboard-only sections. No authority or credentials transfer.

## Advanced and integrations

Common native actions are supported by guarded save operations; unsupported native mappings, macros, combos, and advanced settings are configured through [Vial](https://vial.rocks/). The website has no integrations controls because live OBS, soundboard and app launching require a future optional Windows companion. No companion installer or registered local link is available in this development preview. A portable-action planning mock is retained for development tests; actual host runtime source is not part of this preview. [API](API.md) describes local programmatic access; [backup](COMPLETE-BACKUP.md) explains boundaries. The shared UI reuses one design and does not expose a remote service.

## Qualification

Synthetic Chromium tests passed in browser and desktop-preview presentation modes, including contextual unlock, map and label save, display, profile review/restore, backup inspection, desktop/mobile layout and legacy capability gates. On physical v4 hardware the owner confirmed OLED, native map/label and profile restore, and attended testing of the redesigned right-half editor confirmed contextual unlock and exact restored profile. This does not qualify arbitrary shortcut emission, full advanced Vial import or any live host action.
