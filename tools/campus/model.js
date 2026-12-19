// Export from tools/campus/trees.py. Blender XYZ → Three.js XZ−Y.
// Quantized vertices (3 little-endian int16), triangles (3 uint16 + palette index).
const trees=MODELS;
export function floweringTree(THREE,row,detail){
  const [vertices,low,colors,data]=trees[row],bytes=atob(data);
  const buf=new DataView(Uint8Array.from(bytes,c=>c.charCodeAt(0)).buffer);
  const n=detail===2?(bytes.length-vertices*6)/7:low;
  const xyz=new Float32Array(n*9),rgb=new Float32Array(n*9);
  const palette=colors.map(c=>new THREE.Color(c));
  for(let i=0,p=vertices*6;i<n;i++,p+=7){
    const color=palette[buf.getUint8(p+6)];
    for(let j=0;j<3;j++){
      const v=buf.getUint16(p+2*j,true)*6,t=i*9+j*3;
      for(let d=0;d<3;d++)xyz[t+d]=buf.getInt16(v+2*d,true)/500;
      color.toArray(rgb,t);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(xyz,3));
  g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
  g.computeVertexNormals();
  g.userData.keep=true;
  return g;
}
