"""Optional. Render our vector logo as a multi-size ICO with PNG resources."""
from pathlib import Path
import struct
import cairosvg

root = Path(__file__).resolve().parent
svg = (root / 'Orbit.svg').read_bytes()
sizes = [16, 24, 32, 48, 64, 96, 128, 256]
header = struct.pack('<HHH', 0, 1, len(sizes))
data = b''
for size in sizes:
    png = cairosvg.svg2png(bytestring=svg, output_width=size, output_height=size)
    pos = 6 + 16 * len(sizes) + len(data)
    header += struct.pack('<BBBBHHII', size % 256, size % 256, 0, 0, 1, 32, len(png), pos)
    data += png
(root.parent / 'app' / 'favicon.ico').write_bytes(header + data)
