// hero3d.js — Bé gái 3D mới cho game toán (Three.js r160)
// Khung xương và động tác: gói "KayKit Adventurers Character Pack 1.0" của Kay Lousberg (kaylousberg.com), giấy phép CC0 1.0 (dùng tự do, không bắt buộc ghi công).
//   Chỉ lấy khung xương và 14 động tác (kit/rig.json); không dùng hình nhân vật nào của gói.
// Hình nhân vật tự dựng theo tranh vẽ tay mẫu: tóc nâu hai bím buộc nơ, váy hồng cổ sen trắng, nơ đỏ, đai kem nơ to sau lưng, tất trắng, giày búp bê.
// Mặt là chính tranh vẽ (kit/girl_face*.webp) dán phẳng lên đầu, nên nhìn thẳng giống hệt tranh. Tô toon dịu + viền màu như nét vẽ.
// Giao diện (api) giống hero.js: object, bones, weaponTip, weaponMid, mixer, clips, actions, on, setMove, attack, skill, hurt, die, revive, victory, emote, setMood, think, update, holdWeapon, dispose.

const KIT = new URL('./kit/', import.meta.url).href;

// đọc khung xương + động tác (gọi một lần khi mở game)
export function rigFromJSON(THREE, j){
  const clips = {};
  for(const [k, c] of Object.entries(j.clips))
    clips[k] = new THREE.AnimationClip(k, c.d, c.tr.filter(t=> !t.n.startsWith('root.')).map(t=> new (t.ty === 'q' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack)('k_' + t.n, t.t, t.v)));
  return {bones:j.bones, clips};
}
export async function loadRig(THREE){ return rigFromJSON(THREE, await (await fetch(KIT + 'rig.json')).json()); }

// mặt vẽ: tải một lần, dùng chung cho mọi bé gái; tự vẽ thêm bản nhắm mắt (chớp mắt, đau, ngủ)
let FACE = null;
function faceTex(THREE){
  if(FACE) return FACE;
  FACE = {};
  if(typeof document === 'undefined') return FACE;
  const ld = new THREE.TextureLoader(), mk = t=>{ t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  FACE.open = mk(ld.load(KIT + 'girl_face.webp', t=>{
    // bản nhắm mắt: phủ màu da lên mắt rồi vẽ hai đường mi cong (512×282: mắt ở (179-…) theo tỉ lệ ảnh gốc)
    const c = document.createElement('canvas'); c.width = 512; c.height = 282; const x = c.getContext('2d'); x.drawImage(t.image, 0, 0);
    const EYE = [[0.25, 0.382], [0.75, 0.382]];
    x.globalCompositeOperation = 'destination-out';
    EYE.forEach(([u, v])=>{ const g = x.createRadialGradient(u*512, v*282, 30, u*512, v*282, 86); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.75, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.beginPath(); x.ellipse(u*512, v*282, 80, 90, 0, 0, 7); x.fill(); });
    x.globalCompositeOperation = 'source-over'; x.lineCap = 'round'; x.strokeStyle = '#5a3426'; x.lineWidth = 9;
    EYE.forEach(([u, v], i)=>{ const cx = u*512, cy = v*282 + 22; x.beginPath(); x.moveTo(cx - 52, cy - 6); x.quadraticCurveTo(cx, cy + 30, cx + 52, cy - 6); x.stroke();
      x.lineWidth = 6; x.beginPath(); const d = i ? 1 : -1; x.moveTo(cx + d*50, cy - 5); x.lineTo(cx + d*66, cy - 16); x.stroke(); x.lineWidth = 9; });
    const ct = mk(new THREE.CanvasTexture(c)); FACE.closed = ct; FACE.ready?.forEach(f=> f()); }));
  FACE.joy = mk(ld.load(KIT + 'girl_face_joy.webp'));
  FACE.ready = [];
  return FACE;
}

export function createGirl3D(THREE, rig, opts = {}){
  const D = Math.PI/180, V = (x, y, z)=> new THREE.Vector3(x, y, z);
  // váy, nơ, đai giữ đúng màu tranh vẽ; màu trang bị chỉ đổi giày và ngôi sao đũa phép (không làm áo đỏ sẫm, nơ xanh như trước)
  const OC = opts.colors || {}, C = {coat:0xf7a99a, coat2:0xe9907f, hat:0xe4907f, cape:0xfde6cb, boots:OC.boots ?? 0xe6877d, blade:OC.blade ?? 0xffe27a};
  const HAIR = opts.hairColor ?? 0x8e5c45, HD = new THREE.Color(HAIR).multiplyScalar(0.78).getHex(), HL = new THREE.Color(HAIR).lerp(new THREE.Color(0xffe0c0), 0.3).getHex();
  const SKIN = 0xfde2c9, WHITE = 0xfdeedb, TIGHTS = 0xfbeee2, RED = 0xa84b48, CHEEK = 0xf7b8a8;
  const merge = opts.merge, mat = opts.material, glow = opts.glowMaterial, addOutline = opts.outline || (()=>{});
  const Q = Math.max(0.4, Math.min(1, opts.detail ?? 1)), q = (n, lo = 4)=> Math.max(lo, Math.round(n*Q));
  const M4 = (p, s = [1, 1, 1], r = [0, 0, 0])=> new THREE.Matrix4().compose(p.isVector3 ? p : V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(...s));

  /* ---------------- KHUNG XƯƠNG (KayKit, chỉnh lại độ dài tay/chân cho đúng dáng tranh) ---------------- */
  const ADJ = {upperarml:[0.17, 0.13, 0], lowerarml:[0, 0.15, 0], wristl:[0, 0.135, 0], handl:[0, 0.04, 0], handslotl:[0, 0.05, -0.03], upperlegl:[0.085, 0.1136, 0]};
  const object = new THREE.Group(), B = {};
  for(const b of rig.bones){ const o = new THREE.Object3D(); o.name = 'k_' + b.n;
    const a = ADJ[b.n] || (b.n.endsWith('r') && ADJ[b.n.slice(0, -1) + 'l']); const t = a ? [b.n.endsWith('r') && ADJ[b.n.slice(0, -1) + 'l'] && !ADJ[b.n] ? -a[0] : a[0], a[1], a[2]] : b.t;
    o.position.fromArray(t); o.quaternion.fromArray(b.q); o.scale.fromArray(b.s); (b.p ? B[b.p] : object).add(o); B[b.n] = o; }
  object.updateMatrixWorld(true);
  const INV = {}, J = n=> V().setFromMatrixPosition(B[n].matrixWorld);
  Object.keys(B).forEach(n=> INV[n] = B[n].matrixWorld.clone().invert());

  /* ---------------- HÌNH KHỐI: dựng ở tư thế chữ T (toạ độ thân người), gắn cứng vào xương ---------------- */
  const meshes = [];
  function put(bone, parts, m = mat, ol = 0.02, pre = null){
    parts.forEach(p=>{ p.m = INV[bone].clone().multiply(pre ? pre.clone().multiply(p.m || new THREE.Matrix4()) : (p.m || new THREE.Matrix4())); });
    const mesh = new THREE.Mesh(merge(parts), m); mesh.castShadow = true; B[bone].add(mesh); meshes.push(mesh); if(ol) addOutline(mesh, ol); return mesh; }
  const Sp = (a = 20, b = 14)=> new THREE.SphereGeometry(1, q(a), q(b));
  const ell = (p, r, c, rot = [0, 0, 0], a, b)=> ({g:Sp(a, b), m:M4(p, r, rot), c});
  // ống bo tròn hai đầu nối điểm a → b
  const _up = V(0, 1, 0);
  function seg(a, b, r, c, s = 12){ const d = V().subVectors(b, a), L = d.length();
    return {g:new THREE.CapsuleGeometry(r, Math.max(0.001, L), 3, q(s)), m:new THREE.Matrix4().compose(V().addVectors(a, b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(_up, d.normalize()), V(1, 1, 1)), c}; }
  // lọn tóc: ống cong thon dần, dẹt theo hướng ra ngoài tâm
  const _a = V(), _b = V(), _n = V();
  function strand(pts, r0, ctr, flat = 0.45, pw = 0.8, seg = 14, ring = 9){ seg = q(seg, 6); ring = q(ring, 6);
    const cv = new THREE.CatmullRomCurve3(pts.map(p=> V(...p))), P = [], I = [];
    for(let i = 0; i <= seg; i++){ const t = i/seg, c = cv.getPointAt(t), T = cv.getTangentAt(t); _n.copy(c).sub(ctr); _n.addScaledVector(T, -_n.dot(T)).normalize(); _b.crossVectors(T, _n).normalize();
      const w = r0*Math.pow(1 - t, pw)*(0.7 + 0.3*Math.sin(Math.min(1, t*3)*Math.PI/2)) + 0.002;
      for(let j = 0; j < ring; j++){ const a = j/ring*Math.PI*2; P.push(c.x + _b.x*Math.cos(a)*w + _n.x*Math.sin(a)*w*flat, c.y + _b.y*Math.cos(a)*w + _n.y*Math.sin(a)*w*flat, c.z + _b.z*Math.cos(a)*w + _n.z*Math.sin(a)*w*flat); } }
    for(let i = 0; i < seg; i++) for(let j = 0; j < ring; j++){ const a = i*ring + j, b = i*ring + (j + 1) % ring, c = a + ring, d = b + ring; I.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
  // khối tròn xoay: bán kính R(t, góc), độ cao Y(t)
  function revolve(R, Y, sa = 48, st = 10){ sa = q(sa, 16); st = q(st, 2); const pos = [], idx = [];
    for(let j = 0; j <= st; j++){ const t = j/st; for(let i = 0; i <= sa; i++){ const a = i/sa*Math.PI*2, r = R(t, a); pos.push(Math.sin(a)*r, Y(t, a), Math.cos(a)*r); } }
    for(let j = 0; j < st; j++) for(let i = 0; i < sa; i++){ const p = j*(sa + 1) + i, k = p + sa + 1; idx.push(p, k, p + 1, k, k + 1, p + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const n = g.attributes.normal; for(let j = 0; j <= st; j++){ const p = j*(sa + 1), k = p + sa; const x = n.getX(p) + n.getX(k), y = n.getY(p) + n.getY(k), z = n.getZ(p) + n.getZ(k), l = Math.hypot(x, y, z) || 1; n.setXYZ(p, x/l, y/l, z/l); n.setXYZ(k, x/l, y/l, z/l); }
    return g; }
  // bỏ bớt tam giác (khoét mặt trên mũ tóc)
  function cut(g, keep){ g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal, P = [], N = [];
    for(let i = 0; i < p.count; i += 3){ const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2))/3, cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2))/3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2))/3;
      if(!keep(cx, cy, cz)) continue; for(let k = i; k < i + 3; k++){ P.push(p.getX(k), p.getY(k), p.getZ(k)); N.push(n.getX(k), n.getY(k), n.getZ(k)); } }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return o; }

  // ---- ĐẦU: mặt tròn, cằm thon; mặt vẽ dán phẳng nhìn từ trước ----
  // đầu dựng ở toạ độ gốc rồi phóng to 1,18 lần quanh cằm và hạ thấp cho cổ ngắn như tranh
  const HOFF = new THREE.Matrix4().makeTranslation(0, 1.34 - 0.085, 0).multiply(new THREE.Matrix4().makeScale(1.18, 1.18, 1.18)).multiply(new THREE.Matrix4().makeTranslation(0, -1.34, 0));
  const HC = V(0, 1.535, 0.0), HR = V(0.2, 0.195, 0.19);
  // da mặt đổ bóng rất nhẹ (không có vệt tối ngang mặt)
  const soft = (()=>{ const t = new THREE.DataTexture(new Uint8Array([232, 248, 255]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
    const m = new THREE.MeshToonMaterial({vertexColors:true, gradientMap:t}); m.userData.soft = true; return m; })();
  const taper = y=>{ const t = Math.max(0, (HC.y - y)/HR.y); return [1 - 0.2*t*t, 1 - 0.12*t*t]; };
  const headG = new THREE.SphereGeometry(1, q(36), q(26)); headG.scale(HR.x, HR.y, HR.z); headG.translate(HC.x, HC.y, HC.z);
  // nửa trước của đầu phẳng hơn (siêu elip) như mặt nhân vật hoạt hình: nhìn nghiêng vẫn thấy cả hai mắt
  const FP = 2.5, front = (rx)=> Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(rx)), FP)), 1/FP);
  const surfZ = (x, y)=>{ const [sx, sz] = taper(y), ry = (y - HC.y)/HR.y, c = Math.sqrt(Math.max(0, 1 - ry*ry)); if(c < 1e-4) return HC.z; return HC.z + HR.z*sz*c*front(x/(sx*HR.x*c)); };
  { const p = headG.attributes.position; for(let i = 0; i < p.count; i++){ const y = p.getY(i), [sx, sz] = taper(y), x = p.getX(i)*sx; p.setX(i, x);
      if(p.getZ(i) > HC.z) p.setZ(i, surfZ(x, y)); else p.setZ(i, HC.z + (p.getZ(i) - HC.z)*sz); } headG.computeVertexNormals(); }
  put('head', [{g:headG, c:SKIN}, seg(V(0, 1.3, -0.015), V(0, 1.42, -0.02), 0.042, SKIN, 10),
    ell([0.198, 1.49, -0.02], [0.03, 0.045, 0.025], SKIN, [0, 0, 0], 8, 6), ell([-0.198, 1.49, -0.02], [0.03, 0.045, 0.025], SKIN, [0, 0, 0], 8, 6)], soft, 0.008, HOFF);
  // mặt vẽ: lưới bám mặt cầu, vân phẳng theo trục nhìn thẳng (rộng = 2 lần khoảng cách hai mắt)
  const ES = 0.206, EY = 1.497, FX0 = -ES, FX1 = ES, FY0 = EY - 0.68*ES, FY1 = EY + 0.42*ES;
  let face = null;
  { const nx = q(30, 12), ny = q(18, 8), P = [], U = [], I = [];
    for(let j = 0; j <= ny; j++) for(let i = 0; i <= nx; i++){ const x = FX0 + (FX1 - FX0)*i/nx, y = FY0 + (FY1 - FY0)*j/ny; P.push(x, y, surfZ(x, y) + 0.004); U.push(i/nx, j/ny); }
    for(let j = 0; j < ny; j++) for(let i = 0; i < nx; i++){ const a = j*(nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; I.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); g.applyMatrix4(HOFF); g.applyMatrix4(INV.head);
    const F = faceTex(THREE);
    const fm = new THREE.MeshBasicMaterial({map:F.open || null, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2});
    face = new THREE.Mesh(g, fm); face.renderOrder = 2; face.userData.uvBox = [FX0, FX1, FY0, FY1]; B.head.add(face); meshes.push(face); }

  // ---- TÓC: mũ tóc khoét mặt, mái thưa rủ trán, tóc mai, hai bím buộc nơ hai bên ----
  const TC = V(0, 1.56, -0.015), TR = V(0.255, 0.27, 0.245);
  const capG = new THREE.SphereGeometry(1, q(40), q(28)); capG.scale(TR.x, TR.y, TR.z); capG.translate(TC.x, TC.y, TC.z);
  // khoảng mặt: kéo mặt mũ tóc lùi vào trong đầu (đường chân tóc cong mượt, không răng cưa)
  { const p = capG.attributes.position, sm = (a, b, x)=>{ const t = Math.max(0, Math.min(1, (x - a)/(b - a))); return t*t*(3 - 2*t); };
    for(let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const w = sm(-0.04, 0.03, z)*sm(1.72, 1.66, y)*sm(0.245, 0.185, Math.abs(x));
      // hai bên má: mũ tóc rộng hơn đầu, phần dưới phía trước thu hẳn vào để không che mắt khi nhìn nghiêng (tóc mai lo phần khung mặt)
      const w2 = sm(-0.02, 0.06, z)*sm(1.68, 1.58, y), k = Math.max(0.4*w, 0.72*w2);
      if(k > 0) p.setXYZ(i, TC.x + (x - TC.x)*(1 - k), TC.y + (y - TC.y)*(1 - k), TC.z + (z - TC.z)*(1 - k)); }
    capG.computeVertexNormals(); }
  const cap = cut(capG, (x, y, z)=> y > (z < -0.06 ? 1.33 : 1.42));
  const sH = (a, e, s)=> [Math.sin(a*D)*Math.cos(e*D)*HR.x*s, HC.y + Math.sin(e*D)*HR.y*s, HC.z + Math.cos(a*D)*Math.cos(e*D)*HR.z*s];
  const hair = [{g:cap, c:HAIR},
    ell([0, 1.44, -0.09], [0.205, 0.17, 0.14], HAIR),                                  // tóc gáy
    {g:new THREE.SphereGeometry(1, q(36), 3, Math.PI/2 - 0.9, 1.8, 0.62, 0.09), m:M4(TC, [TR.x*1.012, TR.y*1.012, TR.z*1.012], [-0.35, 0, 0]), c:HL}];   // vệt sáng trên tóc
  // mái: các lọn mảnh, đuôi so le, rủ xuống ngay trên mắt (mắt cao ~1.56)
  // mái: lọn to bản, đầu lọn tròn mềm (không nhọn như gai), xếp sát nhau, rủ tới ngay trên mắt
  const BANG = [[-58, 24], [-45, 15], [-31, 10], [-17, 8], [-5, 11], [7, 7], [20, 9], [34, 11], [47, 16], [59, 25]];
  BANG.forEach(([a, tip], i)=>{ const s = Math.sign(a) || 1;
    hair.push({g:strand([sH(a*0.35, 84, 1.22), sH(a*0.72, 62, 1.21), sH(a*0.93, 40, 1.13), sH(a + s*2, tip + 16, 1.045), sH(a + s*3, tip + 8, 1.005)], 0.092, HC, 0.2, 0.32, 16, 10), c:i % 4 === 1 ? HD : HAIR}); });
  // vài lọn chảy sau đầu cho có nếp tóc
  for(let i = 0; i < 7; i++){ const a = 135 + i*15;
    hair.push({g:strand([sH(a, 58, 1.3), sH(a, 36, 1.34), sH(a, 5, 1.33), sH(a + 4, -30, 1.25)], 0.06, HC, 0.3, 1.0, 12, 7), c:i % 2 ? HD : HAIR}); }
  // tóc mai hai bên má (rủ tới cằm)
  [-1, 1].forEach(d=>{
    hair.push({g:strand([[d*0.16, 1.73, 0.08], [d*0.215, 1.6, 0.05], [d*0.222, 1.46, 0.035], [d*0.205, 1.36, 0.03], [d*0.18, 1.3, 0.025]], 0.05, V(0, 1.5, -0.05), 0.42, 0.7), c:HAIR},
      {g:strand([[d*0.18, 1.72, 0.04], [d*0.225, 1.58, 0.03], [d*0.225, 1.44, 0.02], [d*0.21, 1.33, 0.02]], 0.045, V(0, 1.5, -0.05), 0.45, 0.7), c:HD}); });
  put('head', hair, mat, 0.016, HOFF);
  // hai bím: mỗi bím một khớp riêng để đung đưa
  const TIE = [-1, 1].map(d=> V(d*0.232, 1.47, -0.075).applyMatrix4(HOFF));
  const tails = TIE.map((T, k)=>{ const d = k ? 1 : -1, piv = new THREE.Object3D(); piv.position.copy(T).applyMatrix4(INV.head); B.head.add(piv);
    const L = (x, y, z)=> [d*x*0.75, y, z], ctr = V(-d*0.15, -0.35, 0);
    const parts = [
      {g:strand([L(0, 0, 0), L(0.08, -0.06, 0), L(0.15, -0.22, -0.01), L(0.17, -0.42, -0.02), L(0.15, -0.6, 0), L(0.17, -0.74, 0.01), L(0.14, -0.82, 0.01)], 0.11, ctr, 0.75, 0.75, 24, 10), c:HAIR},
      {g:strand([L(0, -0.01, 0.03), L(0.06, -0.09, 0.055), L(0.11, -0.27, 0.055), L(0.13, -0.47, 0.045), L(0.1, -0.63, 0.055), L(0.12, -0.74, 0.05)], 0.07, ctr, 0.7, 0.8, 20, 8), c:HD},
      {g:strand([L(0, -0.01, -0.03), L(0.09, -0.08, -0.06), L(0.19, -0.3, -0.06), L(0.2, -0.5, -0.05), L(0.18, -0.66, -0.03), L(0.2, -0.78, -0.03)], 0.07, ctr, 0.7, 0.8, 20, 8), c:HL},
      {g:strand([L(0.02, -0.02, 0), L(0.12, -0.1, 0.01), L(0.21, -0.28, 0.0), L(0.23, -0.46, 0.0), L(0.22, -0.62, 0.01), L(0.24, -0.7, 0.0)], 0.06, ctr, 0.7, 0.8, 18, 8), c:HAIR},
      {g:strand([L(0, -0.02, 0.0), L(0.04, -0.12, -0.01), L(0.07, -0.32, -0.01), L(0.06, -0.52, 0.0), L(0.04, -0.66, 0.0)], 0.06, ctr, 0.7, 0.8, 18, 8), c:HD},
      ell(L(0, 0, 0), [0.045, 0.045, 0.045], HAIR, [0, 0, 0], 10, 8),
      // nơ hồng: hai cánh, nút, hai dải
      ell(L(0.06, 0.075, 0.03), [0.1, 0.055, 0.026], C.hat, [0.2, d*0.45, d*0.6], 16, 10), ell(L(-0.02, 0.08, 0.03), [0.09, 0.05, 0.026], C.hat, [0.2, d*0.45, d*-0.7], 16, 10),
      ell(L(0.02, 0.02, 0.045), [0.03, 0.03, 0.024], new THREE.Color(C.hat).multiplyScalar(0.85).getHex(), [0, 0, 0], 8, 6),
      {g:strand([L(0.02, 0.01, 0.05), L(0.06, -0.06, 0.06), L(0.09, -0.16, 0.06), L(0.1, -0.22, 0.055)], 0.03, V(-d*0.2, -0.1, -0.1), 0.3, 0.2, 8, 6), c:C.hat},
      {g:strand([L(0.01, 0.01, 0.05), L(-0.01, -0.07, 0.065), L(-0.005, -0.15, 0.07), L(0.01, -0.2, 0.07)], 0.028, V(-d*0.2, -0.1, -0.1), 0.3, 0.2, 8, 6), c:C.hat}];
    // khớp bím dựng ở toạ độ riêng (gốc tại chỗ buộc), xoay theo đầu lúc tư thế chữ T
    const mesh = new THREE.Mesh(merge(parts), mat); mesh.castShadow = true; mesh.quaternion.copy(new THREE.Quaternion().setFromRotationMatrix(INV.head)); piv.add(mesh); meshes.push(mesh); addOutline(mesh, 0.008);
    return {piv, rest:piv.quaternion.clone(), sway:V(), vel:V(), last:null, side:d}; });

  // ---- THÂN: áo hồng, cổ sen trắng, nơ đỏ ----
  const bodice = revolve((t)=>{ const P = [[0, 0.118], [0.2, 0.13], [0.42, 0.142], [0.62, 0.14], [0.78, 0.122], [0.9, 0.088], [0.97, 0.055], [1, 0.0]]; let i = 0; while(i < P.length - 2 && P[i + 1][0] < t) i++; const [t0, r0] = P[i], [t1, r1] = P[i + 1]; return r0 + (r1 - r0)*(t - t0)/(t1 - t0); },
    t=> 0.985 + 0.245*t, 40, 12); bodice.scale(1, 1, 0.82);
  put('chest', [{g:bodice, c:C.coat},
    ell([0.048, 1.205, 0.06], [0.07, 0.038, 0.02], WHITE, [-0.9, 0.35, 0.25], 14, 8), ell([-0.048, 1.205, 0.06], [0.07, 0.038, 0.02], WHITE, [-0.9, -0.35, -0.25], 14, 8),
    {g:new THREE.TorusGeometry(0.052, 0.011, 6, q(20)), m:M4([0, 1.215, -0.005], [1, 1, 0.85], [Math.PI/2 + 0.15, 0, 0]), c:WHITE},
    ell([0.033, 1.175, 0.107], [0.03, 0.019, 0.012], RED, [0, 0, 0.35], 10, 8), ell([-0.033, 1.175, 0.107], [0.03, 0.019, 0.012], RED, [0, 0, -0.35], 10, 8), ell([0, 1.175, 0.112], [0.013, 0.013, 0.011], RED, [0, 0, 0], 8, 6),
    seg(V(0.005, 1.17, 0.112), V(0.03, 1.09, 0.11), 0.009, RED, 6), seg(V(-0.005, 1.17, 0.112), V(-0.025, 1.095, 0.11), 0.009, RED, 6)]);
  // ---- ĐAI KEM + NƠ TO SAU LƯNG, VÁY XẾP LY XOÈ, VIỀN REN ----
  const SASH = C.cape, SASHD = new THREE.Color(SASH).multiplyScalar(0.9).getHex();
  put('spine', [{g:new THREE.CylinderGeometry(0.125, 0.122, 0.06, q(32)), m:M4([0, 1.005, 0], [1, 1, 0.84]), c:SASH},
    ell([0.085, 1.03, -0.135], [0.08, 0.05, 0.03], SASH, [0.1, 0, 0.35], 14, 10), ell([-0.085, 1.03, -0.135], [0.08, 0.05, 0.03], SASH, [0.1, 0, -0.35], 14, 10), ell([0, 1.01, -0.122], [0.03, 0.028, 0.02], SASHD, [0, 0, 0], 8, 6),
    {g:strand([[0.02, 1.0, -0.13], [0.04, 0.9, -0.17], [0.065, 0.78, -0.2], [0.08, 0.7, -0.21]], 0.038, V(0, 0.85, 0), 0.25, 0.15, 10, 6), c:SASH},
    {g:strand([[-0.02, 1.0, -0.13], [-0.045, 0.9, -0.17], [-0.07, 0.79, -0.2], [-0.085, 0.72, -0.21]], 0.038, V(0, 0.85, 0), 0.25, 0.15, 10, 6), c:SASH}]);
  const skR = t=> 0.124 + 0.245*(1 - Math.pow(1 - t, 1.7)), skW = (t, a)=> 1 + 0.035*t*Math.cos(10*a), skY = t=> 0.985 - 0.45*t;
  const skirt = revolve((t, a)=> skR(t)*skW(t, a), skY, 60, 12); skirt.scale(1, 1, 0.9);
  const lace = revolve((u, a)=> (skR(1)*skW(1, a) + 0.005 + 0.025*u), (u, a)=> skY(1) + 0.012 - 0.06*u - 0.022*u*Math.abs(Math.sin(9*a)), 72, 3); lace.scale(1, 1, 0.9);
  const under = new THREE.CircleGeometry(0.38, q(36)); under.rotateX(Math.PI/2); under.scale(1, 1, 0.9); under.translate(0, skY(1) - 0.02, 0);
  put('spine', [{g:skirt, c:C.coat}, {g:lace, c:WHITE}, {g:under, c:0xf3d9c4}]);

  // ---- TAY: tay áo bồng viền kem, tay trần nhỏ ----
  ['l', 'r'].forEach(s=>{ const d = s === 'l' ? 1 : -1, S = J('upperarm' + s), E = J('lowerarm' + s), W = J('wrist' + s), dir = V().subVectors(E, S).normalize();
    put('upperarm' + s, [ell(V().copy(S).addScaledVector(dir, 0.03).add(V(0, 0.012, 0)), [0.085, 0.078, 0.074], C.coat, [0, 0, 0], 18, 12),
      {g:new THREE.TorusGeometry(0.048, 0.015, 6, q(18)), m:M4(V().copy(S).addScaledVector(dir, 0.098), [1, 1, 1], [0, Math.PI/2, 0]), c:WHITE}]);
    // tay trần: hai đoạn cùng bán kính, đổ bóng mềm, viền mảnh -> khuỷu tay liền, không lộ khớp tròn
    put('upperarm' + s, [seg(V().copy(S).addScaledVector(dir, 0.09), E, 0.029, SKIN, 12)], soft, 0.01);
    put('lowerarm' + s, [seg(E, W, 0.029, SKIN, 12)], soft, 0.01);
    put('wrist' + s, [ell(V().copy(W).add(V(d*0.035, 0, 0.004)), [0.045, 0.027, 0.036], SKIN, [0, 0, 0], 12, 8), ell(V().copy(W).add(V(d*0.02, 0.004, 0.032)), [0.018, 0.013, 0.014], SKIN, [0, -d*0.5, 0], 8, 6)], mat, 0.007); });

  // ---- CHÂN: tất trắng, giày búp bê đỏ có quai ----
  ['l', 'r'].forEach(s=>{ const H = J('upperleg' + s), K = J('lowerleg' + s), A = J('foot' + s);
    // chân: hai đoạn cùng bán kính, đổ bóng mềm -> đầu gối liền, không thành khớp búp bê gỗ
    put('upperleg' + s, [seg(H, K, 0.047, TIGHTS, 14)], soft, 0.012);
    put('lowerleg' + s, [seg(K, A, 0.046, TIGHTS, 14)], soft, 0.012);
    const sole = new THREE.Color(C.boots).multiplyScalar(0.7).getHex();
    put('foot' + s, [ell([A.x, 0.058, A.z + 0.05], [0.064, 0.054, 0.112], C.boots, [0, 0, 0], 16, 10), ell([A.x, 0.018, A.z + 0.05], [0.068, 0.018, 0.118], sole, [0, 0, 0], 14, 6),
      seg(V(A.x - 0.055, 0.095, A.z + 0.02), V(A.x + 0.055, 0.095, A.z + 0.02), 0.011, C.boots, 6), ell([A.x + (s === 'l' ? 0.05 : -0.05), 0.095, A.z + 0.025], [0.011, 0.011, 0.008], WHITE, [0, 0, 0], 6, 4)]); });

  // ---- GẬY PHÉP NGÔI SAO (cầm tay phải; cất đi lúc đi lại) ----
  const weapon = B.handslotr, wpn = new THREE.Group(); weapon.add(wpn);
  { const stick = [{g:new THREE.CylinderGeometry(0.013, 0.013, 0.44, q(8)), m:M4([0, 0, 0.14], [1, 1, 1], [Math.PI/2, 0, 0]), c:WHITE}];
    for(let i = 0; i < 4; i++) stick.push({g:new THREE.CylinderGeometry(0.0145, 0.0145, 0.02, q(8)), m:M4([0, 0, 0.0 + i*0.09], [1, 1, 1], [Math.PI/2, 0, 0]), c:0xf48aa0});
    stick.push({g:Sp(8, 6), m:M4([0, 0, -0.085], [0.022, 0.022, 0.022]), c:0xf48aa0});
    const sm = new THREE.Mesh(merge(stick), mat); wpn.add(sm); meshes.push(sm); addOutline(sm, 0.006);
    const star = new THREE.Shape(); for(let i = 0; i < 10; i++){ const r = i % 2 ? 0.032 : 0.072, a = i/10*Math.PI*2; i ? star.lineTo(Math.sin(a)*r, Math.cos(a)*r) : star.moveTo(Math.sin(a)*r, Math.cos(a)*r); }
    const sg = new THREE.ExtrudeGeometry(star, {depth:0.02, bevelEnabled:true, bevelSize:0.008, bevelThickness:0.008, bevelSegments:1}); sg.translate(0, 0, -0.01);
    const st = new THREE.Mesh(merge([{g:sg, m:M4([0, 0, 0.42], [1, 1, 1], [0, Math.PI/2, 0]), c:C.blade}]), glow); wpn.add(st); meshes.push(st); addOutline(st, 0.008); }
  const weaponTip = new THREE.Object3D(); weaponTip.position.set(0, 0, 0.44); weapon.add(weaponTip);
  const weaponMid = new THREE.Object3D(); weaponMid.position.set(0, 0, 0.22); weapon.add(weaponMid);
  B.weapon = weapon;
  let wpnS = 0, wpnHold = false, wpnLeft = 0; wpn.scale.setScalar(0.001); wpn.visible = false;

  // giọt mồ hôi (lo lắng)
  const sweat = new THREE.Mesh(merge([{g:Sp(8, 6), m:M4([0, 0, 0], [0.025, 0.033, 0.02]), c:0x8fd8ff}, {g:new THREE.ConeGeometry(0.025, 0.04, 8), m:M4([0, 0.033, 0]), c:0x8fd8ff}]), mat);
  sweat.position.set(0.2, 1.62, 0.08).applyMatrix4(HOFF).applyMatrix4(INV.head); sweat.visible = false; const SWY = sweat.position.y; B.head.add(sweat); meshes.push(sweat);

  // cả người cao như nhân vật cũ
  const SCALE = opts.scale ?? 1.32; object.scale.setScalar(SCALE);

  /* ---------------- ĐỘNG TÁC: clip KayKit, tua nhanh cho hợp nhịp game ---------------- */
  const CL = rig.clips, mixer = new THREE.AnimationMixer(object), A = {};
  const TS = {attack1:2.0, attack2:2.0, attack3:1.65, skill:1.0, hurt:1.6, die:1.2, revive:1.7, victory:1.1};
  const LOOP = ['idle', 'idle2', 'run', 'walk', 'think'], IDLE = opts.idle || 'idle';
  Object.keys(CL).forEach(k=>{ const a = A[k] = mixer.clipAction(CL[k]); if(!LOOP.includes(k)){ a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } a.timeScale = TS[k] || 1; a.enabled = true; a.setEffectiveWeight(0); a.play(); a.paused = true; });
  [IDLE, 'run', 'walk'].forEach(k=> A[k].paused = false);
  // sự kiện trúng đòn theo thời gian trong clip (giây của clip gốc)
  const EVT = {attack1:[{t:0.43, ev:'hit', d:{combo:1, dmgScale:1}}], attack2:[{t:0.25, ev:'hit', d:{combo:2, dmgScale:1.15}}], attack3:[{t:0.6, ev:'hit', d:{combo:3, dmgScale:1.6}}], skill:[{t:0.5, ev:'impact', d:{}}]};
  const CB = {hit:[], impact:[], end:[]};
  let speed = 0, speedS = 0, cur = null, curW = 0, prev = null, prevW = 0, fired = new Set(), dead = false, thinking = false, thinkW = 0, queued = false, lastAtkEnd = -9, clock = 0;
  const FADE_IN = {attack1:0.06, attack2:0.05, attack3:0.06, skill:0.08, hurt:0.05, die:0.15, revive:0.1, victory:0.12};
  function play(name){
    if(cur && cur !== name){ prev = cur; prevW = curW; }
    cur = name; curW = cur === prev ? curW : 0; fired = new Set(); const a = A[name]; a.reset(); a.timeScale = TS[name] || 1; a.paused = false; a.play(); }
  const busy = ()=> cur && cur !== 'hurt';

  /* ---------------- NÉT MẶT ---------------- */
  const FACE_OF = {neutral:'open', happy:'open', coy:'open', think:'open', angry:'open', worried:'open', sad:'open', surprised:'joy', joy:'joy', pain:'closed', dead:'closed', sleepy:'closed'};
  const EMO = Object.fromEntries(Object.keys(FACE_OF).map(k=> [k, 1]));
  let mood = 'neutral', emoteName = null, emoteT = 0, shownEmo = '', blinkT = 2.5, blinking = 0, faceKey = '';
  const F = faceTex(THREE);
  function setFace(k){ if(k === faceKey) return; const t = F[k] || F.open; if(!t) return; faceKey = k; face.material.map = t; face.material.needsUpdate = true; }
  F.ready?.push(()=>{ faceKey = ''; });
  function showEmo(n){ shownEmo = n; sweat.visible = n === 'worried' || n === 'sad'; }

  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _w = V(), _hq = new THREE.Quaternion(), _oq = new THREE.Quaternion();
  const api = {
    object, bones:B, weaponTip, weaponMid, mixer, clips:CL, actions:A, src:'KayKit Adventurers 1.0 (Kay Lousberg, CC0)',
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
      emoteT = Math.max(0, emoteT - dt); showEmo(dead ? 'dead' : emoteT > 0 ? emoteName : thinking ? 'think' : mood);
      // chớp mắt mỗi 2–5 giây
      blinkT -= dt; if(blinkT <= 0){ blinking = 0.09; blinkT = 3.5 + Math.random()*3; } blinking = Math.max(0, blinking - dt);
      setFace(blinking > 0 && FACE_OF[shownEmo] === 'open' ? 'closed' : FACE_OF[shownEmo] || 'open');
      if(sweat.visible) sweat.position.y = SWY - ((clock*0.4) % 1)*0.1;
      if(cur){ const a = A[cur], dur = CL[cur].duration;
        (EVT[cur] || []).forEach((e, i)=>{ if(!fired.has(i) && a.time >= e.t){ fired.add(i); CB[e.ev].forEach(f=> f(e.d)); } });
        curW = Math.min(1, curW + dt/(FADE_IN[cur] || 0.08));
        const k = a.time/dur, done = cur === 'die' ? false : k >= 0.999 || (!a.isRunning() && a.time > 0);
        if(cur.startsWith('attack') && queued && k > 0.5 && cur !== 'attack3'){ queued = false; const n = +cur.slice(-1) + 1; play('attack' + n); }
        else if(done){ if(cur.startsWith('attack')){ lastAtkEnd = clock; api._lastCombo = +cur.slice(-1); } prev = cur; prevW = curW; cur = null; curW = 0; queued = false; CB.end.forEach(f=> f(prev)); }
      }
      if(prev){ prevW = Math.max(0, prevW - dt/0.18); if(prevW <= 0){ A[prev].setEffectiveWeight(0); A[prev].paused = true; prev = null; } }
      thinkW += ((thinking && !dead ? 1 : 0) - thinkW)*Math.min(1, dt*6);
      const act = (cur ? curW : 0) + (prev ? prevW : 0), base = Math.max(0, 1 - act);
      // đứng → đi → chạy, trộn theo tốc độ
      const mv = Math.min(1, speedS*2.5), rn = Math.max(0, Math.min(1, (speedS - 0.3)/0.35));
      A[IDLE].setEffectiveWeight(base*(1 - mv)); A.walk.setEffectiveWeight(base*mv*(1 - rn)); A.run.setEffectiveWeight(base*mv*rn);
      A.run.timeScale = 0.85 + speedS*0.35; A.walk.timeScale = 0.9 + speedS*0.8;
      if(cur) A[cur].setEffectiveWeight(curW); if(prev) A[prev].setEffectiveWeight(prevW);
      Object.keys(A).forEach(k=>{ if(k !== cur && k !== prev && ![IDLE, 'run', 'walk'].includes(k)) A[k].setEffectiveWeight(0); });
      if(wpnHold || (cur && /^(attack|skill)/.test(cur))) wpnLeft = 0.45; else wpnLeft = Math.max(0, wpnLeft - dt);
      wpnS += ((wpnLeft > 0 ? 1 : 0) - wpnS)*Math.min(1, dt*(wpnLeft > 0 ? 22 : 9)); wpn.visible = wpnS > 0.02; wpn.scale.setScalar(Math.max(0.001, wpnS));
      mixer.update(dt);
      // bím tóc: rủ theo trọng lực, lắc theo chuyển động (lò xo tắt dần)
      object.updateMatrixWorld(true); object.getWorldQuaternion(_oq);
      tails.forEach(T=>{ T.piv.getWorldPosition(_w); if(!T.last){ T.last = _w.clone(); return; }
        const v = _w.clone().sub(T.last).divideScalar(Math.max(dt, 1e-3)); T.last.copy(_w);
        B.head.getWorldQuaternion(_hq);
        // hướng rủ mong muốn: giữ đứng như lúc tư thế đứng thẳng (bù nửa độ nghiêng đầu)
        _q.copy(_hq).invert().multiply(_oq); _q2.copy(T.rest).slerp(_q.multiply(T.rest), 0.55);
        // lệch theo vận tốc (đổi sang hệ toạ độ của nhân vật)
        const lv = v.applyQuaternion(_oq.clone().invert()).multiplyScalar(-0.09);
        T.vel.x += ((Math.max(-0.7, Math.min(0.7, lv.z)) - T.sway.x)*40 - T.vel.x*6)*dt; T.vel.z += ((Math.max(-0.6, Math.min(0.6, lv.x)) - T.sway.z)*40 - T.vel.z*6)*dt;
        T.sway.x += T.vel.x*dt; T.sway.z += T.vel.z*dt;
        T.piv.quaternion.copy(_q2).multiply(_q.setFromEuler(new THREE.Euler(-T.sway.x, 0, T.sway.z))); });
    },
    holdWeapon(on){ wpnHold = !!on; },
    dispose(){ meshes.forEach(m=> m.geometry.dispose()); tails.forEach(T=> T.piv.children.forEach(m=> m.geometry?.dispose())); face.material.dispose(); soft.dispose(); mixer.stopAllAction(); }
  };
  api.update(0);
  return api;
}
