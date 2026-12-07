import {directSource} from './content-base.js';
const install=document.querySelector('#install');
let pending;
addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();pending=event;install.hidden=false;
});
install.addEventListener('click',async()=>{
  if(!pending)return;
  const prompt=pending;pending=null;install.hidden=true;
  await prompt.prompt();
});
addEventListener('appinstalled',()=>{pending=null;install.hidden=true;});
if(!directSource&&'serviceWorker' in navigator&&isSecureContext) {
  navigator.serviceWorker.register(new URL('../sw.js',import.meta.url),{updateViaCache:'none'})
    .catch(error=>console.warn('TOWN offline support:',error));
}
