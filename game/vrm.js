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
// src: đường dẫn (mặc định kit/girl.vrm; bé trai kit/boy.vrm) hoặc ArrayBuffer. Trả về null nếu chưa có file. Thông số đọc ở file .json cùng tên (girl.json, boy.json).
// opts.haTay: số độ hạ cánh tay (mặc định lấy ở kit/girl.json, không có thì HA_TAY)
// opts.dungYen: 'chongCam' (mặc định: chống cằm và vài dáng đứng khác, đứng yên lâu thì đổi ngẫu nhiên) hoặc 'kaykit' (dáng đứng cũ); cũng đọc ở kit/girl.json
// opts.diChay: 'moi' (mặc định: đi, chạy, ăn mừng tự làm cho dáng người mảnh) hoặc 'kaykit' (động tác cũ); cũng đọc ở kit/girl.json
export async function loadVRM(THREE, rig, src = KIT + 'girl.vrm', opts = {}){
  let buf = src;
  if(opts.haTay == null || opts.dungYen == null || opts.diChay == null){ try{ const r = await fetch(typeof src === 'string' ? src.replace(/\.vrm(\?.*)?$/, '.json') : KIT + 'girl.json', {cache:'no-cache'}); if(r.ok){ const j = await r.json();
    if(opts.haTay == null && typeof j.haTay === 'number') opts = {...opts, haTay:j.haTay};
    if(opts.dungYen == null && typeof j.dungYen === 'string') opts = {...opts, dungYen:j.dungYen};
    if(opts.diChay == null && typeof j.diChay === 'string') opts = {...opts, diChay:j.diChay}; } }catch(e){} }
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
  // động tác tự làm cho dáng người mảnh: đứng chống cằm, đi, chạy (opts.dungYen = 'kaykit' giữ dáng đứng cũ; opts.diChay = 'kaykit' giữ đi, chạy cũ)
  if(HB.rightLowerArm && HB.rightHand && HB.leftLowerArm && HB.leftHand && HB.leftLowerLeg && HB.rightLowerLeg && HB.leftFoot && HB.rightFoot){
    const Kp = procKit(THREE, root, HB, clips.idle);
    if(opts.dungYen !== 'kaykit'){ clips.idleK = clips.idle; clips.idle = thinkPose(Kp); }
    if(opts.dungYen !== 'kaykit') Object.assign(clips, idlePoses(Kp));
    if(opts.diChay !== 'kaykit'){ clips.walk = locoClip(Kp, 'walk'); clips.run = locoClip(Kp, 'run'); clips.victory = victoryClip(Kp); }
    Object.assign(clips, tossClips(Kp)); }

  root.updateMatrixWorld(true);
  const BODY = bodyShape(THREE, root, HB);   // hình khối thân để tay khỏi chui qua người
  return {root, HB, EXPS, SPR, COL, BODY, clips, outlines, slot, rig, haTay, dungYen:opts.dungYen === 'kaykit' ? 'kaykit' : 'chongCam', tris:countTris(scene), v:v1 ? 1 : 0, meta:v1?.meta || v0?.meta || {}};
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
   ĐỘNG TÁC TỰ LÀM CHO BÉ GÁI MẢNH (thay động tác KayKit vốn làm cho nhân vật tròn, chân ngắn):
   • đứng yên: đứng thẳng dồn trọng tâm một chân, tay phải chống cằm suy nghĩ, tay trái đỡ khuỷu; thở nhẹ, nghiêng đầu chậm
   • đi, chạy: bước theo chu kỳ (bàn chân đặt gót rồi nhón mũi), hông nhún và xoay ngược vai, tay đánh nhịp ngược chân
   Tính bằng IK hai đốt trên khung VRM ở tư thế chữ T (không cần thư viện), nướng sẵn thành AnimationClip như động tác khác.
   ===================================================================================== */
function procKit(THREE, root, HB, base){
  const Q = ()=> new THREE.Quaternion(), V = (x, y, z)=> new THREE.Vector3(x, y, z), wp = o=> o.getWorldPosition(V(0, 0, 0));
  const FING = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'], JT = ['Metacarpal', 'Proximal', 'Intermediate', 'Distal'];
  // xương ghi động tác: các xương động tác cũ có + ngón tay + cổ, vai
  const names = new Set(base.tracks.filter(t=> t.name.endsWith('.quaternion')).map(t=> t.name.slice(0, -11)));
  const bones = []; root.traverse(o=>{ if(names.has(o.name)) bones.push(o); });
  for(const s of ['left', 'right']) for(const f of FING) for(const j of JT){ const o = HB[s + f + j]; if(o && !bones.includes(o)) bones.push(o); }
  for(const k of ['neck', 'upperChest']) if(HB[k] && !bones.includes(HB[k])) bones.push(HB[k]);
  const restQ = new Map(bones.map(o=> [o, o.quaternion.clone()])), hipsP = HB.hips.position.clone();
  const reset = ()=>{ for(const [o, q] of restQ) o.quaternion.copy(q); HB.hips.position.copy(hipsP); root.updateMatrixWorld(true); };
  reset();
  // tư thế chữ T lúc nghỉ, toạ độ của nhân vật: +x bên trái bé, +y lên, +z trước mặt
  const rw = new Map(bones.map(o=> [o, o.getWorldQuaternion(Q())]));
  const rd = new Map(), dirOf = (o, c)=> wp(c).sub(wp(o)).normalize();
  for(const s of ['left', 'right']){ const fc = HB[s + 'MiddleProximal'] || HB[s + 'IndexProximal'];
    rd.set(HB[s + 'UpperArm'], dirOf(HB[s + 'UpperArm'], HB[s + 'LowerArm'])); rd.set(HB[s + 'LowerArm'], dirOf(HB[s + 'LowerArm'], HB[s + 'Hand'])); if(fc) rd.set(HB[s + 'Hand'], dirOf(HB[s + 'Hand'], fc));
    rd.set(HB[s + 'UpperLeg'], dirOf(HB[s + 'UpperLeg'], HB[s + 'LowerLeg'])); rd.set(HB[s + 'LowerLeg'], dirOf(HB[s + 'LowerLeg'], HB[s + 'Foot']));
    if(HB[s + 'Toes']) rd.set(HB[s + 'Foot'], dirOf(HB[s + 'Foot'], HB[s + 'Toes'])); }
  const len = (a, b)=> wp(a).distanceTo(wp(b));
  const K = {Q, V, wp, HB, rw,
    arm:[len(HB.rightUpperArm, HB.rightLowerArm), len(HB.rightLowerArm, HB.rightHand)],
    legL:[len(HB.leftUpperLeg, HB.leftLowerLeg), len(HB.leftLowerLeg, HB.leftFoot)],
    ankleY:wp(HB.leftFoot).y, toe:HB.leftToes ? wp(HB.leftToes).sub(wp(HB.leftFoot)) : V(0, -0.08, 0.14), hipsY:wp(HB.hips).y, H:wp(HB.head)};
  K.sc = (K.H.y - K.hipsY)/0.733;   // tỉ lệ so với bé chuẩn (đầu cách hông 0,733)
  const basis = (d, n)=>{ const x = d.clone().normalize(), y = n.clone().sub(x.clone().multiplyScalar(n.dot(x))).normalize(), z = x.clone().cross(y); return new THREE.Matrix4().makeBasis(x, y, z); };
  // đặt hướng thế giới cho một xương
  K.setW = (o, w)=>{ o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(w)).normalize(); o.updateMatrixWorld(true); };
  // quay xương để trục dọc trỏ theo dir; nor: hướng mà mặt "rn" (lúc chữ T) phải quay về (tay: lòng bàn tay úp -y; chân: đầu gối +z)
  K.aim = (o, dir, nor, rn = V(0, -1, 0))=>{ const R = Q().setFromRotationMatrix(basis(dir, nor).multiply(basis(rd.get(o), rn).invert())); K.setW(o, R.multiply(rw.get(o))); };
  // xoay thêm quanh trục thế giới
  K.turn = (o, axis, a)=>{ if(a) K.setW(o, Q().setFromAxisAngle(axis, a).multiply(o.getWorldQuaternion(Q()))); };
  // khớp giữa của chuỗi hai đốt: điểm trên vòng tròn gần chỗ gợi ý nhất
  K.ik = (S, W, hint, L1, L2)=>{ const u = W.clone().sub(S); let d = u.length(); u.normalize(); d = Math.min(d, (L1 + L2)*0.999);
    const a = (L1*L1 - L2*L2 + d*d)/(2*d), r = Math.sqrt(Math.max(0, L1*L1 - a*a)), C = S.clone().addScaledVector(u, a);
    const p = hint.clone().sub(C); p.addScaledVector(u, -p.dot(u)); if(p.lengthSq() < 1e-10) p.set(0, 0, 1); return C.addScaledVector(p.normalize(), r); };
  // cong ngón: gập quanh trục "nắm tay" của bàn tay lúc chữ T rồi theo bàn tay đã xoay
  K.curl = (side, deg, thumb)=>{ const sx = side === 'left' ? -1 : 1, hb = HB[side + 'Hand'], hw = rw.get(hb), cur = hb.getWorldQuaternion(Q()).multiply(hw.clone().invert());
    for(const f of FING) JT.forEach((j, i)=>{ const o = HB[side + f + j]; if(!o) return;
      const th = f === 'Thumb', a = (th ? thumb*(i ? 1 : 0.5) : deg*(i === 1 ? 1 : i === 2 ? 1.1 : i === 3 ? 0.8 : 0))*Math.PI/180; if(!a) return;
      const ax = (th ? V(0.3*sx, -1, 0.6) : V(0, 0, sx)).normalize();
      K.setW(o, cur.clone().multiply(Q().setFromAxisAngle(ax, a)).multiply(rw.get(o))); }); };
  // chân: mắt cá tới A, gối theo hướng gợi ý, bàn chân theo hướng fd (mũi) và fu (mu bàn chân)
  K.leg = (side, A, kneeHint, fd, fu)=>{ const ul = HB[side + 'UpperLeg'], ll = HB[side + 'LowerLeg'], ft = HB[side + 'Foot'];
    const S = wp(ul), E = K.ik(S, A, kneeHint, K.legL[0], K.legL[1]);
    let pn = A.clone().sub(S).cross(E.clone().sub(S)); if(pn.lengthSq() < 1e-8) pn = A.clone().sub(S).cross(kneeHint.clone().sub(S));
    pn.normalize(); const th = E.clone().sub(S).normalize(); let n1 = pn.clone().cross(th); const sg = n1.z < 0 ? -1 : 1; n1.multiplyScalar(sg);
    K.aim(ul, th, n1, V(0, 0, 1));
    const sh = A.clone().sub(E).normalize(); K.aim(ll, sh, pn.clone().cross(sh).multiplyScalar(sg), V(0, 0, 1));
    if(ft && rd.has(ft) && fd) K.aim(ft, fd, fu, V(0, 1, 0)); };
  // nướng: fn(t, pha 0..1) tạo dáng từng khung; hông có thể dời (đặt toạ độ thế giới vào K.hipsAt)
  K.bake = (name, D, N, fn)=>{ const times = [], vals = new Map(bones.map(o=> [o, []])), hv = [];
    for(let f = 0; f <= N; f++){ const t = f/N*D; times.push(t); reset(); fn(t, f/N);
      hv.push(...HB.hips.position.toArray());
      for(const o of bones){ const arr = vals.get(o), q = o.quaternion, L = arr.length; if(L >= 4 && arr[L - 4]*q.x + arr[L - 3]*q.y + arr[L - 2]*q.z + arr[L - 1]*q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); arr.push(q.x, q.y, q.z, q.w); } }
    reset();
    const tr = bones.map(o=> new THREE.QuaternionKeyframeTrack(o.name + '.quaternion', times, vals.get(o)));
    tr.push(new THREE.VectorKeyframeTrack(HB.hips.name + '.position', times, hv));
    return new THREE.AnimationClip(name, D, tr); };
  // dời hông tới điểm thế giới P (gọi trước khi xoay các xương khác)
  K.moveHips = P=>{ HB.hips.position.copy(HB.hips.parent.worldToLocal(P.clone())); HB.hips.updateMatrixWorld(true); };
  // hướng trong khung ngực (để tay đánh theo thân)
  K.chestQ = ()=> (HB.upperChest || HB.chest).getWorldQuaternion(Q()).multiply(rw.get(HB.upperChest || HB.chest).clone().invert());
  return K;
}

/* ---- CHỐNG XUYÊN: tay không chui qua thân, đầu, tóc, đùi ----
   Lúc nạp: đo hình khối thân từ chính lưới VRM, theo từng xương (hông, bụng, ngực, cổ, đầu kèm tóc, đùi):
   cắt lát dọc xương, mỗi lát ghi bán kính xa nhất theo 24 hướng. Mỗi khung hình: dò các điểm dọc cánh tay, cẳng tay,
   bàn tay; điểm nào lọt vào khối thì đẩy cổ tay / khuỷu ra ngoài rồi giải lại hai đốt tay (bàn tay giữ nguyên hướng). */
const COL_BONES = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head', 'leftUpperLeg', 'rightUpperLeg'];
function bodyShape(THREE, root, HB){
  root.updateMatrixWorld(true);
  const owner = new Map(); for(const k of COL_BONES) if(HB[k]) owner.set(HB[k], k);
  const skip = new Set(['leftShoulder', 'rightShoulder', 'leftUpperArm', 'rightUpperArm', 'leftLowerLeg', 'rightLowerLeg'].map(k=> HB[k]).filter(Boolean));
  const ownerOf = b=>{ for(let o = b; o; o = o.parent){ if(skip.has(o)) return null; if(owner.has(o)) return owner.get(o); } return null; };
  const pts = Object.fromEntries(COL_BONES.map(k=> [k, []])), seen = new Set(), v = new THREE.Vector3();
  root.traverse(m=>{ if(!m.isSkinnedMesh || m.userData.olOf) return; const g = m.geometry, P = g.attributes.position; if(seen.has(P)) return; seen.add(P);
    const W = g.attributes.skinWeight, I = g.attributes.skinIndex, bs = m.skeleton.bones;
    for(let i = 0; i < P.count; i++){ let bw = 0, bi = 0; for(let j = 0; j < 4; j++){ const w = W.getComponent(i, j); if(w > bw){ bw = w; bi = I.getComponent(i, j); } }
      const k = ownerOf(bs[bi]); if(!k) continue; m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); pts[k].push(v.x, v.y, v.z); } });
  const NA = 24, out = {};
  for(const k of COL_BONES){ const o = HB[k], A = pts[k]; if(!o || A.length < 60) continue;
    const s = o.getWorldScale(new THREE.Vector3()).x, inv = o.matrixWorld.clone().invert(), qi = o.getWorldQuaternion(new THREE.Quaternion()).invert();
    const kid = k === 'leftUpperLeg' ? HB.leftLowerLeg : k === 'rightUpperLeg' ? HB.rightLowerLeg : null;
    const aw = kid ? kid.getWorldPosition(new THREE.Vector3()).sub(o.getWorldPosition(new THREE.Vector3())).normalize() : new THREE.Vector3(0, 1, 0);
    const ax = aw.applyQuaternion(qi).normalize(), u = new THREE.Vector3(1, 0, 0); if(Math.abs(u.dot(ax)) > 0.9) u.set(0, 0, 1); u.addScaledVector(ax, -u.dot(ax)).normalize(); const w = ax.clone().cross(u);
    const L = []; let a0 = 1e9, a1 = -1e9;
    for(let i = 0; i < A.length; i += 3){ v.set(A[i], A[i + 1], A[i + 2]).applyMatrix4(inv); const a = v.dot(ax); L.push(a, v.dot(u), v.dot(w)); a0 = Math.min(a0, a); a1 = Math.max(a1, a); }
    const step = 0.025/s, NS = Math.max(1, Math.ceil((a1 - a0)/step) + 1), R = new Float32Array(NS*NA), cnt = new Uint16Array(NS);
    for(let i = 0; i < L.length; i += 3){ const si = Math.min(NS - 1, Math.floor((L[i] - a0)/step)), r = Math.hypot(L[i + 1], L[i + 2]), b = ((Math.round(Math.atan2(L[i + 2], L[i + 1])/(Math.PI*2)*NA) % NA) + NA) % NA;
      cnt[si]++; if(r > R[si*NA + b]) R[si*NA + b] = r; }
    for(let si = 0; si < NS; si++){ const row = R.subarray(si*NA, si*NA + NA); if(cnt[si] < 6){ row.fill(0); continue; }
      const src = row.slice();   // ô trống: lấy theo hai ô có số gần nhất
      for(let b = 0; b < NA; b++){ if(src[b]) continue; let l = 1, r = 1; while(l < NA && !src[(b - l + NA) % NA]) l++; while(r < NA && !src[(b + r) % NA]) r++;
        row[b] = (src[(b - l + NA) % NA]*r + src[(b + r) % NA]*l)/(l + r); } }
    out[k] = {ax:ax.toArray(), u:u.toArray(), w:w.toArray(), a0, step, NS, NA, R}; }
  // độ dày tay (để dò): bán kính cẳng tay, bàn tay
  const thick = (b, c)=>{ const p0 = b.getWorldPosition(new THREE.Vector3()), d = c.getWorldPosition(new THREE.Vector3()).sub(p0), Ld = d.length(); d.normalize(); const ds = [];
    root.traverse(m=>{ if(!m.isSkinnedMesh || m.userData.olOf || m.geometry.attributes.position.count < 3000) return; const g = m.geometry, W = g.attributes.skinWeight, I = g.attributes.skinIndex, bs = m.skeleton.bones;
      for(let i = 0; i < g.attributes.position.count; i++){ if(bs[I.getComponent(i, 0)] !== b || W.getComponent(i, 0) < 0.6) continue; m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld).sub(p0); const t = v.dot(d); if(t < 0 || t > Ld) continue; ds.push(v.addScaledVector(d, -t).length()); } });
    ds.sort((a, b)=> a - b); return ds.length ? ds[Math.floor(ds.length*0.7)] : 0.04; };
  out.rf = HB.leftLowerArm && HB.leftHand ? thick(HB.leftLowerArm, HB.leftHand) : 0.04;
  return out;
}
function makeGuard(THREE, S, HB){
  if(!S || !S.hips) return ()=> 0;
  const Q = ()=> new THREE.Quaternion(), V = ()=> new THREE.Vector3();
  const cols = COL_BONES.filter(k=> S[k] && HB[k]).map(k=>{ const c = S[k]; return {o:HB[k], c, ax:V().fromArray(c.ax), u:V().fromArray(c.u), w:V().fromArray(c.w), inv:new THREE.Matrix4(), s:1}; });
  const rf = S.rf, rh = S.rf*0.85, lp = V(), dir = V();
  // độ lún sâu nhất của điểm P (bán kính rad) vào thân; trả về độ sâu (đơn vị thế giới), hướng ra ở out
  function depth(P, rad, out){ let best = 0;
    for(const k of cols){ lp.copy(P).applyMatrix4(k.inv); const c = k.c, a = lp.dot(k.ax), sf = (a - c.a0)/c.step - 0.5; if(sf < -0.5 || sf > c.NS - 0.5) continue;
      const x = lp.dot(k.u), y = lp.dot(k.w), r = Math.hypot(x, y), bf = (Math.atan2(y, x)/(Math.PI*2)*c.NA + c.NA) % c.NA;
      const s0 = Math.max(0, Math.min(c.NS - 1, Math.floor(sf))), s1 = Math.min(c.NS - 1, s0 + 1), ts = Math.max(0, Math.min(1, sf - s0));
      const b0 = Math.floor(bf) % c.NA, b1 = (b0 + 1) % c.NA, tb = bf - Math.floor(bf);
      const at = si=> c.R[si*c.NA + b0]*(1 - tb) + c.R[si*c.NA + b1]*tb, r0 = at(s0), r1 = at(s1);
      if(!r0 && !r1) continue; const R = (r0 && r1) ? r0*(1 - ts) + r1*ts : Math.max(r0, r1)*(1 - Math.abs(ts - (r0 ? 0 : 1)));
      const d = (R + rad/k.s - r)*k.s; if(d <= best || r < 1e-6) continue;
      best = d; out.copy(k.u).multiplyScalar(x/r).addScaledVector(k.w, y/r).transformDirection(k.o.matrixWorld); }
    return best; }
  const rotW = (o, from, to)=>{ if(from.lengthSq() < 1e-12 || to.lengthSq() < 1e-12) return; const q = Q().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
    const w = q.multiply(o.getWorldQuaternion(Q())); o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(w)).normalize(); o.updateMatrixWorld(true); };
  const wp = o=> o.getWorldPosition(V());
  const arms = ['left', 'right'].map(s=> ({ua:HB[s + 'UpperArm'], la:HB[s + 'LowerArm'], h:HB[s + 'Hand'], fi:HB[s + 'MiddleIntermediate'] || HB[s + 'MiddleProximal'], fd:HB[s + 'MiddleDistal'], tips:[['Thumb', 'Distal', 'Proximal'], ['Index', 'Distal', 'Intermediate'], ['Ring', 'Distal', 'Intermediate'], ['Little', 'Distal', 'Intermediate']].map(([f, a, b])=> [HB[s + f + a], HB[s + f + b]]).filter(x=> x[0] && x[1])})).filter(a=> a.ua && a.la && a.h);
  const P = V(), n = V(), Pe = V(), Pw = V();
  function guard(){
    for(const k of cols){ k.inv.copy(k.o.matrixWorld).invert(); k.s = k.o.matrixWorld.getMaxScaleOnAxis(); }
    let worst = 0;
    for(const A of arms) for(let it = 0; it < 6; it++){
      const S0 = wp(A.ua), E = wp(A.la), W = wp(A.h), F = A.fd ? wp(A.fd).addScaledVector(wp(A.fd).sub(A.fi ? wp(A.fi) : W), 0.7) : W.clone();
      let de = 0, dw = 0; Pe.set(0, 0, 0); Pw.set(0, 0, 0);
      const hit = (p, rad, ke, kw)=>{ const d = depth(p, rad, n); if(d <= 0) return; if(d*ke > de){ de = d*ke; Pe.copy(n).multiplyScalar(de); } if(d*kw > dw){ dw = d*kw; Pw.copy(n).multiplyScalar(dw); } };
      hit(P.lerpVectors(S0, E, 0.85), rf*1.15, 1.15, 0);
      for(const t of [0, 0.25, 0.5, 0.75, 1]) hit(P.lerpVectors(E, W, t), rf*(1.2 - t*0.25), 1 - t*0.5, 0.5 + t*0.5);
      for(const t of [0.3, 0.65, 1]) hit(P.lerpVectors(W, F, t), rh, 0, 1);
      for(const [a, b] of A.tips){ const pa = wp(a); hit(pa.addScaledVector(pa.clone().sub(wp(b)), 0.6), rh*0.8, 0, 1); hit(wp(b), rh*0.9, 0, 1); }
      if(it === 0) worst = Math.max(worst, de, dw);
      if(de < 0.002 && dw < 0.002) break;
      const L1 = S0.distanceTo(E), L2 = E.distanceTo(W), W2 = W.clone().addScaledVector(Pw, 1.15), hint = E.clone().addScaledVector(Pe, 1.15);
      // giải lại hai đốt: khuỷu trên vòng tròn gần chỗ gợi ý nhất
      const u = W2.clone().sub(S0); let d = u.length(); u.normalize(); d = Math.min(d, (L1 + L2)*0.999);
      const a = (L1*L1 - L2*L2 + d*d)/(2*d), r = Math.sqrt(Math.max(0, L1*L1 - a*a)), C = S0.clone().addScaledVector(u, a), p = hint.clone().sub(C); p.addScaledVector(u, -p.dot(u));
      if(p.lengthSq() < 1e-10) p.copy(E).sub(C).addScaledVector(u, -E.clone().sub(C).dot(u)); const E2 = C.addScaledVector(p.normalize(), r);
      const hw = A.h.getWorldQuaternion(Q());
      rotW(A.ua, E.clone().sub(S0), E2.clone().sub(S0));
      const Ec = wp(A.la); rotW(A.la, wp(A.h).sub(Ec), W2.clone().sub(Ec));
      A.h.quaternion.copy(A.h.parent.getWorldQuaternion(Q()).invert().multiply(hw)).normalize(); A.h.updateMatrixWorld(true); }
    return worst; }
  return guard;
}

// ---- đứng yên: chống cằm suy nghĩ, dồn trọng tâm chân trái (chân phải chùng gối, mũi chân hơi xoay ra) ----
function thinkPose(K){
  const {V, wp, HB, sc} = K, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), D2R = Math.PI/180;
  return K.bake('idle', 4, 48, (t, u)=>{ const ph = u*Math.PI*2;
    // hông dồn sang trái, hơi nghiêng (bên trái cao), hạ nhẹ để chân phải chùng gối
    const hp = wp(HB.hips).add(V(0.035*sc, -0.018*sc + 0.003*sc*Math.sin(ph), 0)); K.moveHips(hp);
    K.turn(HB.hips, Z, 3.5*D2R); K.turn(HB.hips, Y, 4*D2R);
    // chân: trái thẳng đỡ người, phải chùng gối, bàn chân bước lên trước một chút, mũi xoay ra
    const fl = V(0.085*sc, K.ankleY, 0.0), fr = V(-0.08*sc, K.ankleY + 0.006*sc, 0.1*sc);
    const fdir = (yaw, pitch)=>{ const d = V(0, K.toe.y, K.toe.z).normalize(); d.applyAxisAngle(X, pitch*D2R).applyAxisAngle(Y, yaw*D2R); return d; };
    const fup = (yaw, pitch)=> V(0, 1, 0).applyAxisAngle(X, pitch*D2R).applyAxisAngle(Y, yaw*D2R);
    K.leg('left', fl, wp(HB.leftUpperLeg).add(V(0.02*sc, -0.5*sc, 0.4*sc)), fdir(6, 0), fup(6, 0));
    K.leg('right', fr, wp(HB.rightUpperLeg).add(V(-0.06*sc, -0.5*sc, 0.4*sc)), fdir(-14, 0), fup(-14, 0));
    // thân: giữ vai ngang, thở nhẹ
    K.turn(HB.spine, Z, -2*D2R); K.turn(HB.chest, Z, -1.5*D2R); K.turn(HB.spine, Y, -3*D2R);
    K.turn(HB.chest, X, (-1.2 + 0.8*Math.sin(ph))*D2R);
    // đầu nghiêng về phía tay chống, cúi nhẹ, đung đưa chậm
    K.turn(HB.head, Z, (8 + 2.5*Math.sin(ph + 0.8))*D2R);
    K.turn(HB.head, X, (5 + 1.2*Math.sin(ph*2))*D2R);
    K.turn(HB.head, Y, (-6 + 2*Math.sin(ph + 2))*D2R);
    // tay phải: cổ tay ngay dưới cằm, khuỷu tay chống trước ngực
    const H = wp(HB.head), hq = HB.head.getWorldQuaternion(K.Q()).multiply(K.rw.get(HB.head).clone().invert());
    const chin = V(0, -0.06*sc, 0.135*sc).applyQuaternion(hq).add(H);
    const Wr = chin.clone().add(V(-0.02*sc, -0.085*sc, 0.045*sc)), Sr = wp(HB.rightUpperArm);
    const Er = K.ik(Sr, Wr, V(Sr.x + 0.045*sc, H.y - 0.4*sc, H.z + 0.34*sc), K.arm[0], K.arm[1]);
    K.aim(HB.rightUpperArm, Er.clone().sub(Sr), V(1, 0, 0.2));
    K.aim(HB.rightLowerArm, Wr.clone().sub(Er), V(0.6, 0, -1));
    if(HB.rightMiddleProximal || HB.rightIndexProximal) K.aim(HB.rightHand, V(0.05, 1, 0.35), V(0.2, 0.3, -1));
    K.curl('right', 80, 35);
    // tay trái: vắt ngang bụng, lòng bàn tay ngửa đỡ dưới khuỷu tay phải
    const Sl = wp(HB.leftUpperArm), Wl = Er.clone().add(V(0.15*sc, -0.06*sc, 0.04*sc));
    const El = K.ik(Sl, Wl, V(Sl.x + 0.075*sc, H.y - 0.52*sc, H.z + 0.22*sc), K.arm[0], K.arm[1]);
    K.aim(HB.leftUpperArm, El.clone().sub(Sl), V(-1, 0, 0.3));
    K.aim(HB.leftLowerArm, Wl.clone().sub(El), V(0, -1, 0));
    if(HB.leftMiddleProximal || HB.leftIndexProximal) K.aim(HB.leftHand, Wl.clone().sub(El).add(V(0, 0.15, 0)), V(0, -1, 0));
    K.curl('left', 45, 15);
  });
}

// ---- vài dáng đứng khác: đứng yên lâu thì đổi ngẫu nhiên giữa các dáng ----
// tay: cổ tay tới W, khuỷu theo hint; nor: hướng lòng bàn tay
function armTo(K, s, W, hint, nUp, nFore, hd, hn){ const {wp, HB} = K, S = wp(HB[s + 'UpperArm']), E = K.ik(S, W, hint, K.arm[0], K.arm[1]);
  K.aim(HB[s + 'UpperArm'], E.clone().sub(S), nUp); K.aim(HB[s + 'LowerArm'], W.clone().sub(E), nFore);
  if(HB[s + 'MiddleProximal'] || HB[s + 'IndexProximal']) K.aim(HB[s + 'Hand'], hd || W.clone().sub(E), hn || nFore); return E; }
// chân đứng: hai bàn chân cố định, hông dồn sang chân trụ theo w (1: chân trái, -1: chân phải)
function standLegs(K, w, o = {}){ const {V, wp, HB, sc} = K, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), D2R = Math.PI/180;
  K.moveHips(wp(HB.hips).add(V(0.03*w*sc + (o.dx || 0)*sc, (-0.014 - 0.004*Math.abs(w) + (o.dy || 0))*sc, (o.dz || 0)*sc)));
  K.turn(HB.hips, Z, 3*w*D2R); if(o.yaw) K.turn(HB.hips, Y, o.yaw*D2R); if(o.pitch) K.turn(HB.hips, X, o.pitch*D2R);
  const fd = yaw=> V(0, K.toe.y, K.toe.z).normalize().applyAxisAngle(Y, yaw*D2R), fu = yaw=> V(0, 1, 0).applyAxisAngle(Y, yaw*D2R);
  const L = o.L || [0.09, 0, 8], R = o.R || [-0.09, 0.02, -10];
  K.leg('left', V(L[0]*sc, K.ankleY, L[1]*sc), wp(HB.leftUpperLeg).add(V(0.03*sc, -0.5*sc, 0.4*sc)), fd(L[2]), fu(L[2]));
  K.leg('right', V(R[0]*sc, K.ankleY, R[1]*sc), wp(HB.rightUpperLeg).add(V(-0.03*sc, -0.5*sc, 0.4*sc)), fd(R[2]), fu(R[2]));
  K.turn(HB.spine, Z, -2*w*D2R); K.turn(HB.chest, Z, -1.2*w*D2R); }
const sm = x=> x <= 0 ? 0 : x >= 1 ? 1 : x*x*(3 - 2*x);
function idlePoses(K){ const {V, wp, HB, sc} = K, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), D2R = Math.PI/180, TAU = Math.PI*2, out = {};
  // hai tay đan trước bụng, đung đưa nhẹ, ngó quanh
  out.idleTruoc = K.bake('idleTruoc', 8, 96, (t, u)=>{ const w = Math.sin(TAU*u*2);
    standLegs(K, w*0.8, {L:[0.08, 0.01, 8], R:[-0.08, 0.01, -8]});
    K.turn(HB.chest, X, (1 + 0.6*Math.sin(TAU*u*2))*D2R);
    K.turn(HB.head, Y, 14*Math.sin(TAU*u)*D2R); K.turn(HB.head, Z, (-4*w + 3)*D2R); K.turn(HB.head, X, (3 + 2*Math.sin(TAU*u*3))*D2R);
    const c = wp(HB.hips), mid = V(c.x, c.y + 0.06*sc, c.z + 0.19*sc);
    for(const [s, sx] of [['left', 1], ['right', -1]]){ const Wp = mid.clone().add(V(sx*0.07*sc, 0, 0)), S = wp(HB[s + 'UpperArm']);
      armTo(K, s, Wp, V(S.x + sx*0.3*sc, S.y - 0.3*sc, S.z + 0.06*sc), V(-sx, 0, 0.4), V(-sx*0.3, 0.6, 0.3), V(-sx*0.6, -1, 0.5), V(-sx, 0.2, 0.3));
      K.curl(s, 40, 25); } });
  // hai tay chắp sau lưng, nhún gót, ngước nhìn trời
  out.idleSau = K.bake('idleSau', 6, 72, (t, u)=>{ const up = 0.5 - 0.5*Math.cos(TAU*u*2), w = 0.6*Math.sin(TAU*u);
    standLegs(K, w, {dy:0.012*up, L:[0.085, -0.01, 10], R:[-0.085, -0.01, -10]});
    K.turn(HB.chest, X, -3*D2R); K.turn(HB.spine, X, -1.5*D2R);
    K.turn(HB.head, X, (-9 - 3*up)*D2R); K.turn(HB.head, Y, 10*Math.sin(TAU*u + 1)*D2R); K.turn(HB.head, Z, 4*Math.sin(TAU*u)*D2R);
    const c = wp(HB.hips), mid = V(c.x, c.y - 0.03*sc, c.z - 0.2*sc);
    for(const [s, sx] of [['left', 1], ['right', -1]]){ const Wp = mid.clone().add(V(sx*0.065*sc, 0, 0)), S = wp(HB[s + 'UpperArm']);
      armTo(K, s, Wp, V(S.x + sx*0.2*sc, S.y - 0.3*sc, S.z - 0.15*sc), V(-sx, 0, -0.3), V(-sx, 0, -1), V(-sx*0.6, -1, -0.3), V(0, 0, -1));
      K.curl(s, 35, 20); } });
  // vươn vai: giơ hai tay qua đầu, nghiêng người hai bên rồi buông tay
  out.idleVuon = K.bake('idleVuon', 6, 90, (t, u)=>{ const raise = sm((t - 0.8)/1.2) - sm((t - 4.2)/1.1), lean = Math.sin(Math.PI*sm((t - 2)/2.2)*2)*raise;
    standLegs(K, 0.3*lean, {dy:0.018*raise, L:[0.09, 0, 8], R:[-0.09, 0, -8]});
    K.turn(HB.spine, Z, 5*lean*D2R); K.turn(HB.chest, Z, 5*lean*D2R); K.turn(HB.chest, X, -4*raise*D2R);
    K.turn(HB.head, X, -8*raise*D2R); K.turn(HB.head, Z, 3*lean*D2R);
    const H = wp(HB.head);
    for(const [s, sx] of [['left', 1], ['right', -1]]){ const S = wp(HB[s + 'UpperArm']);
      // tay giơ ngang hai bên rồi lên thẳng qua đầu (không quét trước mặt, không cắt qua tóc)
      const th = raise*172*D2R, top = sm((raise - 0.75)/0.25), dir = V(sx*(0.97*Math.sin(th) + 0.12*(1 - raise) - 0.2*top), -Math.cos(th), 0.1*Math.sin(th) + 0.06*top).normalize();
      const Wp = S.clone().addScaledVector(dir, 0.6*sc), hint = S.clone().addScaledVector(dir, 0.3*sc).add(V(sx*0.12*sc*(0.3 + top), -0.04*sc, 0.04*sc));
      const nor = V(-sx*Math.abs(Math.cos(th)), -Math.sin(th), 0.15);
      armTo(K, s, Wp, hint, nor, nor, top > 0.2 ? V(-sx*0.35, 1, 0.1) : null, nor);
      K.curl(s, 15 + 40*raise, 20); } });
  return out; }

// ---- ném cầu tuyết: ném vai (toss1), ném ngang (toss2), ngồi lấy đà bật nhảy ném mạnh (toss3) ----
// cổ tay phải đi qua các mốc (tính từ vai), thân xoay lấy đà rồi xoay ngược khi ném, trọng tâm dồn từ chân phải sang chân trái
function tossClips(K){ const {V, wp, HB, sc} = K, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), D2R = Math.PI/180, out = {};
  const key = (t, L)=>{ if(t <= L[0][0]) return L[0][1]; for(let i = 1; i < L.length; i++) if(t <= L[i][0]){ const [a, va] = L[i - 1], [b, vb] = L[i], u = sm((t - a)/(b - a)); return typeof va === 'number' ? va + (vb - va)*u : va.clone().lerp(vb, u); } return L[L.length - 1][1]; };
  const P = (x, y, z)=> V(x*sc, y*sc, z*sc);
  const fd = yaw=> V(0, K.toe.y, K.toe.z).normalize().applyAxisAngle(Y, yaw*D2R), fu = yaw=> V(0, 1, 0).applyAxisAngle(Y, yaw*D2R);
  const make = (name, D, o)=> K.bake(name, D, Math.round(D*30), t=>{
    const w = key(t, o.w), tw = key(t, o.tw)*D2R, lean = key(t, o.lean)*D2R, dy = key(t, o.dy), lift = o.lift ? key(t, o.lift) : 0;
    // hông, chân (chân trái bước lên trước, chân phải lùi sau; bật nhảy thì nhấc cả hai bàn chân)
    K.moveHips(wp(HB.hips).add(V(0.03*w*sc, (dy + lift)*sc, 0.02*w*sc))); K.turn(HB.hips, Z, 3*w*D2R); K.turn(HB.hips, Y, tw*0.3);
    K.leg('left', V(0.1*sc, K.ankleY + lift*0.75*sc, 0.12*sc), wp(HB.leftUpperLeg).add(V(0.03*sc, -0.5*sc, 0.45*sc)), fd(10), fu(10));
    K.leg('right', V(-0.1*sc, K.ankleY + lift*0.9*sc, -0.1*sc), wp(HB.rightUpperLeg).add(V(-0.03*sc, -0.5*sc, 0.45*sc)), fd(-25), fu(-25));
    // thân: xoay lấy đà, ngả theo cú ném; đầu giữ nhìn về phía trước
    K.turn(HB.spine, Y, tw*0.35); K.turn(HB.chest, Y, tw*0.35); K.turn(HB.spine, X, lean*0.6); K.turn(HB.chest, X, lean*0.4); K.turn(HB.spine, Z, -2*w*D2R);
    K.turn(HB.head, Y, -tw*0.85); K.turn(HB.head, X, -lean*0.5);
    // tay phải cầm cầu, tay trái chỉ hướng ném rồi kéo về hông
    for(const [s, sx, Wk, Hk] of [['right', -1, o.wr, o.hr], ['left', 1, o.wl, o.hl]]){ const S = wp(HB[s + 'UpperArm']);
      armTo(K, s, S.clone().add(key(t, Wk)), S.clone().add(key(t, Hk)), V(-sx, 0, 0.3), V(-sx, 0, 0.5), null, V(0, 0, 1)); }
    K.curl('right', 75, 50); K.curl('left', 25, 15); });
  const dnR = P(-0.06, -0.55, 0.05), dnL = P(0.06, -0.55, 0.05), hdR = P(-0.3, -0.3, 0), hdL = P(0.3, -0.3, 0);
  out.toss1 = make('toss1', 0.56, {w:[[0, 0], [0.15, -0.9], [0.24, 0.9], [0.56, 0]], tw:[[0, 0], [0.15, -38], [0.24, 30], [0.36, 34], [0.56, 0]],
    lean:[[0, 0], [0.15, -6], [0.24, 14], [0.36, 12], [0.56, 0]], dy:[[0, 0], [0.15, -0.02], [0.24, -0.045], [0.56, 0]],
    wr:[[0, dnR], [0.15, P(-0.1, 0.2, -0.2)], [0.24, P(-0.02, 0.15, 0.5)], [0.34, P(0.18, -0.35, 0.35)], [0.56, dnR]],
    hr:[[0, hdR], [0.15, P(-0.36, 0.02, -0.05)], [0.24, P(-0.25, 0.1, 0.2)], [0.34, P(-0.1, -0.25, 0.3)], [0.56, hdR]],
    wl:[[0, dnL], [0.15, P(0.06, 0.02, 0.5)], [0.26, P(0.16, -0.35, -0.04)], [0.56, dnL]],
    hl:[[0, hdL], [0.15, P(0.3, -0.12, 0.12)], [0.26, P(0.3, -0.3, -0.1)], [0.56, hdL]]});
  out.toss2 = make('toss2', 0.5, {w:[[0, 0], [0.13, -0.7], [0.21, 0.8], [0.5, 0]], tw:[[0, 0], [0.13, -45], [0.21, 35], [0.32, 40], [0.5, 0]],
    lean:[[0, 0], [0.13, 4], [0.21, 10], [0.5, 0]], dy:[[0, 0], [0.13, -0.05], [0.3, -0.05], [0.5, 0]],
    wr:[[0, dnR], [0.13, P(-0.5, -0.12, -0.22)], [0.21, P(-0.1, -0.05, 0.55)], [0.3, P(0.33, -0.15, 0.3)], [0.5, dnR]],
    hr:[[0, hdR], [0.13, P(-0.26, -0.3, -0.12)], [0.21, P(-0.22, -0.3, 0.25)], [0.3, P(0, -0.3, 0.3)], [0.5, hdR]],
    wl:[[0, dnL], [0.13, P(0.25, -0.05, 0.42)], [0.22, P(0.2, -0.38, -0.05)], [0.5, dnL]],
    hl:[[0, hdL], [0.13, P(0.32, -0.2, 0.1)], [0.22, P(0.3, -0.3, -0.1)], [0.5, hdL]]});
  out.toss3 = make('toss3', 0.8, {w:[[0, 0], [0.3, -0.4], [0.4, 0.6], [0.8, 0]], tw:[[0, 0], [0.18, -20], [0.32, -45], [0.4, 35], [0.5, 38], [0.8, 0]],
    lean:[[0, 0], [0.16, 12], [0.3, -12], [0.4, 18], [0.58, 10], [0.8, 0]], dy:[[0, 0], [0.16, -0.1], [0.22, -0.02], [0.5, -0.02], [0.58, -0.09], [0.8, 0]],
    lift:[[0, 0], [0.18, 0], [0.3, 0.16], [0.42, 0.14], [0.52, 0], [0.8, 0]],
    wr:[[0, dnR], [0.16, P(-0.1, -0.5, 0.15)], [0.32, P(-0.12, 0.28, -0.22)], [0.4, P(-0.02, 0.2, 0.55)], [0.52, P(0.18, -0.35, 0.35)], [0.8, dnR]],
    hr:[[0, hdR], [0.16, P(-0.3, -0.3, 0.1)], [0.32, P(-0.36, 0.05, -0.05)], [0.4, P(-0.25, 0.12, 0.2)], [0.52, P(-0.1, -0.25, 0.3)], [0.8, hdR]],
    wl:[[0, dnL], [0.16, P(0.1, -0.5, 0.15)], [0.32, P(0.1, 0.2, 0.45)], [0.42, P(0.18, -0.35, -0.05)], [0.8, dnL]],
    hl:[[0, hdL], [0.16, P(0.3, -0.3, 0.1)], [0.32, P(0.32, -0.05, 0.15)], [0.42, P(0.3, -0.3, -0.1)], [0.8, hdL]]});
  return out; }

// ---- ăn mừng: nhún, bật nhảy giơ hai tay chữ V, đáp xuống rồi giơ tay mừng ----
function victoryClip(K){ const {V, wp, HB, sc} = K, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), D2R = Math.PI/180;
  return K.bake('victory', 1.7, 51, (t, u)=>{
    const crouch = sm(t/0.18)*(1 - sm((t - 0.18)/0.12)) + sm((t - 0.72)/0.1)*(1 - sm((t - 0.86)/0.3));
    const air = t > 0.3 && t < 0.72 ? Math.sin(Math.PI*(t - 0.3)/0.42) : 0, armUp = sm((t - 0.2)/0.25);
    const dy = -0.09*crouch + 0.22*air;
    K.moveHips(wp(HB.hips).add(V(0, (dy - 0.012)*sc, 0.01*sc*crouch)));
    K.turn(HB.hips, X, 8*crouch*D2R);
    const fy = Math.max(0, dy)*sc*0.85, tuck = air*0.06*sc;
    const fd = yaw=> V(0, K.toe.y, K.toe.z).normalize().applyAxisAngle(X, air*25*D2R).applyAxisAngle(Y, yaw*D2R), fu = yaw=> V(0, 1, 0).applyAxisAngle(X, air*25*D2R).applyAxisAngle(Y, yaw*D2R);
    K.leg('left', V(0.1*sc, K.ankleY + fy + tuck, -tuck*0.5), wp(HB.leftUpperLeg).add(V(0.04*sc, -0.5*sc, 0.5*sc)), fd(8), fu(8));
    K.leg('right', V(-0.1*sc, K.ankleY + fy + tuck*1.6, -tuck), wp(HB.rightUpperLeg).add(V(-0.04*sc, -0.5*sc, 0.5*sc)), fd(-8), fu(-8));
    K.turn(HB.spine, X, (-4*armUp + 6*crouch)*D2R); K.turn(HB.chest, X, -3*armUp*D2R);
    K.turn(HB.head, X, (-10*air - 4*armUp + 4*crouch)*D2R); K.turn(HB.head, Z, -6*sm((t - 0.9)/0.4)*D2R);
    const H = wp(HB.head), wave = t > 0.95 ? Math.sin((t - 0.95)*16)*sm((t - 0.95)/0.2) : 0;
    for(const [s, sx] of [['left', 1], ['right', -1]]){ const S = wp(HB[s + 'UpperArm']);
      const down = S.clone().add(V(sx*0.07*sc, -0.6*sc, 0.06*sc)), top = V(S.x + sx*(0.3 + (s === 'right' ? 0.04*wave : 0))*sc, H.y + 0.42*sc, S.z + 0.06*sc);
      const Wp = down.lerp(top, s === 'left' ? armUp*(1 - 0.75*sm((t - 1.0)/0.35)) : armUp);
      if(s === 'left' && t > 1.0){ const c = wp(HB.hips); Wp.lerp(V(c.x + 0.17*sc, c.y + 0.08*sc, c.z + 0.02*sc), sm((t - 1.0)/0.35)); }
      const dn = 1 - sm(armUp*2);
      armTo(K, s, Wp, V(S.x + sx*(0.15 + 0.15*(1 - dn))*sc, S.y - (0.3*dn + 0.05*(1 - dn))*sc, S.z - 0.08*sc), V(-sx, 0, 0.3), V(-sx, 0, 0.5), null, V(0, 0, 1));
      K.curl(s, s === 'right' || t < 1.0 ? 70 : 30, 45); } }); }

// ---- đi và chạy ----
// Thông số theo người thật thu nhỏ: kind 'walk' (chu kỳ 1,1 giây, chạm đất 60%) hoặc 'run' (0,72 giây, chạm đất 36%, có pha bay)
const LOCO = {
  walk:{D:1.1, beta:0.6, stride:0.27, down:0.03, bob:0.016, lift:0.075, kick:0.0, yaw:6, roll:3.5, sway:0.018, lean:2, chest:-5, armOut:9, armA:17, armF:3, elbow0:14, elbowF:16, curl:45, thumb:30, feetX:0.085, heel:14, toeOff:28, headDown:1, hipT:1.2, spineL:0.8, chestL:0, fwd:0},
  run:{D:0.72, beta:0.36, stride:0.36, down:0.05, bob:0.032, lift:0.13, kick:0.2, yaw:8, roll:3, sway:0.01, lean:9, chest:-9, armOut:12, armA:32, armF:-2, elbow0:72, elbowF:12, curl:80, thumb:80, feetX:0.07, heel:6, toeOff:38, headDown:2, hipT:1.5, spineL:4, chestL:2, fwd:0.018}};
// hipT: độ chúc của hông (độ). Hông chúc nhiều thì mông chổng ra sau, nên dáng chạy chỉ chúc hông 1,5°, phần ngả người dồn lên lưng, ngực và cả người hơi đổ về trước (fwd)
function locoClip(K, kind){
  const P = LOCO[kind], {V, wp, HB, sc} = K, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), D2R = Math.PI/180;
  const ss = s=> s*s*(3 - 2*s), TAU = Math.PI*2;
  return K.bake(kind, P.D, Math.round(P.D*30), (t, u)=>{
    const uL = u, uR = (u + 0.5) % 1;
    // ---- hông: nhún (đi: cao nhất giữa bước; chạy: thấp nhất lúc chạm đất), lắc sang chân trụ, xoay theo chân bước, nghiêng hạ bên chân vung ----
    const m = Math.cos(4*Math.PI*(uL - P.beta/2)), side = Math.cos(TAU*(uL - P.beta/2));
    const bob = kind === 'walk' ? P.bob*m : -P.bob*m;
    const hp = wp(HB.hips).add(V(P.sway*side*sc, (-P.down + bob)*sc, P.fwd*sc)); K.moveHips(hp);
    const yawP = -P.yaw*Math.cos(TAU*uL)*D2R;
    K.turn(HB.hips, X, P.hipT*D2R); K.turn(HB.hips, Y, yawP); K.turn(HB.hips, Z, P.roll*side*D2R);
    // ---- thân: vai xoay ngược hông, giữ vai ngang, ngả theo dáng chạy ----
    const yawC = -P.chest*Math.cos(TAU*uL)*D2R;
    K.turn(HB.spine, Z, -P.roll*0.7*side*D2R); K.turn(HB.spine, Y, (yawC - yawP)*0.45); K.turn(HB.chest, Y, (yawC - yawP)*0.55);
    K.turn(HB.spine, X, P.spineL*D2R); if(P.chestL) K.turn(HB.chest, X, P.chestL*D2R);
    if(kind === 'run') K.turn(HB.chest, X, -1.5*Math.cos(4*Math.PI*(uL - P.beta/2))*D2R);
    // ---- chân ----
    const a = P.stride*sc;
    const foot = (s, uu)=>{ const sx = s === 'left' ? 1 : -1; let z, y = 0, pitch = 0;
      if(uu < P.beta){ const k = uu/P.beta; z = a - 2*a*k;
        if(kind === 'walk'){ pitch = -P.heel*Math.max(0, 1 - k/0.18); if(k > 0.62) pitch = P.toeOff*ss((k - 0.62)/0.38); }
        else { pitch = k < 0.15 ? 4*(1 - k/0.15) : 0; if(k > 0.55) pitch = P.toeOff*ss((k - 0.55)/0.45); } }
      else { const s2 = (uu - P.beta)/(1 - P.beta);
        z = -a + 2*a*ss(Math.pow(s2, kind === 'run' ? 1.35 : 1.05));
        y = P.lift*sc*Math.sin(Math.PI*Math.pow(s2, 0.85)) + P.kick*sc*Math.sin(Math.PI*Math.min(1, s2*1.7))*(s2 < 0.6 ? 1 : 0.4);
        pitch = P.toeOff*(1 - ss(Math.min(1, s2/0.45)))*0.9 - (kind === 'walk' ? P.heel*ss(Math.max(0, (s2 - 0.6)/0.4)) : -6*ss(Math.max(0, (s2 - 0.6)/0.4))); }
      // gót nhấc (pitch > 0): mắt cá cao lên quanh mũi chân; mũi nhấc (pitch < 0): quanh gót
      const pr = pitch*D2R, fl = Math.hypot(K.toe.y, K.toe.z);
      if(pr > 0){ y += fl*Math.sin(pr)*0.9; z -= K.toe.z*(1 - Math.cos(pr)); } else y += 0.05*sc*Math.sin(-pr);
      const toeOut = 5*sx;
      const A = V(sx*P.feetX*sc, K.ankleY + y, z + 0.02*sc);
      const fd = V(0, K.toe.y, K.toe.z).normalize().applyAxisAngle(X, pr).applyAxisAngle(Y, toeOut*D2R), fu = V(0, 1, 0).applyAxisAngle(X, pr).applyAxisAngle(Y, toeOut*D2R);
      K.leg(s, A, wp(HB[s + 'UpperLeg']).add(V(sx*0.03*sc, -0.5*sc, 0.5*sc)), fd, fu); };
    foot('left', uL); foot('right', uR);
    // ---- đầu: giữ nhìn thẳng về trước, ngả nhẹ ----
    K.setW(HB.head, K.Q().setFromAxisAngle(X, (P.headDown + (kind === 'run' ? 1.5*m : 0.6*m))*D2R).multiply(K.rw.get(HB.head)));
    // ---- tay: đánh ngược chân cùng bên, khuỷu gập (chạy gập gần vuông), lòng bàn tay hướng vào người ----
    const cq = K.chestQ();
    for(const [s, uu] of [['left', uL], ['right', uR]]){ const sx = s === 'left' ? 1 : -1;
      const sw = -Math.cos(TAU*(uu - 0.04))*P.armA*D2R + P.armF*D2R, out = P.armOut*D2R;
      const d = V(sx*Math.sin(out), -Math.cos(out)*Math.cos(sw), Math.cos(out)*Math.sin(sw)).normalize();
      const fwd = Math.max(0, Math.sin(sw))/Math.sin(Math.max(1e-3, P.armA*D2R + P.armF*D2R));
      const eb = (P.elbow0 + P.elbowF*fwd)*D2R;
      let p = Z.clone().addScaledVector(d, -d.z).normalize(); if(kind === 'run'){ p.add(V(-sx*0.3, 0, 0)).addScaledVector(d, -p.dot(d)).normalize(); }
      const f = d.clone().multiplyScalar(Math.cos(eb)).addScaledVector(p, Math.sin(eb)).normalize();
      const inn = V(-sx, 0, 0);
      const Sx = wp(HB[s + 'UpperArm']), E = Sx.clone().addScaledVector(d.clone().applyQuaternion(cq), K.arm[0]);
      K.aim(HB[s + 'UpperArm'], d.clone().applyQuaternion(cq), inn.clone().applyQuaternion(cq));
      K.aim(HB[s + 'LowerArm'], f.clone().applyQuaternion(cq), inn.clone().applyQuaternion(cq));
      if(HB[s + 'MiddleProximal'] || HB[s + 'IndexProximal']){ const hd = f.clone().addScaledVector(inn, 0.15).addScaledVector(p, kind === 'run' ? 0.1 : -0.05).normalize(); K.aim(HB[s + 'Hand'], hd.applyQuaternion(cq), inn.clone().applyQuaternion(cq)); }
      K.curl(s, P.curl, P.thumb); }
  });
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
  // các dáng đứng yên: đứng yên lâu thì đổi ngẫu nhiên (opts.idle cố định một dáng)
  const POSES = ['idle', 'idleTruoc', 'idleSau', 'idleVuon'].filter(k=> CL[k]);
  const LOOP = ['idle', 'idleK', 'idle2', 'run', 'walk', 'think', ...POSES], IDLE = opts.idle || 'idle', IDK = A_ => CL.idleK && IDLE === 'idle' ? 'idleK' : null;
  const POOL = opts.idle ? [IDLE] : POSES.length ? POSES : [IDLE];
  let ip = POOL[0], lockPose = false, stillT = 0, nextSw = 6 + Math.random()*5; const iw = Object.fromEntries(POOL.map(k=> [k, k === ip ? 1 : 0]));
  Object.keys(CL).forEach(k=>{ const a = A[k] = mixer.clipAction(CL[k]); if(!LOOP.includes(k)){ a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } a.timeScale = TS[k] || 1; a.enabled = true; a.setEffectiveWeight(0); a.play(); a.paused = true; });
  const IK = IDK(); [...POOL, 'run', 'walk', IK].filter(Boolean).forEach(k=> A[k].paused = false);
  function pickPose(name){ if(!A[name] || name === ip) return; ip = name; A[name].time = 0; stillT = 0; nextSw = 7 + Math.random()*6; }
  let holdS = 0;   // đang cầm gậy mà đứng yên thì về dáng đứng cũ (tay phải không chống cằm)
  const EVT = {attack1:[{t:0.43, ev:'hit', d:{combo:1, dmgScale:1}}], attack2:[{t:0.25, ev:'hit', d:{combo:2, dmgScale:1.15}}], attack3:[{t:0.6, ev:'hit', d:{combo:3, dmgScale:1.6}}], skill:[{t:0.5, ev:'impact', d:{}}]};
  const CB = {hit:[], impact:[], end:[]};
  let speed = 0, speedS = 0, cur = null, curW = 0, prev = null, prevW = 0, fired = new Set(), dead = false, thinking = false, queued = false, lastAtkEnd = -9, clock = 0;
  const FADE_IN = {attack1:0.06, attack2:0.05, attack3:0.06, skill:0.08, hurt:0.05, die:0.15, revive:0.1, victory:0.12, toss1:0.05, toss2:0.05, toss3:0.06};
  const REL = {toss1:0.22, toss2:0.19, toss3:0.38};   // lúc cầu rời tay (giây)
  let boost = 1;   // chạy nhanh: tăng nhịp chân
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

  const guard = makeGuard(THREE, T.BODY, HBc);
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
    // ném cầu tuyết: n = 1 ném vai, 2 ném ngang, 3 bật nhảy ném mạnh; trả về số giây tới lúc cầu rời tay
    toss(n){ const k = 'toss' + n; if(dead || !A[k] || cur === 'skill' || cur === 'revive' || cur === 'victory') return 0; play(k); return REL[k]; },
    boost(k){ boost = k > 0 ? k : 1; },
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
      // đổi dáng đứng: đứng yên (không chạy, không ra đòn, không cầm gậy) đủ lâu thì chọn dáng khác
      if(mv < 0.05 && !cur && holdS < 0.5 && !dead) stillT += dt; else if(mv > 0.3) stillT = 0;
      if(thinking && POOL.includes('idle')) pickPose('idle');   // đang nghĩ bài thì chống cằm
      else if(POOL.length > 1 && !lockPose && stillT > nextSw){ const others = POOL.filter(k=> k !== ip); pickPose(others[Math.floor(Math.random()*others.length)]); }
      // đổi dáng qua tư thế buông tay (dáng cũ hạ xuống hẳn rồi dáng mới mới lên) để tay không quét xuyên qua người
      const via = !!IK && POOL.some(k=> k !== ip && iw[k] > 0.04);
      let iws = 0; for(const k of POOL){ iw[k] += ((k === ip && !via ? 1 : 0) - iw[k])*Math.min(1, dt*(IK ? 3.2 : 2.2)); iws += iw[k]; }
      const nW = IK ? Math.max(0, 1 - iws) : 0, nrm = IK ? 1 : iws;
      for(const k of POOL) A[k].setEffectiveWeight(base*(1 - mv)*(1 - holdS)*iw[k]/nrm); if(IK) A[IK].setEffectiveWeight(base*(1 - mv)*(holdS + (1 - holdS)*nW)); A.walk.setEffectiveWeight(base*mv*(1 - rn)); A.run.setEffectiveWeight(base*mv*rn);
      A.run.timeScale = (0.85 + speedS*0.35)*boost; A.walk.timeScale = 0.9 + speedS*0.8;
      if(cur) A[cur].setEffectiveWeight(curW); if(prev) A[prev].setEffectiveWeight(prevW);
      Object.keys(A).forEach(k=>{ if(k !== cur && k !== prev && ![...POOL, IK, 'run', 'walk'].includes(k)) A[k].setEffectiveWeight(0); });
      if(wpnHold || (cur && /^(attack|skill)/.test(cur))) wpnLeft = 0.45; else wpnLeft = Math.max(0, wpnLeft - dt);
      wpnS += ((wpnLeft > 0 ? 1 : 0) - wpnS)*Math.min(1, dt*(wpnLeft > 0 ? 22 : 9)); wpn.visible = wpnS > 0.02; wpn.scale.setScalar(Math.max(0.001, wpnS));
      mixer.update(dt);
      object.updateMatrixWorld(true);
      guard();
      springs(dt);
    },
    holdWeapon(on){ wpnHold = !!on; },
    guard,   // đẩy tay ra khỏi thân (update đã tự gọi; trả về độ lún sâu nhất trước khi đẩy)
    // dáng đứng yên: danh sách và chọn một dáng (trang xem thử dùng)
    get idlePoses(){ return POOL.slice(); },
    get idlePose(){ return ip; },
    idlePoseSet(name, lock = false){ lockPose = !!lock; pickPose(name); },
    idlePoseAuto(){ lockPose = false; },
    dispose(){ meshes.forEach(m=> m.geometry.dispose()); mixer.stopAllAction(); mixer.uncacheRoot(object); }
  };
  api.update(0);
  return api;
}
