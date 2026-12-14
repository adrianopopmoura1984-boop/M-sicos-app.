
// Aplicativo para Músicos — servidor com login e sincronização
// Sem dependências externas: só Node.js (>=18).
const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const PORT=process.env.PORT||3000;
const DATA_DIR=process.env.DATA_DIR||path.join(__dirname,"data");
const DB_FILE=path.join(DATA_DIR,"db.json");
const PUB=path.join(__dirname,"public");
fs.mkdirSync(DATA_DIR,{recursive:true});
let db={users:{},sessions:{}};
try{db=JSON.parse(fs.readFileSync(DB_FILE,"utf8"));}catch(e){}
function persist(){const tmp=DB_FILE+".tmp";fs.writeFileSync(tmp,JSON.stringify(db,null,2));fs.renameSync(tmp,DB_FILE);}
const sha=s=>crypto.createHash("sha256").update(s).digest("hex");
function hashPass(pass,salt){return crypto.scryptSync(pass,salt,64).toString("hex");}
function seedLibrary(){try{return JSON.parse(fs.readFileSync(path.join(PUB,"seed.json"),"utf8"));}
  catch(e){return{songs:[],setlists:[]};}}
function send(res,code,obj,headers={}){const b=JSON.stringify(obj);
  res.writeHead(code,{"Content-Type":"application/json; charset=utf-8",...headers});res.end(b);}
function body(req){return new Promise((ok,no)=>{let d="";req.on("data",c=>{d+=c;if(d.length>5e6)req.destroy();});
  req.on("end",()=>{try{ok(d?JSON.parse(d):{});}catch(e){no(e);}});});}
function sessionUser(req){const m=(req.headers.cookie||"").match(/sess=([a-f0-9]+)/);if(!m)return null;
  const s=db.sessions[sha(m[1])];if(!s||s.exp<Date.now())return null;return s.email;}
function newSession(res,email){const token=crypto.randomBytes(32).toString("hex");
  db.sessions[sha(token)]={email,exp:Date.now()+30*24*3600*1000};persist();
  return `sess=${token}; HttpOnly; Path=/; Max-Age=${30*24*3600}; SameSite=Lax${process.env.NODE_ENV==="production"?"; Secure":""}`;}
const TYPES={".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",
  ".json":"application/json",".png":"image/png",".svg":"image/svg+xml"};
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,"http://x");const p=url.pathname;
  try{
    if(p==="/api/register"&&req.method==="POST"){const{email,password}=await body(req);
      const em=String(email||"").trim().toLowerCase();
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em))return send(res,400,{error:"E-mail inválido."});
      if(!password||password.length<6)return send(res,400,{error:"A senha precisa ter pelo menos 6 caracteres."});
      if(db.users[em])return send(res,409,{error:"Já existe conta com este e-mail. Use Entrar."});
      const salt=crypto.randomBytes(16).toString("hex");
      db.users[em]={salt,hash:hashPass(password,salt),library:seedLibrary(),createdAt:new Date().toISOString()};
      const cookie=newSession(res,em);
      return send(res,201,{email:em,library:db.users[em].library},{"Set-Cookie":cookie});}
    if(p==="/api/login"&&req.method==="POST"){const{email,password}=await body(req);
      const em=String(email||"").trim().toLowerCase();const u=db.users[em];
      if(!u||hashPass(String(password||""),u.salt)!==u.hash)
        return send(res,401,{error:"E-mail ou senha incorretos."});
      const cookie=newSession(res,em);
      return send(res,200,{email:em,library:u.library},{"Set-Cookie":cookie});}
    if(p==="/api/logout"&&req.method==="POST"){const m=(req.headers.cookie||"").match(/sess=([a-f0-9]+)/);
      if(m)delete db.sessions[sha(m[1])];persist();
      return send(res,200,{ok:true},{"Set-Cookie":"sess=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax"});}
    if(p==="/api/me"&&req.method==="GET"){const em=sessionUser(req);
      if(!em)return send(res,401,{error:"Não logado."});
      return send(res,200,{email:em,library:db.users[em].library});}
    if(p==="/api/library"&&req.method==="PUT"){const em=sessionUser(req);
      if(!em)return send(res,401,{error:"Não logado."});
      const lib=await body(req);
      if(!Array.isArray(lib.songs)||!Array.isArray(lib.setlists))
        return send(res,400,{error:"Formato inválido."});
      db.users[em].library={songs:lib.songs,setlists:lib.setlists};persist();
      return send(res,200,{ok:true,songs:lib.songs.length});}
    if(p.startsWith("/api/"))return send(res,404,{error:"Não encontrado."});
    // arquivos estáticos
    let file=p==="/"?"index.html":p.slice(1);
    if(file.includes(".."))return send(res,400,{error:"Caminho inválido."});
    const full=path.join(PUB,file);
    if(!full.startsWith(PUB)||!fs.existsSync(full)||fs.statSync(full).isDirectory()){
      res.writeHead(404,{"Content-Type":"text/plain; charset=utf-8"});return res.end("Não encontrado");}
    res.writeHead(200,{"Content-Type":TYPES[path.extname(full)]||"application/octet-stream"});
    fs.createReadStream(full).pipe(res);
  }catch(e){console.error(e);send(res,500,{error:"Erro no servidor."});}
});
server.listen(PORT,()=>console.log("Aplicativo para Músicos ouvindo na porta "+PORT+" (dados em "+DATA_DIR+")"));
