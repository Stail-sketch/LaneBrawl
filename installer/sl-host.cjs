'use strict';
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const root=path.join(__dirname,'app');
function serve(port,folder=root){
 const server=http.createServer({requestTimeout:4000,headersTimeout:4000},(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'");
  const deny=()=>{res.writeHead(404);res.end()};
  if(req.method!=='GET'||req.headers.host!=='127.0.0.1:'+port||
    ['cross-site','same-site'].includes(req.headers['sec-fetch-site']))return deny();
  const url=req.url.split('?')[0];
  if(!/^\/lane-brawl\/(overlay\.html|loader\.js|live-state\.js|(?:versions\/\d+\.\d+\.\d+\/)?(scene\.html|battle\.js|frames\.js|connect\.js))$/.test(url))return deny();
  const file=path.join(folder,url.slice('/lane-brawl/'.length));
  try{
   const html=url.endsWith('.html');
   let body=fs.readFileSync(file,'utf8');
   if(url.endsWith('/live-state.js')){
    if(!body.startsWith('window.LANE_STATE='))return deny();
    const v=JSON.parse(body.slice(18,-1));delete v.control;
    body='window.LANE_STATE='+JSON.stringify(v)+';'
   }
   res.setHeader('Content-Type',(html?'text/html':'text/javascript')+'; charset=utf-8');
   res.end(body)
  }catch{deny()}
 });
 server.maxConnections=32;
 return server.listen(port,'127.0.0.1')
}
if(require.main===module){
 const info=JSON.parse(fs.readFileSync(path.join(__dirname,'install.json'),'utf8'));
 const server=serve(info.port);
 server.on('error',()=>process.exit(2));
 server.once('listening',()=>{
  const service=require('./app/service.cjs').start(root,Number(process.argv[2]),process.argv[3]);
  process.stdin.resume();process.stdin.on('end',()=>{service.stop();server.close();process.exit(0)})
 })
}
module.exports={serve};
