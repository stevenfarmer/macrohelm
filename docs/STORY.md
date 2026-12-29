# From a spare Corne to MacroHelm

We wanted a Stream Deck-like experience out of existing hardware, instead of buying a new device. The Corne was simply the keyboard we had.

First, we identified the actual Corne Classic v2.0 with Splinky RP2040 controllers rather than relying on the misleading product string. Dedicated diagnostic firmware verified every one of the 21 unique keys on each half. Independent Vial identities solved the enumeration collision; native configuration, physical unlock and persistence were tested. Those diagnostics were deliberately inert, not a finished deck.

We compared Vialite, Ryu Decks, Macro Deck and alternative firmware, and kept the upstream system that worked. QMK scans keys and executes portable actions; Vial configures mappings. We built only the small missing pieces: user-readable labels stored on the keyboard, a versioned USB API, and a dependency-free web editor.

The OLED started as a rotating legend, with the six physical columns and thumb keys. A real test showed portrait mode was too narrow, so horizontal readability won. Manual Previous/Next, pause chord, layer-aware labels, transparent inheritance, a clear physical-unlock diagram and single verified save came directly from user feedback. Both halves passed actual navigation and layer tests, with simulated protocol and UI tests as regression protection.

AI-assisted engineering and independent model critique helped find edge cases, but real device behavior settled the decisions. This is a development preview, not a claim of general hardware support, finished USB identities or OBS/audio runtime. See the roadmap for remaining gates.
Pause is useful when three related app shortcuts occupy a single physical row in the OLED-top view: pin that page while working in the app, then glance at the OLED and press the corresponding left/middle/right key. Switch layers to see the other set of actions, page manually and resume rotation when done. The site includes an interactive simulation; it never sends host input.
