# Optional Windows companion — development status

**Not included in this first standalone preview. No live host actions.** MacroHelm's firmware, Vial Web configuration, and onboard OLED labels work independently of any desktop companion. You do not need Python, a background app, a login, or a separate automation platform for ordinary keyboard actions.

The browser's Integrations workspace is an **offline planning/simulation preview**: it describes intended actions and portable aliases, displays example bindings and can export intent metadata. It does not connect to OBS, play sounds, launch programs, enroll a keyboard, or grant permission to execute an imported profile. The experimental runtime, authentication candidates, and native adapter binaries are deliberately not distributed here.

## Planned desktop companion

| Capability | Current status |
|---|---|
| OBS scene switch and explicit mute/unmute | Typed native Windows adapter logic tested with simulated responses; no live connection qualified. |
| Soundboard | Native Windows audio route feasibility compiled; simulated WAV/endpoint validation; no playback qualified. Choose an exact Windows output endpoint, such as a SteelSeries Sonar virtual channel, without changing defaults. |
| App launch | Native allowlist and file-identity feasibility tested using fakes and an inert synthetic file; no real application launch qualified. |
| Shared offline configurator | Native Windows shell feasibility and simulated UI tested separately; full device bridge not qualified. |
| Secure device-to-PC events | Offline authenticated protocol and target-link research; no shipping authenticated action transport or pairing. |

The target is a small optional native Win32/WebView2 app using the same configurator modules as the website. No mandatory Python runtime, third-party macro application, inbound server, global keyboard hook, or system-wide driver. Local machine bindings and credentials remain separate from portable profiles. The first Windows packaging target is a free portable ZIP on GitHub Releases, alongside the open-source project; no companion ZIP or signed release is available yet. Optional installer/MSIX and Microsoft Store distribution may be considered later after packaging, signing, policy and cost requirements are verified. No Store submission, paid dependency, or automatic install is planned for this preview.

## Security gates before live operation

1. Review a standard authenticated transport or independently reviewed alternative, prove exact paired hardware identity and credible entropy/provisioning. RP2040 external flash is not a hardware-backed secret vault. No default keys, no downgrade to unauthenticated actions, no claims of protection against a physically extracted key or compromised host.
2. Verify durable, locally protected pairing/revocation state and power-loss behavior. Capture no secrets in Git, logs, backups, firmware images, browser state, or portable profiles. Use owner-scoped credential protection; a valid old storage snapshot is not automatically detectable.
3. Native local owner approval of each exact action, associated device and machine configuration; imports and edits revoke prior approval. Fresh authenticated session and neutral keys before enabling optional PC actions. No firmware arming gesture for ordinary keyboard use.
4. Bounded nonblocking device transport, stale/replay rejection, safe shutdown and cancellation. Independent measurements must prove normal keyboard input remains responsive while optional host I/O fails or stalls. Never retry an ambiguous external effect; stop future actions after disconnect or revocation.
5. Verify OBS peer identity, authentication and readback; exact locally selected sound output and own-stream cancellation; exact executable file identity and no arguments/shell/elevation. No microphone injection or system-default audio changes. Test only benign effects with separate attended owner approval.
6. Complete independent security review, dependency/license checks and actual supported-hardware regression before distribution. No public/live readiness is claimed by a compile or a simulated test.

If an optional action fails or the companion is absent, ordinary keyboard functionality must continue. Community contributions are welcome, but this preview only claims the explicitly validated hardware and standalone feature set.
