"""
Aftermath3D house kit generator for Blender 3.6+ (run headless from the repo root):

    blender -b -P blender/build_house_kit.py

Writes public/models/house-kit.glb with two nodes the web app looks for:
  Body        walls, foundation, windows, door, porch, steps, chimney (origin at ground centre, 10 x 8 x 3 m, door on the front)
  Roof_Intact gable roof with overhang and shingle texture (origin at the eave line; the app places it on top of the walls)
Textures are generated here as real images (siding, shingles, brick) with normal maps, so they survive glTF export.
NOTE: this script was not executed in the build environment. If Blender reports an error, send me the traceback.
"""
import bpy, bmesh, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "public", "models", "house-kit.glb"))
rng = np.random.default_rng(7)

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()

# ---------- textures (generated images + normal maps) ----------
def make_image(name, rgb):
    h, w, _ = rgb.shape
    img = bpy.data.images.new(name, w, h, alpha=False)
    px = np.concatenate([np.clip(rgb, 0, 1), np.ones((h, w, 1))], axis=2).astype(np.float32)
    img.pixels.foreach_set(px.ravel())
    img.pack()
    return img

def normal_map(height, k=3.0):
    gx = np.roll(height, -1, 1) - np.roll(height, 1, 1)
    gy = np.roll(height, -1, 0) - np.roll(height, 1, 0)
    n = np.dstack([-gx * k, -gy * k, np.ones_like(height)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5

def tex_set(name, height, base_rgb):
    noise = rng.normal(0, 0.03, height.shape)
    shade = (0.78 + 0.22 * height + noise)[..., None]
    return make_image(name + "_albedo", shade * np.array(base_rgb)), make_image(name + "_normal", normal_map(height))

S = 256
y = np.arange(S)[:, None] * np.ones((1, S))
x = np.ones((S, 1)) * np.arange(S)[None, :]
siding_h = np.where((y % 16) > 13, 0.0, 1.0 - (y % 16) / 40.0)
row, off = (y // 16).astype(int), ((y // 16).astype(int) % 2) * 16
tile = rng.random((S // 16, S // 32 + 2))
shingle_h = np.where(((x + off) % 32) < 1, 0.0, 0.55 + 0.45 * tile[row, (((x + off) // 32).astype(int))]) * np.where((y % 16) > 14, 0.2, 1.0)
brow = (y // 8).astype(int)
brick_h = np.where(((y % 8) < 1) | (((x + (brow % 2) * 8) % 16) < 1), 0.1, 0.9)

def pbr(name, albedo, normal, rough=0.85, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    b = nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    t = nodes.new("ShaderNodeTexImage"); t.image = albedo; links.new(t.outputs["Color"], b.inputs["Base Color"])
    nt = nodes.new("ShaderNodeTexImage"); nt.image = normal; nt.image.colorspace_settings.name = "Non-Color"
    nm = nodes.new("ShaderNodeNormalMap"); links.new(nt.outputs["Color"], nm.inputs["Color"]); links.new(nm.outputs["Normal"], b.inputs["Normal"])
    return m

def flat(name, rgba, rough=0.6, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgba; b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    return m

M_SIDING = pbr("Siding", *tex_set("siding", siding_h, (0.86, 0.81, 0.72)), rough=0.85)
M_ROOF = pbr("Shingles", *tex_set("shingle", shingle_h, (0.45, 0.30, 0.26)), rough=0.95)
M_BRICK = pbr("Brick", *tex_set("brick", brick_h, (0.55, 0.28, 0.22)), rough=0.9)
M_TRIM = flat("Trim", (0.93, 0.93, 0.9, 1), 0.5)
M_GLASS = flat("Glass", (0.18, 0.28, 0.36, 1), 0.05, 0.6)
M_DOOR = flat("Door", (0.30, 0.17, 0.11, 1), 0.55)
M_CONC = flat("Concrete", (0.45, 0.45, 0.44, 1), 0.95)

# ---------- helpers ----------
def box(name, size, loc, mat, bevel=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        md = o.modifiers.new("bev", "BEVEL"); md.width = bevel; md.segments = 2
        bpy.ops.object.modifier_apply(modifier="bev")
    o.data.materials.append(mat)
    return o

# ---------- body: 10 (x) by 8 (y) by 3 (z); front/door on +Y (becomes -Z in glTF, matching the app) ----------
parts = [
    box("Foundation", (10.2, 8.2, 0.4), (0, 0, 0.2), M_CONC, 0.01),
    box("Walls", (10, 8, 2.6), (0, 0, 1.7), M_SIDING, 0.03),
    box("Chimney", (0.9, 0.9, 3.6), (3.0, 0.5, 3.0), M_BRICK, 0.02),
    box("Porch", (3.2, 1.6, 0.25), (0, 4.7, 0.125), M_CONC, 0.02),
    box("Step", (1.6, 0.5, 0.12), (0, 5.7, 0.06), M_CONC, 0.01),
    box("Door", (1.1, 0.12, 2.2), (0, 4.03, 1.3), M_DOOR, 0.02),
    box("DoorFrame", (1.4, 0.1, 2.4), (0, 4.0, 1.4), M_TRIM, 0.02),
]
for i, (wx, wy, rot90) in enumerate([(-2.7, 4.0, False), (2.7, 4.0, False), (5.0, -1.8, True), (5.0, 1.8, True), (-5.0, -1.8, True), (-5.0, 1.8, True)]):
    sx, sy = ((0.1, 1.5), (1.3, 1.1)) if rot90 else ((1.5, 0.1), (1.1, 1.3))
    flip = 1 if wx > 0 else -1
    frame_loc = (wx, wy, 1.8) if not rot90 else (wx + 0.01 * flip, wy, 1.8)
    parts.append(box(f"WinFrame{i}", (sx[0], sx[1], 1.4), frame_loc, M_TRIM, 0.015))
    gl = (1.2 if not rot90 else 0.06, 0.06 if not rot90 else 1.2, 1.1)
    gloc = (wx, wy + (0.04 if not rot90 else 0), 1.8) if not rot90 else (wx + 0.05 * flip, wy, 1.8)
    parts.append(box(f"Glass{i}", gl, gloc, M_GLASS, 0))

bpy.ops.object.select_all(action="DESELECT")
for p in parts: p.select_set(True)
bpy.context.view_layer.objects.active = parts[1]
bpy.ops.object.join()
body = bpy.context.active_object; body.name = "Body"

# ---------- roof (gable ridge along Y, 0.5 m overhang), base at z = 0 ----------
bm = bmesh.new()
H, X, Y = 2.2, 5.5, 4.5
v = [bm.verts.new(c) for c in [(-X, -Y, 0), (-X, Y, 0), (0, Y, H), (0, -Y, H), (X, -Y, 0), (X, Y, 0)]]
bm.faces.new([v[0], v[1], v[2], v[3]])
bm.faces.new([v[3], v[2], v[5], v[4]])
for yy in (-4.0, 4.0):  # gable-end triangles (siding) close the wall above the eaves
    t = [bm.verts.new((-5.0, yy, 0.2)), bm.verts.new((5.0, yy, 0.2)), bm.verts.new((0, yy, H))]
    bm.faces.new(t).material_index = 1
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
uv = bm.loops.layers.uv.new()
for f in bm.faces:
    for l in f.loops:
        c = l.vert.co; l[uv].uv = (c.x * 0.35, (c.y + c.z * 1.6) * 0.35)
mesh = bpy.data.meshes.new("RoofMesh"); bm.to_mesh(mesh); bm.free()
roof = bpy.data.objects.new("Roof_Intact", mesh); bpy.context.collection.objects.link(roof)
roof.data.materials.append(M_ROOF); roof.data.materials.append(M_SIDING)
bpy.context.view_layer.objects.active = roof
sol = roof.modifiers.new("solid", "SOLIDIFY"); sol.thickness = 0.15; sol.offset = 1
bpy.ops.object.modifier_apply(modifier="solid")

# ---------- export ----------
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True); roof.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_apply=True, export_yup=True)
print("Wrote", OUT)
