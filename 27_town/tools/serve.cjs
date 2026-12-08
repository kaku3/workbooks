const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const docs=path.resolve(__dirname,'../../docs');
const source=path.resolve(__dirname,'../src');
const within=(root,file)=>file.startsWith(root+path.sep);
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8',
  '.png':'image/png','.ico':'image/x-icon','.mp4':'video/mp4','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};

function createServer({development=true}={}) {
  return http.createServer((request,response)=>{
    try {
      const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname).replace(/^\/workbooks\//,'');
      let file=path.resolve(docs,pathname.replace(/^\//,''));
      if(file!==docs&&!within(docs,file)){response.writeHead(403).end();return;}
      const town=path.join(docs,'town');
      if(development&&(file===town||within(town,file)))file=path.resolve(source,path.relative(town,file));
      if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');
      response.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
      fs.createReadStream(file).on('error',()=>response.destroy()).pipe(response);
    } catch {response.writeHead(404).end();}
  });
}
module.exports={createServer};
if(require.main===module) {
  const development=!process.argv.includes('--public');
  const server=createServer({development});
  server.listen(4173,'127.0.0.1',()=>console.log(`${development?'Working source':'Publication'}: http://127.0.0.1:4173/workbooks/town/`));
}
