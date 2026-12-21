// node tools/dragon/test.mjs — chạy cục bộ, không kết nối Firebase.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=readFileSync(new URL('../../game/index.html',import.meta.url),'utf8');
function block(a,b){
  const i=src.indexOf(a),j=src.indexOf(b,i+1);
  assert(i>=0&&j>i,a);
  return src.slice(i,j)+'\n';
}
const line=a=>block(a,'\n');
const logic=block('const RAID={','setInterval(()=>{if(running&&(RAID.logOwner')+
  block('function cubDeck(stage)','function cubPanel')+
  line('const fmtS =')+line('const SN_BALLS =')+line('const SN_FORT =')+
  line('function txRec(')+line('const txSc =')+line('const txFinal =')+line('const penOf =')+line('const snSc =')+
  block('function snRoster(raw)','\n}')+'}\n'+block('function snResult(I, K)','return {F, pts, win, how, rank,sculpt};')+'return {F, pts, win, how, rank,sculpt}; }\n'+
  block('async function snSettle(dk','async function snSettleAll');
const test=async()=>{
  const PEN_STEP=.1,grade=10,running=true,GUEST=false,SN={},LAB={},META={10:[{n:1},{n:1},{n:1}]};
  const save={acct:{ma:'school',sbd:'1'},sn:{pend:{}}};
  const noop=()=>{},persist=noop,syncSoon=noop,syncNow=noop,sfx=noop,toast=noop,fmSave=noop,ensureWho=noop,shortCh=noop;
  const snIsTester=m=>m==='test',txOn=()=>true,chot=(g,i)=>i===2,chLock=()=>false,fmTaskN=()=>0,today=()=>1;
  const zones=[{ci:0}],PACK={10:Array.from({length:15},(_,i)=>({c:0,q:'Q'+i,m:i<8?'VD':'TH',t:'n'}))},qMake=q=>q;
  for(let i=0;i<3;i++)assert.equal(cubDeck(i*2).filter(q=>q.m==='VD').length,1+2*i);
  const day=21000,base=raidPath(grade,day);
  let now=raidEnd(day)-1200001;
  const snNow=()=>now;
  assert(!raidLive(day));now++;assert(raidLive(day));assert.equal(raidDay(),day);
  const shot=(s,r,ts,ma='school')=>({s,r,ts,ma});
  const hits={school_1:[null,shot('1',5,1),shot('1',0,7)],school_2:[shot('2',5,2)],school_3:[shot('3',4,0)],school_4:[shot('4',0,1)],test_5:[shot('5',5,0,'test')]};
  assert.deepEqual(raidRanks(hits).map(r=>r.id),['school_1','school_2','school_3']);
  const db={[base+'/hits']:hits,[raidLog(save.acct)]:{d21000:10}};
  const snFbT=async(p,t,method,x)=>{
    if(method==='PUT'){assert.equal(db[p],undefined);db[p]=x;}
    return db[p];
  };
  await raidSettle(true);assert(!save.tx);
  now=raidEnd(day);assert(!raidLive(day));
  const snFort=()=>({hp:1,dmg:0}),snSculptState=noop,snPts=t=>1-t;
  const coins={x:0},fmGet=()=>coins;
  const snUid=()=>save.acct.sbd;
  const fb=p=>Object.fromEntries(['1','2','3','4'].map(s=>[s,p.endsWith('/i')?{tm:0,ma:'school',s}:{h:5-Number(s)}]));
  for(const [i,award] of [.75,.5,.25,0].entries()){
    save.acct.sbd=String(i+1);save.tx={};save.dragonMiss={};
    await raidSettle();await raidSettle();
    assert.equal(save.tx[10]?.[1]?.b||0,award);
    assert(!save.tx[10]?.[2]);
    save.tx={};await raidSettle();
    assert.equal(save.tx[10]?.[1]?.b||0,award);
    const result=await snSettle('day'+i,10);
    assert.equal(result.A.b,award);assert.equal(result.A.x,30);
    assert.equal(await snSettle('day'+i,10),null);
    assert.equal(save.tx[10]?.[1]?.b||0,award*2);
  }
  assert.equal(txFinal({b:6.75}),6.75);assert.equal(txFinal({b:7.25,po:1}),7.15);
  assert.equal(coins.x,120);assert.equal(txSc({sn:.5,dragon:{d1:.75}},5),10);
  assert.equal(podiumText(),'Nhất +0,75, nhì +0,5, ba +0,25 điểm thường xuyên');
  console.log('PASS • Quiz, schedule, rankings, settlement, reload, locked chapter, snow, coins and cap');
};
await Function("assert","return (async()=>{"+logic+test.toString().slice(test.toString().indexOf("{")+1,-1)+"})()")(assert);
