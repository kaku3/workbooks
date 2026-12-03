const path=require('node:path'),fs=require('node:fs'),{spawnSync}=require('node:child_process');
const music=process.argv[2];
if(!music||!fs.existsSync(music)) {
  console.error('Usage: node 27_town/promo/mix.cjs "C:/path/to/licensed-music.mp3"');process.exit(1);
}
const ffmpeg=process.env.FFMPEG||path.join(path.dirname(require.resolve('@ffmpeg-installer/win32-x64/package.json')),'ffmpeg.exe');
const source=path.join(__dirname,'output/workbooks-town-promo.mp4');
const target=path.join(__dirname,'output/workbooks-town-promo-with-bgm.mp4');
const info=JSON.parse(fs.readFileSync(path.join(__dirname,'output/video-info.json'),'utf8'));
const duration=info.durationSeconds;
const delay=Math.ceil((info.posterDurationSeconds?info.posterDurationSeconds+2048/48000:0)*1000);
const result=spawnSync(ffmpeg,['-y','-hide_banner','-i',source,'-stream_loop','-1','-i',path.resolve(music),
  '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','192k',
  '-af',`volume=0.2,adelay=${delay}|${delay},afade=t=in:st=${delay/1000}:d=0.5,afade=t=out:st=${duration-1.5}:d=1.5`,'-t',String(duration),'-shortest',
  '-movflags','+faststart',target],{windowsHide:true,stdio:'inherit'});
if(result.status!==0)process.exit(result.status||1);
console.log(target);
