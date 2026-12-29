# Supported hardware

| Item | Validated development target |
|---|---|
| PCB | Corne Classic v2.0 |
| Controller | Splinky RP2040, Pro Micro-compatible footprint |
| Layout | 3×6 plus 3 thumbs, each half independently |
| OLED | SSD1306 I²C 128×32, horizontal; left default 180 degrees, right 0 degrees |
| Layers | Four |
| USB | One USB data cable per half, no inter-half cable |
| Build | Vial-QMK with RP2040 CE converter |

One physical pair was tested. Do not flash Corne v4, AVR Pro Micro, wireless controllers, 3×5 or 4-row boards. Chip family alone does not establish pinout, flash or bootloader compatibility. Check PCB, diode direction, matrix, OLED wiring and physical geometry. Other boards can be proposed through community ports, not claimed compatible.

Experimental images use FEED:C032 and fixed per-side development serials. Multiple copies of the same side will collide. A production identifier strategy is a blocker for production firmware, not evidence of a qualified public USB allocation. Disconnect power before changing split cables; don't connect the TRRS cable when operating halves independently.
