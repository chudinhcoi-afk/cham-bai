// drawn.js — nhân vật "tranh vẽ tay": khung xương 3D của hero.js vẫn chạy (động tác, sự kiện đánh, đầu vũ khí)
// nhưng không vẽ ra; thay vào đó là một tấm tranh luôn quay về phía máy quay, chọn hình theo hướng đi và động tác.
// Tấm tranh: drawn/<kiểu>.webp, 8 ô vuông (ngang 4 × dọc 2), nền trong suốt, chân chạm mép dưới ô.
//   hàng 1: chính diện, ba phần tư (quay phải), nghiêng (quay phải), sau lưng
//   hàng 2: chạy 1, chạy 2 (quay phải), nhảy vui mừng, dùng phép (quay phải)
const SHEETS = {}, HIDE = 31;
export const DRAWN_STYLES = ['girl'];
function sheet(THREE, style){
  if(!SHEETS[style]){ const t = new THREE.TextureLoader().load(new URL('./drawn/' + style + '.webp', import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    t.repeat.set(0.25, 0.5); SHEETS[style] = t; }
  return SHEETS[style];
}
export function drawnHero(THREE, api, style, opts = {}){
  const H = opts.height || 2.35, ASPECT = 1;   // ô tranh vuông 384x384
  api.object.traverse(o=>{ if(o.isMesh) o.layers.set(HIDE); });
  const tex = sheet(THREE, style).clone(); tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({map:tex, alphaTest:0.45, side:THREE.DoubleSide, fog:true});
  const geo = new THREE.PlaneGeometry(H*ASPECT, H); geo.translate(0, H/2 - 0.03, 0);
  const card = new THREE.Mesh(geo, mat); card.frustumCulled = false; card.renderOrder = 1; api.object.add(card);
  const B = api.bones, _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _f = new THREE.Vector3(), _v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  let speed = 0, t = 0, flash = 0, frame = -1;
  const setFrame = n=>{ if(n === frame) return; frame = n; tex.offset.set((n % 4)*0.25, n < 4 ? 0.5 : 0); };
  setFrame(0);
  card.onBeforeRender = (r, s, cam)=>{
    api.object.getWorldQuaternion(_q); api.object.getWorldPosition(_p);
    _f.copy(Z).applyQuaternion(_q).setY(0).normalize();                 // hướng nhân vật nhìn
    _v.set(cam.position.x - _p.x, 0, cam.position.z - _p.z).normalize(); // từ nhân vật tới máy quay
    const dot = _f.dot(_v), right = _f.x*_v.z - _f.z*_v.x, ang = Math.acos(Math.max(-1, Math.min(1, dot)))*180/Math.PI;
    const act = api.action || '', dead = act === 'die';
    let n = ang < 24 ? 0 : ang < 66 ? 1 : ang < 132 ? 2 : 3;
    if(/^(attack|skill)/.test(act)) n = 7; else if(act === 'victory') n = 6;
    else if(speed > 0.15 && n !== 0 && n !== 3) n = 4 + (Math.floor(t*(7 + 5*speed)) % 2);
    setFrame(n);
    // tấm tranh quay về máy quay (chỉ quanh trục đứng), lật gương khi nhân vật quay sang trái màn hình
    _q2.setFromAxisAngle(Y, Math.atan2(_v.x, _v.z)); card.quaternion.copy(_q).invert().multiply(_q2);
    const flip = (n === 0 || n === 3 || n === 6) ? 1 : right > 0 ? 1 : -1;
    const hop = speed > 0.15 ? Math.abs(Math.sin(t*(7 + 5*speed)*Math.PI))*0.08 : 0, breathe = speed > 0.15 ? 1 : 1 + Math.sin(t*2.6)*0.012;
    const lift = B.hips.position.y - 0.95;   // nhảy, ngồi lấy đà... theo khung xương
    card.position.set(0, Math.max(-0.7, lift) + hop, 0); card.scale.set(flip/breathe, breathe, 1);
    if(dead){ card.rotateZ(-1.35*Math.max(0, Math.min(1, -lift/0.6))); }
    mat.color.setRGB(1, 1 - flash*0.45, 1 - flash*0.45);
    card.updateMatrixWorld(true);
  };
  const up = api.update.bind(api), sm = api.setMove.bind(api), hu = api.hurt.bind(api), dp = api.dispose.bind(api);
  api.update = dt=>{ t += dt; flash = Math.max(0, flash - dt*4); up(dt); };
  api.setMove = s=>{ speed = Math.max(0, Math.min(1, s)); sm(s); };
  api.hurt = ()=>{ flash = 1; hu(); };
  api.dispose = ()=>{ geo.dispose(); mat.dispose(); tex.dispose(); dp(); };
  api.drawn = true;
  return api;
}
