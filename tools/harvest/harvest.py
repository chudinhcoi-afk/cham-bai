# blender -b -t 4 -P harvest.py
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
 for f,c in zip(m.polygons,cols):f.material_index=palette.index(c);f.use_smooth=key!="hall"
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
def oval(c,p,r,rot=(0,0,0),n=8,h=5):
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

def bead(c,p,r):
 oval(c,p,(r,r,r),n=6,h=4)
def rod(c,a,b,r,t=None,n=6):
 plume([(*a,r,r),(*b,t or r,t or r)],c,n)
def box(c,p,size,rz=0):
 i=len(verts);mat=Euler((0,0,rz)).to_matrix()
 for z in [-1,1]:
  for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]:
   verts.append(V(p)+mat@V((size[0]*x,size[1]*y,size[2]*z))*.5)
 for f in [(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
  faces.append(tuple(i+j for j in f));cols.append(c)
dark=0x392032;milk=0xfff3d8;spot=0x423147;pink=0xff9c8c;red=0xe43632
feather=0xffe9bc;wing=0xd37530;feet=0xff9523;jade=0x157f78
both=(-1,1)
def eye(x,y,z,r):
 for s in both:
  oval(dark,(s*x,y,z),(r,r*1.26,r*.73))
  bead(0xffffff,(s*x-r*.22,y+r*.43,z+r*.57),r*.37)
group('bo',(0,0,0))
oval(milk,(0,.84,-.05),(.54,.54,.82),n=12,h=8)
for s in both:
 oval(spot,(s*.375,.97,-.35),(.182,.33,.33),(.29,0,-s*.31))
 oval(spot,(s*.47,.79,.17),(.088,.19,.16))
oval(spot,(-.11,1.25,-.16),(.27,.134,.315))
oval(pink,(0,.48,-.38),(.265,.188,.25))
rod(red,(0,.898,.28),(0,.949,.433),.48,.45,12)
rod(gold,(0,.48,.404),(0,.33,.47),.078,.153,9)
bead(dark,(0,.317,.48),.05)
finish()
group('boHead',(0,1,.47))
oval(milk,(0,1.16,.75),(.516,.504,.489),n=12,h=8)
for s in both:
 oval(spot,(s*.54,1.33,.72),(.264,.131,.141),(0,0,s*.32))
 oval(pink,(s*.586,1.344,.81),(.16,.076,.054),(0,0,s*.32))
 plume([(s*.295,1.48,.72,.102,.107),(s*.438,1.591,.72,.085,.091),(s*.471,1.752,.69,.012,.012)],honey,7)
 oval(0xff8974,(s*.358,1.071,1.063),(.078,.042,.04),(0,s*.76,0))
oval(spot,(-.219,1.285,1.091),(.204,.231,.095),(-.24,-.49,.05))
eye(.222,1.218,1.168,.081)
oval(pink,(0,.942,1.16),(.371,.218,.217),n=10,h=6)
for s in both:oval(0x973e47,(s*.125,.988,1.354),(.044,.055,.021))
plume([(-.09,.882,1.357,.011,.011),(0,.853,1.367,.013,.013),(.09,.882,1.357,.011,.011)],dark,5)
for i in [-1,0,1]:oval(0xffdd9e,(i*.099,1.597,.949),(.086,.158,.105),(-.36,0,.47))
finish()
group('boTail',(0,1.06,-.704))
plume([(0,1.06,-.704,.044,.044),(0,.93,-.894,.033,.033),(0,.556,-.947,.031,.031)],milk,6)
oval(spot,(0,.51,-.949),(.083,.151,.086))
finish()
group('ga',(0,0,0))
oval(feather,(0,.395,-.031),(.314,.295,.393),n=10,h=6)
for s in both:
 oval(wing,(s*.264,.411,-.076),(.101,.169,.257),(-.39,0,0))
 for i in range(3):oval(honey,(s*.347,.347+i*.05,-.09*i),(.022,.037,.074),(-.59,0,0),6,3)
for i in [-1,0,1]:oval([wing,jade,wing][i+1],(.09*i,.581,-.344),(.075,.259-.051*abs(i),.082),(-.59,0,-.28*i))
finish()
group('gaHead',(0,.463,.15))
oval(feather,(0,.633,.222),(.261,.263,.257),n=10,h=6)
for i in range(3):oval(red,(0,.862,.098+.102*i),(.06,.121-.015*i,.085),(-.39,0,0))
eye(.135,.665,.433,.047)
for s in both:oval(pink,(s*.168,.587,.413),(.046,.027,.022),(0,s*.68,0),6,3)
oval(red,(0,.511,.445),(.049,.083,.039))
rod(feet,(0,.601,.45),(0,.585,.61),.084,.009)
finish()
for k in ['bo','ga']:
 for s in both:
  group(k+('L' if s<0 else 'R'),(0,.56 if k=='bo' else .184,0))
  if k=='bo':
   for d in both:
    x=.278*s*d;z=.464*d-.048
    rod(milk,(x,.638,z),(x,.126,z),.158,.107,8)
    rod(dark,(x,.159,z),(x,.012,z+.013),.118,.142,8)
  else:
   x=.109*s
   rod(feet,(x,.204,0),(x,.04,0),.033)
   for i in [-1,0,1]:rod(feet,(x,.047,-.046),(x+i*.069,.018,.104-.025*abs(i)),.029,.013,5)
  finish()

# Curved tile skirts, ridge caps and carved fascia
wood=0x78332b;paint=0xbf3828;pine=0x10445b;oak=0xe49147
def roof(cx,y,w,d,rise,n):
 def point(u,v):
  return (cx+w*u,y+rise*((1-abs(v))**1.65+.27*u**6),d*v-.24)
 for i in range(n):
  a,b=2*i/n-1,2*(i+1)/n-1
  for j in range(-4,4):
   v=j/4;t=v+.25
   idx=len(verts)
   for u,l in [(a,v),(b,v),(b,t),(a,t)]:verts.append(V(point(u,l)))
   faces.append(tuple(range(idx,idx+4)));cols.append([0x147177,0x238888,0x167983][i%3])
  for s in both:
   p,q=map(V,[point(a,s),point(b,s)])
   rod(pine,p,q,.118,n=8)
   rod(gold,p-V((0,.096,0)),q-V((0,.096,0)),.044)
  plume([(*point(a,j/4),.036,.036) for j in range(-4,5)],0x53c3ac,4)
 rod(pine,point(-.9,0),point(.9,0),.111)
 for s in both:
  plume([(*point(s,j/4),.076,.076) for j in range(-4,5)],gold,5)
  p=V(point(s,0))
  plume([(*point(.75*s,0),.094,.094),(*p,.12,.12),(*(p+V((.194*s,.23,0))),.016,.016)],gold,7)
def lantern(x,y,z):
 rod(wood,(x,y+.45,z),(x,y-.32,z),.031)
 oval(red,(x,y,z),(.223,.289,.217))
 for s in both:rod(honey,(x,y+s*.214,z),(x,y+s*.28,z),.144,.108,8)
 rod(sky,(x,y-.264,z),(x,y-.511,z),.032,.069)
 box(sky,(x,y,z+.218),(.146,.146,.026),pi/4)
group('hall',(0,0,0))
box(wood,(0,.05,-.21),(7.96,.19,2.87))
for x in [-3.78,-1.58,1.58,3.78]:
 h=3.32 if abs(x)<2 else 2.43
 for z in [-1.31,.765]:
  box(paint,(x,h/2,z),(.214,h,.214))
  for y in [.28,.46,h-.42,h-.21]:
   box(gold if y==.46 or y==h-.42 else wood,(x,y,z),(.285,.108,.285))
for s in both:
 x=2.74*s
 box(wood,(x,1.154,-1.31),(2.3,2,.12))
 for i in range(7):box(oak,(x+.302*(i-3),1.31,-1.22),(.184,1.75,.078))
 box(paint,(x,2.283,-.244),(2.44,.25,2.29))
 roof(x,2.43,1.56,1.61,.772,12)
 lantern(3.723*s,1.928,1.244)
 lantern(1.601*s,2.531,1.431)
 for i in range(6):
  col=[milk,0xf16a34][i%2]
  box(col,(x+(i-2.5)*.358,2.205,1.307),(.355,.33,.067))
  oval(col,(x+(i-2.5)*.358,2.065,1.307),(.178,.123,.034),n=6,h=3)
box(pine,(0,1.63,-1.317),(3.1,3,.179))
for y in [1.21,1.867,2.557]:
 box(oak,(0,y,-1.089),(3.1,.073,.42))
 for s in both:
  for i in range(3):
   x=s*(.63+.337*i)
   oval([jade,paint,honey][i],(x,y+.221,-1.049),(.142,.206,.128),n=6,h=4)
   rod(cream,(x,y+.34,-1.049),(x,y+.427,-1.049),.083)
box(wood,(0,3.041,-.25),(3.631,.46,2.93))
roof(0,3.306,2.256,1.907,1.141,18)
box(paint,(0,4.473,-.24),(2.28,.62,1.263))
for i in range(-5,6):box(honey,(i*.21,4.52,.406),(.099,.378,.05))
roof(0,4.753,1.494,1.092,.679,12)
bead(gold,(0,5.78,-.24),.189)
rod(gold,(0,5.458,-.24),(0,6.106,-.24),.106,.008)
# Shop crest: a ripe orange framed in a gilded diamond
for size,z,c in [(.89,1.818,gold),(.761,1.89,pine)]:
 box(c,(0,3.33,z),(size,size,.11),pi/4)
bead(amber,(0,3.278,1.979),.239)
oval(0x94d544,(.104,3.553,1.982),(.152,.072,.066),(0,0,.417))
for s in both:
 for i in range(5):
  x=s*(.539+i*.201);y=2.845-.247*sin(i*pi/4)
  rod(wood,(x-s*.112,y+.043,1.383),(x+s*.112,y-.029,1.383),.018)
  rod([red,honey,teal,pink,honey][i],(x,y,1.383),(x,y-.213,1.383),.106,.009,4)
box(wood,(0,.493,.793),(7.54,.711,.754))
for i in range(-9,10):box(oak,(i*.39,.467,1.184),(.364,.54,.061))
for y in [.185,.776]:box(paint,(0,y,1.22),(7.55,.095,.08))
box(honey,(0,.838,.794),(7.66,.097,.945))
for i in range(-3,4):
 x=i*1.055
 if i==0:
  box(pine,(0,.51,1.296),(.48,.48,.052),pi/4)
  rod(gold,(0,.51,1.31),(0,.51,1.372),.225,n=12)
  box(wood,(0,.51,1.38),(.151,.151,.029))
  continue
 for y in [.94,1.06]:box(wood,(x,y,1.232),(.973,.089,.057))
 for s in both:box(oak,(x+s*.449,1,.865),(.057,.26,.741))
 for j in range(8):
  c=[0xf83d36,0x99d235,0xff9320,0,0x984eca,0xffcd22,0x56b649][i+3]
  p=(x+(j%3-1)*.269+(.123 if j>=6 else 0),1.094+.189*(j//6),.998-(j//3%2)*.295-.107*(j//6))
  bead(c,p,.16);rod(0x548835,(p[0],p[1]+.127,p[2]),(p[0]+.069,p[1]+.221,p[2]),.042,.018,4)
finish()
skin=0xffbc82
group('vendor',(0,0,0))
oval(jade,(0,1.155,-.061),(.409,.546,.272))
for s in both:rod(red,(s*.189,1.542,.117),(0,1.167,.214),.062)
rod(jade,(-.267,1.426,-.05),(-.49,1.097,.269),.146,.114)
bead(skin,(-.466,1.072,.353),.128)
oval(dark,(0,1.862,-.154),(.474,.462,.408),n=12,h=8)
oval(skin,(0,1.788,.036),(.413,.418,.381),n=12,h=8)
eye(.156,1.814,.393,.058)
for s in both:
 oval(pink,(s*.247,1.72,.334),(.081,.039,.036),(0,s*.53,0))
 oval(dark,(s*.363,1.949,.197),(.084,.237,.103),(0,0,s*.231))
 bead(gold,(s*.408,1.666,.079),.056)
oval(dark,(-.118,2.057,.288),(.277,.106,.097),(0,0,.354))
oval(red,(0,1.667,.402),(.073,.048,.022))
rod(paint,(0,2.107,-.083),(0,2.157,-.083),.656,.656,16)
rod(honey,(0,2.151,-.083),(0,2.55,-.083),.69,.041,16)
bead(red,(-.444,2.153,.34),.125)
bead(sky,(-.444,2.153,.451),.06)
finish()
group('hand',(.341,1.408,-.075))
rod(jade,(.341,1.46,-.075),(.341,1.009,-.075),.143,.122,9)
rod(honey,(.341,1.068,-.075),(.341,.996,-.075),.13,.134,9)
oval(skin,(.341,.901,-.075),(.124,.164,.089))
bead(skin,(.236,.934,-.045),.064)
finish()
target=D.parent.parent/'game'/'harvest.js'
target.write_text((D/'template.js').read_text().replace('HARVEST_DATA',json.dumps(data,separators=(',',':'))))

if '--preview' in __import__('sys').argv:
 def pose(ob,x,z,a):
  ob.location.rotate(Euler((0,0,a)))
  ob.rotation_euler.z=a
  ob.location+=V((x,-z,0))
 for name,obj in groups.items():
  if name.startswith('bo'):pose(obj,-1.89,2.151,.526)
  if name.startswith('ga'):
   for x,z,a in [(2.68,2.23,-.96),(.413,3.21,.328)]:
    o=obj.copy();scene.collection.objects.link(o);pose(o,x,z,a)
   pose(obj,1.555,2.573,-.265)
 groups['hand'].rotation_euler=(.21,-2.356,0)
 group('floor',(0,0,0));box(0xb7cc86,(0,-.11,0),(30,.21,30));finish()
 scene.world=bpy.data.worlds.new('Day');scene.world.color=(.61,.78,.95)
 bpy.ops.object.light_add(type='SUN',location=(1,1,10));sun=bpy.context.object
 sun.rotation_euler=(.5,-.47,.06);sun.data.energy=2.55;sun.data.angle=.28
 bpy.ops.object.light_add(type='AREA',location=(1,-6,6));lamp=bpy.context.object
 lamp.rotation_euler=(V((0,0,1))-lamp.location).to_track_quat('-Z','Y').to_euler()
 lamp.data.energy=550;lamp.data.shape='DISK';lamp.data.size=6
 bpy.ops.object.camera_add(location=(5,-18,8.222));cam=bpy.context.object
 cam.rotation_euler=(V((0,-.75,2.39))-cam.location).to_track_quat('-Z','Y').to_euler()
 cam.data.type='ORTHO';cam.data.ortho_scale=10.62;scene.camera=cam
 groups['floor'].scale=(4,4,1)
 scene.render.engine='CYCLES';scene.cycles.samples=18;scene.cycles.use_denoising=False
 scene.view_settings.view_transform='Khronos PBR Neutral'
 scene.render.resolution_x=1280;scene.render.resolution_y=960
 scene.render.filepath=str(D/'Cho-Vo-Nhai.png')
 bpy.ops.render.render(write_still=True)
