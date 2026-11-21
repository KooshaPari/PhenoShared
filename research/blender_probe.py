import bpy, sys
print("BLENDER_VERSION", bpy.app.version_string)
mods = [i.identifier for i in bpy.types.Modifier.bl_rna.properties['type'].enum_items]
print("HAS_DECIMATE_MODIFIER", 'DECIMATE' in mods)
print("BAKE_OP", hasattr(bpy.ops.object, 'bake'))
print("BAKE_TYPES", [i.identifier for i in bpy.ops.object.bake.get_rna_type().properties['type'].enum_items])
print("HAS_SMART_UV", hasattr(bpy.ops.uv, 'smart_project'))
print("HAS_CYCLES", 'cycles' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items])
print("ENGINES", [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items])
print("HAS_GLTF_EXPORT", hasattr(bpy.ops.export_scene, 'gltf'))
print("HEADLESS_OK")
sys.stdout.flush()
