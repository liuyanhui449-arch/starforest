const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const out=path.join(__dirname,'.test-output');
fs.mkdirSync(out,{recursive:true});
for(const f of ['battle.test.ts','mvp.test.ts','tutorial.test.ts']){
 const target=path.join(out,f+'.cjs'),entry=path.join(__dirname,f);
 if(process.env.ESBUILD)cp.execFileSync(process.env.ESBUILD,[entry,'--bundle','--platform=node','--outfile='+target],{stdio:'inherit'});
 else require('esbuild').buildSync({entryPoints:[entry],bundle:true,platform:'node',outfile:target});
 cp.execFileSync(process.execPath,[target],{stdio:'inherit'});
}
