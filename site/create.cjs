const fs=require('fs'),path=require('path'),esbuild=require('esbuild');
const out=path.resolve(__dirname,'../docs'),shared=path.resolve(__dirname,'../app');
fs.mkdirSync(out,{recursive:true})
const file=(name)=>path.join(shared,'orrery',name);
let src=fs.readFileSync(file('orrery.js'),'utf8').replace("new URL(file+'.webp',import.meta.url).href","maps[file]");
const maps={};for(const n of ['veil','bands','regolith'])maps[n]='data:image/webp;base64,'+fs.readFileSync(file(n+'.webp')).toString('base64');
fs.writeFileSync(path.join(__dirname,'orbital.js'),'const maps='+JSON.stringify(maps)+';\n'+src)
esbuild.buildSync({entryPoints:[path.join(__dirname,'planet.js')],bundle:true,outfile:path.join(out,'orbit.min.js'),minify:true,legalComments:'inline',format:'iife',target:['chrome105','safari16','firefox110']});
for(let name of ['heebo.woff2','manrope.woff2','heebo-LICENSE.txt','manrope-LICENSE.txt','three-LICENSE.txt'])fs.copyFileSync(path.join(shared,'lib',name),path.join(out,name));
fs.unlinkSync(path.join(__dirname,'orbital.js'));
fs.copyFileSync(path.join(shared,'favicon.ico'),path.join(out,'favicon.ico'));
for(let f of ['index.html','style.css','privacy.html','saturn.webp','version.js'])if(fs.existsSync(path.join(__dirname,f)))fs.copyFileSync(path.join(__dirname,f),path.join(out,f))


