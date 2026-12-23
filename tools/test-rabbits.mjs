import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as T from '../game/lib/three.module.min.js';
import {makeRabbits,rabbitTrails,nearTrail} from '../game/rabbits.js';

const source=readFileSync(new URL('../game/index.html',import.meta.url),'utf8');
const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const plots=Function(section('const PLOTS=','const REAR_TURNS=')+'return PLOTS')();
const trails=rabbitTrails(plots);
assert.equal(trails.length,plots.length);
const m=new T.Matrix4(),v=new T.Vector3();
for(const low of [false,true]){
  const {root,tick}=makeRabbits(T,trails,()=>0,low);
  const body=root.getObjectByName('body');
  assert.equal(root.children.length,6);
  let time=0;
  for(const {x,z} of trails){
    let max=0,min=Infinity;
    for(let i=0;i<120;i++){
      tick(time+=100,{x,z});
      assert(root.visible&&body.count>=3&&body.count%3===0);
      assert.equal(root.getObjectByName('ear').count,body.count*2);
      const points=[];
      for(let j=0;j<body.count;j++){
        body.getMatrixAt(j,m);v.setFromMatrixPosition(m);
        assert(nearTrail(trails,v.x,v.z));
        assert(plots.every(([a,b])=>Math.hypot(v.x-a,v.z-b)>17.5));
        assert(points.every(p=>p.distanceTo(v)>.85));
        points.push(v.clone());
        min=Math.min(min,v.y);max=Math.max(max,v.y);
      }
    }
    assert(min<.05&&max>.34);
  }
  tick(time+1000,{x:300,z:300});
  assert(!root.visible);
}
console.log('PASS rabbits: all chapters, clearance, jumps and culling');

const VIEW={on:true,it:{id:'ferris'},s:{}},button={},camera=new T.PerspectiveCamera(55,1,.1,900);
const tmp=new T.Vector3(),site={angle:0,seat:0,group:{position:{y:0}}};
const {fairAngle,fairCamera}=Function('VIEW','FAIR','THREE','camera','tmp','$',
  'let yaw=-1.22,pitch=.26;'+section('function fairAngle()', 'function viewExit()')+
  'return {fairAngle,fairCamera}')(VIEW,{x:69,z:-30},T,camera,tmp,()=>button);
fairCamera(site);
const before=tmp.clone();
assert(camera.position.distanceTo(new T.Vector3(68.59,1.54,-30))<1e-6);
fairAngle();
assert(VIEW.s.outside);
for(const ratio of [.48,1,1.78]){
  camera.aspect=ratio;camera.updateProjectionMatrix();
  for(let i=0;i<64;i++){
    site.angle=i*Math.PI/32;
    fairCamera(site);camera.lookAt(tmp);camera.updateMatrixWorld();
    for(const a of [0,site.angle]){
      v.set(69,14-12*Math.cos(a),-30+12*Math.sin(a)).project(camera);
      assert(Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1);
    }
  }
}
fairAngle();site.angle=0;fairCamera(site);
assert(before.distanceTo(tmp)<1e-6);
VIEW.it.id='hill';fairAngle();assert(!VIEW.s.outside);
console.log('PASS ferris: cabin, exterior, return, hill guard');
