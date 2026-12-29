# Label API

Browser exports DeckAPI/HidTransport in site/configurator/core.mjs. Python CLI (optional local HID library required) exposes:
```sh
python tools/deck_api.py --serial vial:f64c2b3c-L caps
python tools/deck_api.py --serial vial:f64c2b3c-L layout 0
python tools/deck_api.py --serial vial:f64c2b3c-L get 0 0 0
```
Set-label and interval require explicit --apply, physical unlock, all keys released and matching current keycode for label writes. Close other HID clients. Responses must be read back. Coordinates refer to matrix row/column, not mirrored visual column.

32 byte command: D7 43 44 4B 01, op byte, args, nonce in bytes 24–27; response echoes prefix and nonce, status 6, side 7. Ops 1 capabilities, 2 read label, 3 set label, 4 interval. Four layers, 21 slots, 12 printable ASCII characters, 800–10000 ms. Firmware independently verifies lock, release and stored data. Device matching is not cryptographic authentication. See code/tests for packet layout. This API does not execute host actions. V3 adds a capability-gated basic native assignment operation, not the complete advanced Vial editor. See [configuration candidate](CONFIG-CANDIDATE.md), [v3 contract](V3-QUALIFICATION-AND-UPGRADE.md) and [portable bundle](COMPLETE-BACKUP.md) for precise limits.
