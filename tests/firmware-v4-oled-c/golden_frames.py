# Convert reviewed, native 128x32 golden raster images to SSD1306 page-major bytes.
# Do not regenerate golden PNGs from the C renderer: they are independent oracle images.
from pathlib import Path
from PIL import Image
D=Path(__file__).resolve().parent
out=["// Generated from approved C native mockups. Thumb markers T/M/B approved separately.", "#pragma once"]
for name in ("gold_c1","gold_c3","gold_ct"):
 im=Image.open(D/(name+".png")).convert("1");assert im.size==(128,32)
 vals=[sum(bool(im.getpixel((x,page*8+y)))<<y for y in range(8)) for page in range(4) for x in range(128)]
 assert len(vals)==512
 out.append("static const uint8_t "+name+"[512] = {")
 for i in range(0,512,16):out.append(" "+",".join(f"0x{v:02X}" for v in vals[i:i+16])+",")
 out.append("};")
(D/"expected_frames.h").write_text("\n".join(out)+"\n")