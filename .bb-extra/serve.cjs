const fs=require('node:fs')
const net=require('node:net')
const path=require('node:path')
const {spawn}=require('node:child_process')
const {randomUUID}=require('node:crypto')
const {MongoMemoryServer}=require('../backend/node_modules/mongodb-memory-server')
const root=path.resolve(__dirname,'..'), inside=(name)=>path.join(__dirname,name)
const children=[]
let mongo
async function clean(){for(const c of children)c.kill();await mongo?.stop().catch(()=>{})}
process.on('SIGINT',()=>clean().finally(()=>process.exit()))
process.on('SIGTERM',()=>clean().finally(()=>process.exit()))
async function freePort(){const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p}
function run(script,env,name,ready){return new Promise((resolve,reject)=>{
 const c=spawn(process.execPath,[script],{cwd:__dirname,env,windowsHide:true,stdio:['ignore','pipe','pipe']})
 children.push(c)
 const log=fs.createWriteStream(inside(name+'.log'))
 c.stdout.pipe(log);c.stderr.pipe(log,{end:false})
 c.stdout.on('data',d=>{if(ready.test(String(d)))resolve(c)})
 c.once('exit',code=>reject(Error(name+' exited '+code))).once('error',reject)
})}
;(async()=>{
 mongo=await MongoMemoryServer.create({binary:{systemBinary:'C:/Program Files/MongoDB/Server/8.3/bin/mongod.exe',version:'8.3.3'},instance:{ip:'127.0.0.1'}})
 const database=mongo.getUri('bb_extra_'+randomUUID().replaceAll('-',''))
 const [backend,ui]=await Promise.all([freePort(),freePort()])
 const settings={...process.env,MONGODB_URI:database,JWT_SECRET:randomUUID(),REDIS_URL:'',BB_ADMIN_USERNAME:'fixture_admin',BB_ADMIN_PASSWORD:'LocalFixture-2026-z'}
 const ready=/Server running on port/
 await run(inside('backend.cjs'),{...settings,PORT:String(backend)},'backend',ready)
 const state={database,backend,ui,pid:process.pid}
 if(process.env.BB_EXTRA_REDIS_URL){
  const u=new URL(process.env.BB_EXTRA_REDIS_URL)
  if(u.protocol!=='redis:'||u.hostname!=='127.0.0.1')throw Error('Redis must be isolated loopback')
  state.redisA=await freePort();state.redisB=await freePort()
  await Promise.all([state.redisA,state.redisB].map((p,i)=>run(inside('backend.cjs'),{...settings,PORT:String(p),REDIS_URL:u.href},'redis-'+i,ready)))
 }
 await run(path.join(root,'frontend/.bb-extra/vite.mjs'),{...process.env,VITE_API_BASE:'/api',BB_EXTRA_BACKEND:String(backend),BB_EXTRA_VITE:String(ui)},'vite',/READY \d+/)
 fs.writeFileSync(inside('state.json'),JSON.stringify(state))
 console.log('Isolated backend and UI ready')
 const watcher=setInterval(()=>{if(fs.existsSync(inside('shutdown'))){clearInterval(watcher);clean().finally(()=>process.exit())}},400)
})().catch(e=>{console.error(e.message);clean().finally(()=>process.exit(1))})
