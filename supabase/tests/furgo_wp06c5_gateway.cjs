// Local path routing only. Auth, PostgREST and Storage enforce their actual contracts.
const http=require('http');
http.createServer((req,res)=>{
 const route=[['/auth/v1',9999],['/rest/v1',3000],['/storage/v1',5000],['/functions/v1/furgo-ai-image',9000],['/functions/v1/c5-execute',9100],['/functions/v1/c5-process-interrupt',9200]].find(([prefix])=>req.url.startsWith(prefix));
 if(!route){res.writeHead(404);res.end();return}
 const [prefix,port]=route;
 const upstream=http.request({host:'127.0.0.1',port,path:req.url.slice(prefix.length)||'/',method:req.method,headers:{...req.headers,host:'127.0.0.1:'+port}},response=>{res.writeHead(response.statusCode,response.headers);response.pipe(res)});
 upstream.on('error',()=>{res.writeHead(502);res.end('local_service_unavailable')});req.pipe(upstream);
}).listen(8100,'127.0.0.1');
