# blender -b -t 4 -P fox.py
import bpy,bmesh,math,json,struct,base64
from mathutils import Vector as V, Euler
from math import sin,cos,pi,tau
from pathlib import Path
D=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
snow=0xfffcf5;white=0xf2f8ff;ice=0xb8dcf8;sky=0x6dc9ee;blue=0x2364af;ink=0x192344;teal=0x14e0e1;gold=0xffc354;wine=0xa0174a;red=0xf03d56;rose=0xff9fa9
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
group('Body',(0,0,0))
oval(white,(0,1.15,-.04),(.57,.53,1.22),n=20,h=12)
oval(white,(0,1.34,.73),(.55,.73,.61),(-.3,0,0),16)
plume([(0,1.28,.72,.59,.53),(0,1.72,.89,.51,.48),(0,2.07,1.12,.43,.4)],white,16)
for i in range(-3,4):
 a=i*.49;x=sin(a);z=cos(a)
 plume([(.28*x,1.84,.9+.24*z,.14,.14),(.45*x,1.54,.94+.38*z,.25,.24),(.59*x,1.23,.95+.44*z,.16,.18),(.64*x,.92+abs(i)*.085,1+.43*z,.008,.008,ice if i%2 else white)],snow,9)
# Embroidered saddle and necklace
for col,y,w,l in [(ink,1.51,.61,.62),(gold,1.565,.61,.61),(wine,1.61,.57,.57),(0x334681,1.679,.46,.49)]:
 oval(col,(0,y,-.105),(w,.14,l),n=16)
for s in [-1,1]:
 for col,w,y in [(gold,.4,1.30),(blue,.365,1.32),(ink,.295,1.335)]:
  oval(col,(s*(.573+(y-1.3)*.85),y,-.1),(.055,w*1.14,w),(0,0,-s*.05),10,6)
 jewel((s*.66,1.3,-.1),.123,(0,s*pi/2,0))
 for j in [-1,1]:
  plume([(s*.614,1.35,.18*j-.1,.035,.035),(s*.64,1.05,.24*j-.1,.035,.035),(s*.675,.835,.28*j-.12,.057,.06,red),(s*.68,.74,.31*j-.12,.008,.01,red)],gold,7)
 plume([(s*.49,1.8,.62,.048,.048),(s*.535,1.77,1.01,.067,.067),(s*.34,1.63,1.34,.055,.055),(0,1.55,1.47,.04,.04)],gold)
jewel((0,1.53,1.48),.162)
finish()
for s in [-1,1]:
 for h in [-1,1]:
  x=s*.353;z=.755*h
  group('Leg%d%d'%(s,h),(x,1.26,z))
  oval(white,(x,1.04,z),(.249 if h>0 else .31,.48,.28 if h>0 else .39),(-.18*h,0,0))
  plume([(x,1.12,z,.218,.215),(x,.76,z-.135*h,.17,.185),(x,.45,z-.14,.113,.137),(x,.21,z-.05,.108,.115)],white)
  for y,c,w in [(.42,gold,.15),(.365,blue,.148),(.31,gold,.14)]:
   oval(c,(x,y,z-.11),(w,.056,w+.005),n=10,h=4)
  oval(white,(x,.146,z+.019),(.179,.146,.256))
  for t in [-1,0,1]:oval(snow,(x+.091*t,.097,z+.19-abs(t)*.02),(.081,.092,.109),n=8,h=5)
  finish()
group('Head',(0,1.94,1.09))
oval(white,(0,2.22,1.25),(.677,.6,.618),n=22,h=15)
plume([(0,2.1,1.49,.466,.34),(0,2,1.79,.335,.222),(0,2.006,2.042,.18,.124),(0,2.042,2.123,.094,.072)],snow,16)
oval(ink,(0,2.064,2.11),(.119,.078,.072),n=10,h=5)
for s in [-1,1]:
 for color,d,w in [(ice,0,1),(snow,.049,.94),(0xdc5478,.138,.67),(rose,.16,.48)]:
  plume([(s*.378,2.493,1.17+d,.30*w,.177*w),(s*.486,2.77,1.145+d,.229*w,.148*w),(s*.596,3.04,1.09+d,.126*w,.087*w),(s*(.694 if w>.9 else .629),3.342 if w>.9 else 3.16,1.02+d,.006,.008)],color,11)
 for j in range(3):
  y=2.19-j*.135
  plume([(s*.32,y,1.38,.17,.18),(s*.55,y,1.384,.19,.202),(s*.748,y+.015,1.28,.118,.118),(s*(.976-.07*j),y+.135-.08*j,1.044,.004,.004,ice)],snow if j!=1 else white,9)
 rot=(-.08,s*.54,s*.245)
 for c,x,y,z,w,h,d in [(ink,.332,2.249,1.758,.203,.164,.061),(blue,.336,2.248,1.78,.166,.141,.057),(teal,.348,2.22,1.801,.139,.102,.044),(ink,.337,2.264,1.834,.077,.122,.026),(snow,.322,2.333,1.865,.036,.04,.02),(snow,.39,2.222,1.85,.016,.016,.01)]:
  oval(c,(s*x,y,z),(w,h,d),rot,12,8)
 plume([(s*.186,2.412,1.817,.008,.008),(s*.353,2.468,1.72,.038,.03),(s*.552,2.47,1.54,.004,.004)],red,8)
 for j in range(2):
  plume([(s*.38,2.073-j*.062,1.704,.008,.008),(s*.534,2.107-j*.07,1.604,.027,.023),(s*.709,2.2-j*.1,1.5,.005,.005)],red,7)
 plume([(s*.036,1.939,2.054,.009,.009),(s*.115,1.929,2.013,.014,.012),(s*.242,1.977,1.925,.005,.005)],ink,6)
 oval(gold,(s*.675,2.435,1.37),(.057,.056,.058))
 jewel((s*.681,2.323,1.4),.064)
jewel((0,2.554,1.777),.095,(-.54,0,0))
plume([(0,2.657,1.673,.03,.024),(0,2.747,1.566,.062,.033),(0,2.822,1.414,.006,.006)],red)
finish()
for i in range(-4,5):
 a=i*.397;g=abs(i)/4
 group('Tail'+str(i),(0,1.27,-.91))
 pts=[]
 for j in range(21):
  t=j/20;r=(2.87-.25*g)*t**1.34
  x=r*sin(a)+.12*sin(t*2*pi)*g*(1 if i>0 else -1)
  y=1.27+r*cos(a)-.48*sin(t*pi)-.47*g*t
  z=-.91-2.07*t-.51*sin(t*pi)+.21*sin(t*2*pi)
  w=.102*(1-t)+(.27+.106*t)*sin(pi*t)**.7+.003
  pts.append((x,y,z,w,w*1.22,white if j<13 else ice if j<16 else sky if j<19 else snow))
 plume(pts,white,12)
 finish()
(D/'model.json').write_text(json.dumps(data,separators=(',',':')))
(D/"snow-fox.js").write_text((D/"fox-template.js").read_text().replace("FOX_DATA",(D/"model.json").read_text()))
scene.render.engine='CYCLES';scene.cycles.samples=8;scene.cycles.use_denoising=False;scene.cycles.max_bounces=3
scene.render.resolution_x=1440;scene.render.resolution_y=1080;scene.render.resolution_percentage=100
scene.view_settings.view_transform='Khronos PBR Neutral'
scene.world=bpy.data.worlds.new('Twilight');scene.world.color=(.44,.55,.82)
bpy.ops.mesh.primitive_plane_add(size=200)
m=bpy.data.materials.new('Slate');m.diffuse_color=(.036,.083,.158,1);bpy.context.object.data.materials.append(m)
def aim(o,p):o.rotation_euler=(V(p)-o.location).to_track_quat('-Z','Y').to_euler()
for loc,col,power in [((-4,-4,7),(1,.87,.74),720),((1,4,6),(.52,.79,1),940),((4,-4,3),(.94,.73,.84),255)]:
 bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.data.energy=power;l.data.color=col;l.data.size=4;aim(l,(0,0,1.4))
bpy.ops.object.camera_add(location=(5.2,-13,5.45));cam=scene.camera=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=7.7;aim(cam,(0,.72,2))
scene.render.filepath=str(D/'Ho-ly.png')
bpy.ops.wm.save_as_mainfile(filepath=str(D/'Ho-ly.blend'),compress=True)
bpy.ops.render.render(write_still=True)
