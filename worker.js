const indexHtml=__INDEX_HTML__;
const adminHtml=__ADMIN_HTML__;
const enc=new TextEncoder();
const reply=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers}});
const text=(html)=>new Response(html,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});
const hex=bytes=>[...bytes].map(x=>x.toString(16).padStart(2,'0')).join('');
const unhex=value=>new Uint8Array(value.match(/.{2}/g).map(x=>parseInt(x,16)));
async function passHash(password,salt=hex(crypto.getRandomValues(new Uint8Array(16)))){const key=await crypto.subtle.importKey('raw',enc.encode(String(password)),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:unhex(salt),iterations:120000},key,256);return salt+':'+hex(new Uint8Array(bits))}
async function passCheck(password,stored){if(!stored)return false;const [salt]=stored.split(':');return await passHash(password,salt)===stored}
async function signed(value,env){const key=await crypto.subtle.importKey('raw',enc.encode(env.ADMIN_SECRET||'dugeun-busan-practice-admin-2026'),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(value))))}
async function admin(req,env){const cookie=req.headers.get('cookie')||'',token=cookie.match(/(?:^|;\s*)dugeun_admin=([^;]+)/)?.[1];if(!token)return false;const [exp,sig]=token.split('.');if(!exp||!sig||Number(exp)<Date.now())return false;return await signed(exp,env)===sig}
function futureSaturdays(){const out=[],now=new Date();const korea=new Date(now.toLocaleString('en-US',{timeZone:'Asia/Seoul'}));for(let i=1;out.length<3;i++){const d=new Date(korea.getFullYear(),korea.getMonth(),korea.getDate()+i);if(d.getDay()===6)out.push([d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'))}return out}
async function events(env){let rows=(await env.DB.prepare('SELECT data FROM events ORDER BY id').all()).results;if(!rows.length){const dates=futureSaturdays();for(let i=0;i<3;i++){const event={id:'event-'+i,date:dates[i],time:['19:00','15:00','18:00'][i],place:['서면 · 저녁의 대화','광안리 · 오후의 커피','전포 · 와인 한 잔'][i],stage:'waiting',round:0,startedAt:null,duration:420,revealed:false};await env.DB.prepare('INSERT OR IGNORE INTO events(id,data) VALUES(?,?)').bind(event.id,JSON.stringify(event)).run()}rows=(await env.DB.prepare('SELECT data FROM events ORDER BY id').all()).results}return rows.map(x=>JSON.parse(x.data))}
async function people(env,eventId){return (await env.DB.prepare('SELECT data FROM people WHERE event_id=? ORDER BY rowid').bind(eventId).all()).results.map(x=>JSON.parse(x.data))}
async function personByToken(env,token){if(!token)return null;const row=await env.DB.prepare('SELECT data FROM people WHERE token=?').bind(token).first();return row?JSON.parse(row.data):null}
async function savePerson(env,p){await env.DB.prepare('UPDATE people SET data=? WHERE id=?').bind(JSON.stringify(p),p.id).run()}
async function saveEvent(env,e){await env.DB.prepare('UPDATE events SET data=? WHERE id=?').bind(JSON.stringify(e),e.id).run()}
const pub=p=>({id:p.id,name:p.name,age:p.age,gender:p.gender,status:p.status,attendance:p.attendance});
function pairs(list,round){const ids=list.map(p=>p.id);if(ids.length%2)ids.push(null);if(ids.length<2)return [];const fixed=ids[0],rest=ids.slice(1),rotated=rest.slice(round%rest.length).concat(rest.slice(0,round%rest.length)),a=[fixed,...rotated];return a.slice(0,a.length/2).map((id,i)=>[id,a[a.length-1-i]]).filter(pair=>pair[0]&&pair[1])}
function view(e,list,me){const present=list.filter(p=>p.attendance==='present'),rounds=Math.max(0,list.length+(list.length%2)-1);let partner=null;if(me?.attendance==='present'&&e.stage==='live'){const other=(e.pairings||pairs(present,e.round)).find(pair=>pair.includes(me.id))?.find(id=>id!==me.id);if(present.some(p=>p.id===other))partner=other}const matches=me&&e.revealed?list.filter(p=>p.id!==me.id&&p.attendance!=='left'&&me.likes.includes(p.id)&&p.likes.includes(me.id)).map(pub):[];return {event:e,people:list.map(pub),me:me?{...pub(me),wantGender:me.wantGender,wantStatus:me.wantStatus,notes:me.notes,likes:me.likes}:null,partner,rounds,matches}}
async function api(req,env,url){
 const name=url.pathname;
 if(req.method==='GET'&&name==='/api/bootstrap')return reply({events:await events(env)});
 if(req.method==='GET'&&name==='/api/admin-session')return reply({authenticated:await admin(req,env)});
 if(req.method==='GET'&&name==='/api/event'){const e=(await events(env)).find(x=>x.id===url.searchParams.get('id'));if(!e)return reply({error:'모임을 찾을 수 없습니다'},404);const list=await people(env,e.id),me=list.find(p=>p.token===url.searchParams.get('token'));return reply(view(e,list,me))}
 if(req.method==='GET'&&name==='/api/admin-access'){if(!await admin(req,env))return reply({error:'관리자 로그인이 필요합니다'},401);const e=(await events(env)).find(x=>x.id===url.searchParams.get('eventId'));if(!e)return reply({error:'모임을 찾을 수 없습니다'},404);return reply({people:(await people(env,e.id)).map(p=>({...pub(p),token:p.token,likes:p.likes}))})}
 if(req.method!=='POST')return reply({error:'지원하지 않는 요청입니다'},405);
 let b;try{b=await req.json()}catch{return reply({error:'잘못된 요청입니다'},400)}
 if(name==='/api/admin-login'){if(String(b.password)!=='1004')return reply({error:'관리자 비밀번호가 틀렸습니다'},401);const exp=String(Date.now()+8*60*60*1000),sig=await signed(exp,env);return reply({ok:true},200,{'set-cookie':'dugeun_admin='+exp+'.'+sig+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800'})}
 if(name==='/api/admin-logout')return reply({ok:true},200,{'set-cookie':'dugeun_admin=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0'});
 if(name==='/api/register'){
  const e=(await events(env)).find(x=>x.id===b.eventId),name=String(b.name||'').trim().slice(0,20);if(!e||e.stage!=='waiting')return reply({error:'현재 신청할 수 없는 모임입니다'},400);
  if(!name||!Number.isInteger(Number(b.age))||Number(b.age)<20||Number(b.age)>29||String(b.password||'').length<4||!['남성','여성'].includes(b.gender)||!['학생','회사원'].includes(b.status)||!['남성','여성','상관없음'].includes(b.wantGender)||!['학생','회사원','상관없음'].includes(b.wantStatus))return reply({error:'신청 내용을 확인해 주세요'},400);
  const list=await people(env,e.id);if(list.length>=16)return reply({error:'모임 정원이 찼습니다'},400);if(list.some(p=>p.name===name))return reply({error:'이 모임에서 이미 사용 중인 이름입니다'},400);
  const p={id:crypto.randomUUID(),token:crypto.randomUUID(),eventId:e.id,name,age:Number(b.age),passwordHash:await passHash(b.password),gender:b.gender,status:b.status,wantGender:b.wantGender,wantStatus:b.wantStatus,attendance:'present',notes:{},likes:[]};
  try{await env.DB.prepare('INSERT INTO people(id,event_id,name,token,data) VALUES(?,?,?,?,?)').bind(p.id,p.eventId,p.name,p.token,JSON.stringify(p)).run()}catch{return reply({error:'이 모임에서 이미 사용 중인 이름입니다'},400)}
  return reply({token:p.token,eventId:e.id});
 }
 if(name==='/api/login'){const p=(await people(env,b.eventId)).find(p=>p.name===String(b.name||'').trim());if(!p||!await passCheck(b.password,p.passwordHash))return reply({error:'이름 또는 비밀번호를 확인해 주세요'},401);return reply({token:p.token,eventId:p.eventId})}
 if(name==='/api/note'||name==='/api/select'){
  const p=await personByToken(env,b.token);if(!p)return reply({error:'참가자를 확인해 주세요'},400);const e=(await events(env)).find(x=>x.id===p.eventId),list=await people(env,p.eventId),other=list.find(x=>x.id===b.otherId);
  if(name==='/api/note'){if(!other||other.id===p.id||e.stage!=='live'||p.attendance!=='present'||view(e,list,p).partner!==other.id)return reply({error:'현재 대화 상대에게만 메모할 수 있습니다'},400);p.notes[other.id]=String(b.text||'').slice(0,500)}
  else{if(!['live','voting'].includes(e.stage)||e.revealed||p.attendance!=='present')return reply({error:'현재 선택할 수 없습니다'},400);const likes=Array.isArray(b.likes)?[...new Set(b.likes.filter(id=>list.some(x=>x.id===id&&id!==p.id&&x.attendance==='present')))]:[];if(likes.length>3)return reply({error:'최대 3명까지 선택할 수 있습니다'},400);p.likes=likes}
  await savePerson(env,p);return reply({ok:true});
 }
 if(name==='/api/admin'){if(!await admin(req,env))return reply({error:'관리자 로그인이 필요합니다'},401);const e=(await events(env)).find(x=>x.id===b.eventId);if(!e)return reply({error:'모임을 찾을 수 없습니다'},404);const list=await people(env,e.id);
  if(b.action==='seed'&&e.stage==='waiting'){for(const [n,g,s] of [['하늘','여성','학생'],['도윤','남성','회사원'],['지우','여성','회사원'],['민준','남성','학생']])if(!list.some(p=>p.name===n)){const p={id:crypto.randomUUID(),token:crypto.randomUUID(),eventId:e.id,name:n,age:25,passwordHash:await passHash('1234'),gender:g,status:s,wantGender:g==='여성'?'남성':'여성',wantStatus:'상관없음',attendance:'present',notes:{},likes:[]};await env.DB.prepare('INSERT OR IGNORE INTO people(id,event_id,name,token,data) VALUES(?,?,?,?,?)').bind(p.id,p.eventId,p.name,p.token,JSON.stringify(p)).run()}}
  else if(b.action==='start'&&e.stage==='waiting'){if(list.filter(p=>p.attendance==='present').length<2)return reply({error:'현장 참가자가 2명 이상 필요합니다'},400);e.stage='live';e.round=0;e.startedAt=Date.now();e.pairings=pairs(list.filter(p=>p.attendance==='present'),0);await saveEvent(env,e)}
  else if(b.action==='next'&&e.stage==='live'){const count=list.length+(list.length%2)-1;if(e.round+1>=count){e.stage='voting';e.startedAt=null;e.pairings=[]}else{e.round++;e.startedAt=Date.now();e.pairings=pairs(list.filter(p=>p.attendance==='present'),e.round)}await saveEvent(env,e)}
  else if(b.action==='reveal'&&e.stage==='voting'){e.revealed=true;await saveEvent(env,e)}
  else if(b.action==='attendance'&&['present','late','left'].includes(b.attendance)){const p=list.find(x=>x.id===b.personId);if(!p)return reply({error:'참가자를 찾을 수 없습니다'},404);p.attendance=b.attendance;if(b.attendance==='left')p.likes=[];await savePerson(env,p)}
  else return reply({error:'지금 할 수 없는 작업이 아닙니다'},400);
  return reply({event:e,people:(await people(env,e.id)).map(p=>({...pub(p),token:p.token,likes:p.likes}))});
 }
 return reply({error:'주소를 찾을 수 없습니다'},404);
}
export default {async fetch(req,env){const url=new URL(req.url);try{if(url.pathname.startsWith('/api/'))return await api(req,env,url);if(url.pathname==='/')return text(indexHtml);if(url.pathname==='/admin')return text(adminHtml);return reply({error:'페이지를 찾을 수 없습니다'},404)}catch(e){return reply({error:'서버 오류가 발생했습니다'},500)}}};
