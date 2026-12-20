# blender -b -t 4 -P dragon.py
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
jade=0x128886;deep=0x103958;scale=0x23b0a2;azure=0x13638a;wing=0x125475;fire=0xff562b;ink=0x201432
def spike(a,b,r,c=gold):
 x,y=V(a),V(b)
 plume([(*x,r,r),(*x.lerp(y,.54),r*.61,r*.61),(*y,.008,.008)],c,7)
def dot(c,p,r):oval(c,p,(r,r,r),n=8,h=5)
group('Body',(0,0,0))
oval(deep,(0,0,0),(1.03,1.12,1.87),n=16,h=10)
plume([(0,0,.22,.89,.96),(0,.32,.85,.89,.86),(0,1,1.34,.66,.71),(0,1.57,1.52,.61,.62),(0,1.93,1.77,.69,.58)],jade,14)
for i in range(7):
 t=i/6
 oval(honey if i%2 else gold,(0,-.92+2.46*t,.47+1.59*t**.55),(.66-t*.25,.29,.27),(-.28,0,0))
for i in range(6):
 z=-1.55+.47*i;y=1-.34*abs(z)+max(0,z)*.95
 spike((0,y,z),(0,y+.74,z-.5),.26,teal if i%2 else gold)
for s in [-1,1]:
 for i in range(3):
  oval(jade if i%2 else scale,(s*.84,.12,i*.59-.8),(.29,.86,.63),(.38,0,s*.32))
 for z in [-.99,.94]:
  plume([(s*.73,.03,z,.44,.45),(s*1.25,-.44,z-.29,.42,.38),(s*1.36,-1,z-.38,.27,.28),(s*1.28,-1.42,z,.22,.25)],jade)
  oval(deep,(s*1.3,-1.41,z+.15),(.37,.24,.45))
  oval(gold,(s*1.3,-1.19,z-.18),(.3,.12,.3))
  for j in [-1,0,1]:spike((s*1.3+j*.23,-1.43,z+.4),(s*1.3+j*.31,-1.65,z+.87-.13*abs(j)),.115,cream)
finish()
group('Crown',(0,1.84,1.65))
oval(jade,(0,1.98,2),(.9,.79,.97),n=16,h=10)
oval(ink,(0,1.6,2.92),(.61,.28,.69))
oval(honey,(0,1.43,2.83),(.59,.16,.76),(.09,0,0))
oval(scale,(0,1.96,2.86),(.69,.35,.81))
oval(deep,(0,2.02,3.43),(.6,.25,.32))
for s in [-1,1]:
 dot(ink,(s*.29,2.14,3.66),.089)
 for j in range(3):
  spike((s*(.55-j*.046),1.79,2.84+.25*j),(s*(.56-j*.044),1.49+.06*j,2.9+.25*j),.086,cream)
 oval(ink,(s*.566,2.26,2.62),(.34,.234,.176),(0,s*.49,s*.43))
 oval(sky,(s*.569,2.272,2.693),(.24,.152,.126),(0,s*.49,s*.43))
 oval(ink,(s*.535,2.28,2.825),(.03,.115,.028))
 plume([(s*.11,2.28,2.88,.064,.064),(s*.54,2.49,2.72,.154,.14),(s*.96,2.63,2.37,.124,.11),(s*1.3,2.95,2.09,.005,.005)],gold,8)
 for i in range(5):
  y=2.45-i*.27
  spike((s*.68,y,2.02),(s*(1.41+.18*sin(i)),y+.52-i*.19,.65+i*.22),.37,fire if i%2 else amber)
 plume([(s*.48,2.5,1.9,.25,.25),(s*.79,2.96,1.58,.2,.2),(s*1.08,3.26,1.16,.145,.145),(s*1.19,3.76,.88,.008,.008)],gold)
 spike((s*.83,3.07,1.48),(s*.74,3.61,1.48),.115,cream)
 plume([(s*.48,1.94,3.32,.059,.059),(s*1.08,1.72,3.4,.047,.047),(s*1.46,1.54,3.11,.042,.042),(s*1.82,1.93,2.83,.031,.031),(s*2,2,2.37,.008,.008)],gold,6)
jewel((0,2.65,2.46),.24,(-.52,0,0))
spike((0,1.34,2.93),(0,.54,2.75),.25,gold)
finish()
for s in [-1,1]:
 group('Wing'+str(s),(s*.74,.56,.12))
 wrist=V((s*3.45,2.86,.25))
 plume([(s*.6,.44,.08,.37,.35),(s*1.63,1.08,-.25,.31,.32),(s*2.8,2.61,.14,.25,.26),(*wrist,.2,.21)],deep)
 dot(gold,wrist,.26)
 spike(wrist,(s*3.56,3.74,.46),.2,cream)
 ends=[V((s*x,y,z)) for x,y,z in [(6.78,1.43,.12),(6.31,.49,-1.29),(5.23,-.36,-2.45),(3.73,-.82,-3.12),(2.15,-.56,-2.79),(.68,.12,-1.39)]]
 for i,e in enumerate(ends):
  mid=wrist.lerp(e,.53)+V((s*.19,.43,0))
  plume([(*wrist,.121,.12),(*mid,.085,.085),(*e,.018,.018)],gold if i==0 else jade,7)
  if not i:continue
  a=ends[i-1]
  for j in range(6):
   u=j/5;edge=a.lerp(e,u).lerp(wrist,.17*sin(pi*u))
   for k in range(6):
    t=k/5;p=wrist.lerp(edge,t)+V((s*.19,.43+.19*sin(pi*u),0))*sin(pi*t)
    verts.append(p)
    if j and k:
     b=len(verts)-1;faces.append((b-7,b-6,b,b-1));cols.append(teal if k==5 else wing if i%2 else azure)
 finish()
group('Tail',(0,0,-1.29))
pts=[]
for i in range(19):
 t=i/18;r=.6*(1-t)+.05
 p=(1.38*sin(t*5)*t,.1-t+1.74*t**4,-1.19-4*t)
 pts.append((*p,r,r))
 if i%3==1:spike(p,(p[0],p[1]+r+.42,p[2]-.25),r*.38,gold)
plume(pts,jade)
for i in [-1,0,1]:spike(p,(p[0]+i*.49,1.7-.25*abs(i),-6.02),.25,fire if i else gold)
finish()
target=D.parent.parent/'game'/'dragon.js'
target.parent.mkdir(exist_ok=True)
target.write_text((D/'template.js').read_text().replace('DRAGON_DATA',json.dumps(data,separators=(',',':'))))
if '--preview' not in __import__('sys').argv:raise SystemExit(0)
scene.render.engine='CYCLES';scene.cycles.samples=12;scene.cycles.use_denoising=False;scene.cycles.max_bounces=3
scene.render.resolution_x=1200;scene.render.resolution_y=900;scene.render.resolution_percentage=100
scene.view_settings.view_transform='Khronos PBR Neutral'
scene.view_settings.exposure=-.65;scene.world=bpy.data.worlds.new('Twilight');scene.world.color=(.44,.55,.82)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-3))
m=bpy.data.materials.new('Slate');m.diffuse_color=(.036,.083,.158,1);bpy.context.object.data.materials.append(m)
def aim(o,p):o.rotation_euler=(V(p)-o.location).to_track_quat('-Z','Y').to_euler()
for loc,col,power in [((-4,-4,7),(1,.87,.74),720),((1,4,6),(.52,.79,1),940),((4,-4,3),(.94,.73,.84),255)]:
 bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.data.energy=power;l.data.color=col;l.data.size=4;aim(l,(0,0,1.4))
bpy.ops.object.camera_add(location=(6,-18,6));cam=scene.camera=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=16;aim(cam,(0,0,.9))
scene.render.filepath=str(D/'Long-Vuong.png')
bpy.ops.wm.save_as_mainfile(filepath=str(D/'Long-Vuong.blend'),compress=True)
bpy.ops.render.render(write_still=True)
