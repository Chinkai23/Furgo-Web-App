const http=require('node:http'),readline=require('node:readline');
const emit=x=>process.stdout.write(JSON.stringify(x)+'\n');
readline.createInterface({input:process.stdin}).on('line',line=>{
 let q;try{q=JSON.parse(line)}catch{return;}
 const req=http.request({hostname:'127.0.0.1',port:8100,path:q.path,method:q.method,headers:q.headers},r=>{
  emit({id:q.id,type:'head',status:r.statusCode,headers:r.headers});r.on('data',b=>emit({id:q.id,type:'chunk',data:b.toString('base64')}));r.on('end',()=>emit({id:q.id,type:'end'}));
 });req.on('error',()=>emit({id:q.id,type:'error'}));req.end(Buffer.from(q.body||'','base64'));
});
