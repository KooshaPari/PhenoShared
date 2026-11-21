import bpy, addon_utils, sys
try:
    addon_utils.enable("cycles", default_set=True, persistent=True)
    print("CYCLES_ENABLE_CALLED")
except Exception as e:
    print("CYCLES_ENABLE_ERR", e)
print("CYCLES_ENABLED", addon_utils.check("cycles"))
print("ENGINES_NOW", [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items])
try:
    bpy.context.scene.render.engine = 'CYCLES'
    print("SET_CYCLES_OK", bpy.context.scene.render.engine)
except Exception as e:
    print("SET_CYCLES_ERR", e)
mods = [i.identifier for i in bpy.types.Modifier.bl_rna.properties['type'].enum_items]
print("HAS_TRIANGULATE", 'TRIANGULATE' in mods)
print("HAS_MULTIRES", 'MULTIRES' in mods)
print("HAS_MESH_SEQUENCE_UV", hasattr(bpy.ops.uv, 'smart_project'))
sys.stdout.flush()
