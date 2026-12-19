# Blender 4.3: blender -b -t 4 -P trees.py
import bpy,bmesh,random,math,struct,base64,json
from mathutils import Vector as V
from math import sin,cos,tau
from pathlib import Path
out=Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
mat=bpy.data.materials.new('Màu hoa và lá');mat.use_nodes=True
nd=mat.node_tree.nodes; c=nd.new('ShaderNodeVertexColor');c.layer_name='paint'
mat.node_tree.links.new(c.outputs[0],nd['Principled BSDF'].inputs[0])
bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1)
bm.verts.index_update();ico=[p.co.copy() for p in bm.verts];tri=[[v.index for v in f.verts] for f in bm.faces];bm.free()
rand=random.Random(36);R=rand.uniform
def polar(a,r,h):return V((cos(a)*r,sin(a)*r,h))
def patch(points,faces,col):
 i=len(verts);verts.extend(points);faceset.extend([tuple(i+k for k in f) for f in faces]);colors.extend([col]*len(faces))
def leaf(p,w,h,col,deep=1):
 patch([p+V((v.x*w,v.y*w*deep,v.z*h))*R(.82,1.13) for v in ico],tri,col)
def limb(p,q,r,s,col,n=6):
 ax=(q-p).normalized();u=ax.orthogonal().normalized();v=ax.cross(u)
 patch([o+(u*cos(t*tau/n)+v*sin(t*tau/n))*d for o,d in [(p,r),(q,s)] for t in range(n)],[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],col)
def star(p,r,a,col):
 u=polar(a+1.57,1,0);v=polar(a,-.62,.78);normal=u.cross(v)
 patch([p+normal*.03]+[p+(u*cos(i*tau/10)+v*sin(i*tau/10))*r*(1 if i%2 else .48) for i in range(10)],[(0,i+1,(i+1)%10+1) for i in range(10)],col)
 leaf(p+normal*.05,r*.24,r*.18,0xffda59)
models=[]
for k,name in enumerate(['Lộc vừng','Phượng vĩ','Bằng lăng']):
 verts=[];faceset=[];colors=[];buds=[]
 bark=[0x744536,0x643e34,0x947061][k]
 green=[[0x1b5946,0x287555,0x438848,0x75ac47,0xa2ca57],[0x245643,0x347444,0x509138,0x8cbf44,0xb3d957],[0x23584c,0x35745a,0x438a5a,0x6baa56,0x9cc95f]][k]
 pink=[[0xbe183a,0xe5284b,0xff5968,0xff9494],[0xbb2022,0xe93319,0xff521a,0xff8927],[0x783194,0x9a43cb,0xc76bea,0xe7abff]][k]
 for i in range(7):limb(polar(i*.898,.88,.63),V((0,0,1.23)),.065,.24,bark,5)
 base=V((0,0,.54));knot=V((-.21,.05,1.95));fork=V((.13,0,2.85))
 limb(base,knot,.46,.33,bark,9);limb(knot,fork,.36,.285,bark,8)
 for j in range(12):
  a=j*2.4;rad=[2.05,2.53,1.8][k]*(1 if j<7 else .5 if j<11 else .07)
  h=[4.76,5.04,4.94][k]+R(-.26,.22)+(0 if j<7 else [.95,.58,1.31][k] if j<11 else [1.65,1.05,2.25][k])
  top=polar(a,rad,h);elbow=polar(a-.24,rad*.59,h-1.13);origin=knot if j in [0,2,5] else fork
  limb(origin,elbow,.21,.135,bark);limb(elbow,top,.15,.066,bark)
  w=[1.37,1.48,1.14][k];depth=[.95,.59,1.07][k]
  leaf(top,w,depth,green[1+j%2])
  for l in range(4):
   t=a+l*1.57;tip=top+polar(t,w*.62,R(.06,.43))
   leaf(tip,w*.7,depth*.82,green[2+(j+l)%2])
   if l==0:limb(elbow,tip,.105,.042,bark,5)
   buds.append((tip,t))
   if k==0:
    if j<10:
     p=tip+polar(t,.42,-.34)
     for b in range(5):
      q=p+polar(t+b*.6,.08,-.32)
      limb(p,q,.022,.016,0xbc4c47,3);leaf(q,.106 if b<4 else .066,.172,pink[(b+j+l)%3],.88);p=q
   elif k==1:
    p=tip+polar(t,.18,.44)
    leaf(p,.64,.37,pink[1+(l+j)%2]);leaf(p+polar(t,.45,-.15),.41,.31,pink[l%3])
   else:
    p=tip+polar(t,.42,.58)
    for b in range(3):leaf(p+polar(t,.12*b,.33*b),.51-.105*b,.45-.06*b,pink[1+(b+j%2)%3])
 cutoff=len(faceset)
 for i,(tip,t) in enumerate(buds):
  leaf(tip+polar(t,.56,.38),.34,.16,green[4],.65)
  if k==0 and i<40:
   for j in range(4):
    p=tip+polar(t,.57,-.73-j*.318)
    star(p,.135,t,pink[2+j%2])
  elif k:
   for j in range(3):
    p=tip+polar(t+(j-1)*.39,.96 if k==1 else .84,.39+.12*(j%2) if k==1 else .65+j*.26)
    star(p,.22 if k==1 else .193,t,pink[(2+j)%4])
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faceset);mesh.update()
 tree=bpy.data.objects.new(name,mesh);scene.collection.objects.link(tree);tree.location.x=(k-1)*8
 mesh.materials.append(mat);attr=mesh.color_attributes.new(name='paint',type='BYTE_COLOR',domain='CORNER')
 palette=list(dict.fromkeys(colors))
 for f,col in zip(mesh.polygons,colors):
  rgb=[((col>>t)&255)/255 for t in (16,8,0)]
  for i in f.loop_indices:attr.data[i].color_srgb=(*rgb,1)
 mesh.calc_loop_triangles();payload=bytearray()
 for p in mesh.vertices:
  x,y,z=p.co;payload+=struct.pack('<hhh',round(x*500),round(z*500),round(-y*500))
 low=0
 for f in mesh.loop_triangles:
  payload+=struct.pack('<HHHB',*f.vertices,palette.index(colors[f.polygon_index]))
  if f.polygon_index<cutoff:low+=1
 models.append([len(verts),low,palette,base64.b64encode(payload).decode()])
 print(name,len(verts),low,len(mesh.loop_triangles))
(out/'models.json').write_text(json.dumps(models,separators=(',',':')))
(out/"campus-bloom.js").write_text((out/"model.js").read_text().replace("MODELS",(out/"models.json").read_text()))
scene.render.engine='CYCLES';scene.cycles.use_denoising=False;scene.cycles.samples=6;scene.cycles.max_bounces=2
scene.render.resolution_x=1800;scene.render.resolution_y=760;scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Sky');scene.world.color=(.64,.75,.88);scene.view_settings.view_transform='Khronos PBR Neutral'
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,.6));floor=bpy.data.materials.new('Meadow');floor.diffuse_color=(.29,.48,.21,1);bpy.context.object.data.materials.append(floor)
bpy.ops.object.camera_add(location=(0,-31,10));cam=scene.camera=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=25.5;cam.rotation_euler=(V((0,0,4.15))-cam.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.light_add(type='SUN',rotation=(.42,-.52,-.36));sun=bpy.context.object.data;sun.energy=3;sun.angle=.15
scene.render.filepath=str(out/'Hoa-san-truong.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Hoa-san-truong.blend'),compress=True)
bpy.ops.render.render(write_still=True)
