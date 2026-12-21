// Rebuild with Blender using tools/dragon/dragon.py. One mesh per movable part.
const parts=DRAGON_DATA;
export function makeDragon(THREE){
  const root=new THREE.Group(),body=new THREE.Group();
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,side:THREE.DoubleSide});
  root.add(body);
  let clock=0,hit=0;
  for(const [name,origin,count,palette,encoded] of parts){
    const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
    const data=new DataView(bytes.buffer),xyz=[],rgb=[],indices=[],map=new Map();
    const colors=palette.map(hex=>new THREE.Color(hex));
    for(let p=count*6;p<bytes.length;p+=7){
      const color=data.getUint8(p+6);
      for(let i=0;i<3;i++){
        const v=data.getUint16(p+i*2,true),key=color*count+v;
        if(!map.has(key)){
          map.set(key,xyz.length/3);
          for(let j=0;j<3;j++)xyz.push(data.getInt16(v*6+j*2,true)/2000);
          rgb.push(...colors[color].toArray());
        }
        indices.push(map.get(key));
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.setIndex(indices);g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,material);
    mesh.name=name;mesh.position.fromArray(origin);mesh.receiveShadow=true;
    body.add(mesh);
  }
  const [torso,head,left,right,tail]=body.children;
  return {root,strike(){hit=1;},tick(dt,rage){
    clock+=dt*(rage?1.48:1);
    hit=Math.max(0,hit-dt*3);
    material.emissive.setRGB(hit*.9,hit*.18,.02);
    body.position.y=.32*Math.sin(clock*2.4);
    body.rotation.x=-hit*.23+.035*Math.sin(clock*2.4);
    head.rotation.y=.24*Math.sin(clock*1.4);
    tail.rotation.y=.42*Math.sin(clock*2);
    right.rotation.z=.42*Math.cos(clock*2.4)-.13;
    left.rotation.z=-right.rotation.z;
  }};
}
