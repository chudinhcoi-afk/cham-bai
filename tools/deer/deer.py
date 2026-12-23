# blender -b -t 4 -P deer.py
import bpy,bmesh,math,json,struct,base64
from mathutils import Vector as V, Euler
from math import sin,cos,pi,tau
from pathlib import Path
D=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene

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
# Hệ trục game: Y cao, Z về phía mõm. Điểm gốc từng phần là khớp quay.
fur=0xc97136;rust=0x944024;warm=0xe9964c;milk=0xffebbe;white=0xfff7dd
hoof=0x422439;ink=0x241627;velvet=0x70351e;peach=0xf69678
both=(-1,1)
group('body',(0,0,0))
oval(fur,(0,1.084,-.04),(.356,.424,.824),n=12,h=8)
oval(milk,(0,.897,-.015),(.307,.252,.642),n=10)
oval(fur,(0,1.142,.428),(.32,.403,.347),n=10)
oval(milk,(0,1.086,-.648),(.249,.288,.21))
oval(rust,(0,1.45,-.07),(.112,.056,.479))
for s in both:
 for i in range(8):
  z=-.572+i*.119;y=1.224+.084*(i%2)
  x=.357*math.sqrt(1-((z+.04)/.824)**2-((y-1.084)/.424)**2)
  oval(milk,(s*x,y,z),(.026,.038,.05),(0,-s*z*.41,-s*.41),6,3)
 for i in range(4):
  z=-.47+.176*i
  oval(white,(s*.354*math.sqrt(1-((z+.04)/.824)**2),1.126,z),(.019,.025,.038),n=5,h=3)
finish()
group('tail',(0,0,0))
oval(milk,(0,.027,-.148),(.109,.123,.202),(.14,0,0))
oval(fur,(0,.074,-.154),(.103,.094,.182),(.14,0,0))
finish()
# Cổ thu nhỏ ở gáy, bờm và yếm trắng.
group('neck',(0,0,0))
rod(fur,(0,-.04,0),(0,.96,0),.263,.163,10)
rod(milk,(0,-.04,.136),(0,.91,.091),.152,.095,8)
rod(rust,(0,.08,-.186),(0,.82,-.142),.079,.065)
finish()
group('head',(0,0,0))
oval(fur,(0,.024,.084),(.268,.288,.309),n=12,h=7)
oval(milk,(0,-.116,.206),(.219,.148,.267))
plume([(0,.016,.207,.193,.179),(0,-.079,.41,.148,.14),(0,-.136,.56,.118,.084)],warm,9)
oval(milk,(0,-.168,.438),(.136,.087,.16))
oval(ink,(0,-.107,.562),(.113,.078,.065))
oval(0xffe1ce,(-.041,-.066,.606),(.027,.012,.009),n=5,h=3)
for s in both:
 # Tai hình lá, lòng tai hồng và viền mắt sáng.
 plume([(s*.127,.161,.018,.051,.046),(s*.354,.276,-.006,.129,.072),(s*.545,.406,-.018,.013,.01)],fur,7)
 oval(peach,(s*.356,.279,.051),(.152,.064,.033),(0,0,s*.51))
 oval(milk,(s*.211,.049,.245),(.091,.108,.062),(0,s*.715,0))
 oval(ink,(s*.224,.064,.264),(.073,.092,.059),(0,s*.715,0))
 bead(white,(s*.245,.102,.312),.023)
 oval(rust,(s*.185,.178,.221),(.069,.016,.038),(0,s*.68,-s*.24),6,3)
 oval(peach,(s*.222,-.042,.236),(.047,.021,.036),(0,s*.64,0),6,3)
oval(warm,(0,.259,.169),(.137,.096,.101),(.18,0,-.58))
finish()
group('rack',(0,0,0))
for s in both:
 def tine(seq):
  plume([(s*x,y,z,r,r,milk if r<.02 else velvet) for x,y,z,r in seq],velvet,7)
 tine([(.129,.21,.058,.066),(.191,.476,.02,.061),(.359,.666,-.071,.048),(.469,.869,-.154,.037),(.484,1.067,-.134,.008)])
 tine([(.187,.442,.019,.042),(.17,.582,.131,.028),(.157,.737,.167,.007)])
 tine([(.313,.601,-.05,.043),(.31,.812,.011,.032),(.25,.968,.048,.007)])
 tine([(.398,.744,-.112,.036),(.593,.829,-.135,.024),(.703,.998,-.124,.008)])
 bead(0x9d6139,(s*.155,.315,.041),.076)
finish()
for front in [True,False]:
 group('fore' if front else 'hind',(0,0,0))
 oval(fur,(0,-.112,0),(.114,.233,.127) if front else (.142,.286,.184),(.16,0,0))
 z=.039 if front else -.111
 plume([(0,-.149,0,.103,.113),(0,-.494,z,.059,.075),(0,-.865,-.022,.041,.047,0xa7532d),(0,-.964,.024,.047,.051,0x683529)],fur,7)
 rod(hoof,(0,-.934,.018),(0,-1.028,.042),.063,.077,7)
 finish()
target=D.parent.parent/'game'/'deer.js'
target.write_text((D/'template.js').read_text().replace('DEER_DATA',json.dumps(data,separators=(',',':'))))
