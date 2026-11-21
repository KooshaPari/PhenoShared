import bpy, sys, json

def ids(prop):
    try:
        return [i.identifier for i in prop.enum_items]
    except Exception:
        return "n/a"

out = {}
out["version"] = bpy.app.version_string
out["engines"] = ids(bpy.types.RenderSettings.bl_rna.properties["engine"])
out["has_cycles"] = hasattr(bpy.context.scene, "cycles")
bk = bpy.context.scene.render.bake
out["bake_props"] = sorted(p.identifier for p in bk.bl_rna.properties if p.identifier != "rna_type")
out["bake_types"] = ids(bpy.ops.object.bake.get_rna_type().properties["type"])
out["smart_project"] = sorted(bpy.ops.uv.smart_project.get_rna_type().properties.keys())
out["gltf"] = sorted(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
out["fbx"] = sorted(bpy.ops.export_scene.fbx.get_rna_type().properties.keys())
if out["has_cycles"]:
    cy = bpy.context.scene.cycles
    out["cycles_device"] = ids(cy.bl_rna.properties["device"])
    out["cycles_denoiser"] = ids(cy.bl_rna.properties["denoiser"])
    out["cycles_props"] = sorted(p.identifier for p in cy.bl_rna.properties if p.identifier != "rna_type")
out["addons"] = sorted(bpy.context.preferences.addons.keys())
out["mix_props"] = None
# Principled BSDF input names
mat = bpy.data.materials.new("probe")
mat.use_nodes = True
nt = mat.node_tree
bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
out["principled_inputs"] = [i.name for i in bsdf.inputs] if bsdf else None
# data transfer modifier props
out["data_transfer"] = sorted(p.identifier for p in bpy.types.DataTransferModifier.bl_rna.properties if p.identifier != "rna_type")
# bake op params
out["bake_op"] = sorted(bpy.ops.object.bake.get_rna_type().properties.keys())
print("PROBE_JSON_BEGIN")
print(json.dumps(out, indent=1))
print("PROBE_JSON_END")
