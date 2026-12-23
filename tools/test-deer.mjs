import * as T from '../game/lib/three.module.min.js';
import {createHerd,deerMeadow} from '../game/deer.js';
import assert from 'node:assert/strict';

for(const low of [false,true]){
  const ground=(x,z)=>.16*(z-70)-.14*(x+98);
  const {root,tick}=createHerd(T,ground,low);
  const at={x:-98,z:71},far={x:0,z:0};
  const body=root.getObjectByName('body'),head=root.getObjectByName('head');
  assert.equal(body.count,5);
  assert.equal(root.getObjectByName('rack').count,1);
  const point=new T.Vector3(),m=new T.Matrix4();
  const seen=Array.from({length:5},()=>new Set());
  for(let ms=0;ms<74000;ms+=125){
    tick(ms,at);
    assert(root.visible);
    for(const mesh of root.children)assert(mesh.instanceMatrix.array.every(Number.isFinite));
    for(let i=0;i<5;i++){
      body.getMatrixAt(i,m);
      point.setFromMatrixPosition(m);
      assert(deerMeadow(point.x,point.z));
      head.getMatrixAt(i,m);
      point.set(0,-.15,.59).applyMatrix4(m);
      const gap=point.y-ground(point.x,point.z);
      assert(gap>-.09);
      if(gap<.1)seen[i].add('graze');
      if(gap>1)seen[i].add('look');
      for(const name of ['fore','hind']){
        root.getObjectByName(name).getMatrixAt(i*2,m);
        point.set(0,-1.028,.042).applyMatrix4(m);
        const lift=point.y-ground(point.x,point.z);
        assert(lift>-.035&&lift<.18);
        if(lift>.045)seen[i].add('step');
      }
    }
  }
  assert(seen.every(states=>states.size===3));
  const version=body.instanceMatrix.version;
  tick(75000,far);
  assert(!root.visible);
  assert.equal(body.instanceMatrix.version,version);
  tick(75100,at);
  assert(root.visible&&body.instanceMatrix.version>version);
  console.log('PASS herd',low?'low':'normal');
}
