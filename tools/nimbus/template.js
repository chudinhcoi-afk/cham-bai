// Rebuild with Blender using tools/nimbus/nimbus.py. One mesh per movable part.
const parts=NIMBUS_DATA;
export function makeNimbus(THREE){
  const root=new THREE.Group(),body=new THREE.Group();
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55});
  root.add(body);
  let tail,stars,clock=0,stretch=0;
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
    if(name==='Slipstream')tail=mesh;
    if(name==='Starlight')stars=mesh;
  }
  function tick(dt,move,flying){
    clock+=dt;
    stretch+=((flying?.5+.5*move:move*.19)-stretch)*(1-Math.exp(-5*dt));
    tail.scale.z=.23+.77*stretch;
    tail.rotation.x=.09*Math.sin(clock*3);
    tail.rotation.y=.06*Math.cos(clock*2);
    stars.rotation.y=clock*.53;
    stars.position.y=.15*Math.sin(clock*2.6);
    stars.scale.setScalar(.96+.07*Math.cos(clock*3));
    body.position.y=.085*Math.sin(clock*2.15);
    return 1.15+body.position.y;
  }
  return {root,tick};
}
