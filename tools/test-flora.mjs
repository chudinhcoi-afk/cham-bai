// node tools/test-flora.mjs
import * as THREE from '../game/lib/three.module.min.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const game=readFileSync(new URL('../game/index.html',import.meta.url),'utf8');
function section(start,end){
  const i=game.indexOf(start),j=game.indexOf(end,i);
  assert(i>=0&&j>i);
  return game.slice(i,j);
}
const camera=new THREE.PerspectiveCamera(55,1,.1,900);
const sun=new THREE.DirectionalLight(),FM={batches:[]};
const tier={flora:1,outline:true,shadow:false,amb:1};
const {trackBatch,updateBatches}=Function('THREE','camera','sun','FM','tier',
  section('function trackBatch(', 'function scatterFlora(')+'return {trackBatch,updateBatches}')(THREE,camera,sun,FM,tier);
const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),4);
const edge=mesh.clone();
edge.instanceMatrix=mesh.instanceMatrix;
mesh.castShadow=true;
const pos=[[0,0,-10],[0,0,10],[0,0,-20],[30,0,10]];
pos.forEach(([x,y,z],i)=>{
  mesh.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x,y,z));
  mesh.setColorAt(i,new THREE.Color(i/4,1,1));
});
trackBatch(mesh,edge,'flora');
const field=mesh.clone();
trackBatch(field,null,'amb',new THREE.Vector3());
function check(ids){
  updateBatches();
  assert.equal(mesh.count,ids.length);
  assert.equal(edge.count,mesh.count);
  assert.equal(edge.visible,tier.outline&&ids.length>0);
  for(const [j,id] of ids.entries()){
    const m=new THREE.Matrix4(),color=new THREE.Color();
    mesh.getMatrixAt(j,m);mesh.getColorAt(j,color);
    assert.deepEqual(new THREE.Vector3().setFromMatrixPosition(m).toArray(),pos[id]);
    assert.equal(color.r,id/4);
  }
}
check([0,2]);
const version=mesh.instanceMatrix.version;
check([0,2]);assert.equal(mesh.instanceMatrix.version,version);
camera.rotation.y=Math.PI;check([1]);
camera.rotation.y=0;check([0,2]);
tier.flora=.5;tier.outline=false;check([0]);
tier.flora=1;tier.shadow=true;
sun.position.set(0,10,10);sun.target.position.set(0,0,10);
check([0,1,2]); // Offscreen tree still in the light frustum.
tier.shadow=false;
camera.position.set(100,0,0);check([]);
assert.equal(field.count,1);
camera.position.set(0,0,0);check([0,2]);
assert.equal(field.count,4);
for(const aspect of [.48,1.78]){
  camera.aspect=aspect;camera.fov=aspect<1?72:55;camera.updateProjectionMatrix();
  for(let j=0;j<64;j++){
    camera.rotation.y=j*Math.PI/32;updateBatches();
    const ids=FM.batches[0].source.order.slice(0,mesh.count);
    pos.forEach((p,i)=>{
      const projected=new THREE.Vector3(...p).project(camera);
      if(projected.toArray().every(x=>Math.abs(x)<=1))assert(ids.includes(i));
    });
  }
}
let ratio=1.5;
const renderer={getPixelRatio:()=>ratio,setPixelRatio:v=>{ratio=v}};
const auto=Function('window','tier','renderer','perfM',
  section('function autoResolution(', 'function loop(t)')+'return autoResolution')(
    {devicePixelRatio:2},{pr:1.5},renderer,{stable:0});
assert(auto(35));assert(ratio<1.5&&ratio>=1.25);
assert(!auto(36));
for(let i=0;i<3;i++)auto(60);
assert(ratio<1.5);
auto(60);assert.equal(ratio,1.5);
console.log('PASS frustum, colors, outlines, shadows, flowers, camera rotation and adaptive resolution');
