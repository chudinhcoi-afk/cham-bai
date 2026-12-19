// Rebuild with Blender using tools/fox/fox.py. One mesh per movable part.
const parts=FOX_DATA;
export function makeSnowFox(THREE){
  const root=new THREE.Group(),body=new THREE.Group(),legs=[],tails=[];
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55});
  root.add(body);
  let head;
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
    if(name.startsWith('Leg')){
      root.add(mesh);legs.push({mesh,phase:origin[0]*origin[2]<0?Math.PI:0,y:origin[1]});
    }else{
      body.add(mesh);
      if(name==='Head')head=mesh;
      if(name.startsWith('Tail'))tails.push({mesh,index:Number(name.slice(4))});
    }
  }
  let time=0,stride=0,pace=0,fold=0;
  function tick(dt,move,air,rear=0){
    time+=dt;
    pace+=(Math.min(1,move)-pace)*(1-Math.exp(-dt*8));
    fold+=(Math.max(Math.min(1,rear*1.25),pace)-fold)*(1-Math.exp(-dt*10));
    stride+=dt*13*pace;
    body.position.y=.022*Math.sin(2.6*time)+.065*pace*Math.sin(2*stride);
    head.rotation.x=.04*Math.sin(time*2.6)+.05*pace*Math.cos(stride*2);
    head.rotation.y=.095*(1-pace)*Math.sin(time*1.4);
    for(const {mesh,phase,y} of legs){
      const a=stride+phase;
      mesh.rotation.x=.59*pace*Math.sin(a);
      mesh.position.y=y+pace*.135*Math.max(0,Math.cos(a));
    }
    for(const {mesh,index:i} of tails){
      const wave=time*2.1+i*.68;
      // Fold the fan below the rider's view when travelling or viewed from behind.
      mesh.scale.y=1-.65*fold;
      mesh.rotation.x=.044*Math.sin(wave)-.18*fold;
      mesh.rotation.y=.065*Math.sin(wave*.72)+pace*.055*Math.sin(stride*.5+i*.3);
      mesh.rotation.z=.056*Math.cos(wave);
    }
    return body.position.y;
  }
  return {root,tick};
}
