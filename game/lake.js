// Hồ thượng nguồn. Giá và xác suất dùng chung cho bảng cá, lượt câu và chợ.
export const species={
  caDiec:{n:'Cá diếc',ic:'🐟',sell:2,weight:54,size:.72,color:0x9fdcce},
  caChep:{n:'Cá chép đỏ',ic:'🐠',sell:5,weight:30,size:1,color:0xff763a},
  caTram:{n:'Cá trắm lớn',ic:'🐟',sell:12,weight:13,size:1.38,color:0x57bead},
  caVang:{n:'Cá chép vàng khổng lồ',ic:'🐠',sell:35,weight:3,size:1.82,color:0xffc326}
};
export function roll(random=Math.random){
  let p=random()*100;
  for(const [key,f] of Object.entries(species))if((p-=f.weight)<0)return key;
  return 'caDiec';
}
export function landFish(F,key,day){
  if(!Object.hasOwn(species,key))throw Error('Unknown fish');
  if(F.angler?.day!==day)F.angler={day,n:0};
  F.pr[key]=(Number(F.pr[key])||0)+1;
  const bonus=++F.angler.n===3?10:0;
  F.x+=bonus;
  return bonus;
}
export function castAt(now,random=Math.random){
  const bite=now+4200+random()*5300;
  return {now,bite,end:bite+2300,key:roll(random),x:random()*3-1.5,z:112.6+random()*1.6};
}
export function phase(c,t){
  if(c.reel!=null)return t-c.reel>=1050?'land':'reel';
  return t>=c.end?'miss':t>=c.bite?'bite':t-c.now<1000?'cast':'wait';
}

// Bến bên trái và sàn thả câu phía trước. Tọa độ dùng chung với va chạm.
export function onPier(x,z){
  return (Math.abs(x)<=1.48&&z>=100&&z<=104) ||
    (x>=-6.9&&x<=2.45&&z>=103.9&&z<=108.5);
}
export const deckY=level=>level+1.97;
export function makeLake(T,geometry,water,level,low){
  const root=new T.Group(),V=(...v)=>new T.Vector3(...v);
  const up=V(0,1,0),tau=Math.PI*2;
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const deck=deckY(level),pine=0x154556,red=0xa64224,gold=0xffb544,wood=0x85482e;
  let parts=[];
  function put(g,c,x,y,z,rx=0,ry=0,rz=0){
    parts.push({g,c,m:new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)).setPosition(x,y,z)});
  }
  function beam(a,b,r,c,end=r,n=7){
    const d=b.clone().sub(a);
    parts.push({g:new T.CylinderGeometry(end,r,d.length(),n),c,
      m:new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize())).setPosition(a.clone().lerp(b,.5))});
  }
  function oval(x,y,z,w,h,l,c,rz=0,ry=0,rx=0){
    put(new T.SphereGeometry(1,low?6:8,low?4:5).scale(w,h,l),c,x,y,z,rx,ry,rz);
  }
  const box=(x,y,z,w,h,l,c)=>put(new T.BoxGeometry(w,h,l),c,x,y,z);
  function finish(material=mat,parent=root){
    const mesh=new T.Mesh(geometry(parts),material);
    parts=[];parent.add(mesh);return mesh;
  }
  const cx=-4.33,cz=106.2;
  for(let i=0;i<22;i++){
    const wide=i>=10, z=wide?103.9+(i-9.5)*4.6/12:100.2+i*.4;
    box(wide?-2.225:0,deck-.10,z,wide?9.35:2.96,.20,wide?.377:.394,[0xd98b49,0xf1ad66,0xe99e57][i%3]);
  }
  for(const x of [-6.62,-2.12,2.23])for(const z of [104.13,108.26]){
    beam(V(x,deck-2,z),V(x,deck+.57,z),.134,wood);
    for(const y of [.18,.26,.5])beam(V(x,deck+y,z),V(x,deck+y+.05,z),.148,gold);
  }
  for(const x of [-1.31,1.31]){
    beam(V(x,deck+.67,100.3),V(x,deck+.67,103.86),.066,red);
    for(const z of [100.3,102.1,103.86])beam(V(x,deck-.72,z),V(x,deck+.75,z),.092,wood);
  }
  for(const x of [-6.5,-2,1.98])for(let j=0;j<6;j++){
    const z=104.48+j*.69;
    beam(V(x,deck,z),V(x,deck+.014,z),.033,pine,.033,5);
  }
  // Chòi lục giác, hai tầng ngói men, sống mái cong và lồng đèn.
  const at=(a,r,y)=>V(cx+r*Math.cos(a),deck+y,cz+r*Math.sin(a));
  const lamps=[];
  for(let i=0;i<6;i++){
    const a=tau*i/6,b=a+tau/6;
    beam(at(a,2.13,0),at(a,2.13,2.94),.122,red);
    for(const h of [.16,.31,2.46,2.68])beam(at(a,2.13,h),at(a,2.13,h+.1),.156,h===2.68?pine:gold);
    for(const h of [2.63,2.8])beam(at(a,2.13,h),at(b,2.13,h),.113,wood);
    if(i!==4&&i!==5&&i!==0)for(const h of [.28,.66])beam(at(a,2.13,h),at(b,2.13,h),.072,red);
    for(const [r,h,rise] of [[3,2.91,1.44],[1.48,4.04,.97]]){
      const p=(u,k)=>{
        const v=at(a,r*k,0).lerp(at(b,r*k,0),u);
        v.y=deck+h+rise*(1-k)**1.7+.28*k**3*(2*u-1)**4;
        return v;
      };
      for(let j=0;j<6;j++){
        const u=j/6,v=(j+1)/6;
        for(let m=1;m<=4;m++){
          const k=m/4,l=k-.25;
          const arr=[p(u,k),p(v,k),p(u,l),p(v,l)];
          const g=new T.BufferGeometry().setFromPoints(arr);
          g.setIndex(m===1?[0,1,2]:[0,1,2,2,1,3]);g.computeVertexNormals();
          parts.push({g,c:[0x137173,0x218a83,0x309a8c][j%3]});
          if(j%2===0)beam(p(u,k),p(u,l),j?.025:.045,j?0x68c6ac:gold,undefined,5);
        }
        beam(p(u,1),p(v,1),.082,pine);
        beam(p(u,1).add(V(0,-.087,0)),p(v,1).add(V(0,-.087,0)),.032,gold);
      }
      beam(p(0,1),at(a,r+.23,h+.53),.088,gold,.012);
    }
    const v=at(a,2.54,2.25);
    beam(v.clone().add(V(0,-.61,0)),v.clone().add(V(0,.78,0)),.028,red);
    for(const s of [-1,1])oval(v.x,v.y+s*.25,v.z,.14,.064,.14,gold);
    lamps.push(v);
  }
  beam(at(0,0,4.9),at(0,0,5.56),.125,gold,.014);
  oval(cx,deck+5.16,cz,.173,.188,.173,gold);
  // Thúng cá, ghế gỗ và các cần tre tựa cột.
  for(const z of [105,106,107]){
    beam(V(-5.45,deck,z),V(-5.45,deck+.4,z),.116,wood);
  }
  box(-5.45,deck+.42,106,.61,.14,2.61,0xe89443);
  for(const x of [-2.88,-3.67]){
    beam(V(x,deck,107.27),V(x,deck+.57,107.27),.28,0xc68335,.41,12);
    for(const h of [.12,.33,.55])beam(V(x,deck+h,107.27),V(x,deck+h+.044,107.27),.31+h*.22,wood);
    oval(x,deck+.58,107.27,.36,.02,.36,0x23515b);
    beam(V(x,deck+.12,107.27),V(x+.83,deck+2.53,107.58),.035,gold,.012);
  }
  finish().receiveShadow=true;
  for(const v of lamps){
    oval(v.x,v.y,v.z,.217,.294,.217,0xff592b);
    oval(v.x,v.y,v.z,.226,.117,.226,0xffc554);
  }
  finish(glow);
  // Ven bờ: cụm sen hai lớp, lá nổi và cỏ đuôi mèo.
  for(let j=0;j<34;j+=low?2:1){
    const a=.44+j*.147;
    const r=1+.06*Math.sin(3*a)+.046*Math.sin(5*a);
    const x=Math.cos(a)*27*r,z=124+Math.sin(a)*18*r;
    if((Math.abs(x)<8&&z<112)|| (x>23&&Math.abs(z-124)<5))continue;
    for(let k=0;k<(low?3:4);k++){
      const u=x+Math.sin(k*4+j)*.88,v=z+Math.cos(k*4+j)*.84;
      put(new T.CylinderGeometry(.49,.42,.034,10,1,false,k,5.8),k%2?0x5ba657:0x85c750,u,water+.04+k*.011,v);
      if(k===0 && j%3!==0){
        for(let i=0;i<10;i++){
          const b=tau*i/10;
          oval(u+.131*Math.cos(b),water+.19,v+.131*Math.sin(b),.197,.092,.082,i%2?0xff7e9c:0xffdad4,.55,-b);
        }
        oval(u,water+.261,v,.117,.103,.117,0xffcb49);
      }
      if(j%2===0){
        const tip=V(u+.22*Math.sin(j+k),water+.64+k*.22,v);
        beam(V(u,water-.2,v),tip,.034,0x70a947,.019,5);
        beam(tip,tip.clone().add(V(.04,.27,0)),.071,0xab6237,.054,6);
      }
    }
  }
  finish();
  // Hai lưới dùng chung cho đàn cá. Đuôi vẫy độc lập quanh cuống.
  const count=low?15:32;
  function schoolMesh(){
    const m=new T.InstancedMesh(geometry(parts),mat,count);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;
    parts=[];root.add(m);return m;
  }
  oval(0,0,0,.209,.178,.56,0xffffff);
  oval(0,.102,.177,.149,.074,.127,0xff9b62);
  oval(0,.162,-.119,.041,.104,.199,0xffb059);
  for(const s of [-1,1]){
    oval(s*.148,.067,.301,.042,.043,.042,0x152136);
    oval(s*.214,.012,.031,.135,.028,.073,0xffdfa2,0,s*.52);
  }
  const bodies=schoolMesh();
  for(const s of [-1,1])oval(s*.076,0,-.148,.086,.064,.215,0xffdfb0,0,-s*.48);
  const tails=schoolMesh();
  const shoal=Array.from({length:count},(_,i)=>{
    const a=Math.random()*tau,k=Math.random()*.73;
    const fish=species[roll()];
    bodies.setColorAt(i,new T.Color(fish.color));tails.setColorAt(i,new T.Color(fish.color));
    return {x:i<8?Math.random()*13-6.5:24*k*Math.cos(a),z:i<8?113+Math.random()*4:124+16*k*Math.sin(a),
      a,rate:(.22+Math.random()*.35)*(i%2?1:-1),r:1+Math.random()*2,size:fish.size};
  });
  const obj=new T.Object3D();
  let lastColor;
  const rod=new T.Group();root.add(rod);
  for(let i=0;i<6;i++){
    const point=k=>V(0,-.015*k*k,k*.51-.28);
    beam(point(i),point(i+1),.047-.005*i,i?0xe8a33d:wood,.042-.005*i);
    beam(point(i),point(i+.083),.05-.005*i,pine);
  }
  oval(0,-.102,.032,.082,.107,.09,gold);
  finish(mat,rod);
  const buoy=new T.Group();root.add(buoy);
  oval(0,0,0,.104,.124,.104,0xff3b29);oval(0,.061,0,.098,.048,.098,0xfff9dd);
  beam(V(0,0,0),V(0,.343,0),.026,0xffab28);
  finish(glow,buoy);
  const line=new T.Line(new T.BufferGeometry().setFromPoints([V(),V(),V()]),new T.LineBasicMaterial({color:0xfff7be}));
  line.frustumCulled=false;root.add(line);
  const ring=new T.Mesh(new T.RingGeometry(.96,1,32),new T.MeshBasicMaterial({color:0xe2fffa,transparent:true,depthWrite:false,side:T.DoubleSide}));
  ring.rotation.x=-Math.PI/2;ring.renderOrder=4;root.add(ring);
  const tip=V(),spot=V(),start=V();
  const posed=[];
  function restore(){
    for(const [bone,q] of posed)bone.quaternion.copy(q);
    posed.length=0;
  }
  function hide(){
    restore();
    for(const o of [rod,buoy,line,ring])o.visible=false;
  }
  hide();
  function tick(t,c,hero,player){
    const time=t*.001,stage=c&&phase(c,t);
    if(!c)hide();
    else{
      const bite=stage==='bite',reel=stage==='reel'||stage==='land';
      const pull=reel?Math.min(1,(t-c.reel)/1050):0;
      const wind=Math.min(1,Math.max(0,1-(t-c.now)/710));
      const angle=.32+1.55*Math.sin(Math.PI*wind)+1.13*Math.sin(pull*2.27)+.036*Math.sin(time*4)-(bite?.135:0);
      const hand=pose(T,hero,player,angle,posed);
      rod.visible=line.visible=buoy.visible=true;
      rod.position.copy(hand);rod.rotation.set(-angle,player.rotation.y,0,'YXZ');
      tip.set(0,-.54,2.78).applyQuaternion(rod.quaternion).add(hand);
      const f=Math.min(1,Math.max(0,(t-c.now-340)/660));
      spot.set(c.x,water+(bite?-.114:.094)+.044*Math.sin(time*(bite?27:4)),c.z);
      spot.lerp(tip,1-f);spot.y+=4*f*(1-f);
      start.copy(player.position);start.y+=1.32;start.z+=.85;
      spot.lerp(start,pull);spot.y+=6*pull*(1-pull);
      buoy.position.copy(spot);
      ring.visible=f===1&&!reel;
      ring.position.set(c.x,water+.044,c.z);
      const wave=(time*(bite?2.7:.82))%1;
      ring.scale.setScalar(.19+wave*(bite?1.22:.71));
      ring.material.opacity=1-wave;
      const p=line.geometry.attributes.position;
      p.setXYZ(0,tip.x,tip.y,tip.z);p.setXYZ(1,(spot.x+tip.x)/2,(spot.y+tip.y)/2-.17,(spot.z+tip.z)/2);
      p.setXYZ(2,spot.x,spot.y,spot.z);p.needsUpdate=true;
    }
    for(let i=0;i<count;i++){
      const v=shoal[i],a=v.a+time*v.rate;
      let x=v.x+v.r*Math.cos(a),z=v.z+v.r*.78*Math.sin(a),y=water-.22+.059*Math.sin(a*4);
      let dir=Math.atan2(-v.rate*Math.sin(a),v.rate*.78*Math.cos(a)),size=v.size;
      if(i===0){
        const fish=c?species[c.key]:species.caChep;
        if(lastColor!==fish.color){
          const color=new T.Color(fish.color);
          bodies.setColorAt(0,color);tails.setColorAt(0,color);
          bodies.instanceColor.needsUpdate=tails.instanceColor.needsUpdate=true;
          lastColor=fish.color;
        }
        size=fish.size;
        if(c){
          const remain=Math.max(0,(c.bite-t)*.001);
          x=c.x+remain*.56*Math.sin(remain);z=c.z+remain*.73;
          y=water-.21*size+.055*Math.sin(time*4);
          dir=Math.PI+Math.atan(.76*(Math.sin(remain)+remain*Math.cos(remain)));
          if(c.reel!=null){x=spot.x;z=spot.z;y=spot.y-.22;}
        }
      }
      obj.position.set(x,y,z);obj.rotation.set(c&&i===0&&c.reel!=null?-1.33:0,dir,0,'YXZ');
      obj.scale.setScalar(size);obj.updateMatrix();bodies.setMatrixAt(i,obj.matrix);
      obj.translateZ(-.45*size);obj.rotateY(.53*Math.sin(time*9+i));obj.updateMatrix();tails.setMatrixAt(i,obj.matrix);
    }
    bodies.instanceMatrix.needsUpdate=tails.instanceMatrix.needsUpdate=true;
  }
  return {root,tick,hide,restore};
}

// Xoay cánh tay và cẳng tay theo hướng cần câu trong hệ tọa độ nhân vật.
function pose(T,hero,player,angle,posed){
  const rig=hero.object,vec=(...v)=>new T.Vector3(...v);
  const b=hero.bones||{};
  const upper=b.rightUpperArm||b.upperarmr||b.armR||rig.getObjectByName('h_rightUpperArm');
  const lower=b.rightLowerArm||b.lowerarmr||b.foreR||rig.getObjectByName('h_rightLowerArm');
  const hand=b.rightHand||b.handr||b.handR||rig.getObjectByName('h_rightHand');
  if(!upper||!lower||!hand){
    rig.rotation.x=.09-angle*.11;
    return player.localToWorld(vec(-.31,1.18+.22*Math.sin(angle),.45));
  }
  function aim(bone,child,dir){
    const a=bone.getWorldPosition(vec()),v=child.getWorldPosition(vec()).sub(a).normalize();
    const delta=new T.Quaternion().setFromUnitVectors(v,dir.applyQuaternion(player.quaternion).normalize());
    const q=bone.getWorldQuaternion(new T.Quaternion()).premultiply(delta);
    posed.push([bone,bone.quaternion.clone()]);
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));
  }
  aim(upper,lower,vec(-.19,-.94+.61*angle,.56));
  aim(lower,hand,vec(.15,Math.sin(angle),Math.cos(angle)));
  return hand.getWorldPosition(vec());
}
