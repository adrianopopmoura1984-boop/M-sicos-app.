
const $=id=>document.getElementById(id);
let lib=JSON.parse(JSON.stringify(window.SEED));
let editingId=null, currentListId=null, stageIds=[], stageIdx=0, fontSize=24, transpose=0, capo=0, saveTimer=null;
let songTranspose=0, songCapo=0;
let currentView='home', stageOrigin='home', navStack=[], viewSongId=null;
let accountEmail='', accountState=null;
const uid=()=> 'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
let toastTimer=null;
function toast(m,ms){const t=$("toast");t.textContent=m;t.style.display="block";clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.style.display="none",ms||2600);}
function esc(s){return String(s||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}

// ---- armazenamento no aparelho (cores / modo do pedal), tolerante a bloqueio ----
function storeGet(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function storeSet(k,v){try{localStorage.setItem(k,v);}catch(e){}}
// ---- cores (padrão combinando com a logo: preto, branco, dourado) ----
const THEME_KEY="palco_livre_cores_v1", PEDAL_KEY="palco_livre_pedal_modo";
let theme={bg:"#050505",lyric:"#ffffff",chord:"#ffb020"};
try{const saved=JSON.parse(storeGet(THEME_KEY)||"null");if(saved&&saved.bg&&saved.lyric&&saved.chord)theme=saved;}catch(e){}
const COLOR_PRESETS={
  bg:[["Preto","#050505"],["Marrom escuro","#1c1005"],["Azul escuro","#071528"],["Verde escuro","#06231a"],["Branco","#ffffff"]],
  lyric:[["Branco","#ffffff"],["Amarelo","#ffe45e"],["Laranja claro","#ffd9a0"],["Preto","#111111"]],
  chord:[["Laranja","#ffb020"],["Amarelo","#ffe45e"],["Verde","#4ade80"],["Vermelho","#ff6b5e"],["Azul claro","#6ecbff"],["Branco","#ffffff"]]
};
function buildSwatches(){
  const boxes={bg:"swBg",lyric:"swLyric",chord:"swChord"};
  for(const key of Object.keys(COLOR_PRESETS)){
    const box=$(boxes[key]);if(!box)continue;
    box.innerHTML=COLOR_PRESETS[key].map(([name,color])=>
      `<button type="button" class="swatch" data-key="${key}" data-color="${color}" onclick="setThemeColor('${key}','${color}')"><span class="dot" style="background:${color}"></span>${name}</button>`).join("");
  }
}
window.setThemeColor=(key,color)=>{theme[key]=color;storeSet(THEME_KEY,JSON.stringify(theme));applyTheme();};
function applyTheme(){
  const r=document.documentElement.style;
  r.setProperty("--stage-bg",theme.bg);r.setProperty("--lyric",theme.lyric);r.setProperty("--chord",theme.chord);
  const inputs={bg:"customBg",lyric:"customLyric",chord:"customChord"};
  for(const k of Object.keys(inputs)){const el=$(inputs[k]);if(el)el.value=theme[k];}
  document.querySelectorAll(".swatch").forEach(b=>{
    b.classList.toggle("sel",theme[b.dataset.key]===b.dataset.color);});
  paintSong($("colorsPreview"),"A        A7M(9) D\nHOJE,É O DIA,EU QUASE POSSO TOCAR O SILÊNCIO",16);
}
function openColors(){$("colors").classList.remove("hidden");applyTheme();}

// ---- limitador de tela: largura útil da letra no palco (50% a 100%) ----
const LIMIT_KEY="palco_livre_limite_v1", FORMAT_KEY="palco_livre_formato_previa";
let screenLimit=100;
try{const v=parseInt(storeGet(LIMIT_KEY),10);if(v>=50&&v<=100)screenLimit=v;}catch(e){}
function applyScreenLimit(updateInput){
  const inner=$("stageInner");if(inner)inner.style.width=screenLimit+"%";
  const btn=$("stLimit");if(btn)btn.textContent="Limite de tela: "+screenLimit+"%";
  if(updateInput!==false){const inp=$("limitInput");if(inp)inp.value=screenLimit;}
  const info=$("limitInfo");
  if(info)info.textContent=screenLimit>=100
    ?"Agora a letra usa a tela toda (100%)."
    :"Agora a letra usa "+screenLimit+"% da largura da tela, no meio da tela.";
  document.querySelectorAll(".limitPreset").forEach(b=>
    b.classList.toggle("sel",parseInt(b.dataset.limit,10)===screenLimit));
}
function setScreenLimit(v,updateInput){
  v=Math.round(Number(v));if(!isFinite(v))return;
  screenLimit=Math.max(50,Math.min(100,v));
  storeSet(LIMIT_KEY,String(screenLimit));
  applyScreenLimit(updateInput);
  if($("stage").classList.contains("open"))showStage(true);
  if(!$("editor").classList.contains("hidden"))paintPreview();
}
function openLimit(){applyScreenLimit(true);$("limit").classList.remove("hidden");}

// ---- prévia do editor por formato de aparelho ----
const PREVIEW_FORMATS={
  celular:{label:"Celular",width:390},
  tablet:{label:"Tablet",width:820},
  notebook:{label:"Notebook",width:1280},
  computador:{label:"Computador",width:1600}
};
let previewFormat=storeGet(FORMAT_KEY);
if(!PREVIEW_FORMATS[previewFormat])previewFormat="celular";
function syncFormatButtons(){
  document.querySelectorAll(".formatBtn").forEach(b=>{
    const sel=b.dataset.format===previewFormat;
    b.classList.toggle("sel",sel);b.setAttribute("aria-pressed",sel?"true":"false");});
}
function paintPreview(){
  const wrap=$("edPreviewWrap"),frame=$("edPreviewFrame"),el=$("edPreview");
  if(!wrap||!frame||!el)return;
  const fmt=PREVIEW_FORMATS[previewFormat];
  const effW=Math.max(160,Math.round(fmt.width*screenLimit/100));
  frame.style.width=effW+"px";
  paintSong(el,$("fBody").value,fontSize);
  const avail=Math.max(160,(wrap.clientWidth||360)-24);
  const scale=Math.min(1,avail/effW);
  frame.style.transform=scale<1?"scale("+scale+")":"";
  wrap.style.height=scale<1?Math.ceil((frame.offsetHeight||0)*scale+24)+"px":"";
  const info=$("formatInfo");
  if(info)info.textContent="Prévia no formato "+fmt.label+" (tela de ±"+fmt.width+" px"+
    (screenLimit<100?", com o limite de tela de "+screenLimit+"%":"")+")"+
    (scale<1?" — reduzida aqui só para caber na tela, a quebra da letra é a mesma.":".");
  syncFormatButtons();
}

// ---- transposição: só linhas predominantemente de acordes ----
const NOTES=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const FLAT={Db:"C#",Eb:"D#",Gb:"F#",Ab:"G#",Bb:"A#"};
const CHORD=/^\(?([A-G](?:#|b)?)(?:maj|min|dim|aug|sus|add|m|M)?\d*(?:M|maj)?(?:\([^)]*\))?(?:\/[A-G](?:#|b)?)?\)?[.,:]?$/;
function isChordTok(tok){return CHORD.test(tok);}
function isChordLine(line){const toks=line.trim().split(/\s+/).filter(Boolean);if(!toks.length)return false;return toks.filter(x=>isChordTok(x)).length/toks.length>=0.6;}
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
    const chords=toks.filter(t=>isChordTok(t)).length;
    if(chords/toks.length<0.6) return line;
    // mantém cada acorde na mesma coluna (sobre a mesma sílaba):
    // se o acorde novo é mais curto, completa com espaços; se é mais
    // longo, só empurra o seguinte quando não cabe no espaço que havia.
    let out="";
    for(const m of line.matchAll(/\S+/g)){
      const tok=isChordTok(m[0])?transposeChord(m[0],s):m[0];
      if(out.length<m.index)out+=" ".repeat(m.index-out.length);
      else if(out.length&&!out.endsWith(" "))out+=" ";
      out+=tok;
    }
    return out;
  }).join("\n");
}
function capoLabel(c){return c===0?"Capo: sem":("Capo: "+c+"ª casa");}
function tomLabel(t){return "Tom "+(t>0?"+"+t:t);}

// ---- letra/cifras sem passar da tela: quebra pareada cifra+letra ----
let measureCtx=null;
function charWidth(fontSize){
  try{
    if(!measureCtx)measureCtx=document.createElement("canvas").getContext("2d");
    measureCtx.font=fontSize+"px ui-monospace,Menlo,Consolas,'DejaVu Sans Mono',monospace";
    const w=measureCtx.measureText("MMMMMMMMMM").width/10;
    if(w>0)return w;
  }catch(e){}
  return fontSize*0.6;
}
function maxCols(width,fontSize){
  // margem de 4% para fontes mono um pouco mais largas que a medida
  return Math.max(8,Math.floor(((width||360)-4)/(charWidth(fontSize)*1.04)));
}
function splitPair(chord,lyric,cols){
  const len=Math.max(chord.length,lyric.length);
  if(len<=cols)return[{c:chord,l:lyric}];
  const out=[];let start=0;
  while(start<len){
    let end=Math.min(start+cols,len);
    if(end<len){
      let br=-1;
      for(let i=end;i>start+Math.floor(cols*0.55);i--){
        if(lyric[i]===" "||lyric[i-1]===" "){br=i;break;}
      }
      if(br>start)end=br;
    }
    out.push({c:chord.slice(start,end),l:lyric.slice(start,end)});
    start=end;
    while(start<len&&lyric[start]===" "&&(chord[start]===" "||chord[start]===undefined))start++;
  }
  return out;
}
function chordLineHTML(line){
  return line.split(/(\s+)/).map(part=>{
    if(!part||/^\s+$/.test(part))return part;
    return isChordTok(part)?'<span class="chord">'+esc(part)+"</span>":esc(part);
  }).join("");
}
function renderSongHTML(body,width,fontSize){
  const cols=maxCols(width,fontSize||16);
  const lines=String(body||"").replace(/\t/g,"    ").split("\n");
  let html="";
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(!line.trim()){html+='<div class="blank"></div>';continue;}
    if(isChordLine(line)){
      const next=lines[i+1];
      if(next!==undefined&&next.trim()&&!isChordLine(next)){
        for(const seg of splitPair(line,next,cols)){
          html+='<div class="sline">'+chordLineHTML(seg.c)+"</div>";
          html+='<div class="sline">'+esc(seg.l)+"</div>";
        }
        i++;continue;
      }
      for(const seg of splitPair(line,"",cols))
        html+='<div class="sline">'+chordLineHTML(seg.c)+"</div>";
    }else{
      for(const seg of splitPair("",line,cols))
        html+='<div class="sline">'+esc(seg.l)+"</div>";
    }
  }
  return html;
}
function paintSong(el,body,fontSize){
  if(!el)return;
  const w=el.clientWidth||window.innerWidth||360;
  el.style.fontSize=fontSize+"px";
  el.innerHTML=renderSongHTML(body,w,fontSize);
}
// ---- persistência + backup local neste aparelho (v7) ----
// O disco do servidor gratuito é temporário e o repertório já voltou de 7
// para 4 músicas mais de uma vez. Por isso este aparelho guarda uma cópia
// completa do repertório (por conta) e, se o servidor devolver menos
// músicas/versão mais antiga, restaura a cópia e envia de volta sozinho.
let libVersion=0, libDirty=false;
const BACKUP_PREFIX="palco_livre_backup_v1:";
function backupKey(){return BACKUP_PREFIX+(accountEmail||"sem-conta");}
function readBackup(){
  try{const b=JSON.parse(storeGet(backupKey())||"null");
    return window.PalcoBackup.validBackup(b)?b:null;}catch(e){return null;}
}
function writeBackup(){
  if(window.APP_MODE!=="server"||!accountEmail)return;
  const b=window.PalcoBackup.makeBackup(lib,libVersion);
  storeSet(backupKey(),JSON.stringify(b));
}
async function pushLib(keepalive){
  const r=await fetch("/api/library",{method:"PUT",keepalive:!!keepalive,
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({songs:lib.songs,setlists:lib.setlists,
      meta:{version:libVersion,updatedAt:new Date().toISOString()}})});
  if(r.ok){libDirty=false;return true;}
  if(r.status===409){ // outro aparelho salvou versão mais nova: adota a dele
    const d=await r.json().catch(()=>null);
    if(d&&d.library)adoptLibrary(d.library,d.meta,"conflito");
  }
  return false;
}
// Recebe a biblioteca do servidor sem nunca perder músicas para um
// servidor que voltou no tempo. Retorna true se restaurou do backup.
function adoptLibrary(serverLib,serverMeta,source){
  if(!window.PalcoBackup.validLib(serverLib))return false;
  const backup=readBackup();
  const decision=window.PalcoBackup.decide(serverLib,serverMeta,backup);
  lib=decision.library;libVersion=decision.version;
  if(decision.writeBackup)writeBackup();
  if(decision.action==="restore"){
    libDirty=true;
    pushLib().then(ok=>{
      if(ok)toast("Repertório restaurado da cópia deste aparelho ("+lib.songs.length+" músicas)",6000);
    }).catch(()=>{});
    render();
    return true;
  }
  return false;
}
async function loadLib(){
  if(window.APP_MODE==="offline"){
    try{const raw=localStorage.getItem("musicos_offline_v1"); if(raw) lib=JSON.parse(raw); else saveLib(true);}catch(e){}
    $("modeLabel").textContent="Repertório e pedal • versão offline neste aparelho";
    render();showView("home");
  }else{
    $("modeLabel").textContent="Repertório e pedal";
    const r=await fetch("/api/me");
    if(r.ok){const d=await r.json();updateAccount(d);
      adoptLibrary(d.library,d.meta,"abrir");
      $("btnLogout").classList.remove("hidden");$("btnAccount").classList.remove("hidden");
      render();showView("home");}
    else $("login").classList.remove("hidden");
  }
}
function saveLib(silent){
  if(window.APP_MODE==="offline"){
    try{localStorage.setItem("musicos_offline_v1",JSON.stringify(lib)); if(!silent)toast("Música salva neste aparelho");}catch(e){toast("Não foi possível salvar neste navegador");}
    return;
  }
  // alteração do usuário (inclui excluir de propósito e importar JSON):
  // sobe a versão e grava o backup local na hora, antes de falar com o servidor.
  const backup=readBackup();
  libVersion=Math.max(libVersion,backup?backup.version:0)+1;
  libDirty=true;writeBackup();
  clearTimeout(saveTimer);
  saveTimer=setTimeout(async()=>{
    try{const ok=await pushLib();
      toast(ok?"Música salva no servidor":"Guardado neste aparelho; o servidor não respondeu agora",ok?2600:5000);
    }catch(e){toast("Guardado neste aparelho; sem internet para salvar no servidor agora",5000);}
  },300);
}
// sair do aplicativo (ou fechar a aba) no meio do show não perde nada:
// o backup local já está gravado e tentamos enviar o que faltar.
function flushLib(){
  if(window.APP_MODE!=="server"||!libDirty||!accountEmail)return;
  clearTimeout(saveTimer);
  pushLib(true).catch(()=>{});
}
window.addEventListener("pagehide",flushLib);
document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="hidden")flushLib();
});
// ---- render ----
function songById(id){return lib.songs.find(s=>s.id===id);}
function render(){
  const q=($("search").value||"").toLowerCase();
  $("songList").innerHTML=lib.songs.filter(s=>(s.title+" "+s.artist).toLowerCase().includes(q))
    .map(s=>`<div class="card"><div><b>${esc(s.title)}</b><div class="muted">${esc(s.artist)}${s.musicalKey?" • Tom "+esc(s.musicalKey):""}${s.notes?" • "+esc(s.notes):""}</div></div>
    <div class="row"><button class="sec" onclick="openSong('${s.id}')">Ver</button><button class="sec" onclick="openStage(['${s.id}'],0,'songs')">Palco</button><button onclick="editSong('${s.id}')">Editar</button></div></div>`).join("")
    ||'<p class="muted">Nenhuma música ainda. Toque em + Nova.</p>';
  $("listList").innerHTML=lib.setlists.map(l=>`<div class="card"><div><b>${esc(l.name)}</b><div class="muted">${l.songIds.length} música(s)</div></div>
    <div class="row"><button onclick="openStageList('${l.id}')">▶ Modo Palco</button><button class="sec" onclick="selectList('${l.id}')">Montar</button></div></div>`).join("");
  renderListDetail();
  $("status").textContent=lib.songs.length+" música(s) no repertório • "+lib.setlists.length+" lista(s)";
  const ns=lib.songs.length, nl=lib.setlists.length;
  $("homeCounts").textContent=ns+(ns===1?" música":" músicas")+" • "+nl+(nl===1?" lista de show":" listas de show");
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
// ---- navegação / tela inicial ----
function showView(v){
  currentView=v;
  $("viewHome").classList.toggle("hidden",v!=="home");
  $("viewSongs").classList.toggle("hidden",v!=="songs");
  $("viewLists").classList.toggle("hidden",v!=="lists");
  $("viewPedal").classList.toggle("hidden",v!=="pedal");
  $("viewSong").classList.toggle("hidden",v!=="song");
  $("viewAccount").classList.toggle("hidden",v!=="account");
  $("btnBack").classList.toggle("hidden",v==="home"||!navStack.length);
  $("mainTabs").classList.toggle("hidden",!(v==="songs"||v==="lists"));
  $("btnHome").classList.toggle("hidden",v==="home");
  $("tabSongs").className=v==="songs"?"":"sec";
  $("tabLists").className=v==="lists"?"":"sec";
  $("status").classList.toggle("hidden",v==="home"||v==="pedal"||v==="song"||v==="account");
  window.scrollTo(0,0);
  if(v==="pedal")setTimeout(()=>$("pedalTest").focus(),50);
}
window.showView=showView;

function goView(v){if(v!==currentView)navStack.push(currentView);showView(v);}
function goBack(){showView(navStack.pop()||"home");}
window.goBack=goBack;window.goView=goView;
function fillSongView(){
  const s=songById(viewSongId);if(!s)return;
  $("songTitle").textContent=s.title;
  $("songArtist").textContent=s.artist+(s.musicalKey?" • Tom "+s.musicalKey:"")+(s.notes?" • "+s.notes:"");
  // tom/capotraste só mudam a exibição: o texto salvo não é alterado.
  // Capo na casa N baixa as formas em N semitons, pra soar no mesmo tom.
  paintSong($("songBody"),transposeBody(s.body||"",songTranspose-songCapo),17);
  $("songTrLabel").textContent=tomLabel(songTranspose);
  $("songCapoLabel").textContent=capoLabel(songCapo);
}
window.openSong=id=>{viewSongId=id;songTranspose=0;songCapo=0;goView("song");fillSongView();};
$("songTrPlus").onclick=()=>{songTranspose=Math.min(11,songTranspose+1);fillSongView();};
$("songTrMinus").onclick=()=>{songTranspose=Math.max(-11,songTranspose-1);fillSongView();};
$("songCapoPlus").onclick=()=>{songCapo=Math.min(7,songCapo+1);fillSongView();};
$("songCapoMinus").onclick=()=>{songCapo=Math.max(0,songCapo-1);fillSongView();};

$("btnHome").onclick=()=>{navStack=[];showView("home");};
$("btnBack").onclick=goBack;
document.querySelectorAll(".btnBackView").forEach(b=>b.onclick=goBack);
$("brand").onclick=()=>{if($("login").classList.contains("hidden")){navStack=[];showView("home");}};
$("btnAccount").onclick=()=>goView("account");
$("homeSongs").onclick=()=>goView("songs");
$("homeLists").onclick=()=>goView("lists");
$("homePedal").onclick=()=>goView("pedal");
$("homeColors").onclick=openColors;
$("songStageBtn").onclick=()=>{if(viewSongId)window.openStage([viewSongId],0,"song");};
$("songEditBtn").onclick=()=>{if(viewSongId)window.editSong(viewSongId);};
$("homeNew").onclick=()=>window.editSong(null);
$("homeStageFree").onclick=()=>{
  if(!lib.songs.length){
    const m=$("homeMsg");
    m.textContent="Seu repertório ainda está vazio. Toque em + Nova música para adicionar a primeira, ou em Repertório para ver suas músicas.";
    m.classList.remove("hidden");window.scrollTo(0,0);return;
  }
  $("homeMsg").classList.add("hidden");
  window.openStage(lib.songs.map(x=>x.id),0,"home");
};
// ---- editor ----
window.editSong=id=>{editingId=id;const s=id?songById(id):{title:"",artist:"",musicalKey:"",notes:"",body:""};
  $("edTitle").textContent=id?"Editar música":"Nova música";$("fTitle").value=s.title;$("fArtist").value=s.artist;
  $("fKey").value=s.musicalKey||"";$("fNotes").value=s.notes||"";$("fBody").value=s.body||"";
  $("btnDelete").classList.toggle("hidden",!id);$("editor").classList.remove("hidden");
  paintPreview();};
$("btnNew").onclick=()=>window.editSong(null);
$("btnCancel").onclick=()=>$("editor").classList.add("hidden");
$("edBack").onclick=()=>$("editor").classList.add("hidden");
$("fBody").oninput=()=>paintPreview();
$("btnSave").onclick=()=>{const data={title:$("fTitle").value.trim()||"Sem título",artist:$("fArtist").value.trim(),
  musicalKey:$("fKey").value.trim(),notes:$("fNotes").value.trim(),body:$("fBody").value};
  if(editingId)Object.assign(songById(editingId),data);else lib.songs.push({id:uid(),...data});
  $("editor").classList.add("hidden");saveLib();render();
  if(currentView==="song")fillSongView();};
$("btnDelete").onclick=()=>{if(confirm("Apagar esta música do repertório?")){
  lib.songs=lib.songs.filter(s=>s.id!==editingId);lib.setlists.forEach(l=>l.songIds=l.songIds.filter(i=>i!==editingId));
  $("editor").classList.add("hidden");saveLib();render();}};
$("search").oninput=render;
$("tabSongs").onclick=()=>goView("songs");
$("tabLists").onclick=()=>goView("lists");
$("btnNewList").onclick=()=>{const n=$("newListName").value.trim();if(!n)return toast("Dê um nome à lista");
  const l={id:uid(),name:n,songIds:[]};lib.setlists.push(l);currentListId=l.id;$("newListName").value="";saveLib();render();};
// ---- export/import ----
$("btnExport").onclick=()=>{const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(lib,null,2)],{type:"application/json"}));
  a.download="repertorio-musicos.json";a.click();};
$("fileImport").onchange=e=>{const f=e.target.files[0];if(!f)return;f.text().then(t=>{try{const d=JSON.parse(t);
  if(!Array.isArray(d.songs))throw 0;if(!Array.isArray(d.setlists))d.setlists=[];lib={songs:d.songs,setlists:d.setlists};saveLib();render();toast("Repertório importado");}catch(_){toast("Arquivo inválido");}});};
// ---- palco ----
window.openStageList=id=>{const l=lib.setlists.find(x=>x.id===id);
  if(!l||!l.songIds.length)return toast("Esta lista está vazia — adicione músicas em Montar");
  window.openStage(l.songIds.slice(),0,"lists");};
window.openStage=(ids,idx,origin)=>{stageIds=ids.filter(id=>songById(id));stageIdx=idx;transpose=0;capo=0;
  stageOrigin=origin||currentView||"home";
  $("stage").classList.remove("pseudo");hideStageControls();
  $("stage").classList.add("open");applyScreenLimit(true);showStage();};
let scrollGuardUntil=0,scrollTarget=null,scrollDir=0;
function showStage(keepScroll){const s=songById(stageIds[stageIdx]);if(!s)return;
  if(!keepScroll){scrollGuardUntil=0;scrollTarget=null;}
  const prevScroll=$("stageBody").scrollTop||0;
  $("stPos").textContent=(stageIdx+1)+"/"+stageIds.length+" • "+s.title;
  $("stTitle").textContent=s.title;
  $("stArtist").textContent=s.artist+(s.musicalKey?" • Tom "+s.musicalKey:"")+(s.notes?" • "+s.notes:"");
  paintSong($("stBody"),transposeBody(s.body||"",transpose-capo),fontSize);$("trLabel").textContent=tomLabel(transpose);$("capoLabel").textContent=capoLabel(capo);
  const nx=songById(stageIds[stageIdx+1]);$("stNext").textContent=nx?"A seguir: "+nx.title:"Última música";
  $("stageBody").scrollTop=keepScroll?prevScroll:0;}
function stageGo(d){const n=stageIdx+d;if(n<0||n>=stageIds.length)return;stageIdx=n;transpose=0;capo=0;showStage();}
$("stNextBtn").onclick=()=>stageGo(1);$("stPrev").onclick=()=>stageGo(-1);
$("edgeR").onclick=()=>stageGo(1);$("edgeL").onclick=()=>stageGo(-1);
$("fontPlus").onclick=()=>{fontSize=Math.min(44,fontSize+2);showStage(true);};
$("fontMinus").onclick=()=>{fontSize=Math.max(13,fontSize-2);showStage(true);};
$("trPlus").onclick=()=>{transpose=Math.min(11,transpose+1);showStage(true);};$("trMinus").onclick=()=>{transpose=Math.max(-11,transpose-1);showStage(true);};
$("capoPlus").onclick=()=>{capo=Math.min(7,capo+1);showStage(true);};$("capoMinus").onclick=()=>{capo=Math.max(0,capo-1);showStage(true);};

// ---- modo do pedal: próxima música ou rolagem da letra ----
let pedalMode=storeGet(PEDAL_KEY)==="scroll"?"scroll":"next";
function pedalModeLabel(){return pedalMode==="scroll"?"Pedal: rolagem":"Pedal: próxima música";}
function syncPedalModeUI(){
  ["pedalModeBtn","pedalModeBtn2"].forEach(id=>{const b=$(id);if(b)b.textContent=pedalModeLabel();});
  $("pedalInfo").textContent=pedalMode==="scroll"
    ?"Pedal: rolagem — no fim da música, mais um toque passa pra próxima":"Pedal: PageDown avança de música";
}
function togglePedalMode(){
  pedalMode=pedalMode==="scroll"?"next":"scroll";
  storeSet(PEDAL_KEY,pedalMode);syncPedalModeUI();
  toast(pedalMode==="scroll"?"Pedal agora rola a letra":"Pedal agora passa de música");
}
function stageScroll(d){
  const el=$("stageBody");
  const max=Math.max(0,(el.scrollHeight||0)-(el.clientHeight||0));
  const top=el.scrollTop||0;
  // toque durante a animação de rolagem: só completa a rolagem, não troca de música
  if(Date.now()<scrollGuardUntil&&d===scrollDir&&scrollTarget!==null&&Math.abs(top-scrollTarget)>8){
    el.scrollTop=scrollTarget;scrollGuardUntil=0;return;
  }
  if(d>0&&(max<=8||top>=max-8)){ // já no fim: mais um toque passa pra próxima
    if(stageIdx>=stageIds.length-1){toast("Última música");return;}
    stageGo(1);return;
  }
  if(d<0&&top<=8){ // já no início: toque pra cima volta pra anterior
    if(stageIdx<=0){toast("Primeira música");return;}
    stageGo(-1);return;
  }
  const amt=Math.round((el.clientHeight||window.innerHeight||600)*0.8)*d;
  scrollTarget=Math.max(0,Math.min(max,top+amt));scrollDir=d;
  scrollGuardUntil=Date.now()+600;
  if(el.scrollBy)el.scrollBy({top:amt,behavior:"smooth"});else el.scrollTop=scrollTarget;
}
$("pedalModeBtn").onclick=togglePedalMode;
$("pedalModeBtn2").onclick=togglePedalMode;
$("stColors").onclick=openColors;
$("colorsBack").onclick=()=>$("colors").classList.add("hidden");
$("colorsReset").onclick=()=>{theme={bg:"#050505",lyric:"#ffffff",chord:"#ffb020"};
  storeSet(THEME_KEY,JSON.stringify(theme));applyTheme();};
[["customBg","bg"],["customLyric","lyric"],["customChord","chord"]].forEach(([id,key])=>{
  const el=$(id);if(el)el.oninput=()=>window.setThemeColor(key,el.value);});
let resizeTimer=null;
window.addEventListener("resize",()=>{
  clearTimeout(resizeTimer);
  resizeTimer=setTimeout(()=>{
    if($("stage").classList.contains("open"))showStage(true);
    if(currentView==="song")fillSongView();
    if(!$("editor").classList.contains("hidden"))paintPreview();
    if(!$("colors").classList.contains("hidden"))applyTheme();
  },150);
});
// ---- tela cheia: botão e controles ocultos; toque no meio mostra por 4s ----
let controlsTimer=null;
function hideStageControls(){
  $("stage").classList.remove("showControls");
  if(controlsTimer){clearTimeout(controlsTimer);controlsTimer=null;}
}
function showStageControls(){
  if(!$("stage").classList.contains("pseudo"))return;
  $("stage").classList.add("showControls");
  if(controlsTimer)clearTimeout(controlsTimer);
  controlsTimer=setTimeout(hideStageControls,4000);
}
$("stageBody").addEventListener("click",()=>{
  if($("stage").classList.contains("pseudo"))showStageControls();
});
["stageBar","stageFoot"].forEach(id=>{
  const el=$(id);if(el)el.addEventListener("click",()=>{
    if($("stage").classList.contains("pseudo"))showStageControls();});
});
function exitFs(){hideStageControls();$("stage").classList.remove("pseudo");
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  if($("stage").classList.contains("open"))showStage(true);}
$("btnFs").onclick=async()=>{$("stage").classList.add("pseudo");hideStageControls();
  toast("Tela cheia: toque no meio da tela para mostrar os botões");
  try{await document.documentElement.requestFullscreen();}catch(e){/* pseudo tela cheia já aplicada */}
  showStage(true);};
$("exitFs").onclick=exitFs;
// ---- limitador de tela e formato da prévia: botões ----
$("stLimit").onclick=openLimit;
$("limitFromColors").onclick=openLimit;
$("limitBack").onclick=()=>$("limit").classList.add("hidden");
$("limitMinus").onclick=()=>setScreenLimit(screenLimit-5,true);
$("limitPlus").onclick=()=>setScreenLimit(screenLimit+5,true);
document.querySelectorAll(".limitPreset").forEach(b=>{
  b.onclick=()=>setScreenLimit(parseInt(b.dataset.limit,10),true);});
$("limitInput").addEventListener("input",e=>{
  const v=parseInt(e.target.value,10);
  if(v>=50&&v<=100)setScreenLimit(v,false);});
$("limitInput").addEventListener("change",e=>setScreenLimit(e.target.value,true));
document.querySelectorAll(".formatBtn").forEach(b=>{
  b.onclick=()=>{previewFormat=b.dataset.format;
    storeSet(FORMAT_KEY,previewFormat);paintPreview();};});
$("stClose").onclick=()=>{exitFs();$("stage").classList.remove("open");showView(stageOrigin||"home");};
document.addEventListener("keydown",e=>{
  // com Cores/Limite de tela abertos, o pedal não mexe na música atrás do painel
  if(!$("limit").classList.contains("hidden")||!$("colors").classList.contains("hidden")){
    if(e.key==="Escape"){$("limit").classList.add("hidden");$("colors").classList.add("hidden");}
    return;
  }
  if(!$("stage").classList.contains("open")){
    // tela Pedal: teste ao vivo do que o pedal envia
    if(currentView==="pedal"&&$("editor").classList.contains("hidden")&&$("login").classList.contains("hidden")){
      const fwd=pedalMode==="scroll"?"rola a letra para baixo (no fim da música, mais um toque passa pra próxima)":"próxima música";
      const back=pedalMode==="scroll"?"rola a letra para cima (no início, volta pra anterior)":"música anterior";
      const map={"PageDown":"Pedal: PageDown — "+fwd,"ArrowRight":"Pedal: seta para a direita — "+fwd,
        "ArrowDown":"Pedal: seta para baixo — "+fwd," ":"Pedal: Espaço — "+fwd,
        "Enter":"Pedal: Enter — "+fwd,"PageUp":"Pedal: PageUp — "+back,
        "ArrowLeft":"Pedal: seta para a esquerda — "+back,"ArrowUp":"Pedal: seta para cima — "+back};
      if(map[e.key]){e.preventDefault();$("pedalTestResult").textContent=map[e.key];}
      else if(e.key.length>1)$("pedalTestResult").textContent="Tecla recebida: "+e.key;
    }
    return;
  }
  $("pedalInfo").textContent="Pedal/tecla: "+e.key;
  if(["PageDown","ArrowRight","ArrowDown"," ","Enter"].includes(e.key)){e.preventDefault();
    if(pedalMode==="scroll")stageScroll(1);else stageGo(1);}
  else if(["PageUp","ArrowLeft","ArrowUp"].includes(e.key)){e.preventDefault();
    if(pedalMode==="scroll")stageScroll(-1);else stageGo(-1);}
  else if(e.key==="Escape"){if($("stage").classList.contains("pseudo"))exitFs();else $("stClose").click();}
});
// ---- login / conta (servidor) ----
// mostrar/ocultar senha (olho) em todos os campos de senha
document.querySelectorAll(".eyeBtn").forEach(b=>{
  b.onclick=()=>{const input=$(b.dataset.target);if(!input)return;
    const show=input.type==="password";
    input.type=show?"text":"password";
    b.textContent=show?"👁 Ocultar":"👁 Mostrar";
    b.setAttribute("aria-label",show?"Ocultar senha":"Mostrar senha");
    b.setAttribute("aria-pressed",show?"true":"false");
    input.focus();};
});
function fmtDate(iso){try{return new Date(iso).toLocaleDateString("pt-BR");}catch(e){return "";}}
function updateAccount(d){
  if(d&&d.email)accountEmail=d.email;
  if(d&&d.account)accountState=d.account;
  $("accountEmail").textContent=accountEmail||"";
  const st=$("accountCodeStatus");
  if(accountState&&accountState.hasRecoveryCode)
    st.textContent="Você tem um código de recuperação ativo"+(accountState.recoveryCodeCreatedAt?" (gerado em "+fmtDate(accountState.recoveryCodeCreatedAt)+")":"")+".";
  else
    st.textContent="Você ainda não tem código de recuperação ativo. Gere um abaixo e guarde bem.";
  // aviso na tela inicial quando não há código ativo
  const m=$("homeMsg");
  if(accountState&&!accountState.hasRecoveryCode){
    m.textContent="Você ainda não tem código de recuperação. Toque em Minha conta (no topo) e gere um código para poder trocar a senha se esquecer.";
    m.classList.remove("hidden");
  }else if(m.textContent.startsWith("Você ainda não tem código")){
    m.classList.add("hidden");m.textContent="";
  }
}
let pendingCode="";
function showRecoveryCode(code){
  pendingCode=code||"";
  $("recoveryCodeText").textContent=pendingCode;
  $("copyMsg").textContent="";
  $("codeModal").classList.remove("hidden");
}
$("btnCodeSaved").onclick=()=>{$("codeModal").classList.add("hidden");pendingCode="";};
$("btnCopyCode").onclick=async()=>{
  try{await navigator.clipboard.writeText(pendingCode);$("copyMsg").textContent="Código copiado. Cole e guarde num lugar seguro.";}
  catch(e){
    const ta=document.createElement("textarea");ta.value=pendingCode;document.body.appendChild(ta);
    ta.select();try{document.execCommand("copy");$("copyMsg").textContent="Código copiado. Cole e guarde num lugar seguro.";}
    catch(_){$("copyMsg").textContent="Não foi possível copiar automaticamente — anote o código da tela.";}
    ta.remove();
  }
};
async function auth(path){const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify({email:$("email").value.trim(),password:$("pass").value,
    remember:$("remember").checked})});
  const d=await r.json().catch(()=>({}));
  if(!r.ok){$("loginErr").textContent=d.error||"Não foi possível entrar.";return;}
  updateAccount(d);adoptLibrary(d.library,d.meta,"login");
  $("login").classList.add("hidden");$("btnLogout").classList.remove("hidden");
  $("btnAccount").classList.remove("hidden");render();showView("home");toast("Login feito");
  if(d.recoveryCode)showRecoveryCode(d.recoveryCode);}
if(window.APP_MODE==="server"){
  $("loginForm").onsubmit=e=>{e.preventDefault();auth("/api/login");};
  $("btnRegister").onclick=()=>{$("pass").autocomplete="new-password";auth("/api/register");};
  $("btnLogout").onclick=async()=>{await fetch("/api/logout",{method:"POST"});location.reload();};
  // esqueci minha senha: e-mail + código de recuperação + nova senha
  $("btnForgot").onclick=()=>{
    $("loginForm").classList.add("hidden");$("recoveryForm").classList.remove("hidden");
    $("recEmail").value=$("email").value.trim();$("recErr").textContent="";$("recOk").textContent="";};
  $("btnRecBack").onclick=()=>{
    $("recoveryForm").classList.add("hidden");$("loginForm").classList.remove("hidden");};
  $("recoveryForm").onsubmit=async e=>{e.preventDefault();
    $("recErr").textContent="";$("recOk").textContent="";
    const r=await fetch("/api/recovery/reset",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({email:$("recEmail").value.trim(),code:$("recCode").value,
        newPassword:$("recPass").value})});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){$("recErr").textContent=d.error||"Não foi possível trocar a senha.";return;}
    $("email").value=$("recEmail").value.trim();$("pass").value="";
    $("recCode").value="";$("recPass").value="";
    $("recoveryForm").classList.add("hidden");$("loginForm").classList.remove("hidden");
    $("loginErr").textContent="";
    toast(d.message||"Senha trocada. Entre com a nova senha.");};
  // gerar novo código em Minha conta (pede a senha atual; apaga o código antigo)
  $("btnNewCode").onclick=async()=>{
    $("accountErr").textContent="";
    const r=await fetch("/api/account/recovery-code",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({password:$("accountPass").value})});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){$("accountErr").textContent=d.error||"Não foi possível gerar o código.";return;}
    $("accountPass").value="";updateAccount(d);showRecoveryCode(d.recoveryCode);};
  setInterval(async()=>{ // sincroniza com o outro aparelho
    if(!$("editor").classList.contains("hidden")||$("stage").classList.contains("open"))return;
    const r=await fetch("/api/me");if(r.ok){const d=await r.json();updateAccount(d);
      if(JSON.stringify(d.library)!==JSON.stringify(lib)){adoptLibrary(d.library,d.meta,"sync");render();}}
  },15000);
}
if(window.APP_MODE==="offline"&&"serviceWorker" in navigator&&location.protocol.startsWith("http")){
  navigator.serviceWorker.register("sw.js").catch(()=>{});
}
buildSwatches();applyTheme();syncPedalModeUI();applyScreenLimit(true);syncFormatButtons();
loadLib();
