import bpy, time
t = time.time()


def p(m):
    print("[T2 %6.1fs] %s" % (time.time() - t, m), flush=True)


p("start")
bpy.ops.wm.open_mainfile(filepath=r"E:\koosh\Agents\scratch\cs2-decimation-proof\out\epic_body\work.blend")
p("opened")
names = [o.name for o in bpy.data.objects]
p("objects " + ",".join(names[:12]))
o = bpy.data.objects.get("HIGH")
p("HIGH=%s" % o)
o.data.calc_loop_triangles()
p("tris=%d" % len(o.data.loop_triangles))
p("ALLDONE")
