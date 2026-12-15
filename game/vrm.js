// vrm.js — Bé gái làm bằng VRoid Studio (file kit/girl.vrm) cho game toán (Three.js r160)
// Đọc được cả VRM 0.x và VRM 1.0 mà không cần thư viện ngoài: chỉ dùng GLTFLoader của three.js (lib/jsm).
//   • Khung xương "humanoid" của VRM → nhận 14 động tác KayKit sẵn có (kit/rig.json) bằng cách chuyển động tác sang khung mới (nướng sẵn một lần).
//   • Tô toon dịu như cảnh game, viền màu theo nét vẽ (độ dày lấy từ cài đặt MToon trong file nếu có).
//   • Biểu cảm (vui, buồn, giận, ngạc nhiên, chớp mắt) dùng các "blend shape / expression" của VRM.
//   • Tóc, váy, nơ đung đưa theo "spring bone" của VRM (bản rút gọn, có va chạm hình cầu).
// Giao diện (api) giống hero3d.js / hero.js: object, bones, weaponTip, weaponMid, mixer, clips, actions, on, setMove, attack, skill,
// hurt, die, revive, victory, emote, setMood, think, update, holdWeapon, dispose.

import {GLTFLoader} from './lib/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from './lib/jsm/utils/SkeletonUtils.js';

const KIT = new URL('./kit/', import.meta.url).href;
const HEIGHT = 2.4;                  // cao bằng bé gái cũ (đỉnh tóc)
const FPS = 30;                      // nướng động tác 30 hình/giây

// khung KayKit → xương VRM (cổ, vai, ngực trên giữ nguyên tư thế đứng)
const MAP = {hips:'hips', spine:'spine', chest:['chest', 'upperChest'], head:'head',
  upperarml:'leftUpperArm', lowerarml:'leftLowerArm', wristl:'leftHand', upperlegl:'leftUpperLeg', lowerlegl:'leftLowerLeg', footl:'leftFoot', toesl:'leftToes',
  upperarmr:'rightUpperArm', lowerarmr:'rightLowerArm', wristr:'rightHand', upperlegr:'rightUpperLeg', lowerlegr:'rightLowerLeg', footr:'rightFoot', toesr:'rightToes'};
// tên biểu cảm VRM 0.x → tên VRM 1.0
const EXP_NAME = {joy:'happy', sorrow:'sad', fun:'relaxed', blink_l:'blinkLeft', blink_r:'blinkRight', a:'aa', i:'ih', u:'ou', e:'ee', o:'oh'};

/* =====================================================================================
   NẠP FILE (một lần khi mở game) → "mẫu" dùng chung; mỗi nhân vật là một bản sao của mẫu
   ===================================================================================== */
// src: đường dẫn (mặc định kit/girl.vrm) hoặc ArrayBuffer. Trả về null nếu chưa có file.
// opts.haTay: số độ hạ cánh tay (mặc định lấy ở kit/girl.json, không có thì HA_TAY)
// opts.dungYen: 'chongCam' (mặc định: đứng thẳng chống cằm suy nghĩ) hoặc 'kaykit' (dáng đứng cũ); cũng đọc ở kit/girl.json
export async function loadVRM(THREE, rig, src = KIT + 'girl.vrm', opts = {}){
  let buf = src;
  if(opts.haTay == null || opts.dungYen == null){ try{ const r = await fetch(KIT + 'girl.json', {cache:'no-cache'}); if(r.ok){ const j = await r.json();
    if(opts.haTay == null && typeof j.haTay === 'number') opts = {...opts, haTay:j.haTay};
    if(opts.dungYen == null && typeof j.dungYen === 'string') opts = {...opts, dungYen:j.dungYen}; } }catch(e){} }
  if(typeof src === 'string'){ const r = await fetch(src, {cache:'no-cache'}); if(!r.ok) return null; buf = await r.arrayBuffer(); }
  const gltf = await new GLTFLoader().parseAsync(buf, KIT);
  return buildTemplate(THREE, rig, gltf, opts);
}

function buildTemplate(THREE, rig, gltf, opts = {}){
  const P = gltf.parser, J = P.json, X = J.extensions || {}, v1 = X.VRMC_vrm, v0 = X.VRM;
  if(!v1 && !v0) throw new Error('không phải file VRM');
  const scene = gltf.scene, root = new THREE.Group(), inner = new THREE.Group();
  root.name = 'vrm_girl'; inner.add(scene); root.add(inner);
  if(v0 && !v1) inner.rotation.y = Math.PI;        // VRM 0.x quay mặt về -Z → xoay lại cho cùng hướng game (+Z)

  // nút glTF số i → vật thể three
  const NODE = [], MESHES_OF = [];
  scene.traverse(o=>{ const a = P.associations.get(o); if(!a) return;
    if(a.nodes !== undefined) NODE[a.nodes] = o;
    if(a.meshes !== undefined && o.isMesh) (MESHES_OF[a.meshes] = MESHES_OF[a.meshes] || []).push(o); });
  const meshesOfNode = o=> !o ? [] : o.isMesh ? [o] : o.children.filter(c=> c.isMesh);

  // ---- khung xương người ----
  const HB = {};
  if(v1) for(const [k, b] of Object.entries(v1.humanoid?.humanBones || {})){ if(NODE[b.node]) HB[k] = NODE[b.node]; }
  else for(const b of v0.humanoid?.humanBones || []){ if(NODE[b.node]) HB[b.bone] = NODE[b.node]; }
  for(const k of ['hips', 'spine', 'head', 'leftUpperArm', 'rightUpperArm', 'leftUpperLeg', 'rightUpperLeg']) if(!HB[k]) throw new Error('VRM thiếu xương ' + k);
  for(const [k, o] of Object.entries(HB)) o.name = 'h_' + k;   // tên riêng để gắn động tác

  // ---- cỡ: cao bằng nhân vật cũ, chân chạm đất ----
  root.updateMatrixWorld(true);
  scene.traverse(o=>{ if(o.isSkinnedMesh) o.frustumCulled = false; });
  const box = new THREE.Box3().setFromObject(scene), k = HEIGHT/Math.max(0.1, box.max.y - box.min.y);
  inner.scale.setScalar(k); inner.position.y = -box.min.y*k;
  root.updateMatrixWorld(true);

  // ---- chất liệu: toon dịu + viền ----
  const GRAD = new THREE.DataTexture(new Uint8Array([172, 222, 255]), 3, 1, THREE.RedFormat); GRAD.minFilter = GRAD.magFilter = THREE.NearestFilter; GRAD.needsUpdate = true;
  const rim = m=>{ m.onBeforeCompile = sh=>{ sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += vec3(1.0, 0.92, 0.78)*0.22*pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = ()=> 'vrmrim'; return m; };
  const MP0 = v0?.materialProperties || [], cache = new Map(), olCache = new Map(), outlines = [];
  const mtoonOf = m=>{ const i = P.associations.get(m)?.materials; if(i === undefined) return {}; const md = J.materials?.[i] || {};
    const t1 = md.extensions?.VRMC_materials_mtoon, t0 = MP0.find(p=> p.name === md.name) || MP0[i];
    if(t1) return {ol:t1.outlineWidthMode === 'none' || !t1.outlineWidthMode ? 0 : (t1.outlineWidthMode === 'worldCoordinates' ? t1.outlineWidthFactor : 0.004), name:md.name};
    if(t0?.floatProperties) return {ol:t0.floatProperties._OutlineWidthMode ? (t0.floatProperties._OutlineWidth || 0)*(t0.floatProperties._OutlineWidthMode === 1 ? 0.01 : 0.004) : 0, q:t0.renderQueue, name:md.name};
    return {name:md.name}; };
  function toonOf(m){
    if(cache.has(m)) return cache.get(m);
    const n = rim(new THREE.MeshToonMaterial({name:m.name, color:m.color ? m.color.clone() : 0xffffff, map:m.map || null, gradientMap:GRAD,
      transparent:m.transparent, opacity:m.opacity ?? 1, alphaTest:m.alphaTest || 0, depthWrite:m.depthWrite, side:m.side,
      emissive:m.color ? m.color.clone().multiplyScalar(0.12) : 0, emissiveMap:m.map || null}));
    if(m.map) n.map.anisotropy = 4;
    cache.set(m, n); return n; }
  function olOf(m, w){ const key = m.uuid + w; if(olCache.has(key)) return olCache.get(key);
    const o = new THREE.MeshBasicMaterial({color:new THREE.Color(0x8a6470).multiply(m.color || new THREE.Color(1, 1, 1)), map:m.map || null, side:THREE.BackSide, alphaTest:m.alphaTest || 0});
    const W = w.toFixed(5);
    o.onBeforeCompile = sh=>{ sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal)*' + W + ';'); };
    o.customProgramCacheKey = ()=> 'vrmol' + W; olCache.set(key, o); return o; }
  const meshes = []; scene.traverse(o=>{ if(o.isMesh) meshes.push(o); });
  for(const mesh of meshes){
    const old = mesh.material; if(Array.isArray(old)) continue;
    const info = mtoonOf(old), n = toonOf(old); mesh.material = n; mesh.castShadow = true;
    if(n.transparent && info.q) mesh.renderOrder = Math.max(0, info.q - 3000);
    // viền: theo MToon; file không có MToon thì viền mọi phần đục trừ mắt, mi, miệng
    let w = info.ol; if(w === undefined) w = /eye|lash|brow|mouth|highlight|iris|face/i.test(info.name || old.name || '') ? 0 : 0.003;
    if(!w || n.transparent) continue;
    w = Math.max(0.0015, Math.min(0.006, w));
    const ol = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, olOf(old, w)) : new THREE.Mesh(mesh.geometry, olOf(old, w));
    ol.name = mesh.name + '_ol'; ol.userData.olOf = mesh; ol.frustumCulled = false;
    if(mesh.isSkinnedMesh){ ol.bind(mesh.skeleton, mesh.bindMatrix); ol.bindMode = mesh.bindMode; ol.position.copy(mesh.position); ol.quaternion.copy(mesh.quaternion); ol.scale.copy(mesh.scale); mesh.parent.add(ol); }
    else mesh.add(ol);
    outlines.push(ol);
  }

  // ---- biểu cảm ----
  const EXPS = {};   // tên → [{mesh, index, w}]
  const addBind = (name, mesh, index, w)=>{ if(!mesh?.morphTargetInfluences || index >= mesh.morphTargetInfluences.length) return; (EXPS[name] = EXPS[name] || []).push({mesh, index, w}); };
  if(v1){ const E = v1.expressions || {};
    for(const [name, e] of [...Object.entries(E.preset || {}), ...Object.entries(E.custom || {})])
      for(const b of e.morphTargetBinds || []) meshesOfNode(NODE[b.node]).forEach(m=> addBind(name.toLowerCase() === 'surprised' ? 'surprised' : name, m, b.index, b.weight ?? 1)); }
  else for(const g of v0.blendShapeMaster?.blendShapeGroups || []){
    const raw = (g.presetName && g.presetName !== 'unknown' ? g.presetName : g.name || '').toLowerCase(), name = EXP_NAME[raw] || raw;
    for(const b of g.binds || []) (MESHES_OF[b.mesh] || []).forEach(m=> addBind(name, m, b.index, (b.weight ?? 100)/100)); }

  // ---- lò xo (tóc, váy, nơ) ----
  const SPR = [], COL = [];   // khớp: {bone, tail|null, stiff, grav, gdir, drag, hit, groups}; nhóm va chạm: [{node, off, r, tail}]
  const V3 = a=> new THREE.Vector3(...a);
  if(v1 && X.VRMC_springBone){ const S = X.VRMC_springBone, shapes = (S.colliders || []).map(c=>{ const s = c.shape?.sphere || c.shape?.capsule || {}; return {node:NODE[c.node], off:V3(s.offset || [0, 0, 0]), r:s.radius || 0, tail:c.shape?.capsule ? V3(s.tail || [0, 0, 0]) : null}; });
    (S.colliderGroups || []).forEach((g, i)=> COL[i] = (g.colliders || []).map(c=> shapes[c]).filter(c=> c?.node));
    for(const s of S.springs || []){ const js = s.joints || [];
      for(let i = 0; i < js.length - 1; i++){ const a = NODE[js[i].node], b = NODE[js[i + 1].node]; if(!a || !b) continue; const j = js[i];
        SPR.push({bone:a, tail:b, stiff:j.stiffness ?? 1, grav:j.gravityPower ?? 0, gdir:V3(j.gravityDir || [0, -1, 0]), drag:j.dragForce ?? 0.5, hit:j.hitRadius ?? 0, groups:s.colliderGroups || []}); } } }
  else if(v0?.secondaryAnimation){ const S = v0.secondaryAnimation;
    (S.colliderGroups || []).forEach((g, i)=> COL[i] = NODE[g.node] ? (g.colliders || []).map(c=> ({node:NODE[g.node], off:new THREE.Vector3(c.offset?.x || 0, c.offset?.y || 0, -(c.offset?.z || 0)), r:c.radius || 0, tail:null})) : []);
    for(const g of S.boneGroups || []){ const set = {stiff:g.stiffiness ?? g.stiffness ?? 1, grav:g.gravityPower ?? 0, gdir:new THREE.Vector3(g.gravityDir?.x ?? 0, g.gravityDir?.y ?? -1, g.gravityDir?.z ?? 0), drag:g.dragForce ?? 0.4, hit:g.hitRadius ?? 0.02, groups:g.colliderGroups || []};
      const walk = o=>{ if(!o?.isObject3D || o.isMesh) return; const kids = o.children.filter(c=> !c.isMesh); SPR.push({bone:o, tail:kids[0] || null, ...set}); kids.forEach(walk); };
      (g.bones || []).forEach(n=> walk(NODE[n])); } }

  // ---- chỗ cầm gậy phép: đặt như tay phải KayKit lúc đứng chữ T ----
  const src = srcRig(THREE, rig); src.root.updateMatrixWorld(true);
  const qSlot = src.B.handslotr.getWorldQuaternion(new THREE.Quaternion()), pW = src.B.wristr.getWorldPosition(new THREE.Vector3()), pS = src.B.handslotr.getWorldPosition(new THREE.Vector3());
  const hand = HB.rightHand || HB.rightLowerArm, hq = hand.getWorldQuaternion(new THREE.Quaternion()), hs = hand.getWorldScale(new THREE.Vector3()).x;
  const slot = new THREE.Object3D(); slot.name = 'vrm_slot';
  slot.quaternion.copy(hq.clone().invert().multiply(qSlot));
  slot.position.copy(pS.sub(pW).multiplyScalar(1.32*0.8).applyQuaternion(hq.clone().invert()).divideScalar(hs));
  slot.scale.setScalar(1.32/hs); hand.add(slot); root.updateMatrixWorld(true);

  // ---- chuyển 14 động tác KayKit sang khung VRM (nướng sẵn); chỗ cầm gậy theo bàn tay KayKit ----
  const haTay = Math.max(0, Math.min(60, opts.haTay ?? HA_TAY));
  const clips = retarget(THREE, rig, root, HB, [['handslotr', slot]], haTay*Math.PI/180);
  // đứng yên: đứng thẳng, tay phải chống cằm suy nghĩ (opts.dungYen = 'kaykit' để giữ dáng đứng cũ)
  if(opts.dungYen !== 'kaykit' && HB.rightLowerArm && HB.rightHand && HB.leftLowerArm && HB.leftHand){ clips.idleK = clips.idle; clips.idle = thinkPose(THREE, root, HB, clips.idle); }

  root.updateMatrixWorld(true);
  return {root, HB, EXPS, SPR, COL, clips, outlines, slot, rig, haTay, dungYen:opts.dungYen === 'kaykit' ? 'kaykit' : 'chongCam', tris:countTris(scene), v:v1 ? 1 : 0, meta:v1?.meta || v0?.meta || {}};
}

function countTris(o){ let n = 0; o.traverse(m=>{ if(m.isMesh && !m.userData.olOf){ const g = m.geometry; n += (g.index ? g.index.count : g.attributes.position.count)/3; } }); return n; }

// khung KayKit nguyên gốc (chưa chỉnh độ dài) để đọc động tác
function srcRig(THREE, rig){
  const root = new THREE.Group(), B = {};
  for(const b of rig.bones){ const o = new THREE.Object3D(); o.name = 'k_' + b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.q); o.scale.fromArray(b.s); (b.p ? B[b.p] : root).add(o); B[b.n] = o; }
  return {root, B};
}

// Chuyển động tác: với mỗi xương, lấy độ xoay (trong toạ độ thế giới) so với tư thế chữ T của KayKit, áp lên xương VRM ở tư thế chữ T của nó.
const HA_TAY = 40;   // độ khép tay mặc định
function retarget(THREE, rig, root, HB, extra = [], armDown = HA_TAY*Math.PI/180){
  const {root:sr, B} = srcRig(THREE, rig);
  const pairs = [];
  for(const [s, t] of Object.entries(MAP)){ const tb = [t].flat().map(n=> HB[n]).find(Boolean); if(tb && B[s]) pairs.push({s:B[s], t:tb}); }
  for(const [s, t] of extra) if(B[s]) pairs.push({s:B[s], t});
  sr.updateMatrixWorld(true); root.updateMatrixWorld(true);
  const Q = ()=> new THREE.Quaternion();
  const srcRest = new Map(pairs.map(p=> [p.s, p.s.getWorldQuaternion(Q())]));
  const tgtRest = new Map(pairs.map(p=> [p.t, p.t.getWorldQuaternion(Q())]));
  // KayKit người tròn nên lúc đứng tay dang rộng và đưa ra sau; bé gái mảnh hơn nên xoay cả cánh tay về phía buông thõng cạnh người
  // (đo ở động tác đứng, rồi áp cùng độ chỉnh đó cho mọi động tác). armDown: số độ xoay, tối đa đến khi tay buông thẳng.
  if(armDown > 0 && rig.clips.idle){
    for(const r of rig.bones){ B[r.n].quaternion.fromArray(r.q); B[r.n].position.fromArray(r.t); }
    for(const tr of rig.clips.idle.tracks){ const node = B[tr.name.slice(2, tr.name.lastIndexOf('.'))]; if(node && tr.name.endsWith('.quaternion')) node.quaternion.fromArray(tr.values, 0).normalize(); }
    sr.updateMatrixWorld(true);
    for(const [side, sx, src, lo] of [['leftUpperArm', 1, 'upperarml', 'leftLowerArm'], ['rightUpperArm', -1, 'upperarmr', 'rightLowerArm']]){
      const ua = HB[side], la = HB[lo], sb = B[src]; if(!ua || !la || !sb) continue;
      const Di = sb.getWorldQuaternion(Q()).multiply(srcRest.get(sb).clone().invert());
      const d0 = la.getWorldPosition(new THREE.Vector3()).sub(ua.getWorldPosition(new THREE.Vector3())).normalize().applyQuaternion(Di);
      const d1 = new THREE.Vector3(0.24*sx, -1, 0.1).normalize();
      const full = d0.angleTo(d1); if(full < 1e-3) continue;
      const rw = new THREE.Quaternion().setFromAxisAngle(d0.clone().cross(d1).normalize(), Math.min(full, armDown));
      const r = Di.clone().invert().multiply(rw).multiply(Di);
      ua.traverse(o=>{ if(tgtRest.has(o)) tgtRest.get(o).premultiply(r); });
    }
  }
  const tByObj = new Map(pairs.map(p=> [p.t, p]));
  // thứ tự cha trước con trong khung VRM, kèm xương không gắn động tác nằm giữa (cổ, vai…)
  const order = []; HB.hips.traverse(o=>{ if(!o.isMesh && o.isObject3D) order.push(o); });
  const hipsParentQ = HB.hips.parent.getWorldQuaternion(Q()), hipsParentInv = HB.hips.parent.matrixWorld.clone().invert();
  const hipsRestW = HB.hips.getWorldPosition(new THREE.Vector3()), srcHipsRestW = B.hips.getWorldPosition(new THREE.Vector3());
  const hipsK = hipsRestW.y/Math.max(1e-3, srcHipsRestW.y);
  const rest = new Map(order.map(o=> [o, o.quaternion.clone()]));
  const out = {};
  for(const [name, clip] of Object.entries(rig.clips)){
    const tracks = clip.tracks.map(tr=> ({tr, node:B[tr.name.slice(2, tr.name.lastIndexOf('.'))], prop:tr.name.slice(tr.name.lastIndexOf('.') + 1), it:tr.createInterpolant()}));
    const n = Math.max(2, Math.ceil(clip.duration*FPS) + 1), times = [], Rv = new Map(order.map(o=> [o, []])), Hv = [];
    for(let f = 0; f < n; f++){ const t = Math.min(clip.duration, f/FPS); times.push(t);
      for(const r of rig.bones){ B[r.n].quaternion.fromArray(r.q); B[r.n].position.fromArray(r.t); }
      for(const x of tracks){ if(!x.node) continue; const v = x.it.evaluate(t); if(x.prop === 'quaternion') x.node.quaternion.fromArray(v).normalize(); else if(x.prop === 'position') x.node.position.fromArray(v); }
      sr.updateMatrixWorld(true);
      const W = new Map();
      for(const o of order){
        const pW = o === HB.hips ? hipsParentQ : W.get(o.parent) || o.parent.getWorldQuaternion(Q());
        const p = tByObj.get(o); let w;
        if(p){ const d = p.s.getWorldQuaternion(Q()).multiply(srcRest.get(p.s).clone().invert()); w = d.multiply(tgtRest.get(o)); o.quaternion.copy(pW.clone().invert().multiply(w)).normalize(); }
        else { o.quaternion.copy(rest.get(o)); w = pW.clone().multiply(o.quaternion); }
        W.set(o, w);
        if(p){ const arr = Rv.get(o), q = o.quaternion, L = arr.length; if(L >= 4 && arr[L - 4]*q.x + arr[L - 3]*q.y + arr[L - 2]*q.z + arr[L - 1]*q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); arr.push(q.x, q.y, q.z, q.w); } }
      const d = B.hips.getWorldPosition(new THREE.Vector3()).sub(srcHipsRestW).multiplyScalar(hipsK);
      Hv.push(...hipsRestW.clone().add(d).applyMatrix4(hipsParentInv).toArray());
    }
    const T = [];
    for(const o of order) if(tByObj.has(o)) T.push(new THREE.QuaternionKeyframeTrack(o.name + '.quaternion', times, Rv.get(o)));
    if(clip.tracks.some(t=> t.name === 'k_hips.position')) T.push(new THREE.VectorKeyframeTrack(HB.hips.name + '.position', times, Hv));
    out[name] = new THREE.AnimationClip(name, clip.duration, T);
  }
  for(const o of order) o.quaternion.copy(rest.get(o));   // trả về tư thế đứng
  root.updateMatrixWorld(true);
  return out;
}

/* =====================================================================================
   DÁNG ĐỨNG YÊN "CHỐNG CẰM SUY NGHĨ": đứng thẳng, tay phải nắm hờ đỡ cằm, tay trái vắt ngang bụng đỡ khuỷu tay phải.
   Tính bằng tay (IK hai đốt) trên khung VRM ở tư thế chữ T; thở nhẹ và nghiêng đầu chậm, lặp lại mỗi 4 giây.
   ===================================================================================== */
function thinkPose(THREE, root, HB, base){
  const D = 4, N = 48, Q = ()=> new THREE.Quaternion(), V = (x, y, z)=> new THREE.Vector3(x, y, z), wp = o=> o.getWorldPosition(V(0, 0, 0));
  // xương sẽ ghi động tác: mọi xương động tác đứng cũ có + ngón tay + cổ
  const FING = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'], JT = ['Metacarpal', 'Proximal', 'Intermediate', 'Distal'];
  const names = new Set(base.tracks.filter(t=> t.name.endsWith('.quaternion')).map(t=> t.name.slice(0, -11)));
  const bones = []; root.traverse(o=>{ if(names.has(o.name)) bones.push(o); });
  for(const s of ['left', 'right']) for(const f of FING) for(const j of JT){ const o = HB[s + f + j]; if(o && !bones.includes(o)) bones.push(o); }
  if(HB.neck && !bones.includes(HB.neck)) bones.push(HB.neck);
  const restQ = new Map(bones.map(o=> [o, o.quaternion.clone()])), hipsP = HB.hips.position.clone();
  const reset = ()=>{ for(const [o, q] of restQ) o.quaternion.copy(q); HB.hips.position.copy(hipsP); root.updateMatrixWorld(true); };
  reset();
  // khung "chữ T" lúc nghỉ (toạ độ thế giới của nhân vật: +x bên trái bé, +y lên, +z phía trước mặt)
  const rw = new Map(bones.map(o=> [o, o.getWorldQuaternion(Q())]));
  const rd = new Map(), dirOf = (o, c)=> wp(c).sub(wp(o)).normalize();
  for(const s of ['left', 'right']){ const fc = HB[s + 'MiddleProximal'] || HB[s + 'IndexProximal'];
    rd.set(HB[s + 'UpperArm'], dirOf(HB[s + 'UpperArm'], HB[s + 'LowerArm'])); rd.set(HB[s + 'LowerArm'], dirOf(HB[s + 'LowerArm'], HB[s + 'Hand'])); if(fc) rd.set(HB[s + 'Hand'], dirOf(HB[s + 'Hand'], fc)); }
  const L1 = wp(HB.rightUpperArm).distanceTo(wp(HB.rightLowerArm)), L2 = wp(HB.rightLowerArm).distanceTo(wp(HB.rightHand));
  const H = wp(HB.head), sc = (H.y - wp(HB.hips).y)/0.733;           // tỉ lệ so với bé chuẩn (đầu cách hông 0,733)
  const chinL = V(0, -0.06*sc, 0.135*sc);                               // cằm, tính từ gốc đầu (đo trên mô hình)
  // quay một xương để trục dọc (tới xương con) trỏ theo dir, mặt "lòng bàn tay" (lúc chữ T úp xuống -y) hướng theo nor
  const basis = (d, n)=>{ const x = d.clone().normalize(), y = n.clone().sub(x.clone().multiplyScalar(n.dot(x))).normalize(), z = x.clone().cross(y); return new THREE.Matrix4().makeBasis(x, y, z); };
  function aim(o, child, dir, nor){
    const d0 = rd.get(o);
    const R = Q().setFromRotationMatrix(basis(dir, nor).multiply(basis(d0, V(0, -1, 0)).invert()));
    const w = R.multiply(rw.get(o)), pq = o.parent.getWorldQuaternion(Q());
    o.quaternion.copy(pq.invert().multiply(w)).normalize(); o.updateMatrixWorld(true);
  }
  // xoay thêm quanh trục thế giới
  function turn(o, axis, a){ const w = Q().setFromAxisAngle(axis, a).multiply(o.getWorldQuaternion(Q())), pq = o.parent.getWorldQuaternion(Q()); o.quaternion.copy(pq.invert().multiply(w)).normalize(); o.updateMatrixWorld(true); }
  // khuỷu tay: điểm trên vòng tròn hai đốt gần chỗ mong muốn nhất
  function elbow(S, W, hint){
    const u = W.clone().sub(S); let d = u.length(); u.normalize(); d = Math.min(d, (L1 + L2)*0.999);
    const a = (L1*L1 - L2*L2 + d*d)/(2*d), r = Math.sqrt(Math.max(0, L1*L1 - a*a)), C = S.clone().addScaledVector(u, a);
    const p = hint.clone().sub(C); p.addScaledVector(u, -p.dot(u)); return C.addScaledVector(p.normalize(), r);
  }
  // cong ngón: quanh trục "gập" của bàn tay lúc chữ T (tay phải quanh +z, tay trái quanh -z), ngón cái gập ít và quanh trục khác
  function curl(side, deg, thumb){
    const sx = side === 'left' ? -1 : 1;
    for(const f of FING) JT.forEach((j, i)=>{ const o = HB[side + f + j]; if(!o) return;
      const thumbJ = f === 'Thumb', a = (thumbJ ? thumb*(i ? 1 : 0.5) : deg*(i === 1 ? 1 : i === 2 ? 1.1 : i === 3 ? 0.8 : 0))*Math.PI/180;
      if(!a) return; const ax = (thumbJ ? V(0.3*sx, -1, 0.6) : V(0, 0, sx)).normalize();
      const w = Q().setFromAxisAngle(ax, a).multiply(rw.get(o));   // gập trong khung chữ T của bàn tay…
      const hw = rw.get(HB[side + 'Hand']), cur = HB[side + 'Hand'].getWorldQuaternion(Q());
      const ww = cur.multiply(hw.clone().invert()).multiply(w);    // …rồi theo bàn tay đã xoay
      o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(ww)).normalize(); o.updateMatrixWorld(true); });
  }
  const times = [], vals = new Map(bones.map(o=> [o, []]));
  for(let f = 0; f <= N; f++){ const t = f/N*D, ph = t/D*Math.PI*2; times.push(t);
    reset();
    // thở: ngực nhô nhẹ; đầu nghiêng về phía tay chống, cúi nhẹ, đung đưa chậm
    turn(HB.chest, V(1, 0, 0), (-1.2 + 0.8*Math.sin(ph))*Math.PI/180);
    turn(HB.head, V(0, 0, 1), (8 + 2.5*Math.sin(ph + 0.8))*Math.PI/180);
    turn(HB.head, V(1, 0, 0), (5 + 1.2*Math.sin(ph*2))*Math.PI/180);
    turn(HB.head, V(0, 1, 0), (-6 + 2*Math.sin(ph + 2))*Math.PI/180);
    // tay phải: cổ tay ngay dưới cằm, khuỷu tay chống trước ngực
    const chin = chinL.clone().applyQuaternion(HB.head.getWorldQuaternion(Q()).multiply(rw.get(HB.head).clone().invert())).add(wp(HB.head));
    const Wr = chin.clone().add(V(-0.02*sc, -0.085*sc, 0.045*sc)), Sr = wp(HB.rightUpperArm);
    const Er = elbow(Sr, Wr, V(-0.1*sc, H.y - 0.4*sc, H.z + 0.34*sc));
    aim(HB.rightUpperArm, HB.rightLowerArm, Er.clone().sub(Sr), V(1, 0, 0.2));
    aim(HB.rightLowerArm, HB.rightHand, Wr.clone().sub(Er), V(0.6, 0, -1));
    const rf = HB.rightMiddleProximal || HB.rightIndexProximal;
    if(rf) aim(HB.rightHand, rf, V(0.05, 1, 0.35), V(0.2, 0.3, -1));
    curl('right', 80, 35);
    // tay trái: vắt ngang bụng, lòng bàn tay ngửa đỡ dưới khuỷu tay phải
    const Sl = wp(HB.leftUpperArm), Wl = Er.clone().add(V(0.15*sc, -0.06*sc, 0.04*sc));
    const El = elbow(Sl, Wl, V(0.22*sc, H.y - 0.52*sc, H.z + 0.22*sc));
    aim(HB.leftUpperArm, HB.leftLowerArm, El.clone().sub(Sl), V(-1, 0, 0.3));
    aim(HB.leftLowerArm, HB.leftHand, Wl.clone().sub(El), V(0, -1, 0));
    const lf = HB.leftMiddleProximal || HB.leftIndexProximal;
    if(lf) aim(HB.leftHand, lf, Wl.clone().sub(El).add(V(0, 0.15, 0)), V(0, -1, 0));
    curl("left", 45, 15);
    for(const o of bones){ const arr = vals.get(o), q = o.quaternion, L = arr.length; if(L >= 4 && arr[L - 4]*q.x + arr[L - 3]*q.y + arr[L - 2]*q.z + arr[L - 1]*q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); arr.push(q.x, q.y, q.z, q.w); }
  }
  reset();
  const tr = bones.map(o=> new THREE.QuaternionKeyframeTrack(o.name + '.quaternion', times, vals.get(o)));
  tr.push(new THREE.VectorKeyframeTrack(HB.hips.name + '.position', [0, D], [...hipsP.toArray(), ...hipsP.toArray()]));
  return new THREE.AnimationClip('idle', D, tr);
}

/* =====================================================================================
   TẠO MỘT BÉ GÁI (bản sao của mẫu) — cùng cách điều khiển như hero3d.js
   ===================================================================================== */
export function createGirlVRM(THREE, T, opts = {}){
  const object = SkeletonUtils.clone(T.root);
  // ghép vật thể mẫu → vật thể bản sao (cây giống hệt nhau)
  const tl = [], cl = []; T.root.traverse(o=> tl.push(o)); object.traverse(o=> cl.push(o));
  const M = new Map(tl.map((o, i)=> [o, cl[i]])), C_ = o=> M.get(o);
  // viền dùng chung hệ số biến hình với phần thân (để mặt chớp mắt cả viền)
  T.outlines.forEach(o=>{ const a = C_(o), b = C_(o.userData.olOf); if(a && b?.morphTargetInfluences) a.morphTargetInfluences = b.morphTargetInfluences; });
  const HBc = Object.fromEntries(Object.entries(T.HB).map(([k, o])=> [k, C_(o)]));

  const D = Math.PI/180, V = (x, y, z)=> new THREE.Vector3(x, y, z);
  const Cc = Object.assign({blade:0xffe27a}, opts.colors || {}), WHITE = 0xfdeedb;
  const merge = opts.merge, mat = opts.material, glow = opts.glowMaterial, addOutline = opts.outline || (()=>{});
  const Qd = Math.max(0.4, Math.min(1, opts.detail ?? 1)), q = (n, lo = 4)=> Math.max(lo, Math.round(n*Qd));
  const M4 = (p, s = [1, 1, 1], r = [0, 0, 0])=> new THREE.Matrix4().compose(p.isVector3 ? p : V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(...s));
  const meshes = [];

  // ---- GẬY PHÉP NGÔI SAO (giống hero3d.js) ----
  const weapon = C_(T.slot), wpn = new THREE.Group(); weapon.add(wpn);
  if(merge && mat){
    const stick = [{g:new THREE.CylinderGeometry(0.013, 0.013, 0.44, q(8)), m:M4([0, 0, 0.14], [1, 1, 1], [Math.PI/2, 0, 0]), c:WHITE}];
    for(let i = 0; i < 4; i++) stick.push({g:new THREE.CylinderGeometry(0.0145, 0.0145, 0.02, q(8)), m:M4([0, 0, i*0.09], [1, 1, 1], [Math.PI/2, 0, 0]), c:0xf48aa0});
    stick.push({g:new THREE.SphereGeometry(1, q(8), q(6)), m:M4([0, 0, -0.085], [0.022, 0.022, 0.022]), c:0xf48aa0});
    const sm = new THREE.Mesh(merge(stick), mat); wpn.add(sm); meshes.push(sm); addOutline(sm, 0.006);
    const star = new THREE.Shape(); for(let i = 0; i < 10; i++){ const r = i % 2 ? 0.032 : 0.072, a = i/10*Math.PI*2; i ? star.lineTo(Math.sin(a)*r, Math.cos(a)*r) : star.moveTo(Math.sin(a)*r, Math.cos(a)*r); }
    const sg = new THREE.ExtrudeGeometry(star, {depth:0.02, bevelEnabled:true, bevelSize:0.008, bevelThickness:0.008, bevelSegments:1}); sg.translate(0, 0, -0.01);
    const st = new THREE.Mesh(merge([{g:sg, m:M4([0, 0, 0.42], [1, 1, 1], [0, Math.PI/2, 0]), c:Cc.blade}]), glow || mat); wpn.add(st); meshes.push(st); addOutline(st, 0.008); }
  const weaponTip = new THREE.Object3D(); weaponTip.position.set(0, 0, 0.44); weapon.add(weaponTip);
  const weaponMid = new THREE.Object3D(); weaponMid.position.set(0, 0, 0.22); weapon.add(weaponMid);
  const B = Object.assign({}, HBc, {weapon});
  let wpnS = 0, wpnHold = false, wpnLeft = 0; wpn.scale.setScalar(0.001); wpn.visible = false;

  /* ---------------- ĐỘNG TÁC ---------------- */
  const CL = T.clips, mixer = new THREE.AnimationMixer(object), A = {};
  const TS = {attack1:2.0, attack2:2.0, attack3:1.65, skill:1.0, hurt:1.6, die:1.2, revive:1.7, victory:1.1};
  const LOOP = ['idle', 'idleK', 'idle2', 'run', 'walk', 'think'], IDLE = opts.idle || 'idle', IDK = A_ => CL.idleK && IDLE === 'idle' ? 'idleK' : null;
  Object.keys(CL).forEach(k=>{ const a = A[k] = mixer.clipAction(CL[k]); if(!LOOP.includes(k)){ a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } a.timeScale = TS[k] || 1; a.enabled = true; a.setEffectiveWeight(0); a.play(); a.paused = true; });
  const IK = IDK(); [IDLE, 'run', 'walk', IK].filter(Boolean).forEach(k=> A[k].paused = false);
  let holdS = 0;   // đang cầm gậy mà đứng yên thì về dáng đứng cũ (tay phải không chống cằm)
  const EVT = {attack1:[{t:0.43, ev:'hit', d:{combo:1, dmgScale:1}}], attack2:[{t:0.25, ev:'hit', d:{combo:2, dmgScale:1.15}}], attack3:[{t:0.6, ev:'hit', d:{combo:3, dmgScale:1.6}}], skill:[{t:0.5, ev:'impact', d:{}}]};
  const CB = {hit:[], impact:[], end:[]};
  let speed = 0, speedS = 0, cur = null, curW = 0, prev = null, prevW = 0, fired = new Set(), dead = false, thinking = false, queued = false, lastAtkEnd = -9, clock = 0;
  const FADE_IN = {attack1:0.06, attack2:0.05, attack3:0.06, skill:0.08, hurt:0.05, die:0.15, revive:0.1, victory:0.12};
  function play(name){
    if(cur && cur !== name){ prev = cur; prevW = curW; }
    cur = name; curW = cur === prev ? curW : 0; fired = new Set(); const a = A[name]; a.reset(); a.timeScale = TS[name] || 1; a.paused = false; a.play(); }
  const busy = ()=> cur && cur !== 'hurt';

  /* ---------------- NÉT MẶT (biểu cảm VRM) ---------------- */
  const EMO = {neutral:{}, happy:{happy:0.75}, joy:{happy:1}, coy:{happy:0.4, relaxed:0.35}, think:{relaxed:0.35}, angry:{angry:0.85}, worried:{sad:0.55},
    sad:{sad:0.9}, surprised:{surprised:1}, pain:{sad:0.5, blink:0.6}, dead:{blink:1}, sleepy:{blink:0.85}};
  const EX = {}; for(const [n, bs] of Object.entries(T.EXPS)) EX[n] = bs.map(b=> ({m:C_(b.mesh), i:b.index, w:b.w})).filter(b=> b.m?.morphTargetInfluences);
  if(!EX.surprised && EX.happy) EMO.surprised = {happy:0.6};
  const touched = []; Object.values(EX).flat().forEach(b=> touched.push(b));
  const ew = {}; let mood = 'neutral', emoteName = null, emoteT = 0, shownEmo = '', blinkT = 2.5, blinking = 0;
  function applyFace(dt){
    const tgt = EMO[shownEmo] || {}, k = Math.min(1, dt*12);
    const keys = new Set([...Object.keys(ew), ...Object.keys(tgt)]);
    for(const n of keys) ew[n] = (ew[n] || 0) + ((tgt[n] || 0) - (ew[n] || 0))*k;
    const eyesBusy = (ew.happy || 0) + (ew.blink || 0) + (ew.surprised || 0) > 0.6;
    const bl = Math.max(ew.blink || 0, blinking > 0 && !eyesBusy ? 1 : 0);
    for(const b of touched) b.m.morphTargetInfluences[b.i] = 0;
    for(const [n, w] of Object.entries(ew)){ const v = n === 'blink' ? bl : w; if(v > 0.001 && EX[n]) for(const b of EX[n]) b.m.morphTargetInfluences[b.i] = Math.min(1, b.m.morphTargetInfluences[b.i] + v*b.w); }
    if(!ew.blink && bl > 0 && EX.blink) for(const b of EX.blink) b.m.morphTargetInfluences[b.i] = Math.min(1, b.m.morphTargetInfluences[b.i] + bl*b.w);
  }

  /* ---------------- LÒ XO: tóc, váy, nơ ---------------- */
  const useSpring = opts.springs ?? (Qd >= 0.6);
  const SP = useSpring ? T.SPR.map(s=>{ const bone = C_(s.bone), tail = s.tail ? C_(s.tail) : null; if(!bone?.parent) return null;
    // đuôi ảo cho khớp cuối: kéo dài 7 cm theo hướng xương
    const tl = tail ? tail.position.clone() : (bone.position.lengthSq() > 1e-10 ? bone.position.clone().normalize().multiplyScalar(0.07) : V(0, -0.07, 0));
    return {bone, init:bone.quaternion.clone(), tl, axis:tl.clone().normalize(), L:tl.length(), stiff:s.stiff, grav:s.grav, gdir:s.gdir.clone().normalize(), drag:s.drag, hit:s.hit,
      cols:s.groups.flatMap(g=> T.COL[g] || []).map(c=> ({node:C_(c.node), off:c.off, r:c.r, tail:c.tail})).filter(c=> c.node), cur:null, prv:null}; }).filter(Boolean) : [];
  const _h = V(), _t = V(), _n = V(), _c = V(), _c2 = V(), _pq = new THREE.Quaternion(), _rq = new THREE.Quaternion(), _s = V(), _p = V(), _seg = V();
  function springs(dt){
    if(!SP.length) return;
    dt = Math.min(dt, 1/30);
    for(const j of SP){
      j.bone.parent.matrixWorld.decompose(_p, _pq, _s); const sc = _s.x;
      _h.setFromMatrixPosition(j.bone.matrixWorld);
      const len = j.L*sc;
      if(!j.cur || j.cur.distanceTo(_h) > len*4){ j.cur = j.tl.clone().applyMatrix4(j.bone.matrixWorld); j.prv = j.cur.clone(); }
      _rq.copy(_pq).multiply(j.init);
      _t.copy(j.cur).sub(j.prv).multiplyScalar(1 - j.drag).add(j.cur)
        .addScaledVector(_n.copy(j.axis).applyQuaternion(_rq), j.stiff*dt*sc).addScaledVector(j.gdir, j.grav*dt*sc);
      _t.sub(_h).setLength(len).add(_h);
      for(const c of j.cols){ c.node.matrixWorld.decompose(_p, _pq, _s);
        const r = (c.r + j.hit)*_s.x; _c.copy(c.off).applyMatrix4(c.node.matrixWorld);
        if(c.tail){ _c2.copy(c.tail).applyMatrix4(c.node.matrixWorld); _seg.subVectors(_c2, _c); const L2 = _seg.lengthSq(); const u = L2 > 1e-10 ? Math.max(0, Math.min(1, _n.subVectors(_t, _c).dot(_seg)/L2)) : 0; _c.addScaledVector(_seg, u); }
        if(_t.distanceToSquared(_c) < r*r){ _t.sub(_c).setLength(r).add(_c); _t.sub(_h).setLength(len).add(_h); } }
      j.prv.copy(j.cur); j.cur.copy(_t);
      // quay xương để trỏ về đuôi mới
      j.bone.parent.matrixWorld.decompose(_p, _pq, _s); _rq.copy(_pq).multiply(j.init);
      _n.copy(_t).sub(_h).applyQuaternion(_rq.invert()).normalize();
      j.bone.quaternion.copy(j.init).multiply(_pq.setFromUnitVectors(j.axis, _n));
      j.bone.updateMatrixWorld(true);
    }
  }

  const api = {
    object, bones:B, weaponTip, weaponMid, mixer, clips:CL, actions:A, src:'VRoid Studio (kit/girl.vrm) + động tác KayKit Adventurers 1.0 (CC0)', tris:T.tris,
    on(ev, fn){ (CB[ev] = CB[ev] || []).push(fn); return api; },
    setMove(s){ speed = Math.max(0, Math.min(1, s)); },
    get action(){ return cur; },
    attack(){
      if(dead || cur === 'skill' || cur === 'victory' || cur === 'revive') return 0;
      if(cur && cur.startsWith('attack')){ const a = A[cur], k = a.time/CL[cur].duration;
        if(cur === 'attack3'){ if(k > 0.75){ play('attack1'); return 1; } queued = false; return 0; }
        if(k > 0.5){ const n = +cur.slice(-1) + 1; play('attack' + n); return n; }
        queued = true; return 0; }
      const n = clock - lastAtkEnd < 0.35 && api._lastCombo && api._lastCombo < 3 ? api._lastCombo + 1 : 1; play('attack' + n); return n; },
    skill(){ if(dead || cur === 'skill' || cur === 'revive') return false; play('skill'); return true; },
    hurt(){ if(dead) return; api.emote('pain', 0.5); if(busy()) return; play('hurt'); },
    die(){ if(dead) return; dead = true; emoteT = 0; play('die'); },
    revive(){ if(!dead) return; dead = false; api.emote('happy', 1.2); play('revive'); },
    victory(){ api.emote('joy', 2); if(dead || busy()) return; play('victory'); },
    emote(n, t = 1.6){ if(dead || !EMO[n]) return; emoteName = n; emoteT = t; },
    setMood(n){ if(EMO[n]) mood = n; },
    get emotion(){ return shownEmo; },
    think(on){ thinking = !!on; },
    update(dt){
      clock += dt; speedS += (speed - speedS)*Math.min(1, dt*10);
      emoteT = Math.max(0, emoteT - dt); shownEmo = dead ? 'dead' : emoteT > 0 ? emoteName : thinking ? 'think' : mood;
      blinkT -= dt; if(blinkT <= 0){ blinking = 0.12; blinkT = 2 + Math.random()*3; } blinking = Math.max(0, blinking - dt);
      applyFace(dt);
      if(cur){ const a = A[cur], dur = CL[cur].duration;
        (EVT[cur] || []).forEach((e, i)=>{ if(!fired.has(i) && a.time >= e.t){ fired.add(i); CB[e.ev].forEach(f=> f(e.d)); } });
        curW = Math.min(1, curW + dt/(FADE_IN[cur] || 0.08));
        const k = a.time/dur, done = cur === 'die' ? false : k >= 0.999 || (!a.isRunning() && a.time > 0);
        if(cur.startsWith('attack') && queued && k > 0.5 && cur !== 'attack3'){ queued = false; const n = +cur.slice(-1) + 1; play('attack' + n); }
        else if(done){ if(cur.startsWith('attack')){ lastAtkEnd = clock; api._lastCombo = +cur.slice(-1); } prev = cur; prevW = curW; cur = null; curW = 0; queued = false; CB.end.forEach(f=> f(prev)); }
      }
      if(prev){ prevW = Math.max(0, prevW - dt/0.18); if(prevW <= 0){ A[prev].setEffectiveWeight(0); A[prev].paused = true; prev = null; } }
      const act = (cur ? curW : 0) + (prev ? prevW : 0), base = Math.max(0, 1 - act);
      const mv = Math.min(1, speedS*2.5), rn = Math.max(0, Math.min(1, (speedS - 0.3)/0.35));
      holdS += ((wpnHold && IK ? 1 : 0) - holdS)*Math.min(1, dt*8);
      A[IDLE].setEffectiveWeight(base*(1 - mv)*(1 - holdS)); if(IK) A[IK].setEffectiveWeight(base*(1 - mv)*holdS); A.walk.setEffectiveWeight(base*mv*(1 - rn)); A.run.setEffectiveWeight(base*mv*rn);
      A.run.timeScale = 0.85 + speedS*0.35; A.walk.timeScale = 0.9 + speedS*0.8;
      if(cur) A[cur].setEffectiveWeight(curW); if(prev) A[prev].setEffectiveWeight(prevW);
      Object.keys(A).forEach(k=>{ if(k !== cur && k !== prev && ![IDLE, IK, 'run', 'walk'].includes(k)) A[k].setEffectiveWeight(0); });
      if(wpnHold || (cur && /^(attack|skill)/.test(cur))) wpnLeft = 0.45; else wpnLeft = Math.max(0, wpnLeft - dt);
      wpnS += ((wpnLeft > 0 ? 1 : 0) - wpnS)*Math.min(1, dt*(wpnLeft > 0 ? 22 : 9)); wpn.visible = wpnS > 0.02; wpn.scale.setScalar(Math.max(0.001, wpnS));
      mixer.update(dt);
      object.updateMatrixWorld(true);
      springs(dt);
    },
    holdWeapon(on){ wpnHold = !!on; },
    dispose(){ meshes.forEach(m=> m.geometry.dispose()); mixer.stopAllAction(); mixer.uncacheRoot(object); }
  };
  api.update(0);
  return api;
}
