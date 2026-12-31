const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]||process.env.GAME_HTML||path.join(__dirname,'dist/星露之森-MVP.html'));
if(!fs.existsSync(file))throw Error('Game HTML not found. Run npm run build, or pass its path as the first argument.');
const screenshots=path.join(__dirname,'.test-output');
fs.mkdirSync(screenshots,{recursive:true});
module.exports={
 file,url:process.env.GAME_URL||pathToFileURL(file).href,
 launch:{headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--enable-unsafe-swiftshader']},
 screenshot:name=>path.join(screenshots,name)
};
