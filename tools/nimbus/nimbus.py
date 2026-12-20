# blender -b -t 4 -P nimbus.py
import bpy,bmesh,math,json,struct,base64
from mathutils import Vector as V, Euler
from math import sin,cos,pi,tau
from pathlib import Path
D=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
gold=0xffb22e;teal=0x19d7cf;sky=0xffef91;cream=0xfff8d6;honey=0xffcf50;amber=0xec7921;light=0xffe587
materials={};data=[];groups={}
def xyz(v):return (v[0],-v[2],v[1])
def group(name,p):
 global verts,faces,cols,pivot,key
 verts=[];faces=[];cols=[];pivot=V(p);key=name
def finish():
 m=bpy.data.meshes.new(key);obj=bpy.data.objects.new(key,m);scene.collection.objects.link(obj);obj.location=xyz(pivot)
 groups[key]=obj
 m.from_pydata([xyz(v-pivot) for v in verts],[],faces)
 palette=list(dict.fromkeys(cols))
 for c in palette:
  if c not in materials:
   mat=bpy.data.materials.new('%06x'%c);mat.use_nodes=True
   rgb=tuple((((c>>i)&255)/255)**2.2 for i in [16,8,0])+(1,)
   bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=rgb;mat.diffuse_color=rgb
   bs.inputs['Roughness'].default_value=.44
   if c==gold:bs.inputs['Metallic'].default_value=.52
   if c in [teal,sky]:bs.inputs['Emission Color'].default_value=rgb;bs.inputs['Emission Strength'].default_value=.46
   materials[c]=mat
  m.materials.append(materials[c])
 for f,c in zip(m.polygons,cols):f.material_index=palette.index(c);f.use_smooth=True
 bm=bmesh.new();bm.from_mesh(m);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(m);bm.free();m.update();m.calc_loop_triangles()
 raw=bytearray()
 for v in m.vertices:raw+=struct.pack('<hhh',*[round(x*2000) for x in (v.co.x,v.co.z,-v.co.y)])
 for f in m.loop_triangles:raw+=struct.pack('<HHHB',*f.vertices,f.material_index)
 data.append([key,list(pivot),len(m.vertices),palette,base64.b64encode(raw).decode()])
def loft(rings,n=12):
 start=len(verts)
 for j,(p,u,v,c) in enumerate(rings):
  for i in range(n):
   a=tau*i/n;verts.append(p+u*cos(a)+v*sin(a))
   if j:
    b=start+(j-1)*n;t=b+(i+1)%n;b+=i
    faces.append((b,t,t+n,b+n));cols.append(c)
 for i in [0,len(rings)-1]:
  faces.append(tuple(start+i*n+t for t in range(n)));cols.append(rings[i][-1])
def oval(c,p,r,rot=(0,0,0),n=12,h=8):
 mat=Euler(rot).to_matrix()
 loft([(V(p)+mat@V((0,r[1]*sin(t),0)),mat@V((r[0]*cos(t),0,0)),mat@V((0,0,r[2]*cos(t))),c) for t in [pi*(i/h-.5)*.995 for i in range(h+1)]],n)
def plume(points,c,n=10):
 rings=[];last=V((1,0,0))
 for i,pt in enumerate(points):
  p=V(pt[:3]);t=(V(points[min(i+1,len(points)-1)][:3])-V(points[max(i-1,0)][:3])).normalized()
  if abs(last.dot(t))>.98:last=t.orthogonal().normalized()
  v=t.cross(last).normalized();last=v.cross(t).normalized()
  rings.append((p,last*pt[3],v*pt[4],pt[5] if len(pt)>5 else c))
 loft(rings,n)
def jewel(p,r,rot=(0,0,0)):
 oval(gold,p,(r,r*1.42,r*.56),rot,8,4)
 oval(teal,V(p)+Euler(rot).to_matrix()@V((0,0,r*.28)),(r*.72,r*1.08,r*.51),rot,8,4)
group('Nimbus',(0,0,0))
oval(gold,(0,.56,0),(1.14,.39,1.55),n=16)
oval(cream,(0,.82,0),(1.08,.36,1.35),n=16)
for i in range(12):
 a=tau*i/12
 w=.42+.09*cos(3*a);x=.92*sin(a);z=1.22*cos(a)
 oval(honey,(x,.61,z),(w,.38,w*1.1),n=10,h=6)
 oval(cream if i%3 else light,(x,.78+.065*cos(4*a),z),(w*.91,.37+.045*cos(5*a),w),n=10,h=6)
for s in (-1,1):
 for k in range(3):
  z=.78-.84*k;r=[.32,.46,.29][k];x=[.98,1.29,1.02][k]
  oval(light,(s*(x-.17),.78,z),(.31,r,r*1.1))
  points=[]
  for j in range(31):
   t=j/30;a=t*2.44*pi-.85;u=r*(.03+.96*t);w=r*(.054+.17*sin(pi*t)**.6)
   points.append((s*(x+.16-.17*t*t),.78+u*sin(a),z+u*cos(a),w,w))
  plume(points,gold,7)
 for j in range(3):
  plume([(s*(.1+1.03*t),.75+.23*j+.33*t*t-.14*sin(pi*t),1.68-.54*t*t-.135*j,w,w*.83) for i in range(15) for t in [i/14] for w in [.012+.082*sin(pi*t)]],gold if j!=1 else sky,7)
jewel((0,.92,1.72),.218)
oval(cream,(-.054,1.03,1.891),(.035,.046,.021),n=7,h=4)
finish()
group('Slipstream',(0,.66,-.87))
for k in (-1,0,1):
 points=[]
 for i in range(23):
  t=i/22;w=.012+(.21 if k else .34)*(1-t)**1.27
  points.append((k*(.6+.19*sin(5*t))+.18*t*sin(7*t),.67+.22*sin(7*t+k)*t+.33*t*t,-.87-t*(3.72-.76*abs(k)),w,w*.7))
 plume(points,sky if k else honey,8)
finish()
group('Starlight',(0,0,0))
for i in range(14):
 a=i*2.4;r=.035+.043*(i%3)/2
 p=V((1.56*cos(a),.74+.56*sin(3*a),1.88*sin(a)))
 loft([(p+V((0,y*r,0)),V((r*w,0,0)),V((0,0,r*w)),sky) for y,w in [(-2,.02),(-.24,.32),(0,1),(.24,.32),(2,.02)]],4)
finish()
target=D.parent.parent/'game'/'nimbus.js'
target.parent.mkdir(exist_ok=True)
target.write_text((D/'template.js').read_text().replace('NIMBUS_DATA',json.dumps(data,separators=(',',':'))))
if '--preview' not in __import__('sys').argv:raise SystemExit(0)
scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=False;scene.cycles.max_bounces=3
scene.render.resolution_x=1200;scene.render.resolution_y=900;scene.render.resolution_percentage=100
scene.view_settings.view_transform='Khronos PBR Neutral'
scene.view_settings.exposure=-.65;scene.world=bpy.data.worlds.new('Twilight');scene.world.color=(.44,.55,.82)
bpy.ops.mesh.primitive_plane_add(size=200)
m=bpy.data.materials.new('Slate');m.diffuse_color=(.036,.083,.158,1);bpy.context.object.data.materials.append(m)
def aim(o,p):o.rotation_euler=(V(p)-o.location).to_track_quat('-Z','Y').to_euler()
for loc,col,power in [((-4,-4,7),(1,.87,.74),720),((1,4,6),(.52,.79,1),940),((4,-4,3),(.94,.73,.84),255)]:
 bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.data.energy=power;l.data.color=col;l.data.size=4;aim(l,(0,0,1.4))
bpy.ops.object.camera_add(location=(10,-8,5.4));cam=scene.camera=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=7.3;aim(cam,(0,1,.83))
scene.render.filepath=str(D/'Can-Dau-Van.png')
bpy.ops.wm.save_as_mainfile(filepath=str(D/'Can-Dau-Van.blend'),compress=True)
bpy.ops.render.render(write_still=True)
