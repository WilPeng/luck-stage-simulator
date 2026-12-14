import {createServer} from 'vite'
import {fileURLToPath} from 'node:url'
const target='http://127.0.0.1:'+process.env.BB_EXTRA_BACKEND
const proxy=Object.fromEntries(['/api','/socket.io','/uploads'].map(x=>[x,{target,ws:true}]))
const server=await createServer({root:fileURLToPath(new URL('../',import.meta.url)),envDir:fileURLToPath(new URL('../../.bb-extra',import.meta.url)),server:{port:Number(process.env.BB_EXTRA_VITE),strictPort:true,host:'127.0.0.1',proxy}})
await server.listen()
console.log('READY '+server.httpServer.address().port)
