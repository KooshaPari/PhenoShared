import hashlib
import os

files = [
    "assets/raw/T80U_5398540.zip",
    "assets/source/T-80U_RC_1-16.stl",
    "assets/license/CC0-1.0-legalcode.txt",
    "assets/license/archive-org-metadata-thingiverse-5398540.json",
]
lines = []
for f in files:
    h = hashlib.sha256(open(f, "rb").read()).hexdigest()
    lines.append(f"{h}  {os.path.getsize(f)}  {f}")
txt = "\n".join(lines)
os.makedirs("assets/license", exist_ok=True)
open("assets/license/hashes.txt", "w").write(txt + "\n")
print(txt)
