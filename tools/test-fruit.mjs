// node tools/test-fruit.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as orchard from '../game/fruit.js';
import * as THREE from '../game/lib/three.module.min.js';
const {trees,ready,pick,peak,fruit}=orchard;
assert.equal(new Set(trees.map(t=>[t.x,t.z].join())).size,32);
const ripe=(F,t)=>trees.filter(v=>ready(v,F,t));
const personal={pr:{}};
for(let month=0;month<12;month++){
  const t=Date.UTC(2026,month,1)-7*3600000;
  assert.equal(peak(t),['quyt','dao','dao','dao','xoai','xoai','xoai','tao','tao','tao','quyt','quyt'][month]);
  for(let step=0;step<96;step++){
    const ms=t+step*900000,live=ripe(personal,ms);
    assert.equal(live.length,6);
    assert.equal(live.filter(v=>v.key===peak(ms)).length,3);
    assert.equal(new Set(live.map(v=>v.key)).size,4);
    const tree=live[step%6],before=JSON.stringify(ripe({},ms));
    assert.equal(pick(tree,personal,ms),tree.key===peak(ms)?2:1);
    assert.equal(pick(tree,personal,ms),0);
    const after=ripe(JSON.parse(JSON.stringify(personal)),ms);
    assert.equal(after.length,6);
    assert.equal(after.filter(v=>live.includes(v)).length,5);
    assert.equal(JSON.stringify(ripe({},ms)),before);
  }
}
const src=readFileSync(new URL('../game/index.html',import.meta.url),'utf8');
function part(a,b){
  const i=src.indexOf(a),j=src.indexOf(b,i);
  assert(i>=0&&j>i);
  return src.slice(i,j);
}
const run=Function('orchard','THREE','assert',`
const lake=null,FM={it:[],mat:new THREE.MeshBasicMaterial()},GEO={},world=new THREE.Group(),save={fm:{ini:1,mg:1,x:10,pr:{}}};
const player=new THREE.Group(),hero={emote(){}},tierName='low',VIEW={on:false};
const noop=()=>{},height=()=>2,geo=(k,f)=>GEO[k]??=f(),toon=()=>FM.mat,
textSprite=()=>new THREE.Sprite(),isGameTest=()=>false,persist=noop,syncSoon=noop,fmHud=noop,
sfx=noop,toast=noop,faceTo=noop,burst=noop,floatText=noop,fmPos=()=>new THREE.Vector3();
let now=Date.UTC(2026,11,23);
const snNow=()=>now;
const button={dataset:{}},box={querySelectorAll:q=>q==='[data-s]'?[button]:[]};
const $=()=>box,fmOpen=noop,fmHd=noop,fmRow=noop,fmB=noop;
${part('const _c = new THREE.Color()', 'function canvasTex(')}
${part('const CROPS =','const ANIMALS =')}
${part('function fmGet()', 'function fmHud(')}
${part('let grove=null;', 'function fmBuild(')}
${part('function fmShop(tab)','function fmKho(')}
groveBuild();
assert.equal(grove.items.length,32);
assert.equal(Object.keys(GEO).length,4);
world.traverse(o=>{if(o.geometry)assert(o.geometry.attributes.position.array.every(Number.isFinite));});
for(const k of Object.keys(orchard.fruit)){
 const target=FM.it.find(it=>it.tree.key===k);
 player.position.set(target.x,2,target.z);
 grovePick(target);grovePick(target);
 const count=k==='quyt'?2:1;
 assert.equal(fmGet().pr[k],count);
 assert.equal(FM.it.length,6);
 const coins=fmGet().x;
 fmShop('sell');button.dataset.s=k+':'+count;button.onclick();button.onclick();
 assert.equal(fmGet().x,coins+orchard.fruit[k].sell*count);
 assert(!fmGet().pr[k]);
}
for(let i=0;i<10;i++){
 now+=900000;groveUpdate();
 assert.equal(FM.it.length,6);
 assert.equal(grove.labels.length,6);
 assert(FM.it.every(it=>it.crop.visible&&it.label.parent===it.trunk));
}
`);
run(orchard,THREE,assert);
console.log('PASS 32 trees, seasons, rotations, picking, reload, sale and labels');
