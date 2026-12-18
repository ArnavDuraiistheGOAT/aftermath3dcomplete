"""
Modern two-story house at dusk (modeled on the reference render): cantilevered upper floor, floor-to-ceiling glazing with warm lit
interiors, stucco walls, pool with underwater lights, uplit shrubs, grass.

Run from the repo root (Blender 3.6+ / 4.x):
    blender -b -P blender/build_modern_house.py                 -> public/models/house-modern.glb
    blender -b -P blender/build_modern_house.py -- --render     -> also renders public/img/modern-house.png (Cycles, slow on CPU)

NOTE: not executed in the build environment. If Blender reports an error, send me the traceback and the render so I can tune it.
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
GLB = os.path.join(ROOT, "public", "models", "house-modern.glb")
PNG = os.path.join(ROOT, "public", "img", "modern-house.png")
RENDER = "--render" in sys.argv
random.seed(4)

bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete()
scene = bpy.context.scene

def setin(node, names, value):
    for n in names:
        if n in node.inputs:
            node.inputs[n].default_value = value; return

def material(name, color, rough=0.6, metal=0.0, glass=False, bump=0.0, ior=1.45):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt, b = m.node_tree, m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = color; b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if glass:
        setin(b, ["Transmission Weight", "Transmission"], 1.0); b.inputs["IOR"].default_value = ior
        b.inputs["Roughness"].default_value = 0.03
    if bump:
        n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 60
        bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump
        nt.links.new(n.outputs["Fac"], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m

def emissive(name, color, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    e = nt.nodes.new("ShaderNodeEmission"); e.inputs["Color"].default_value = color; e.inputs["Strength"].default_value = strength
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(e.outputs[0], o.inputs[0])
    return m

STUCCO = material("Stucco", (0.62, 0.68, 0.74, 1), 0.9, bump=0.15)
FRAME = material("AluFrame", (0.78, 0.82, 0.86, 1), 0.35, 0.8)
GLASS = material("Glass", (0.85, 0.92, 1, 1), glass=True)
GRASS = material("Grass", (0.04, 0.12, 0.04, 1), 1.0, bump=0.6)
DECK = material("Deck", (0.45, 0.45, 0.44, 1), 0.9, bump=0.2)
TILE = material("PoolTile", (0.35, 0.55, 0.62, 1), 0.3)
WATER = material("Water", (0.5, 0.8, 0.95, 1), glass=True, ior=1.33)
BUSH = material("Shrub", (0.03, 0.10, 0.04, 1), 1.0, bump=0.8)
WOOD = material("Wood", (0.35, 0.2, 0.1, 1), 0.6)
WARM = emissive("WarmRoom", (1.0, 0.62, 0.28, 1), 6.0)
POOLLIGHT = emissive("PoolLight", (0.5, 0.9, 1.0, 1), 25.0)

def box(name, size, loc, mat, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        md = o.modifiers.new("b", "BEVEL"); md.width = bevel; md.segments = 2; bpy.ops.object.modifier_apply(modifier="b")
    o.data.materials.append(mat); return o

def glazing(prefix, x0, x1, y, z0, z1, n, facing_y=True):
    """Row of n glass panels with aluminum mullions and a warm lit room behind."""
    w = (x1 - x0) / n
    for i in range(n):
        cx = x0 + w * (i + 0.5)
        box(f"{prefix}Glass{i}", (w - 0.08, 0.04, z1 - z0), (cx, y, (z0 + z1) / 2), GLASS)
        box(f"{prefix}Room{i}", (w - 0.1, 0.02, z1 - z0 - 0.1), (cx, y - 0.9, (z0 + z1) / 2), WARM)
    for i in range(n + 1):
        box(f"{prefix}Mullion{i}", (0.08, 0.1, z1 - z0 + 0.1), (x0 + w * i, y, (z0 + z1) / 2), FRAME)
    box(f"{prefix}Head", (x1 - x0 + 0.1, 0.1, 0.08), (x0 + (x1 - x0) / 2, y, z1), FRAME)
    box(f"{prefix}Sill", (x1 - x0 + 0.1, 0.1, 0.08), (x0 + (x1 - x0) / 2, y, z0), FRAME)

# ---------- house (front/garden side faces -Y) ----------
box("Ground", (80, 80, 0.2), (0, 0, -0.1), GRASS)
box("GroundFloor", (12, 8, 3.0), (0, 0, 1.5), STUCCO, 0.02)
box("UpperFloor", (11, 8.4, 3.0), (-2.5, -0.2, 4.5), STUCCO, 0.02)
box("RoofSlab", (11.4, 8.8, 0.25), (-2.5, -0.2, 6.15), STUCCO, 0.02)
box("RightWing", (4.5, 8, 5.0), (7.2, 0, 2.5), STUCCO, 0.02)
glazing("LowerA", -5.6, -0.6, -4.02, 0.2, 2.9, 3)
glazing("LowerB", 2.4, 6.0, -4.02, 0.2, 2.9, 2)
glazing("Upper", -6.6, 0.6, -4.45, 3.2, 5.9, 5)
box("Terrace", (8, 5, 0.15), (-3.5, -6.5, 0.08), DECK, 0.01)

# ---------- pool ----------
box("PoolDeck", (9, 4.5, 0.12), (2.5, -7.5, 0.06), DECK, 0.01)
box("PoolBasin", (7, 3, 0.1), (2.5, -7.5, 0.1), TILE)
box("Water", (6.8, 2.8, 0.05), (2.5, -7.5, 0.16), WATER)
for i, px in enumerate((0.5, 2.5, 4.5)):
    box(f"PoolLight{i}", (0.25, 0.25, 0.02), (px, -7.5, 0.13), POOLLIGHT)

# ---------- shrubs, tree trunk, furniture ----------
for i in range(5):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=0.8, location=(-0.6 + i * 1.2, -4.9, 0.8))
    s = bpy.context.active_object; s.scale = (0.8, 0.8, 1.1); s.name = f"Shrub{i}"; s.data.materials.append(BUSH)
    bpy.ops.object.shade_smooth()
    L = bpy.data.lights.new(f"Uplight{i}", "SPOT"); L.energy = 400; L.spot_size = math.radians(50); L.color = (1, 0.8, 0.5)
    lo = bpy.data.objects.new(f"Uplight{i}", L); bpy.context.collection.objects.link(lo); lo.location = (-0.6 + i * 1.2, -5.3, 0.1); lo.rotation_euler = (math.radians(-80), 0, 0)
box("Lounger", (0.7, 2.0, 0.35), (9.0, -6.5, 0.3), WOOD, 0.03)

# ---------- interior lights ----------
for i, lx in enumerate((-4, -1.5, 4.0, -5, -2, 0)):
    L = bpy.data.lights.new(f"Room{i}", "POINT"); L.energy = 900; L.color = (1.0, 0.65, 0.35); L.shadow_soft_size = 0.3
    o = bpy.data.objects.new(f"Room{i}", L); bpy.context.collection.objects.link(o); o.location = (lx, -1.5, 2.4 if i < 3 else 5.3)

# ---------- dusk world ----------
world = bpy.data.worlds.new("Dusk"); scene.world = world; world.use_nodes = True
nt = world.node_tree; bg = nt.nodes["Background"]
sky = nt.nodes.new("ShaderNodeTexSky"); sky.sky_type = "NISHITA"; sky.sun_elevation = math.radians(-2.0); sky.sun_rotation = math.radians(200)
nt.links.new(sky.outputs[0], bg.inputs["Color"]); bg.inputs["Strength"].default_value = 1.2

# ---------- camera ----------
cam = bpy.data.cameras.new("Cam"); cam.lens = 26
co = bpy.data.objects.new("Cam", cam); bpy.context.collection.objects.link(co); scene.camera = co
co.location = (-3.0, -19.0, 2.2)
co.rotation_euler = (Vector((2.0, 0, 3.6)) - co.location).to_track_quat("-Z", "Y").to_euler()

# ---------- render settings ----------
scene.render.engine = "CYCLES"; scene.cycles.samples = 160; scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1600, 900
try: scene.cycles.device = "GPU"
except Exception: pass
for vt in ("AgX", "Filmic"):
    try: scene.view_settings.view_transform = vt; break
    except Exception: pass
scene.view_settings.look = "None"

# ---------- outputs ----------
os.makedirs(os.path.dirname(GLB), exist_ok=True)
keep = [o for o in bpy.data.objects if o.type == "MESH" and o.name != "Ground"]
bpy.ops.object.select_all(action="DESELECT")
for o in keep: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=GLB, export_format="GLB", use_selection=True, export_apply=True, export_yup=True)
print("Wrote", GLB)
if RENDER:
    os.makedirs(os.path.dirname(PNG), exist_ok=True)
    scene.render.filepath = PNG; scene.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True); print("Wrote", PNG)
