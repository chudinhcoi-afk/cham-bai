import * as THREE from '../game/lib/three.module.min.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=readFileSync(new URL('../game/index.html',import.meta.url),'utf8');
function part(a,b){
  const i=src.indexOf(a),j=src.indexOf(b,i);
  assert(i>=0&&j>i);return src.slice(i,j);
}
const create=Function('THREE','tierName',`
const DOT_TEX=new THREE.Texture();
${part('const _c = new THREE.Color()', 'function canvasTex(')}
${part('const Cy = (rt','const TRUNK =')}
${part('function fmRng(s)', '\n')}
${part('function moonGarden(count)','function decorParts(k)')}
return moonGarden;
`);
for(const tier of ['low','high'])for(const count of [1,8]){
  const {root,tick}=create(THREE,tier)(count);
  tick(1300,4,1);root.updateMatrixWorld(true);
  for(const o of root.children){
    assert(o.geometry.attributes.position.array.every(Number.isFinite));
    assert(o.visible);
  }
  const box=new THREE.Box3().setFromObject(root);
  assert(box.min.y>-.15 && box.max.y>5 && box.max.y<5.6);
  const flies=root.children.find(o=>o.isPoints);
  const before=flies.geometry.attributes.position.array.slice();
  tick(1800,12,0);
  assert.notDeepEqual(before,flies.geometry.attributes.position.array);
  tick(2200,52,1);assert(!flies.visible);
  tick(2500,100,1);assert(!root.visible);
  console.log('PASS',tier,count,root.children.length,'draws');
}
// Mua bồn lần đầu, mua thêm và dựng lại khu trang trí.
const check=Function('THREE','make','assert',`
const W={_fm:{gA:-Math.PI/2,moon:[8.4,6.65],lotus:[-8.4,5.15]}},FM={},world=new THREE.Group();
const F={dc:{}},fmGet=()=>F,fmN=(o,k)=>o[k]||0,DECOR={hoa:{max:8},rao:{max:4},den:{max:4},ghe:{max:4}};
const height=()=>.52,brook=null,pathDist=()=>8,fmAt=(a,r)=>[r*Math.cos(a),r*Math.sin(a)];
const moonGarden=make,DOT_TEX=null,SHADOW_TEX=null;
${part('function disposeObj(o)','function clearWorld()')}
${part('function fmDecor()', 'function fmAnimals()')}
fmDecor();assert.equal(world.children.length,0);
F.dc.hoa=1;fmDecor();
const old=W._fm.garden.root;
assert.equal(world.children.length,1);
assert.deepEqual(old.position.toArray(),[-8.4,.52,5.15]);
F.dc.hoa=8;fmDecor();
assert.equal(old.parent,null);assert.equal(world.children.length,1);
assert(W._fm.garden.root.children[1].geometry.attributes.position.count>old.children[1].geometry.attributes.position.count);
`);
check(THREE,create(THREE,'high'),assert);
