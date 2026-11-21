import bpy, os

out = r"E:\koosh\Agents\scratch\cs2-decimation-proof\out\test"
os.makedirs(out, exist_ok=True)
sc = bpy.context.scene
sc.render.engine = "BLENDER_WORKBENCH"
sc.render.film_transparent = True
sc.render.resolution_x = 640
sc.render.resolution_y = 360
sc.render.resolution_percentage = 100
for name in ["HIGH", "LOD_10000", "LOD_2000", "LOD_500"]:
    for o in sc.objects:
        if o.type == "MESH":
            o.hide_render = (o.name != name)
    sc.render.filepath = os.path.join(out, name + "_wb.png")
    bpy.ops.render.render(write_still=True)
    print("RENDERED", name)
