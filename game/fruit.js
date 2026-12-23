// Cây dại dùng chung vị trí ở mọi khối. Giữ thứ tự trong mỗi hàng khi sửa bản đồ.
export const fruit={
  dao:{n:'Đào',ic:'🍑',sell:4,season:'Xuân',color:0xff8981,leaf:[0x518b57,0x82bc58,0xaad86b],
    spots:[[23,1],[-89,-33],[-1,69],[105,41],[13,-45],[27,101],[79,-19],[-51,-43]]},
  xoai:{n:'Xoài',ic:'🥭',sell:3,season:'Hạ',color:0xffbe1c,leaf:[0x176653,0x338963,0x76b953],
    spots:[[-35,17],[91,-49],[-71,17],[-29,107],[45,-29],[-87,77],[33,69],[-59,-105]]},
  tao:{n:'Táo',ic:'🍎',sell:4,season:'Thu',color:0xf2313d,leaf:[0x648733,0x95b936,0xc3d94f],
    spots:[[-17,-43],[91,69],[-7,-73],[-105,-1],[-55,-19],[75,97],[-67,53],[-31,-93]]},
  quyt:{n:'Quýt',ic:'🍊',sell:3,season:'Đông',color:0xff7916,leaf:[0x12604e,0x248660,0x6cc451],
    spots:[[35,39],[-71,-71],[71,21],[-43,79],[-35,49],[75,-83],[-31,-61],[57,45]]}
};
const keys=Object.keys(fruit);
export const trees=keys.flatMap((key,i)=>fruit[key].spots.map(([x,z],index)=>({key,x,z,index,offset:i*3})));
const interval=15*60*1000;
export const slot=ms=>Math.floor(ms/interval);
export const peak=ms=>keys[Math.floor(((new Date(ms+7*3600000).getUTCMonth()+11)%12)/3)];
// Giờ Việt Nam. Xuân từ tháng 2, hạ từ tháng 5, thu từ tháng 8, đông từ tháng 11.
function order(tree,F,ms){
  const saved=F?.picked?.[tree.key];
  const ids=typeof saved==='string'&&saved.length===8&&[...saved].sort().join('')==='01234567'?saved:'01234567';
  const start=(slot(ms)+tree.offset)%8;
  return ids.slice(start)+ids.slice(0,start);
}
export function ready(tree,F,ms){
  return order(tree,F,ms).slice(0,tree.key===peak(ms)?3:1).includes(String(tree.index));
}
export function pick(tree,F,ms){
  if(!ready(tree,F,ms))return 0;
  const k=tree.key,qty=k===peak(ms)?2:1;
  // Chuyển cây vừa hái về cuối hàng. Không làm biến mất quả trên các cây còn lại.
  const next=order(tree,F,ms).replace(String(tree.index),'')+tree.index;
  const start=(slot(ms)+tree.offset)%8;
  F.picked??={};
  F.picked[k]=next.slice(8-start)+next.slice(0,8-start);
  F.pr[k]=(Number(F.pr[k])||0)+qty;
  return qty;
}

// Chừa khoảng trống cho tán cây trước khi rải cây rừng và đá.
const clearings=new Set();
for(const {x,z} of trees)for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
  if(Math.hypot(i+.5,j+.5)<4.25)clearings.add((x+i)*512+z+j);
}
export const reserved=(x,z)=>clearings.has(Math.floor(x)*512+Math.floor(z));

// Bốn dáng cây. Gộp thân, lá và hoa vào một lưới mỗi loại, hiện quả theo lượt riêng.
export function model(T,key,geometry){
  const f=fruit[key],V=(...p)=>new T.Vector3(...p),tau=2*Math.PI;
  const tall=key==='xoai',peach=key==='dao',round=key==='quyt';
  const h=tall?3.38:round?2.21:2.73,r=tall?1.32:peach?1.47:1.15;
  const parts=[],crop=[];
  function ball(list,c,p,w,y,d,turn=0,tilt=0,detail=0){
    const g=new T.IcosahedronGeometry(1,detail).scale(w,y,d);
    list.push({g,c,m:new T.Matrix4().makeRotationFromEuler(new T.Euler(0,turn,tilt)).setPosition(p)});
  }
  function twig(a,b,w,end,c){
    const delta=b.clone().sub(a);
    parts.push({g:new T.CylinderGeometry(end,w,delta.length(),6),c,
      m:new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),delta.normalize())).setPosition(a.clone().lerp(b,.5))});
  }
  const bend=V(.19,h*.39,.04),fork=V(-.08,h*.69,.06);
  twig(V(0,-.52,0),bend,.32,.226,0x70412d);
  twig(bend,fork,.234,.167,0x995531);
  twig(fork,V(0,h+.49,0),.165,.063,0xa96337);
  const point=(a,d,y)=>V(Math.cos(a)*d,y,Math.sin(a)*d);
  for(let i=0;i<6;i++){
    const a=tau*i/6+.31,y=h+(i%3)*.24;
    twig(V(.06,.47,0),point(a,.68,-.07),.179,.048,0x70452d);
    const elbow=point(a,r*.68,y-.8);
    twig(i%2?fork:bend,elbow,.131,.091,0x854628);
    twig(elbow,point(a,r,y),.094,.048,0xa4673e);
    ball(parts,f.leaf[i%2],point(a,r,y),1.01,tall?1.18:peach?.73:.92,.93,-a,.14,1);
    ball(parts,f.leaf[2],point(a+.21,r+.09,y+.46),.79,tall?.84:.5,.65,-a,.21);
    if(peach||round)for(let j=0;j<3;j++){
      const p=point(a-.19+j*.21,r+.81,y+.32+(j%2)*.17);
      ball(parts,peach?0xffb6c8:0xfff8db,p,.121,.113,.115);
      ball(parts,peach?0xffdddc:0xffefa1,p.clone().add(V(.09,.1,0)),.09,.103,.091);
    }
    for(let j=0;j<3;j++){
      const b=a+(j-1)*.31;
      const p=point(b,r+(j===1?.97:.75),y-(j===1?.15:.48));
      const w=round?.173:tall?.196:.219;
      ball(crop,f.color,p,w,tall?.313:w,w,-b,tall?.36:.07,1);
      if(peach||key==='tao')ball(crop,peach?0xffb277:0xff5541,p.clone().add(point(b+1.57,.106,.016)),.173,.199,.169);
      ball(crop,0xffecad,p.clone().add(point(b,w*.86,.071)),.046,.052,.045);
      ball(crop,0x285830,p.clone().add(V(0,tall?.292:w,0)),.136,.056,.076,-b,.31);
    }
  }
  ball(parts,f.leaf[1],V(0,h+.74,0),1.45,tall?1.58:1.07,1.36,0,.18,1);
  ball(parts,f.leaf[2],V(-.26,h+1.29,.13),1.11,tall?1.13:.66,.98,0,.16,1);
  return {tree:geometry(parts),crop:geometry(crop)};
}
