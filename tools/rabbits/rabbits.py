"""blender -b -P tools/rabbits/rabbits.py. Local Y up, nose towards +Z."""
import bpy, bmesh, json, base64, struct
from mathutils import Matrix, Euler, Vector
from pathlib import Path

folder = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
parts = {}
coat, cream, blush, eye = 0xfff3dd, 0xfffdfa, 0xff9da5, 0x342438

def start(name):
    global bm, key, color
    key = name
    bm = bmesh.new()
    color = bm.verts.layers.int.new('color')

def oval(tint, center, scale, rotation=(0,0,0), fine=False):
    transform = Matrix.LocRotScale(Vector(center), Euler(rotation), Vector(scale))
    verts = bmesh.ops.create_uvsphere(bm, u_segments=10 if fine else 7,
        v_segments=6 if fine else 4, radius=1, matrix=transform)['verts']
    for v in verts:
        v[color] = tint

def finish():
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    bm.verts.index_update()
    raw = bytearray()
    for v in bm.verts:
        raw += struct.pack('<hhhBBB', *[round(f*2000) for f in v.co],
                           *[(v[color] >> s)&255 for s in (16,8,0)])
    triangles = []
    for face in bm.faces:
        indices = [v.index for v in face.verts]
        start = indices.index(min(indices))
        triangles.append(indices[start:]+indices[:start])
    for triangle in sorted(triangles):
        raw += struct.pack('<3H', *triangle)
    parts[key] = [len(bm.verts),base64.b64encode(raw).decode()]
    bm.free()

start('body')
oval(coat,(0,.34,-.065),(.276,.287,.411),(.23,0,0),True)
oval(cream,(0,.295,.09),(.23,.214,.259))
oval(cream,(0,.426,-.475),(.144,.143,.127),fine=True)
for s in (-1,1):
    oval(coat,(s*.187,.267,-.195),(.148,.228,.22))
finish()

start('head')
oval(coat,(0,.082,.085),(.283,.266,.263),fine=True)
for s in (-1,1):
    oval(cream,(s*.072,.006,.284),(.114,.083,.091))
    oval(eye,(s*.174,.128,.278),(.049,.063,.041),(0,.58*s,0))
    oval(cream,(s*.173,.152,.315),(.017,.019,.014))
    oval(blush,(s*.209,.05,.231),(.054,.026,.023),(0,.79*s,0))
oval(0xdc717e,(0,.059,.365),(.044,.032,.027))
finish()

start('ear')
oval(coat,(0,.182,0),(.084,.266,.068),fine=True)
oval(blush,(0,.2,.042),(.052,.197,.036))
finish()

for rear in (False,True):
    start('hind' if rear else 'fore')
    for s in (-1,1):
        x = s*(.20 if rear else .119)
        oval(coat,(x,-.087,0),(.069,.135,.072))
        oval(cream,(x,-.186,.061),(.087,.07,.186 if rear else .126))
    finish()

(folder.parent.parent/'game'/'rabbits.js').write_text(
    (folder/'template.js').read_text().replace('RABBIT_DATA',json.dumps(parts,separators=(',',':'))))
