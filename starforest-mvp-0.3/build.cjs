const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const base = __dirname;
const web=process.argv.includes('--web');
const output = path.resolve(process.argv.slice(2).find(a=>a!=='--web') || path.join(base,web?'docs/index.html':'dist/星露之森-MVP.html'));
const compiled=path.join(base,'app.js');
if(process.env.ESBUILD){
 execFileSync(process.env.ESBUILD,[path.join(base,'main.ts'),'--bundle','--minify','--target=es2020','--legal-comments=inline','--outfile='+compiled],{stdio:'inherit'});
}else{
 require('esbuild').buildSync({entryPoints:[path.join(base,'main.ts')],bundle:true,minify:true,target:'es2020',legalComments:'inline',outfile:compiled});
}
const crypto=require('node:crypto');
const assetRoot=['optimized-assets','assets','docs/assets'].map(p=>path.join(base,p)).find(p=>fs.existsSync(path.join(p,'manifest.json')))||path.join(base,'assets');
const manifest=fs.existsSync(path.join(assetRoot,'manifest.json'))?JSON.parse(fs.readFileSync(path.join(assetRoot,'manifest.json'),'utf8')):{};
const data=Object.fromEntries(['water','volt','wind','deer','mobs','court','keyart'].map(k=>{
 const entry=manifest[k]||{file:k+'.png',mime:'image/png'},bytes=fs.readFileSync(path.join(assetRoot,entry.file));
 if(!web)return [k,'data:'+entry.mime+';base64,'+bytes.toString('base64')];
 const name=k+'-'+crypto.createHash('sha256').update(bytes).digest('hex').slice(0,12)+path.extname(entry.file);
 fs.mkdirSync(path.join(path.dirname(output),'assets'),{recursive:true});
 fs.writeFileSync(path.join(path.dirname(output),'assets',name),bytes);
 return [k,'./assets/'+name];
}));
const css = fs.readFileSync(path.join(base,'style.css'),'utf8');
const js = fs.readFileSync(path.join(base,'app.js'),'utf8').replace(/<\/script/gi,'<\\/script');
let result = fs.readFileSync(path.join(base,'index.html'),'utf8')
 .replace('/*STYLE*/',()=>css)
 .replace('/*DATA*/',()=> 'window.DATA='+JSON.stringify(data)+';')
 ;
fs.mkdirSync(path.dirname(output),{recursive:true});
if(web){
 const name='app-'+crypto.createHash('sha256').update(js).digest('hex').slice(0,12)+'.js';
 fs.writeFileSync(path.join(path.dirname(output),name),js);
 result=result.replace('<script>/*CODE*/</script>','<script src="./'+name+'"></script>');
 fs.writeFileSync(path.join(path.dirname(output),'.nojekyll'),'');
}else result=result.replace('/*CODE*/',()=>js);
fs.writeFileSync(output,result);
console.log('Built '+output+' ('+(Buffer.byteLength(result)/1048576).toFixed(2)+' MB)');
