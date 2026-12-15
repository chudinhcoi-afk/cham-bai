# Làm nhẹ file VRM 1.0: chỉ giữ hình biến dạng mặt mà biểu cảm dùng, ảnh PNG → WebP, bỏ ảnh đại diện.
import json, struct, sys, io
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]; Q = int(sys.argv[3]) if len(sys.argv) > 3 else 88
b = open(src, 'rb').read()
L = struct.unpack_from('<I', b, 12)[0]; J = json.loads(b[20:20 + L]); BIN = b[20 + L + 8:]
vrm = J['extensions']['VRMC_vrm']
# 1. hình biến dạng
binds = [bd for grp in vrm['expressions'].values() for e in grp.values() for bd in e.get('morphTargetBinds', [])]
by_mesh = {}
for bd in binds: by_mesh.setdefault(J['nodes'][bd['node']]['mesh'], set()).add(bd['index'])
for mi, m in enumerate(J['meshes']):
    n = len(m['primitives'][0].get('targets', []))
    if not n: continue
    keep = sorted(by_mesh.get(mi, set())); remap = {o: i for i, o in enumerate(keep)}
    for p in m['primitives']:
        p['targets'] = [p['targets'][o] for o in keep]
        if p.get('extras', {}).get('targetNames'): p['extras']['targetNames'] = [p['extras']['targetNames'][o] for o in keep]
    if 'weights' in m: m['weights'] = [m['weights'][o] for o in keep]
    if m.get('extras', {}).get('targetNames'): m['extras']['targetNames'] = [m['extras']['targetNames'][o] for o in keep]
    for bd in binds:
        if J['nodes'][bd['node']]['mesh'] == mi: bd['index'] = remap[bd['index']]
    print('mesh', m.get('name'), n, '->', len(keep))
# 2. ảnh
thumb = vrm['meta'].pop('thumbnailImage', None)
newimg = {}
for k, im in enumerate(J['images']):
    bv = J['bufferViews'][im['bufferView']]; raw = BIN[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
    if k == thumb:
        I = Image.new('RGBA', (1, 1)); out = io.BytesIO(); I.save(out, 'WEBP', lossless=True); data = out.getvalue()
    elif len(raw) < 2000: data = raw
    else:
        I = Image.open(io.BytesIO(raw)); I.load(); out = io.BytesIO()
        I.convert('RGBA').save(out, 'WEBP', quality=Q, alpha_quality=100, method=6); data = out.getvalue()
        if len(data) >= len(raw): data = raw
    if data is not raw: im['mimeType'] = 'image/webp'
    newimg[k] = data
# 3. gói lại phần nhị phân, chỉ giữ những đoạn còn dùng
ref = set()
for m in J['meshes']:
    for pr in m['primitives']:
        ref |= set(pr['attributes'].values()); ref.add(pr['indices']) if 'indices' in pr else None
        for t in pr.get('targets', []): ref |= set(t.values())
for sk in J.get('skins', []):
    if 'inverseBindMatrices' in sk: ref.add(sk['inverseBindMatrices'])
for an in J.get('animations', []):
    for sm in an['samplers']: ref |= {sm['input'], sm['output']}
aord = sorted(ref); amap = {o: i for i, o in enumerate(aord)}
J['accessors'] = [J['accessors'][o] for o in aord]
for m in J['meshes']:
    for pr in m['primitives']:
        pr['attributes'] = {k: amap[v] for k, v in pr['attributes'].items()}
        if 'indices' in pr: pr['indices'] = amap[pr['indices']]
        pr['targets'] = [{k: amap[v] for k, v in t.items()} for t in pr.get('targets', [])] if 'targets' in pr else None
        if pr['targets'] is None: del pr['targets']
for sk in J.get('skins', []):
    if 'inverseBindMatrices' in sk: sk['inverseBindMatrices'] = amap[sk['inverseBindMatrices']]
for an in J.get('animations', []):
    for sm in an['samplers']: sm['input'] = amap[sm['input']]; sm['output'] = amap[sm['output']]
used = set()
for a in J['accessors']:
    if 'bufferView' in a: used.add(a['bufferView'])
    if 'sparse' in a: used.add(a['sparse']['indices']['bufferView']); used.add(a['sparse']['values']['bufferView'])
img_bv = {im['bufferView']: k for k, im in enumerate(J['images'])}
order = sorted(used | set(img_bv)); remap = {o: i for i, o in enumerate(order)}
out = bytearray(); views = []
for o in order:
    v = dict(J['bufferViews'][o])
    data = newimg[img_bv[o]] if o in img_bv else BIN[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
    while len(out) % 16: out.append(0)
    v['byteOffset'] = len(out); v['byteLength'] = len(data); v['buffer'] = 0; out += data; views.append(v)
while len(out) % 4: out.append(0)
J['bufferViews'] = views
for a in J['accessors']:
    if 'bufferView' in a: a['bufferView'] = remap[a['bufferView']]
    if 'sparse' in a: a['sparse']['indices']['bufferView'] = remap[a['sparse']['indices']['bufferView']]; a['sparse']['values']['bufferView'] = remap[a['sparse']['values']['bufferView']]
for im in J['images']: im['bufferView'] = remap[im['bufferView']]
J['buffers'] = [{'byteLength': len(out)}]
js = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode()
while len(js) % 4: js += b' '
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(out)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x004E4942) + out
open(dst, 'wb').write(glb); print(len(b), '->', len(glb))
