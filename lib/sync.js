/* Órbita — login, criptografia de ponta a ponta e sincronização.
   Criptografia: PBKDF2-SHA256 (600.000 iterações) deriva 3 chaves da sua senha, no seu aparelho.
   - chave de login: o servidor nunca recebe sua senha real;
   - AES-256-GCM: cifra cada documento antes de sair do aparelho;
   - HMAC-SHA256: esconde até o nome de cada documento.
   O servidor (Supabase) guarda só texto cifrado. Sem a senha, ninguém lê — nem eu, nem o Supabase. */
(function(){
"use strict";
const CFG=window.CJC_CONFIG||{};
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u)));
const ub64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const hex=u=>[...new Uint8Array(u)].map(b=>b.toString(16).padStart(2,"0")).join("");
let sb=null,K=null,uid=null,readyRes,readyFail;
const ready=new Promise((r,f)=>{readyRes=r;readyFail=f});
const subs=new Map(),lastWrite=new Map();

/* ---------- chaves ---------- */
async function derive(email,pw){
  const base=await crypto.subtle.importKey("raw",enc.encode(pw.normalize("NFKC")),"PBKDF2",false,["deriveBits"]);
  const bits=new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:enc.encode("central-jc:v1:"+email.trim().toLowerCase()),iterations:600000},base,768));
  const auth=hex(bits.slice(0,32));
  const aes=await crypto.subtle.importKey("raw",bits.slice(32,64),{name:"AES-GCM"},false,["encrypt","decrypt"]);
  const mac=await crypto.subtle.importKey("raw",bits.slice(64,96),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  bits.fill(0);return{auth,aes,mac}}
const idb=(mode,fn)=>new Promise((res,rej)=>{const o=indexedDB.open("central-jc",1);o.onupgradeneeded=()=>o.result.createObjectStore("k");
  o.onsuccess=()=>{const t=o.result.transaction("k",mode),s=t.objectStore("k"),r=fn(s);t.oncomplete=()=>res(r&&r.result);t.onerror=()=>rej(t.error)};o.onerror=()=>rej(o.error)});
const saveKeys=k=>idb("readwrite",s=>s.put({aes:k.aes,mac:k.mac},"keys")).catch(()=>{});
const loadKeys=()=>idb("readonly",s=>s.get("keys")).catch(()=>null);
const clearKeys=()=>idb("readwrite",s=>s.delete("keys")).catch(()=>{});

async function pid(path){return hex(await crypto.subtle.sign("HMAC",K.mac,enc.encode(path)))}
async function seal(obj,p){const iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(p)},K.aes,enc.encode(JSON.stringify(obj)));return{iv:b64(iv),ct:b64(ct)}}
async function open(row){const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:ub64(row.iv),additionalData:enc.encode(row.pid)},K.aes,ub64(row.ct));return JSON.parse(dec.decode(pt))}

/* ---------- banco (mesma interface usada pelos apps) ---------- */
const snap=(exists,data)=>({exists,data:()=>data,metadata:{fromCache:false,hasPendingWrites:false}});
function docRef(path){return{
  async get(){await ready;const p=await pid(path);
    const{data,error}=await sb.from("docs").select("pid,iv,ct").eq("pid",p).maybeSingle();if(error)throw error;
    return data?snap(true,await open(data)):snap(false,null)},
  async set(obj){await ready;const p=await pid(path),s=await seal(obj,p);lastWrite.set(p,s.ct);
    const{error}=await sb.from("docs").upsert({user_id:uid,pid:p,iv:s.iv,ct:s.ct,updated_at:new Date().toISOString()},{onConflict:"user_id,pid"});if(error)throw error},
  onSnapshot(cb){let p=null,off=false;ready.then(()=>pid(path)).then(x=>{if(off)return;p=x;if(!subs.has(p))subs.set(p,new Set());subs.get(p).add(cb)});
    return()=>{off=true;if(p&&subs.has(p))subs.get(p).delete(cb)}}}}
const db={doc:docRef,collection:c=>({doc:k=>docRef(c+"/"+k)})};
const user={id:async()=>{await ready;return uid}};
function live(){sb.channel("docs-"+uid).on("postgres_changes",{event:"*",schema:"public",table:"docs",filter:"user_id=eq."+uid},async ev=>{
  const r=ev.new;if(!r||!r.pid||!subs.has(r.pid))return;if(lastWrite.get(r.pid)===r.ct)return;
  try{const d=await open(r);subs.get(r.pid).forEach(cb=>{try{cb(snap(true,d))}catch(e){}})}catch(e){}}).subscribe()}

window.claude={use:async name=>{try{await ready}catch(e){return null}return name==="db"?db:name==="user"?user:null}};

/* ---------- tela de login ---------- */
const css=`#cjcL{position:fixed;inset:0;z-index:99999;background:radial-gradient(80% 60% at 20% 0%,rgba(255,45,58,.35),transparent 60%),radial-gradient(60% 50% at 100% 100%,rgba(58,28,255,.3),transparent 60%),#05060a;color:#fff;display:grid;place-items:center;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:20px}
#cjcL .bx{width:min(400px,100%);animation:cjcIn .5s}@keyframes cjcIn{from{opacity:0;transform:translateY(12px)}}
#cjcL .lg{display:block;width:72px;height:72px;border-radius:20px;box-shadow:0 12px 40px rgba(255,45,58,.4);display:grid;place-items:center;font:900 24px system-ui;margin-bottom:22px}
#cjcL h1{font-size:30px;letter-spacing:-.03em;margin:0 0 6px}#cjcL p{color:#a9a9a9;font-size:14px;margin:0 0 22px;line-height:1.45}
#cjcL label{display:block;font-size:13px;color:#cfcfcf;margin:14px 0 6px}
#cjcL input{width:100%;box-sizing:border-box;background:#141414;border:1px solid #2a2a2a;color:#fff;border-radius:12px;padding:14px;font-size:16px;outline:none}
#cjcL input:focus{border-color:#ff2d3a}
#cjcL button{width:100%;margin-top:18px;border:0;border-radius:999px;padding:15px;font:800 16px system-ui;cursor:pointer;background:#fff;color:#000}
#cjcL button:hover{background:#ff2d3a;color:#fff}#cjcL button:disabled{opacity:.5}
#cjcL .sw{background:none;color:#cfcfcf;font-weight:600;font-size:14px;margin-top:10px}#cjcL .sw:hover{background:none;color:#fff}
#cjcL .msg{min-height:20px;font-size:13px;color:#ff6b6b;margin-top:12px}#cjcL .ok{color:#7ee2a8}
#cjcL .warn{font-size:12px;color:#8a8a8a;margin-top:16px;border-left:2px solid #d7191f;padding-left:10px;line-height:1.45}
#cjcL .pw{position:relative}#cjcL .pw input{padding-right:52px}
#cjcL .eye{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:42px;height:42px;margin:0;padding:0;border-radius:10px;background:none;color:#9a9a9a;display:grid;place-items:center}
#cjcL .eye:hover{background:rgba(255,255,255,.08);color:#fff}#cjcL .eye.on{color:#ff2d3a}
#cjcOut{position:fixed;right:12px;top:calc(env(safe-area-inset-top) + 64px);z-index:99998;background:#111;color:#bbb;border:1px solid #2a2a2a;border-radius:999px;padding:7px 12px;font:600 12px system-ui;cursor:pointer;opacity:.6}#cjcOut:hover{opacity:1;color:#fff}`;
function ui(){const st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
  const d=document.createElement("div");d.id="cjcL";let mode="in";
  d.innerHTML='<form class="bx"><img class="lg" src="icons/logo-128.png" alt=""><h1 id="cjcT">Entrar na Órbita</h1><p>Seus dados são cifrados no seu aparelho antes de ir para a nuvem.</p>'+
   '<label for="cjcE">E-mail</label><input id="cjcE" type="email" autocomplete="username" required>'+
   '<label for="cjcP">Senha</label><div class="pw"><input id="cjcP" type="password" autocomplete="current-password" minlength="10" required><button type="button" class="eye" data-for="cjcP" aria-label="Mostrar senha"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="sl" d="M3 3l18 18" style="display:none"/></svg></button></div>'+
   '<div id="cjcP2w" style="display:none"><label for="cjcP2">Repita a senha</label><div class="pw"><input id="cjcP2" type="password" autocomplete="new-password"><button type="button" class="eye" data-for="cjcP2" aria-label="Mostrar senha"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="sl" d="M3 3l18 18" style="display:none"/></svg></button></div></div>'+
   '<button id="cjcB">Entrar</button><button type="button" class="sw" id="cjcS">Primeira vez? Criar conta</button><div class="msg" id="cjcM"></div>'+
   '<div class="warn">Use uma senha longa (12+ caracteres). Ela é a chave da criptografia: se você esquecer, ninguém consegue recuperar os dados, nem o suporte.</div></form>';
  document.body.appendChild(d);
  const $=i=>document.getElementById(i),msg=(t,ok)=>{$("cjcM").textContent=t;$("cjcM").className="msg"+(ok?" ok":"")};
  d.addEventListener("click",e=>{const b=e.target.closest(".eye");if(!b)return;const i=document.getElementById(b.dataset.for),show=i.type==="password";
    i.type=show?"text":"password";b.classList.toggle("on",show);b.querySelector(".sl").style.display=show?"":"none";b.setAttribute("aria-label",show?"Esconder senha":"Mostrar senha");i.focus()});
  $("cjcS").onclick=()=>{mode=mode==="in"?"up":"in";$("cjcT").textContent=mode==="in"?"Entrar na Órbita":"Criar sua conta";$("cjcB").textContent=mode==="in"?"Entrar":"Criar conta";
    $("cjcS").textContent=mode==="in"?"Primeira vez? Criar conta":"Já tenho conta";$("cjcP2w").style.display=mode==="up"?"block":"none";msg("")};
  d.querySelector("form").onsubmit=async e=>{e.preventDefault();const em=$("cjcE").value.trim(),pw=$("cjcP").value;
    if(mode==="up"&&pw!==$("cjcP2").value)return msg("As senhas não conferem.");
    if(pw.length<10)return msg("Use pelo menos 10 caracteres.");
    $("cjcB").disabled=true;["cjcP","cjcP2"].forEach(i=>{$(i).type="password"});msg("Gerando as chaves de criptografia…",true);
    try{const k=await derive(em,pw);
      if(mode==="up"){const{data,error}=await sb.auth.signUp({email:em,password:k.auth});if(error)throw error;
        if(!data.session){msg("Conta criada. Confirme pelo link no seu e-mail e depois entre aqui.",true);$("cjcB").disabled=false;$("cjcS").click();return}}
      else{const{error}=await sb.auth.signInWithPassword({email:em,password:k.auth});if(error)throw error}
      await unlock(k);d.remove()}
    catch(err){msg(/Invalid login/i.test(err.message||"")?"E-mail ou senha incorretos.":/confirm/i.test(err.message||"")?"Confirme seu e-mail pelo link que chegou e tente de novo.":"Não deu: "+(err.message||err));$("cjcB").disabled=false}}}
async function unlock(k){K={aes:k.aes,mac:k.mac};await saveKeys(K);const{data}=await sb.auth.getUser();uid=data.user.id;live();outBtn();readyRes()}
function outBtn(){const b=document.createElement("button");b.id="cjcOut";b.textContent="Sair";b.title="Sair e apagar as chaves deste aparelho";
  b.onclick=async()=>{await clearKeys();try{await sb.auth.signOut()}catch(e){}location.reload()};document.body.appendChild(b)}

async function boot(){
  if(!CFG.url||!CFG.key||!window.supabase){document.body.insertAdjacentHTML("beforeend",'<div style="position:fixed;inset:0;z-index:99999;background:#050505;color:#fff;display:grid;place-items:center;font-family:system-ui;padding:24px;text-align:center">Falta configurar o banco em <b>&nbsp;config.js&nbsp;</b>.</div>');readyFail(new Error("cfg"));return}
  sb=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:true,autoRefreshToken:true}});
  const{data}=await sb.auth.getSession();const keys=await loadKeys();
  if(data.session&&keys&&keys.aes){K=keys;uid=data.session.user.id;live();outBtn();readyRes()}else{if(data.session)try{await sb.auth.signOut()}catch(e){}ui()}}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
