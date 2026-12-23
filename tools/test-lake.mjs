// node tools/test-lake.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as lake from '../game/lake.js';
import * as THREE from '../game/lib/three.module.min.js';
const s=readFileSync(new URL('../game/index.html',import.meta.url),'utf8');
function part(a,b){
  const i=s.indexOf(a),j=s.indexOf(b,i);
  assert(i>=0&&j>i);
  return s.slice(i,j);
}
const geometry=Function('THREE',part('const _c = new THREE.Color()', 'function canvasTex(')+'return sceneGeometry;')(THREE);
const rig=new THREE.Group(),player=new THREE.Group();player.add(rig);
let bone=rig;
for(const name of ['UpperArm','LowerArm','Hand']){
  const child=new THREE.Bone();
  child.name='h_right'+name;
  child.position.set(-.32,name==='UpperArm'?1.6:0,0);
  bone.add(child);bone=child;
}
player.position.set(0,2.49,107.85);
const hero={object:rig,emote(){}};
for(const low of [true,false]){
  const site=lake.makeLake(THREE,geometry,1.73,.52,low);
  const c=lake.castAt(1000,()=>.99);
  for(let t=1000;t<c.end;t+=33){
    if(t>c.bite+500&&c.reel==null)c.reel=t;
    site.restore();site.tick(t,c,hero,player);
    site.root.updateMatrixWorld();
    for(const o of site.root.children){
      assert(o.matrixWorld.elements.every(Number.isFinite));
      if(o.isInstancedMesh)assert(o.instanceMatrix.array.every(Number.isFinite));
    }
  }
  site.tick(16000,null);
  assert.equal(bone.parent.quaternion.w,1);
  site.root.traverse(o=>{if(o.geometry)assert(o.geometry.attributes.position.array.every(Number.isFinite));});
}
const counts={};
for(let i=0;i<100;i++){
  const k=lake.roll(()=>(i+.5)/100);
  counts[k]=(counts[k]||0)+1;
}
for(const [k,f] of Object.entries(lake.species))assert.equal(counts[k],f.weight);
const run=Function('lake','orchard','THREE','player','hero','assert',`
const save={fm:{ini:1,mg:1,x:20,pr:{}}},isGameTest=()=>false;
const noop=()=>{},persist=noop,syncSoon=noop,fmHud=noop,toast=noop,sfx=noop,faceTo=noop,
  burst=noop,floatText=noop,activeMount=()=>null,airborne=()=>false,cubReady=()=>true;
let time=100,day=1;
const performance={now:()=>time},raidDay=()=>day,brook={level:.52},HEAD=1.55;
const button={dataset:{s:''}};
const box={classList:{contains:()=>true,toggle:noop,remove:noop},querySelectorAll:q=>q==='[data-s]'?[button]:[]};
const $=()=>box,document={hidden:false},fmOpen=noop,fmHd=noop,fmRow=noop,fmB=noop;
${part('const CROPS =','const ANIMALS =')}
const FM={};
${part('function fmGet()', 'function fmHud(').split('const HR =')[0]}
${part('let fishingSite=', 'function fmBuild(')}
${part('function fmShop(tab)','function fmKho(')}
fishingSite={tick:noop,hide:noop,root:{}};
const F=fmGet();
startFishing();fishAction();assert(!cast.reel);time=cast.end;fishingTick(time);assert(!cast);
startFishing();player.position.x+=1;fishingTick(time);player.position.x-=1;assert(!cast);
assert.deepEqual(F.pr,{});
function catchOne(){
  startFishing();cast.key='caVang';time=cast.bite+10;fishAction();fishAction();
  time+=1100;fishingTick(time);fishingTick(time);
}
for(let i=0;i<4;i++)catchOne();
assert.equal(F.pr.caVang,4);assert.equal(F.x,30);
day++;catchOne();assert.equal(fishProgress(),1);assert.equal(F.x,30);
fmShop('sell');button.dataset.s='caVang:1';button.onclick();assert.equal(F.x,65);
button.dataset.s='caVang:4';button.onclick();button.onclick();assert.equal(F.x,205);assert(!F.pr.caVang);
`);
run(lake,null,THREE,player,hero,assert);
console.log('PASS lake, rig, timing, cancel, odds, daily reset and shop');
