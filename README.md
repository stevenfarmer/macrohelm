# MacroHelm

**v0.1.0-preview.1** (standalone source preview; internal firmware v4 OLED-C)

**Your keys. Your commands.** Turn a spare DIY mechanical keyboard into a portable control deck.

[Project site and web configurator](https://stevenfarmer.github.io/macrohelm/) | [Setup and recovery](docs/GETTING-STARTED.md) | [Releases (source-only preview)](https://github.com/stevenfarmer/macrohelm/releases) | [API](docs/API.md)

MacroHelm builds on [QMK](https://qmk.fm/) and [Vial](https://get.vial.today/). Our first validated hardware is the wired **Corne Classic v2.0 with Splinky RP2040 and 128x32 SSD1306 OLED**. Either half works independently. Ordinary keyboard actions need no installed companion. Other compatible boards are potential community ports, not promised support.

> **Development preview, not production firmware.** Only the exact supported hardware and frozen v4 OLED-C files have passed the attended checks described below. Do not flash other boards. Experimental USB identities are not production allocations; two copies of the same side can collide. Flashing can reset configuration. Back up native Vial settings and MacroHelm profiles before any update.

## What you can do

- Configure 21 keys per half, four layers, common shortcuts and OLED labels from a desktop Chromium browser over USB (no account or installation).
- Use stock Vial for macros, combos, tap dance, key overrides and other advanced native configuration. Close other HID clients while editing.
- Cycle six physical rows and the thumb page with a readable OLED legend. Page Previous/Next or press both navigation keys to pause on the three shortcuts you need for an app. The legend follows layer changes.
- Change display timing, save individual OLED orientation, and apply orientation with a USB reconnect, not another flash.
- Export and preview a portable 84-slot profile. Combine it with a separately exported Vial `.vil` in a complete backup bundle. Advanced native restore remains a manual Vial step.
- Use the versioned USB API and local optional Python CLI for automation. Writes require the physical unlock and independent readback; there is no remote web-service API.

## Get started
1. Read [hardware compatibility](docs/HARDWARE.md) and [installation and recovery](docs/GETTING-STARTED.md), including how to check future released binaries and checksums. This source-only preview has no downloadable UF2 yet.
2. Open the [MacroHelm configurator](https://stevenfarmer.github.io/macrohelm/configurator/) once Pages is available. Choose the intended half, select a key and draft an action and label. Unlock physically when ready to save.
3. For native advanced features use [Vial Web](https://vial.rocks/) separately. See the [web configurator guide](docs/WEB-CONFIGURATOR.md).
4. Use Profiles to back up assignments, labels and display settings. For a full native backup also export `.vil` in Vial.

The interactive site demo shows the actual OLED-C geometry and simulated page, layer and pause behavior. It never sends keyboard input. [Read the development story](docs/STORY.md).

## Qualification and limitations
Both frozen v4 OLED-C binaries passed offline tests and attended tests on the supported physical pair. All 84 assignments, labels and display timing per half matched after restore and reconnect; OLED row display, navigation, pause, layers, distinct USB identities and Keychron coexistence were confirmed. The left OLED was flipped and restored upright via reconnect. The redesigned browser was subsequently tested on the right half with a native assignment, label save, contextual physical unlock and exact profile restore. This is not evidence for arbitrary shortcut emission, all advanced Vial settings, multiple same-side devices, power interruption durability or other hardware. [v4 qualification](docs/V4-OLED-C-QUALIFICATION.md).

OBS, soundboard and application launching are future optional Windows companion features. No companion download or live host action is available in this preview. [Companion status](docs/COMPANION-STATUS.md). Experimental runtime and authentication implementations are excluded from this preview.

[Build from pinned sources](docs/BUILD.md) | [Architecture](docs/ARCHITECTURE.md) | [Complete backup](docs/COMPLETE-BACKUP.md) | [Roadmap](docs/ROADMAP.md) | [Contributing](CONTRIBUTING.md) | [Security](SECURITY.md) | [Changelog](CHANGELOG.md) | [Attribution](NOTICE.md)

GPL-2.0-or-later; independent of QMK, Vial and foostan.
