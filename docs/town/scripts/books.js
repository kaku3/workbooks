export function createBooks(content,contentURL){
const catalog=document.querySelector("#catalog");
const volumes = content.readings;
const bookColors = ['#29455b', '#a85d45', '#536e58'];
function bookThumb(j) {
  const tile = document.createElement('div');
  tile.className = 'booktile';
  const cover = document.createElement('div');
  cover.className = 'mini-cover';
  cover.style.background = bookColors[j % bookColors.length];
  tile.setAttribute('aria-hidden','true');
  const imprint = document.createElement('small');imprint.textContent = 'WORKBOOKS';
  const title = document.createElement('b');title.textContent = volumes[j].title;
  const number = document.createElement('small');number.textContent = String(j + 1).padStart(2,'0');
  cover.append(imprint,title,number);
  tile.append(cover);
  return tile;
}
const reader=document.querySelector('#book'), volume=document.querySelector('#volume'), folio=document.querySelector('#folio'), prevPage=document.querySelector('#prevPage'), nextPage=document.querySelector('#flip');
let selected=0,page=0;
function renderVolume() {
  const book = volumes[selected];
  reader.style.setProperty('--book-color',bookColors[selected % bookColors.length]);
  volume.replaceChildren();
  if (page === 0) {
    const cover = document.createElement('div');
    cover.className = 'cover';
    cover.style.background = bookColors[selected % bookColors.length];
    const imprint = document.createElement('small');
    imprint.textContent = 'WORKBOOKS PRESS / ' + String(selected + 1).padStart(2, '0');
    const title = document.createElement('h2');
    title.textContent = book.title;
    const subtitle = document.createElement('p');
    subtitle.textContent = book.subtitle;
    cover.append(imprint, title, subtitle);
    volume.append(cover);
  } else {
    const leaf = document.createElement('div');
    leaf.className = 'leaf turn reading-copy';
    // Authored HTML shared verbatim with the standard index page.
    leaf.innerHTML = book.pages[page - 1].html;
    leaf.querySelectorAll('[href]').forEach(link => {
      const href = link.getAttribute('href');
      link.href = href.startsWith('#') ? new URL('../index.html' + href, location.href).href : contentURL(href);
    });
    volume.append(leaf);
  }
  reader.scrollTop = 0;
  volume.scrollTop = 0;
  folio.textContent = page === 0 ? '表紙' : `${page} / ${book.pages.length}`;
  prevPage.disabled = page === 0;
  nextPage.disabled = page === book.pages.length;
  nextPage.textContent = page === 0 ? '本を開く →' : '次へ →';
}
function openItem(item) {
  if (item.kind === 'book') {
    if (catalog.open) catalog.close();
    selected = item.bookIndex;
    page = 0;
    renderVolume();
    reader.showModal();
  } else location.href = contentURL(item.href);
}
function turnPage(d) {
  page = Math.max(0,Math.min(volumes[selected].pages.length,page+d));
  renderVolume();
}
prevPage.onclick=()=>turnPage(-1);
nextPage.onclick=()=>turnPage(1);
document.querySelector('#shut').onclick=()=>reader.close();
reader.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();turnPage(e.key==='ArrowRight'?1:-1)}});
let touch=null;
volume.addEventListener('touchstart',event=>{
  touch=event.touches.length===1?{x:event.touches[0].clientX,y:event.touches[0].clientY}:null;
},{passive:true});
volume.addEventListener('touchcancel',()=>{touch=null;},{passive:true});
volume.addEventListener('touchend',event=>{
  if(!touch||!event.changedTouches.length)return;
  const dx=event.changedTouches[0].clientX-touch.x,dy=event.changedTouches[0].clientY-touch.y;touch=null;
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.25)turnPage(dx<0?1:-1);
},{passive:true});

return {bookThumb,openItem};
}
