# blender -b -t 6 -P trees.py
import bpy,bmesh,math,json,struct,base64,random
from mathutils import Vector as V
from math import sin,cos,tau,pi
from pathlib import Path
D=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
up=V((0,0,1))
def v(a,r,z=0):return V((r*cos(a),r*sin(a),z))
def ico(level):
 bm=bmesh.new();bmesh.ops.create_icosphere(bm,radius=1,subdivisions=level)
 bm.verts.index_update();geo=([p.co.copy() for p in bm.verts],[[u.index for u in f.verts] for f in bm.faces]);bm.free();return geo
shapes=[ico(1),ico(2)]
models={};objects={};materials={}
def start(seed):
 global vs,fs,cs,rnd
 vs=[];fs=[];cs=[];rnd=random.Random(seed).uniform
def add(pts,faces,color):
 i=len(vs);vs.extend(pts)
 for f in faces:
  fs.append(tuple(i+j for j in f));cs.append(color)
def puff(p,w,d,h,col,level=0,rough=.115):
 pts,faces=shapes[level]
 a=rnd(0,6)
 add([p+(v(a,x.x*w,x.z*h)+v(a+pi/2,x.y*d))*rnd(1-rough,1+rough) for x in pts],faces,col)
def branch(a,b,r,t,col=0x7e5034,n=5):
 z=(b-a).normalized();x=z.orthogonal().normalized();y=z.cross(x)
 add([p+(x*cos(i*tau/n)+y*sin(i*tau/n))*s for p,s in [(a,r),(b,t)] for i in range(n)],[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[tuple(range(n)),tuple(range(n,2*n))],col)
def blade(p,a,l,w,h,col):
 axis=v(a,l,h);mid=p+axis*.49;side=v(a+pi/2,w)
 add([p,mid+side,mid+up*w*.57,mid-side,p+axis,mid-up*w*.31],[(0,1,2),(2,1,4),(2,4,3),(0,2,3),(0,5,1),(5,4,1),(5,3,4),(0,3,5)],col)
def treeBase(s):
 base=V((0,0,-.16));knot=V((.136,-.072,.89))*s;fork=V((-.081,.032,1.66))*s
 branch(base,knot,.229*s,.156*s,0x75472f,7);branch(knot-up*.08,fork,.17*s,.115*s,0x935f3b,6)
 for i in range(5):
  a=tau*i/5
  branch(knot*.47,v(a,.51*s,-.03),.146*s,.052*s,0x815436,4)
 return knot,fork
def pack(name,tint=0xffffff):
 m=bpy.data.meshes.new(name);m.from_pydata(vs,[],fs);m.update()
 ob=bpy.data.objects.new(name,m);sc.collection.objects.link(ob);objects[name]=ob
 palette=list(dict.fromkeys(cs))
 for c in palette:
  if (c,tint) not in materials:
   mat=bpy.data.materials.new('%06x'%c);mat.diffuse_color=tuple((((c>>i)&255)*((tint>>i)&255)/65025)**2.2 for i in [16,8,0])+(1,);materials[c,tint]=mat
  m.materials.append(materials[c,tint])
 for f,c in zip(m.polygons,cs):f.material_index=palette.index(c)
 bm=bmesh.new();bm.from_mesh(m);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(m);bm.free();m.update();m.calc_loop_triangles()
 buf=bytearray()
 for p in m.vertices:buf+=struct.pack('<hhh',*[round(u*2000) for u in (p.co.x,p.co.z,-p.co.y)])
 for f in m.loop_triangles:buf+=struct.pack('<HHHB',*f.vertices,f.material_index)
 models[name]=[len(m.vertices),palette,base64.b64encode(buf).decode()]
 print(name,len(m.loop_triangles))
# Shared crown, separate flowering and fruiting overlays.
start(12)
branch(V((0,0,-.06)),V((.05,0,1.27)),.071,.023)
for i in range(9):
 a=i*2.4;z=.34+i*.109
 blade(V((.04*z,0,z)),a,.52-.025*i,.154-.006*i,.12+.014*i,[0x258657,0x77ba39,0xb5d84d][i%3])
for i in range(6):blade(v(i,.1,.02),i,.14,.045,.12,0x85ab39)
for i in range(4):puff(v(i*1.571,.285,.024),.129,.076,.055,0xb5a489)
pack('seedling')
start(14);knot,fork=treeBase(.89)
green=[0x185e46,0x238349,0x408f40,0x62b343,0x95c947]
fruit=[]
puff(fork+up*.65,1.05,1,.9,green[1],1)
for i in range(8):
 a=i*tau/8+.15;h=1.94+.17*sin(i*3.6);end=v(a,.94,h)
 branch(knot if i%2 else fork,end,.105,.054,0x956138)
 puff(end,.65,.61,.61,green[1+i%2])
 for j in [-1,1]:
  t=a+j*.202
  puff(v(t,1.032,h+.238),.47,.52,.45,green[2+(i+j+1)%3])
  fruit.append((v(t,1.469,h+.048+j*.165),t))
  blade(v(t,1.334,h+.32),t+.26,.35,.095,.13,green[4])
 puff(v(a,.632,h+.697),.587,.62,.59,green[2+i%3])
puff(V((0,0,2.977)),.694,.622,.532,green[4])
for i in range(12):
 a=i*2.4;p=v(a,.34+.13*sin(a*4),.023)
 blade(p,a,.18,.048,.17+.08*sin(i),green[2+i%3])
 if i%3==0:puff(v(a,.52,.051),.142,.108,.091,0xb5a489)
pack('citrus')
start(5)
for p,a in fruit:
 for j in range(2):
  ctr=p+v(a+pi/2,.184*j,.305*j)+v(a,.105)
  for i in range(5):
   t=i*tau/5+.45*j
   x=v(a+pi/2,1)*sin(t)+up*cos(t);y=v(a+pi/2,1)*cos(t)-up*sin(t)
   q=ctr+x*.077
   add([ctr,q+y*.066,ctr+x*.149+v(a,.02),q-y*.066,q+v(a,.056)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4),(0,3,2,1)],0xfffbed if i%2 else 0xfff1cb)
  puff(ctr+v(a,.048),.052,.052,.05,0xffae13)
pack('blossom')
start(6)
for i,(p,a) in enumerate(fruit):
 r=rnd(.186,.232)
 branch(p+up*.137,p+up*.32-v(a,.145),.014,.018,0x638433,4)
 puff(p,r,r,r*.982,0xff8210 if i%3 else 0xffac13,1,.024)
 blade(p+up*(r-.01),a+1.2,.285,.106,.096,0x508829)
 blade(p+up*r,a-1.14,.204,.082,.082,0xa5ca32)
pack('oranges')
# Autumn canopy uses a neutral palette for game instance tinting.
start(22);knot,fork=treeBase(1.17)
for i in range(7):
 a=i*tau/7;h=2.348+.25*sin(i*2.63);el=v(a,.76,h-.43)
 branch(knot if i%2 else fork,el,.142,.098,0x907665)
 branch(el,v(a,1.11,h+.23),.1,.049,0xac8261,4)
 puff(v(a,1,h),.828,.745,.634,0xd98456 if i%2 else 0xe9ae78)
 for j in [-1,1]:
  t=a+.24*j
  puff(v(t,1.204,h+.344),.575,.51,.423,0xffd69a if j==1 else 0xf6c583)
  blade(v(t,1.562,h+.33),t,.254,.085,.128,0xfff9ca)
 puff(v(a,.644,h+.82),.719,.71,.659,0xffeba9 if i%2 else 0xffefc7)
puff(V((-.18,0,3.625)),.79,.77,.646,0xfff9c9)
pack('roundTree',0xffb161)
start(3)
branch(V((0,0,-.21)),V((0,0,3.69)),.219,.064,0x764a31,7)
for i in range(5):
 n=16;z=.91+i*.633;w=1.39-.207*i;h=1.54-i*.12
 for snow in [False,True]:
  pts=[];faces=[]
  for j in range(n):
   a=j*tau/n+i*1.31;lobes=j%2;d=.984-.326*lobes+.041*sin(j*3.12+i)
   p=v(a,w*d,z+h*(.106*lobes+.033*sin(j*3+i)))
   if snow:p=p*.838+up*(z*.162+.35+.062*sin(j*1.27+i))
   pts.append(p)
  pts+=[v(i,.03,z+(.235 if snow else .067)),v(i,.047,z+h+(.065 if snow else 0))]
  for j in range(n):faces.extend([(j,(j+1)%n,n+1),(j,n,(j+1)%n)])
  add(pts,faces,([0xc6e0ed,0xe6f4ff,0xfafaf1,0xfafaf1,0xfffef9] if snow else [0x103f41,0x175a50,0x16705f,0x218766,0x499f71])[i])
 for j in range(4 if i<3 else 0):
  a=j*pi/2+i*1.31
  puff(v(a,w*.78,z+.025),.072,.072,.131,0xb06931)
pack('pine')
start(4)
for j in range(7):
 a=j*2.4
 puff(v(a,.56 if j<5 else .17,.39 if j<5 else .77),.52,.411,.417,0xbad58d if j<5 else 0xf9f7b9)
for j in range(5):
 a=j*1.2566
 puff(v(a,.72,.708),.079,.079,.082,0xff7122)
pack('bush',0x9fc46f)
(D/'valley-trees.js').write_text((D/'template.js').read_text().replace('TREE_DATA',json.dumps(models,separators=(',',':'))))
sc.render.engine='CYCLES';sc.cycles.samples=6;sc.cycles.use_denoising=False;sc.cycles.max_bounces=2
sc.render.resolution_x=1680;sc.render.resolution_y=820;sc.render.resolution_percentage=100
sc.view_settings.view_transform='Khronos PBR Neutral'
sc.world=bpy.data.worlds.new('Sky');sc.world.color=(.53,.67,.85)
bpy.ops.mesh.primitive_plane_add(size=150)
m=bpy.data.materials.new('Green');m.diffuse_color=(.33,.492,.164,1);bpy.context.object.data.materials.append(m)
def aim(o,p):o.rotation_euler=(V(p)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.light_add(type='SUN',rotation=(.55,-.55,-.35));sun=bpy.context.object.data;sun.energy=2.9;sun.angle=.2
bpy.ops.object.camera_add(location=(0,-23,9.6));cam=sc.camera=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=12.7;aim(cam,(0,0,2))
for key,x,y in [('pine',-4,1.1),('roundTree',3.8,1.05),('citrus',-.25,-.63),('oranges',-.25,-.63),('bush',-2.83,-1.6)]:
 objects[key].location=(x,y,0)
objects['seedling'].location=(2.25,-1.5,0);objects['blossom'].location=(11,0,0)
ob=objects['citrus'].copy();sc.collection.objects.link(ob);ob.location=(11,0,0)
sc.render.filepath=str(D/'Cay-tren-dia-hinh.png')
bpy.ops.wm.save_as_mainfile(filepath=str(D/'Cay-cam-va-rung.blend'),compress=True)
bpy.ops.render.render(write_still=True)
for o in objects.values():o.hide_render=True
ob.hide_render=True
for i,k in enumerate(['seedling','citrus','blossom','oranges']):
 x=[-5,-2.46,1.13,4.72][i]
 for part in ([k] if i<2 else ['citrus',k]):
  ob=objects[part].copy();sc.collection.objects.link(ob);ob.location=(x,0,0);ob.hide_render=False
cam.data.ortho_scale=13.8;aim(cam,(.45,0,1.65));sc.render.resolution_y=586
sc.render.filepath=str(D/'Bon-giai-doan-cay-cam.png');bpy.ops.render.render(write_still=True)
