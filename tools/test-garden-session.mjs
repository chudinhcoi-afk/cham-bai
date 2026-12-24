// node tools/test-garden-session.mjs — mô phỏng cục bộ, không gọi Firebase thật.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../game/index.html',import.meta.url),'utf8');
function cut(a,b){
  const start=src.indexOf(a),end=src.indexOf(b,start);
  assert(start>=0 && end>start);
  return src.slice(start,end);
}
const makeTab=Function('fetch','localStorage','globalThis',`
const navigator=globalThis.navigator,FB={db:'mock',key:'demo'};
const loadSave=k=>JSON.parse(localStorage.getItem(k));
${cut('const AUTH_KEY =','const norm =')}
const snFbT=(path,ms,...args)=>fb(path,...args);
${cut('const DEVICE_FULL=', 'async function login(')}
const save={acct:{ma:'M',sbd:'01',ten:'Em'}},grade=10,FM={it:[]},GUEST=false;
const isGameTest=()=>false,CROPS={cai:{gh:3,w:1}},WATER_N=4;
const F={sd:{cai:2},w:3},fmGet=()=>F,fmN=(a,k)=>a[k],fmAdd=(a,k,n)=>a[k]+=n;
const button={dataset:{s:'cai'}},$=()=>({querySelectorAll:()=>[button]});
const noop=()=>{},fmHd=noop,fmOpen=noop,fmRow=noop,fmB=noop,fmClose=noop,
fmRefresh=noop,fmSave=noop,sfx=noop,faceTo=noop,fmSplash=noop,tutEvent=noop,
floatText=noop,fmPos=noop,cloudTxt=noop;
let whoOk=false,msg='';
const toast=m=>msg=m;
${cut('const HR = 3600e3','const fmTree =')}
${cut('async function acctBind(', 'async function ensureWho(')}
${cut('function fmSeedPick(', 'function fmWell(')}
return {token:fbToken,uid:()=>fbAuth?.uid,F,msg:()=>msg,
  sow:async()=>{fmSeedPick({Z:{ci:0},i:17});await button.onclick();if(VU.busy)throw Error('busy');}};
`);
function setup(id,mode='ok'){
  let stored=id?JSON.stringify({uid:id,rt:'old',exp:1}):null;
  const state={mode,signup:0,refresh:0,writes:0};
  const store={getItem:()=>stored,setItem:(k,v)=>stored=v};
  const reply=(data,status=200)=>({ok:status===200,status,json:async()=>data});
  const fetch=async(url,opts)=>{
    if(url.includes('signUp')){
      state.signup++;
      return reply({localId:'A',refreshToken:'r',idToken:'A',expiresIn:3600});
    }
    if(url.includes('securetoken')){
      state.refresh++;
      if(state.mode==='offline')throw Error();
      if(state.mode==='expired')return reply({error:{message:'TOKEN_EXPIRED'}},400);
      if(state.mode==='busy')return reply({},503);
      if(state.mode==='broken')return reply({});
      return reply({user_id:id,refresh_token:'r',id_token:id,expires_in:3600});
    }
    const claim={first:'A',second:'B'};
    if(url.includes('game/claim/'))return reply(claim);
    if(url.includes('game/who/')){state.mode='ok';return reply({});}
    if(url.includes('game/vuon/10.json')){
      if(state.mode==='who')return reply({},403);
      if(state.mode==='readLost')throw Error();
      return reply({});
    }
    if(url.includes('game/vuon/10/0/17.json') && opts.method==='PUT'){
      if(state.mode==='lost')throw Error();
      if(!Object.values(claim).includes(url.split('auth=')[1]))return reply({},403);
      assert.equal(JSON.parse(opts.body).s,'01');
      state.writes++;return reply({});
    }
    throw Error('unexpected request');
  };
  let queue=Promise.resolve();
  const locks={request:(k,fn)=>{const p=queue.then(fn);queue=p.catch(()=>{});return p;}};
  return {state,tab:(lock=true)=>makeTab(fetch,store,{navigator:lock?{locks}:{}}),saved:()=>stored};
}
for(const id of ['A','B']){
  const env=setup(id,id==='B'?'who':'ok'),tab=env.tab();
  await tab.sow();
  assert.equal(env.state.writes,1);assert.equal(tab.F.w,2);assert.equal(tab.F.sd.cai,1);
}
for(const mode of ['offline','busy','broken','expired','lost','readLost']){
  const env=setup('A',mode),tab=env.tab(),old=env.saved();
  await tab.sow();
  assert.equal(tab.F.w,3);assert.equal(tab.F.sd.cai,2);
  assert.equal(tab.uid(),'A');assert.equal(env.state.signup,0);
  if(!['lost','readLost'].includes(mode))assert.equal(env.saved(),old);
  env.state.mode='ok';
  await tab.sow();assert.equal(env.state.writes,1);
}
const third=setup('C'),blocked=third.tab();
await blocked.sow();assert.match(blocked.msg(),/đủ 2 thiết bị/);assert.equal(third.state.writes,0);
for(const id of [null,'A'])for(const lock of [true,false]){
  const env=setup(id),a=env.tab(lock),b=lock?env.tab(lock):a;
  await Promise.all(Array.from({length:20},(_,i)=>(i%2?a:b).token()));
  assert.equal(env.state.signup,id?0:1);assert.equal(env.state.refresh,id?1:0);
}
// Chỗ giữ máy trống (thầy/cô vừa mở khoá máy) hoặc còn một máy cũ: em bấm Gieo thì máy tự nhận chỗ và gieo được, không phải đăng nhập lại
for(const init of [null,'OLD']){
  let claim=init,writes=0,claimPuts=0;const id='A';
  const stored=JSON.stringify({uid:id,rt:'old',exp:1});
  const store={getItem:()=>stored,setItem:()=>{}};
  const reply=(data,status=200)=>({ok:status===200,status,json:async()=>data});
  const has=u=>claim===u||claim?.first===u||claim?.second===u;
  const fetch=async(url,opts={})=>{
    if(url.includes('securetoken'))return reply({user_id:id,refresh_token:'r',id_token:id,expires_in:3600});
    if(url.includes('game/claim/')){ if(opts.method==='PUT'){claimPuts++;claim=JSON.parse(opts.body);} return reply(claim); }
    if(url.includes('game/who/'))return reply({});
    if(url.includes('game/vuon/10.json'))return has(id)?reply({}):reply({},403);
    if(url.includes('game/vuon/10/0/17.json')&&opts.method==='PUT'){ if(!has(id))return reply({},403); writes++;return reply({}); }
    throw Error('unexpected request');
  };
  const tab=makeTab(fetch,store,{navigator:{}});
  await tab.sow();
  assert.equal(writes,1);assert.equal(claimPuts,1);assert.equal(tab.F.sd.cai,1);
  if(init)assert.deepEqual(claim,{first:'OLD',second:'A'}); else assert.equal(claim,'A');
}
console.log('PASS: two devices, third blocked, six failure modes, retry and concurrent tabs, free slot claimed on sow');
