"""Render original destination films with Blender 4.3+.

From the repo root: blender -b -t 6 -P tools/render-railway.py -- /tmp/dgn-railway
Each numbered frame sequence can be encoded at 24 fps with:
ffmpeg -framerate 24 -i /tmp/dgn-railway/cab-%04d.png -c:v libx264 -crf 20 -pix_fmt yuv420p -movflags +faststart assets/rail-cab.mp4
Repeat for trackside and rail-trackside.mp4.
"""
import math
import random
import sys
from collections import defaultdict
from pathlib import Path

import bpy
from bpy.app.handlers import persistent
from mathutils import Vector

OUT = Path(sys.argv[sys.argv.index("--") + 1])
OUT.mkdir(parents=True, exist_ok=True)
PREVIEW = "--preview" in sys.argv
rng = random.Random(460)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
scene.render.resolution_x = 768
scene.render.resolution_y = 432
scene.render.resolution_percentage = 100
scene.render.fps = 24
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.image_settings.compression = 12
scene.display.render_aa = "5"
shade = scene.display.shading
shade.light = "STUDIO"
shade.studiolight_rotate_z = .5
shade.color_type = "MATERIAL"
shade.show_shadows = True
shade.show_cavity = True
shade.cavity_type = "BOTH"
shade.cavity_ridge_factor = .85
shade.cavity_valley_factor = .9
shade.curvature_ridge_factor = .8
shade.curvature_valley_factor = .8
shade.show_specular_highlight = True
scene.world.color = (.23, .36, .44)
scene.view_settings.view_transform = "Standard"
scene.view_settings.exposure = .38

palette = {
    "sand": (.32, .24, .15), "grass": (.20, .29, .16), "moss": (.12, .23, .15),
    "rock": (.30, .30, .26), "far": (.20, .32, .35), "haze": (.28, .42, .47),
    "ballast": (.22, .21, .19), "wood": (.18, .115, .072), "steel": (.52, .57, .56),
    "trunk": (.19, .12, .071), "pine": (.07, .19, .13), "leaf": (.16, .30, .16),
    "olive": (.27, .35, .15), "wall": (.68, .47, .28), "stone": (.48, .43, .32),
    "roof": (.44, .19, .11), "black": (.035, .047, .043), "glass": (.07, .15, .16),
    "green": (.035, .19, .15), "gold": (.88, .57, .18), "cream": (.83, .74, .51),
}
materials = {}
for name, rgb in palette.items():
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*rgb, 1)
    materials[name] = material

meshes = defaultdict(lambda: ([], []))


def add(group, material, points, faces):
    verts, polys = meshes[group, material]
    offset = len(verts)
    verts.extend(points)
    polys.extend(tuple(i + offset for i in face) for face in faces)


def box(group, material, x, y, z, width, length, height, angle=0):
    c, s = math.cos(angle), math.sin(angle)
    points = [(x + dx*c - dy*s, y + dx*s + dy*c, z + dz)
              for dz in (-height/2, height/2)
              for dx, dy in ((-width/2, -length/2), (width/2, -length/2),
                             (width/2, length/2), (-width/2, length/2))]
    add(group, material, points, ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4),
                                  (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)))


def cone(group, material, x, y, z, rx, ry, height, sides=7, phase=0):
    perimeter = [(x + rx*math.cos(phase + i*math.tau/sides),
                  y + ry*math.sin(phase + i*math.tau/sides), z) for i in range(sides)]
    faces = [tuple(reversed(range(sides)))]
    faces.extend((i, (i+1) % sides, sides) for i in range(sides))
    add(group, material, perimeter + [(x, y, z+height)], faces)


def track_x(y):
    return 3.4*math.sin(y*.066) + 1.1*math.sin(y*.138)


def heading(y):
    return -math.atan(.2244*math.cos(y*.066) + .1518*math.cos(y*.138))


def track_strip(material, center, width, low, high):
    points = []
    for y in range(-65, 171):
        x = track_x(y) + center
        points.extend([(x-width/2, y, low), (x+width/2, y, low),
                       (x+width/2, y, high), (x-width/2, y, high)])
    faces = [(4*i+j, 4*i+(j+1)%4, 4*(i+1)+(j+1)%4, 4*(i+1)+j)
             for i in range(len(points)//4-1) for j in range(4)]
    add("world", material, points, faces)


box("world", "grass", 0, 42, -.30, 180, 260, .52)
track_strip("ballast", 0, 3.05, -.04, .095)
for y in range(-120, 330):
    pos = y*.52
    box("world", "wood", track_x(pos), pos, .135, 2.45, .23, .12, heading(pos))
for side in (-.81, .81):
    track_strip("steel", side, .105, .17, .265)

for i in range(135):
    y = rng.uniform(-35, 155)
    side = rng.choice((-1, 1))
    clearance = 8.5 if side > 0 and 12 < y < 68 else 4.0
    x = track_x(y) + side*rng.uniform(clearance, 29)
    h = rng.uniform(1.7, 6.1)
    box("world", "trunk", x, y, h*.22, h*.075, h*.075, h*.44)
    if i % 4:
        for tier in range(3):
            radius = h*(.27-tier*.054)
            mat = ("pine", "leaf", "moss")[(i+tier) % 3]
            cone("world", mat, x, y, h*(.14+tier*.19), radius, radius, h*.54, 7, i)
    else:
        for dx, dy, z in ((-.2, .26, .29), (.24, -.1, .34), (0, .1, .49)):
            cone("world", "olive" if dx < 0 else "leaf", x+h*dx, y+h*dy,
                 h*z, h*.30, h*.30, h*.49, 8, i)

for i in range(105):
    y = rng.uniform(-30, 150)
    x = track_x(y) + rng.choice((-1, 1))*rng.uniform(2.0, 19.0)
    radius = rng.uniform(.14, .62)
    cone("world", rng.choice(("sand", "rock", "moss", "olive")), x, y, -.015,
         radius, radius*.8, radius*rng.uniform(.25, .75), 6, i)

for i in range(18):
    x = (i-8.5)*12
    y = rng.uniform(106, 157)
    width, length, height = rng.uniform(12, 24), rng.uniform(17, 26), rng.uniform(6, 16)
    sides = 9
    points = []
    for scale, level in ((1, 0), (.65, .48), (.29, .79)):
        for edge in range(sides):
            angle = math.tau*(edge + level*.55)/sides
            roughness = rng.uniform(.81, 1.16)
            points.append((x+math.cos(angle)*width*scale*roughness,
                           y+math.sin(angle)*length*scale*roughness,
                           height*level*rng.uniform(.82, 1.17)))
    points.append((x+width*.10, y-length*.10, height))
    faces = []
    for ring in range(2):
        for edge in range(sides):
            start = ring*sides+edge
            following = ring*sides+(edge+1)%sides
            faces.extend(((start, following, following+sides),
                          (start, following+sides, start+sides)))
    faces.extend((2*sides+edge, 2*sides+(edge+1)%sides, 3*sides) for edge in range(sides))
    add("world", "far" if i%2 else "haze", points, faces)

for x, y, size in ((-8, 29, 1), (-10, 34, .7), (8, 55, .8), (-9, 69, 1.05)):
    box("world", "wall", x, y, size*1.35, size*3.1, size*3.75, size*2.7)
    roof = [(x+a*size, y+b*size, z*size)
            for a,b,z in ((-1.7,-2.05,2.7),(1.7,-2.05,2.7),(0,-2.05,3.8),
                          (-1.7,2.05,2.7),(1.7,2.05,2.7),(0,2.05,3.8))]
    add("world", "roof", roof, ((0,1,2),(5,4,3),(0,2,5,3),(2,1,4,5),(0,3,4,1)))
    for sign in (-1, 1):
        for offset in (-.84, .84):
            box("world", "glass", x+offset*size, y+sign*size*1.88,
                size*1.84, size*.50, .045, size*.66)
            box("world", "glass", x+sign*size*1.56, y+offset*size,
                size*1.84, .045, size*.50, size*.66)

for y in (17, 26, 42, 52, 68):
    x = track_x(y)-2.36
    box("world", "black", x, y, .94, .095, .095, 1.88)
    box("world", "cream", x, y, 1.73, .37, .13, .26)
    box("world", "gold", x, y, 1.74, .26, .14, .065)

for name, length in (("engine", 6.0), ("coach1", 6.8), ("coach2", 6.8)):
    box(name, "black", 0, 0, .63, 2.06, length-.16, .30)
    for y in (-length*.34, length*.34):
        box(name, "black", 0, y, .44, 1.83, .58, .38)
    box(name, "green", 0, 0, 1.50, 2.08, length, 1.60)
    box(name, "gold", 0, 0, 1.21, 2.102, length+.025, .09)
    box(name, "black", 0, 0, 2.34, 2.15, length+.12, .14)
    box(name, "green", 0, 0, 2.45, 1.81, length-.18, .13)
    for side in (-1, 1):
        for y in ((-2.27, 1.85, 2.47) if name == "engine" else (-2.4,-1.2,0,1.2,2.4)):
            box(name, "cream", side*1.044, y, 1.78, .025, .75, .58)
            box(name, "glass", side*1.060, y, 1.78, .016, .66, .49)
    if name == "engine":
        for side in (-1, 1):
            box(name, "glass", side*.48, 3.012, 1.80, .80, .04, .55)
            box(name, "cream", side*.65, 3.043, 1.05, .25, .08, .20)
        box(name, "gold", 0, 3.045, 1.43, .45, .05, .13)
        box(name, "black", 0, 3.075, .70, 1.22, .15, .16)

# Foreground of the cab camera. Its open window looks directly down the track.
box("cab", "black", 0, .75, -.36, 1.60, .14, .28)
box("cab", "green", 0, .62, -.29, 1.58, .41, .11)
box("cab", "gold", 0, .42, -.24, 1.50, .025, .027)
box("cab", "black", 0, .82, .27, 1.62, .15, .15)
for side in (-1, 1):
    box("cab", "black", side*.59, .83, 0, .17, .15, .62)
    box("cab", "green", side*.51, .75, -.003, .035, .065, .57)

groups = {}
for name in {name for name, _ in meshes}:
    groups[name] = bpy.data.objects.new(name, None)
    scene.collection.objects.link(groups[name])
for (name, material), (verts, faces) in meshes.items():
    mesh = bpy.data.meshes.new(f"{name}-{material}")
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(mesh.name, mesh)
    obj.data.materials.append(materials[material])
    scene.collection.objects.link(obj)
    obj.parent = groups[name]

camera_data = bpy.data.cameras.new("Railway camera")
camera_data.clip_start = .06
camera_data.lens = 33
camera = bpy.data.objects.new("Railway camera", camera_data)
scene.collection.objects.link(camera)
scene.camera = camera


def point_camera(position, target):
    camera.location = position
    camera.rotation_euler = (Vector(target)-camera.location).to_track_quat("-Z", "Y").to_euler()


def set_frame(shot, elapsed):
    engine_y = (9 if shot == "cab" else 23) + elapsed*3.4
    for name, offset in (("engine",0), ("coach1",6.56), ("coach2",13.50)):
        y = engine_y-offset
        obj = groups[name]
        obj.location = (track_x(y), y, 0)
        obj.rotation_euler.z = heading(y)
    for obj in groups["engine"].children:
        obj.hide_render = shot == "cab"
    for obj in groups["cab"].children:
        obj.hide_render = shot != "cab"
    if shot == "cab":
        y = engine_y+3.16
        point_camera((track_x(y), y, 1.93+.015*math.sin(elapsed*15)),
                     (track_x(y+10), y+10, 1.33))
        groups["cab"].location = camera.location
        groups["cab"].rotation_euler.z = heading(y)
        return
    y = engine_y+8.8-elapsed*.69
    point_camera((track_x(y)+6.2, y, 3.7+elapsed*.15),
                 (track_x(engine_y-1.6), engine_y-1.6, 1.37))


@persistent
def move_train(current):
    set_frame(active_shot, (current.frame_current-1)/current.render.fps)


bpy.app.handlers.frame_change_pre.append(move_train)
for active_shot in ("cab", "trackside"):
    scene.frame_start = 1
    scene.frame_end = 144
    scene.frame_set(39 if PREVIEW else 1)
    scene.render.filepath = str(OUT / (f"{active_shot}-preview.png" if PREVIEW else f"{active_shot}-"))
    if PREVIEW:
        bpy.ops.render.render(write_still=True)
    else:
        bpy.ops.render.render(animation=True)
