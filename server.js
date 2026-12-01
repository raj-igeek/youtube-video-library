const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
if (fs.existsSync(path.join(__dirname, '.env'))) {
  if (typeof process.loadEnvFile !== 'function') throw new Error('Loading .env requires Node.js 20.12 or later.');
  process.loadEnvFile(path.join(__dirname, '.env'));
}
const handler=require('./api/videos');
http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname; if(name==='/api/videos')return handler(req,res); const paths={'/':'index.html','/app.js':'app.js','/scanner.js':'scanner.js','/style.css':'style.css'}; const file=paths[name]; if(!file){res.statusCode=404;return res.end('Not found');} res.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'); fs.createReadStream(path.join(__dirname,'public',file)).pipe(res);}).listen(process.env.PORT||3000,()=>console.log(`Video Library running at http://localhost:${process.env.PORT||3000}`));
