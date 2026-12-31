// Palco Livre v7 — servidor com login, sincronização e marcador de versão
// do repertório (o backup que protege contra o disco temporário fica no
// aparelho, em public/backup.js; aqui a versão evita sobrescrita antiga).
// Sem dependências externas: só Node.js (>=18).
const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const PORT=process.env.PORT||3000;
const DATA_DIR=process.env.DATA_DIR||path.join(__dirname,"data");
const DB_FILE=path.join(DATA_DIR,"db.json");
const PUB=path.join(__dirname,"public");
fs.mkdirSync(DATA_DIR,{recursive:true});
let db={users:{},sessions:{}};
try{db=JSON.parse(fs.readFileSync(DB_FILE,"utf8"));}catch(e){}
if(!db.users)db.users={}; if(!db.sessions)db.sessions={};
function persist(){const tmp=DB_FILE+".tmp";fs.writeFileSync(tmp,JSON.stringify(db,null,2));fs.renameSync(tmp,DB_FILE);}
const sha=s=>crypto.createHash("sha256").update(s).digest("hex");
function hashPass(pass,salt){return crypto.scryptSync(pass,salt,64).toString("hex");}
function eqHex(a,b){const ba=Buffer.from(String(a||""),"hex"),bb=Buffer.from(String(b||""),"hex");
  return ba.length===bb.length&&ba.length>0&&crypto.timingSafeEqual(ba,bb);}
function seedLibrary(){try{return JSON.parse(fs.readFileSync(path.join(PUB,"seed.json"),"utf8"));}
  catch(e){return{songs:[],setlists:[]};}}
function send(res,code,obj,headers={}){const b=JSON.stringify(obj);
  res.writeHead(code,{"Content-Type":"application/json; charset=utf-8",...headers});res.end(b);}
function body(req){return new Promise((ok,no)=>{let d="";req.on("data",c=>{d+=c;if(d.length>5e6)req.destroy();});
  req.on("end",()=>{try{ok(d?JSON.parse(d):{});}catch(e){no(e);}});});}
function sessionUser(req){const m=(req.headers.cookie||"").match(/sess=([a-f0-9]+)/);if(!m)return null;
  const s=db.sessions[sha(m[1])];if(!s||s.exp<Date.now())return null;return s.email;}
// "Continuar conectado": cookie persistente (180 dias); sem marcar, cookie de
// sessão do navegador e validade curta no servidor (12 horas).
const REMEMBER_MS=180*24*3600*1000, SESSION_MS=12*3600*1000;
function newSession(res,email,remember){const token=crypto.randomBytes(32).toString("hex");
  const keep=remember!==false;
  db.sessions[sha(token)]={email,exp:Date.now()+(keep?REMEMBER_MS:SESSION_MS)};persist();
  return `sess=${token}; HttpOnly; Path=/; ${keep?`Max-Age=${REMEMBER_MS/1000}; `:""}SameSite=Lax${process.env.NODE_ENV==="production"?"; Secure":""}`;}
// ---- código de recuperação (guardado só como hash com salt, uso único) ----
const CODE_ALPHABET="ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sem I, L, O, 0, 1
function genRecoveryCode(){let raw="";
  for(let i=0;i<16;i++)raw+=CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return raw.replace(/(.{4})(?=.)/g,"$1-");}
const normCode=c=>String(c||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
function setRecoveryCode(user){const code=genRecoveryCode();
  const salt=crypto.randomBytes(16).toString("hex");
  user.recovery={salt,hash:hashPass(normCode(code),salt),createdAt:new Date().toISOString()};
  return code;}
function libMeta(user){const m=user&&user.libraryMeta;
  return{version:m&&typeof m.version==="number"?m.version:0,
    updatedAt:m?m.updatedAt||null:null};}
function accountInfo(user){const r=user&&user.recovery;
  return{hasRecoveryCode:!!(r&&r.hash),recoveryCodeCreatedAt:r?r.createdAt||null:null};}
// freio simples contra tentativas repetidas de recuperação
const resetAttempts=new Map();
function resetThrottled(key){const now=Date.now();
  const list=(resetAttempts.get(key)||[]).filter(t=>now-t<15*60*1000);
  resetAttempts.set(key,list);return list.length>=5;}
function noteResetFailure(key){const list=resetAttempts.get(key)||[];
  list.push(Date.now());resetAttempts.set(key,list);}
const TYPES={".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",
  ".json":"application/json",".png":"image/png",".svg":"image/svg+xml"};
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,"http://x");const p=url.pathname;
  try{
    if(p==="/api/register"&&req.method==="POST"){const{email,password,remember}=await body(req);
      const em=String(email||"").trim().toLowerCase();
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em))return send(res,400,{error:"E-mail inválido."});
      if(!password||password.length<6)return send(res,400,{error:"A senha precisa ter pelo menos 6 caracteres."});
      if(db.users[em])return send(res,409,{error:"Já existe conta com este e-mail. Use Entrar."});
      const salt=crypto.randomBytes(16).toString("hex");
      db.users[em]={salt,hash:hashPass(password,salt),library:seedLibrary(),libraryMeta:{version:0,updatedAt:new Date().toISOString()},createdAt:new Date().toISOString()};
      const recoveryCode=setRecoveryCode(db.users[em]);
      const cookie=newSession(res,em,remember);
      return send(res,201,{email:em,library:db.users[em].library,meta:libMeta(db.users[em]),recoveryCode,
        account:accountInfo(db.users[em])},{"Set-Cookie":cookie});}
    if(p==="/api/login"&&req.method==="POST"){const{email,password,remember}=await body(req);
      const em=String(email||"").trim().toLowerCase();const u=db.users[em];
      if(!u||!eqHex(hashPass(String(password||""),u.salt),u.hash))
        return send(res,401,{error:"E-mail ou senha incorretos."});
      const cookie=newSession(res,em,remember);
      return send(res,200,{email:em,library:u.library,meta:libMeta(u),account:accountInfo(u)},{"Set-Cookie":cookie});}
    if(p==="/api/recovery/reset"&&req.method==="POST"){
      const{email,code,newPassword}=await body(req);
      const em=String(email||"").trim().toLowerCase();
      const key=em+"|"+(req.socket.remoteAddress||"");
      if(resetThrottled(key))
        return send(res,429,{error:"Muitas tentativas. Espere alguns minutos e tente de novo."});
      if(!newPassword||newPassword.length<6)
        return send(res,400,{error:"A nova senha precisa ter pelo menos 6 caracteres."});
      const u=db.users[em];const r=u&&u.recovery;
      const ok=!!(r&&r.hash&&eqHex(hashPass(normCode(code),r.salt),r.hash));
      if(!ok){noteResetFailure(key);
        return send(res,401,{error:"E-mail ou código incorretos."});}
      const salt=crypto.randomBytes(16).toString("hex");
      u.salt=salt;u.hash=hashPass(newPassword,salt);
      delete u.recovery; // código é de uso único
      for(const k of Object.keys(db.sessions))
        if(db.sessions[k].email===em)delete db.sessions[k];
      resetAttempts.delete(key);persist();
      return send(res,200,{ok:true,message:"Senha trocada. Entre com a nova senha e gere um novo código de recuperação em Minha conta."});}
    if(p==="/api/account/recovery-code"&&req.method==="POST"){
      const em=sessionUser(req);
      if(!em)return send(res,401,{error:"Não logado."});
      const{password}=await body(req);const u=db.users[em];
      if(!u||!eqHex(hashPass(String(password||""),u.salt),u.hash))
        return send(res,401,{error:"Senha incorreta."});
      const recoveryCode=setRecoveryCode(u);persist();
      return send(res,200,{recoveryCode,account:accountInfo(u)});}
    if(p==="/api/logout"&&req.method==="POST"){const m=(req.headers.cookie||"").match(/sess=([a-f0-9]+)/);
      if(m)delete db.sessions[sha(m[1])];persist();
      return send(res,200,{ok:true},{"Set-Cookie":"sess=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax"});}
    if(p==="/api/me"&&req.method==="GET"){const em=sessionUser(req);
      if(!em||!db.users[em])return send(res,401,{error:"Não logado."});
      return send(res,200,{email:em,library:db.users[em].library,meta:libMeta(db.users[em]),account:accountInfo(db.users[em])});}
    if(p==="/api/library"&&req.method==="PUT"){const em=sessionUser(req);
      if(!em)return send(res,401,{error:"Não logado."});
      const lib=await body(req);
      if(!Array.isArray(lib.songs)||!Array.isArray(lib.setlists))
        return send(res,400,{error:"Formato inválido."});
      const u=db.users[em];if(!u)return send(res,401,{error:"Não logado."});
      const incoming=lib.meta&&typeof lib.meta.version==="number"?lib.meta.version:null;
      const current=libMeta(u).version;
      // versão antiga tentando sobrescrever versão nova (ex.: aparelho que
      // ficou para trás): recusa e devolve a biblioteca atual para ele adotar.
      if(incoming!==null&&incoming<current)
        return send(res,409,{error:"Versão antiga do repertório.",library:u.library,meta:libMeta(u)});
      u.library={songs:lib.songs,setlists:lib.setlists};
      u.libraryMeta={version:incoming!==null?incoming:current,
        updatedAt:new Date().toISOString()};
      persist();
      return send(res,200,{ok:true,songs:lib.songs.length,meta:libMeta(u)});}
    if(p==="/api/version"&&req.method==="GET")return send(res,200,{app:"Palco Livre",version:7});
    if(p.startsWith("/api/"))return send(res,404,{error:"Não encontrado."});
    // arquivos estáticos
    let file=p==="/"?"index.html":p.slice(1);
    if(file.includes(".."))return send(res,400,{error:"Caminho inválido."});
    const full=path.join(PUB,file);
    if(!full.startsWith(PUB)||!fs.existsSync(full)||fs.statSync(full).isDirectory()){
      res.writeHead(404,{"Content-Type":"text/plain; charset=utf-8"});return res.end("Não encontrado");}
    res.writeHead(200,{"Content-Type":TYPES[path.extname(full)]||"application/octet-stream","Cache-Control":"no-cache"});
    fs.createReadStream(full).pipe(res);
  }catch(e){console.error(e);send(res,500,{error:"Erro no servidor."});}
});
server.listen(PORT,()=>console.log("Palco Livre ouvindo na porta "+PORT+" (dados em "+DATA_DIR+")"));
