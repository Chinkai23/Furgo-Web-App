const http=require('node:http');
http.createServer((req,res)=>{
 const route=[['/auth/v1',9999],['/rest/v1',3000],['/storage/v1',5000],['/functions/v1',9000]].find(([prefix])=>req.url.startsWith(prefix));
 if(!route){res.writeHead(404);return res.end();}
 const [prefix,port]=route;const proxy=http.request({host:'127.0.0.1',port,path:req.url.slice(prefix.length)||'/',method:req.method,headers:{...req.headers,host:'127.0.0.1:'+port}},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res);});proxy.on('error',()=>{res.writeHead(502);res.end('local_unavailable');});req.pipe(proxy);
}).listen(8100,'127.0.0.1');
