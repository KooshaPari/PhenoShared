import sys
import zipfile

z = zipfile.ZipFile(sys.argv[1])
inf = z.infolist()
lines = [f"entries={len(inf)}"]
for i in sorted(inf, key=lambda x: -x.file_size):
    lines.append(f"{i.file_size/1e6:8.2f} MB  {i.filename.encode('ascii', 'replace').decode()}")
open(sys.argv[2], "w").write("\n".join(lines))
print("\n".join(lines))
