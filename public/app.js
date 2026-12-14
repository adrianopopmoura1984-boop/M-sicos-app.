
const $=id=>document.getElementById(id);
let lib=JSON.parse(JSON.stringify(window.SEED));
let editingId=null, currentListId=null, stageIds=[], stageIdx=0, fontSize=24, transpose=0, saveTimer=null;
const uid=()=> 'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function toast(m){const t=$("toast");t.textContent=m;t.style.display="block";setTimeout(()=>t.style.display="none",2600);}
function esc(s){return String(s||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
// ---- transposição: só linhas predominantemente de acordes ----
const NOTES=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const FLAT={Db:"C#",Eb:"D#",Gb:"F#",Ab:"G#",Bb:"A#"};
const CHORD=/^\(?([A-G](?:#|b)?)(m|maj|min|dim|aug|sus|add)?(\d*)(\([^)]*\))?(\/[A-G](?:#|b)?)?\)?$/;
function shiftNote(n,s){n=FLAT[n]||n;const i=NOTES.indexOf(n);return i<0?n:NOTES[(i+s%12+12)%12];}
function transposeChord(tok,s){
  const m=tok.match(/^([(\[]?)([A-G](?:#|b)?)(.*)$/); if(!m) return tok;
  let rest=m[3].replace(/\/([A-G](?:#|b)?)/,(a,n)=>"/"+shiftNote(n,s));
  return m[1]+shiftNote(m[2],s)+rest;
}
function transposeBody(body,s){
  if(!s) return body;
  return body.split("\n").map(line=>{
    const toks=line.trim().split(/\s+/).filter(Boolean);
    if(!toks.length) return line;
    const chords=toks.filter(t=>CHORD.test(t.replace(/[.,:]$/,""))).length;
    if(chords/toks.length<0.6) return line;
    return line.replace(/\S+/g,t=>CHORD.test(t.replace(/[.,:]$/,""))?transposeChord(t,s):t);
  }).join("\n");
}
// ---- persistência ----
async function loadLib(){
  if(window.APP_MODE==="offline"){
    try{const raw=localStorage.getItem("musicos_offline_v1"); if(raw) lib=JSON.parse(raw); else saveLib(true);}catch(e){}
    $("modeLabel").textContent="Versão offline neste aparelho • salva no navegador";
    render();
  }else{
    $("modeLabel").textContent="Versão com login • sincroniza celular e computador";
    const r=await fetch("/api/me"); if(r.ok){const d=await r.json(); lib=d.library; $("btnLogout").classList.remove("hidden"); render();}
    else $("login").classList.remove("hidden");
  }
}
function saveLib(silent){
  if(window.APP_MODE==="offline"){
    try{localStorage.setItem("musicos_offline_v1",JSON.stringify(lib)); if(!silent)toast("Música salva neste aparelho");}catch(e){toast("Não foi possível salvar neste navegador");}
    return;
  }
  clearTimeout(saveTimer);
  saveTimer=setTimeout(async()=>{
    const r=await fetch("/api/library",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(lib)});
    toast(r.ok?"Música salva no servidor":"Erro ao salvar no servidor");
  },300);
}
// ---- render ----
function songById(id){return lib.songs.find(s=>s.id===id);}
function render(){
  const q=($("search").value||"").toLowerCase();
  $("songList").innerHTML=lib.songs.filter(s=>(s.title+" "+s.artist).toLowerCase().includes(q))
    .map(s=>`<div class="card"><div><b>${esc(s.title)}</b><div class="muted">${esc(s.artist)}${s.musicalKey?" • Tom "+esc(s.musicalKey):""}${s.notes?" • "+esc(s.notes):""}</div></div>
    <div class="row"><button class="sec" onclick="openStage(['${s.id}'],0)">Palco</button><button onclick="editSong('${s.id}')">Editar</button></div></div>`).join("")
    ||'<p class="muted">Nenhuma música ainda. Toque em + Nova.</p>';
  $("listList").innerHTML=lib.setlists.map(l=>`<div class="card"><div><b>${esc(l.name)}</b><div class="muted">${l.songIds.length} música(s)</div></div>
    <div class="row"><button onclick="openStageList('${l.id}')">▶ Modo Palco</button><button class="sec" onclick="selectList('${l.id}')">Montar</button></div></div>`).join("");
  renderListDetail();
  $("status").textContent=lib.songs.length+" música(s) no repertório • "+lib.setlists.length+" lista(s)";
}
function renderListDetail(){
  const l=lib.setlists.find(x=>x.id===currentListId); const el=$("listDetail");
  if(!l){el.innerHTML="";return;}
  el.innerHTML=`<h3>${esc(l.name)}</h3>`+l.songIds.map((id,i)=>{const s=songById(id);if(!s)return"";
    return `<div class="card"><div><b>${i+1}. ${esc(s.title)}</b><div class="muted">${esc(s.artist)}</div></div>
    <div class="row"><button class="sec" onclick="moveInList(${i},-1)">↑</button><button class="sec" onclick="moveInList(${i},1)">↓</button>
    <button class="danger" onclick="removeFromList(${i})">Remover</button></div></div>`;}).join("")
   +`<div class="row"><select id="addSongSel" style="flex:1">${lib.songs.map(s=>`<option value="${s.id}">${esc(s.title)} — ${esc(s.artist)}</option>`).join("")}</select>
     <button onclick="addToList()">Adicionar</button><button class="danger" onclick="deleteList()">Apagar lista</button></div>`;
}
window.selectList=id=>{currentListId=id;renderListDetail();};
window.moveInList=(i,d)=>{const l=lib.setlists.find(x=>x.id===currentListId);const j=i+d;if(j<0||j>=l.songIds.length)return;
  [l.songIds[i],l.songIds[j]]=[l.songIds[j],l.songIds[i]];saveLib();render();};
window.removeFromList=i=>{lib.setlists.find(x=>x.id===currentListId).songIds.splice(i,1);saveLib();render();};
window.addToList=()=>{const v=$("addSongSel").value;if(v){lib.setlists.find(x=>x.id===currentListId).songIds.push(v);saveLib();render();}};
window.deleteList=()=>{if(confirm("Apagar esta lista? As músicas continuam no repertório.")){
  lib.setlists=lib.setlists.filter(x=>x.id!==currentListId);currentListId=null;saveLib();render();}};
// ---- editor ----
window.editSong=id=>{editingId=id;const s=id?songById(id):{title:"",artist:"",musicalKey:"",notes:"",body:""};
  $("edTitle").textContent=id?"Editar música":"Nova música";$("fTitle").value=s.title;$("fArtist").value=s.artist;
  $("fKey").value=s.musicalKey||"";$("fNotes").value=s.notes||"";$("fBody").value=s.body||"";
  $("btnDelete").classList.toggle("hidden",!id);$("editor").classList.remove("hidden");};
$("btnNew").onclick=()=>editSong(null);
$("btnCancel").onclick=()=>$("editor").classList.add("hidden");
$("btnSave").onclick=()=>{const data={title:$("fTitle").value.trim()||"Sem título",artist:$("fArtist").value.trim(),
  musicalKey:$("fKey").value.trim(),notes:$("fNotes").value.trim(),body:$("fBody").value};
  if(editingId)Object.assign(songById(editingId),data);else lib.songs.push({id:uid(),...data});
  $("editor").classList.add("hidden");saveLib();render();};
$("btnDelete").onclick=()=>{if(confirm("Apagar esta música do repertório?")){
  lib.songs=lib.songs.filter(s=>s.id!==editingId);lib.setlists.forEach(l=>l.songIds=l.songIds.filter(i=>i!==editingId));
  $("editor").classList.add("hidden");saveLib();render();}};
$("search").oninput=render;
$("tabSongs").onclick=()=>{$("viewSongs").classList.remove("hidden");$("viewLists").classList.add("hidden");};
$("tabLists").onclick=()=>{$("viewLists").classList.remove("hidden");$("viewSongs").classList.add("hidden");};
$("btnNewList").onclick=()=>{const n=$("newListName").value.trim();if(!n)return toast("Dê um nome à lista");
  const l={id:uid(),name:n,songIds:[]};lib.setlists.push(l);currentListId=l.id;$("newListName").value="";saveLib();render();};
// ---- export/import ----
$("btnExport").onclick=()=>{const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(lib,null,2)],{type:"application/json"}));
  a.download="repertorio-musicos.json";a.click();};
$("fileImport").onchange=e=>{const f=e.target.files[0];if(!f)return;f.text().then(t=>{try{const d=JSON.parse(t);
  if(!Array.isArray(d.songs))throw 0;lib=d;saveLib();render();toast("Repertório importado");}catch(_){toast("Arquivo inválido");}});};
// ---- palco ----
window.openStageList=id=>{const l=lib.setlists.find(x=>x.id===id);
  if(!l||!l.songIds.length)return toast("Esta lista está vazia — adicione músicas em Montar");
  openStage(l.songIds.slice(),0);};
window.openStage=(ids,idx)=>{stageIds=ids.filter(id=>songById(id));stageIdx=idx;transpose=0;
  $("stage").classList.add("open");showStage();};
function showStage(){const s=songById(stageIds[stageIdx]);if(!s)return;
  $("stPos").textContent=(stageIdx+1)+"/"+stageIds.length+" • "+s.title;
  $("stTitle").textContent=s.title;
  $("stArtist").textContent=s.artist+(s.musicalKey?" • Tom "+s.musicalKey:"")+(s.notes?" • "+s.notes:"");
  $("stBody").textContent=transposeBody(s.body||"",transpose);
  $("stBody").style.fontSize=fontSize+"px";$("trLabel").textContent="Tom "+(transpose>0?"+"+transpose:transpose);
  const nx=songById(stageIds[stageIdx+1]);$("stNext").textContent=nx?"A seguir: "+nx.title:"Última música";
  $("stageBody").scrollTop=0;}
function stageGo(d){const n=stageIdx+d;if(n<0||n>=stageIds.length)return;stageIdx=n;transpose=0;showStage();}
$("stNextBtn").onclick=()=>stageGo(1);$("stPrev").onclick=()=>stageGo(-1);
$("edgeR").onclick=()=>stageGo(1);$("edgeL").onclick=()=>stageGo(-1);
$("fontPlus").onclick=()=>{fontSize=Math.min(44,fontSize+2);showStage();};
$("fontMinus").onclick=()=>{fontSize=Math.max(13,fontSize-2);showStage();};
$("trPlus").onclick=()=>{transpose++;showStage();};$("trMinus").onclick=()=>{transpose--;showStage();};
function exitFs(){$("stage").classList.remove("pseudo");if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});}
$("btnFs").onclick=async()=>{$("stage").classList.add("pseudo");
  try{await document.documentElement.requestFullscreen();}catch(e){/* pseudo tela cheia já aplicada */}};
$("exitFs").onclick=exitFs;
$("stClose").onclick=()=>{exitFs();$("stage").classList.remove("open");};
document.addEventListener("keydown",e=>{
  if(!$("stage").classList.contains("open"))return;
  $("pedalInfo").textContent="Pedal/tecla: "+e.key;
  if(["PageDown","ArrowRight","ArrowDown"," "].includes(e.key)){e.preventDefault();stageGo(1);}
  else if(["PageUp","ArrowLeft","ArrowUp"].includes(e.key)){e.preventDefault();stageGo(-1);}
  else if(e.key==="Escape"){if($("stage").classList.contains("pseudo"))exitFs();else $("stClose").click();}
});
// ---- login (servidor) ----
async function auth(path){const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify({email:$("email").value.trim(),password:$("pass").value})});
  const d=await r.json().catch(()=>({}));
  if(!r.ok){$("loginErr").textContent=d.error||"Não foi possível entrar.";return;}
  lib=d.library;$("login").classList.add("hidden");$("btnLogout").classList.remove("hidden");render();toast("Login feito");}
if(window.APP_MODE==="server"){
  $("btnLogin").onclick=()=>auth("/api/login");
  $("btnRegister").onclick=()=>auth("/api/register");
  $("btnLogout").onclick=async()=>{await fetch("/api/logout",{method:"POST"});location.reload();};
  setInterval(async()=>{ // sincroniza com o outro aparelho
    if(!$("editor").classList.contains("hidden")||$("stage").classList.contains("open"))return;
    const r=await fetch("/api/me");if(r.ok){const d=await r.json();
      if(JSON.stringify(d.library)!==JSON.stringify(lib)){lib=d.library;render();}}
  },15000);
}
if(window.APP_MODE==="offline"&&"serviceWorker" in navigator&&location.protocol.startsWith("http")){
  navigator.serviceWorker.register("sw.js").catch(()=>{});
}
loadLib();
