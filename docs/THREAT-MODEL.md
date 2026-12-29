# Threat model and release acceptance

MacroHelm is a programmable USB keyboard, not a trust anchor. A physically connected malicious USB device can spoof identifiers or send keystrokes. Labels are not authorization, and nonce/CRC checks are not cryptographic authentication. We aim to reduce accidental and malicious misuse of the configuration and optional host action surfaces without weakening ordinary keyboard usability.

## Trust boundaries

| Boundary | Rule |
|---|---|
| Browser to device | HTTPS/localhost, explicit WebHID picker, exact supported interface/identity and side, one in-flight request, no external script/telemetry |
| Device configuration | Physical unlock, all keys released, version/capability check, bounded fields, expected prior value, write then independent readback; reject unsupported/unknown requests |
| Portable firmware | Standard keyboard behavior; safe initialization, no special arming ritual; no unintended keys on reconnect, suspend or invalid config |
| Host event channel (planned) | Separate device interface; explicit connection, fresh session, ordered sequence, all-up baseline, reject duplicates/gaps/replays and fail closed on disconnect; IDs are not proof of authenticity |
| Local action runtime (planned) | Only explicitly approved typed actions scoped to chosen machine profile; allowlisted executable and sound paths, no generic shell/script/eval/keyboard hooks; OBS credentials local only |
| Human and AI interface (planned) | Same schema and policy for both. Read-only inspection vs proposal vs approved apply; dry-run/diff, exact device and action scope, verify outcomes. No remote listener by default. Never assume an AI client is trusted merely because it is local. |

## Abuse cases and required tests
- Wrong keyboard or side, device reconnect, firmware capability downgrade, unexpected response, nonce mismatch, timeout, duplicated or malformed packets: reject without retrying a write or replaying actions.
- Locked, unlocking, held keys or stale expected keycode: no mutation. Verify readback; interrupted profile application must report partial completion, not pretend atomicity. Provide recovery/export guidance and preserve stock Vial handling for advanced mappings.
- Profile import: strict version/layout/sides, bounded labels and paths, known typed actions only, no embedded secrets, scripts, executable strings or network endpoints. Do not trigger host actions during configuration.
- Action replay, stale queue, hold or reconnect: require fresh live physical button transitions; clear pending state. No auto-trigger on reconnect or replay. OBS scene/mute explicit target state, verify final readback; never silently retry a non-idempotent action.
- Credentials outside repo, local config and secure OS credential store where practical; redact logs with no key capture. No sending private profiles or action history remotely.
- Firmware upgrades: verify exact controller and binary checksum; firmware revisions can reset keymaps. Validate backup and restore explicitly; no bypass of upstream integrity checks. USB VID/PID and serial strategy remains a release gate.

## Current versus planned

This standalone development preview contains guarded configuration, labels, native assignments, portable backups and actual attended Corne tests. Stock Vial advanced features retain upstream behavior. Advanced .vil import, power-interruption durability, arbitrary keyboard shortcuts and production USB identity are not fully qualified. No live OBS/audio/app launcher or local action runtime is included. Backup files preserve the bytes of a user-supplied .vil, not a verified native advanced snapshot; restore in stock Vial manually. Optional host intent metadata and WAV payloads never authorize execution. No production USB allocation is claimed. CI, CodeQL and Pages workflows are defined but actual public runs must be verified after publication.
