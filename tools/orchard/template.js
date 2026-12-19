// Blender export. Positions are signed millimetre half-steps in Three.js axes.
// A triangle holds three 16-bit vertex indices and one palette index.
const data=TREE_DATA;
const orangeStages=[['seedling'],['citrus'],['citrus','blossom'],['citrus','oranges']];
export function valleyTree(THREE,kind,stage=0){
  const positions=[],rgb=[],indices=[];
  for(const name of kind==='orange'?orangeStages[stage]:[kind]){
    const [count,palette,encoded]=data[name];
    const buf=new DataView(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)).buffer);
    const colors=palette.map(hex=>new THREE.Color(hex));
    const offset=positions.length/3;
    // Exported pieces have their own vertices, including at colour boundaries.
    for(let i=0;i<count*6;i+=2)positions.push(buf.getInt16(i,true)/2000);
    for(let p=count*6;p<buf.byteLength;p+=7){
      const c=colors[buf.getUint8(p+6)];
      for(let j=0;j<3;j++){
        const id=offset+buf.getUint16(p+j*2,true);
        indices.push(id);
        c.toArray(rgb,3*id);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.setAttribute('odir',g.getAttribute('normal'));
  g.computeBoundingSphere();
  g.userData.keep=true;
  return g;
}
