const net=require('node:net')
const path=require('node:path')
const listen=net.Server.prototype.listen
net.Server.prototype.listen=function(port,...args){return listen.call(this,Number(port),'127.0.0.1',...args)}
require(path.resolve(__dirname,'../backend/src/index.js'))
