import {filterArticles} from './qiita-search.js';

function element(tag,className,text) {
  const node=document.createElement(tag);
  if(className)node.className=className;
  if(text!==undefined)node.textContent=text;
  return node;
}
function button(text,action) {
  const node=element('button','qiita-button',text);
  node.type='button';node.addEventListener('click',action);
  return node;
}
function articleLink(article,text=article.title) {
  const link=element('a','',text);
  link.href=article.url;link.target='_blank';link.rel='noopener noreferrer';
  return link;
}
function articleCard(article, sourceLabel='Qiita') {
  const card=element('article','qiita-card');card.dataset.articleId=article.id;
  const title=element('h3');title.append(articleLink(article));
  const tags=element('div','qiita-tags');
  for(const tag of article.topics)tags.append(element('span','qiita-tag',tag));
  if(article.attribution)tags.append(element('span','qiita-tag','AI生成の記載あり'));
  const dates=element('p','qiita-date',`公開 ${article.createdAt?.slice(0,10)||'未確認'} / 更新 ${article.updatedAt?.slice(0,10)||'未確認'}`);
  const original=element('details','qiita-source-tags');
  original.append(element('summary','','タグ・更新日'),element('p','',[...article.audiences,...article.features,...article.sourceTags].join(' / ')),dates);
  if(article.attribution)original.append(element('p','',article.attribution));
  card.append(title,element('p','',article.summary),tags,original,articleLink(article,`${sourceLabel}で読む ↗`));
  return card;
}

export function createArticleReader(data) {
  const card=article=>articleCard(article,data.sourceLabel||'Qiita');
  const articles=new Map(data.articles.map(article=>[article.id,article]));
  let state={query:'',audience:'',topic:'',feature:''},homeTab=0,searching=false,controls={},filterButtons=[],countButton;
  function syncControls(){if(controls.query)controls.query.value=state.query;for(const tag of filterButtons)tag.setAttribute('aria-pressed',String(state[tag.dataset.filter]===tag.dataset.value));}
  function reset(){state={query:'',audience:'',topic:'',feature:''};homeTab=0;searching=false;syncControls();updateCount();}
  function updateCount(){if(countButton)countButton.textContent=`記事を見る（${filterArticles(data.articles,state).length}件）`;}

  function mountMenu(host,{goTo,showResults,closeMenu}) {
    host.replaceChildren(element('h2','','探す・絞り込む'));
    const form=element('form','qiita-search');form.setAttribute('role','search');form.setAttribute('aria-label','収録記事を検索');
    const query=element('input');query.id='qiita-query';query.type='search';query.placeholder='例：AI レビュー';query.value=state.query;query.autocomplete='off';
    const queryLabel=element('label','','言葉で探す');queryLabel.htmlFor=query.id;
    const filters=element('div','qiita-filters');controls={query};filterButtons=[];
    const changed=()=>{searching=true;showResults();updateCount();};
    for(const [field,label,values] of (data.filters||[['audience','読む人',data.vocabulary.audiences],['topic','テーマ',data.vocabulary.topics]])) {
      const group=element('fieldset','qiita-filter-group');group.id=`qiita-${field}`;
      const tags=element('div','qiita-filter-tags');
      for(const value of ['',...values]){
        const tag=button(value||'すべて',()=>{state[field]=state[field]===value?'':value;syncControls();changed();});
        tag.dataset.filter=field;tag.dataset.value=value;tag.classList.add('qiita-filter-tag');
        tag.setAttribute('aria-pressed',String(state[field]===value));filterButtons.push(tag);tags.append(tag);
      }
      group.append(element('legend','',label),tags);filters.append(group);
    }
    query.addEventListener('input',()=>{state.query=query.value;changed();});
    countButton=button('',()=>{searching=true;showResults();closeMenu();});countButton.classList.add('qiita-show-results');
    const clear=button('条件を解除',()=>{state={query:'',audience:'',topic:'',feature:''};syncControls();changed();query.focus();});
    clear.classList.add('qiita-clear');
    form.append(queryLabel,query,filters,countButton,clear);
    form.addEventListener('submit',event=>{event.preventDefault();searching=true;showResults();closeMenu();});
    host.append(form,element('h3','',data.menuTitle||'困りごとから'));
    const links=element('div','qiita-menu-links');links.append(button(data.mapLabel||'困りごとマップ',()=>{homeTab=0;goTo(1);}));
    data.chapters.forEach((chapter,index)=>links.append(button(chapter.title,()=>goTo(index+2))));
    host.append(links,element('p','qiita-note',`記事の確認日 ${data.reviewedAt}`));updateCount();
  }

  // Small original SVG scenes, drawn in code so the labels and links remain accessible.
  const scenes=[
    '<path d="M29 87h105M66 86l-5-26h36l-5 26M78 60V26m0 19C51 46 48 26 51 20c21 0 28 12 27 25m1-10c1-18 18-21 30-18-1 16-14 23-30 18"/><path d="M114 59q13-10 19 0m-14 8 4 5m5-7 5 6"/><circle cx="37" cy="59" r="10"/><path d="m33 55 3-2 4 3-4 5m0 4v1"/>',
    '<path d="M24 86h118M38 81V43l28-14 28 14v38M38 43l28 16 28-16M66 59v22M105 41l15-9 15 9v18l-15 9-15-9zm0 0 15 9 15-9m-15 9v18"/><path d="m18 33 6 6 12-14m68 50 6 6 17-19"/>',
    '<path d="M20 77q27-27 55 0m16 0q27-27 55 0M23 77h120M56 77V49m50 28V49M44 49h74M20 29l43-9-16 20-5-13zm74-5h42v22h-16l-10 9v-9H94z"/><path d="M103 31h23m-23 7h16M55 49q26 17 53 0"/>',
    '<circle cx="40" cy="33" r="12"/><circle cx="121" cy="33" r="12"/><path d="M21 84V66q0-18 19-18t19 18v18m43 0V66q0-18 19-18t19 18v18M49 65l26 10m35-10L85 75M63 58l17 5 18-5v26l-18 5-17-5zm17 5v26M66 20h28v20H82l-7 6v-6h-9z"/><path d="M73 27h14m-14 6h9"/>'
  ];
  const concerns=data.mapLabels||[['勉強が','続かない'],['覚えた','はずなのに'],['うまく','伝わらない'],['教えるのが','難しい']];
  function mapPanel(panel,goTo) {
    panel.append(element('h2','',data.mapTitle||'仕事の、つまずき地図'));
    const map=element('div','qiita-map');
    data.chapters.forEach((chapter,index)=>{
      const entry=button('',()=>goTo(index+2));entry.className=`qiita-map-stop qiita-map-stop-${index}`;entry.dataset.chapter=chapter.id;
      const art=element('div','qiita-map-art');art.innerHTML=`<svg viewBox="0 0 160 105" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${scenes[index%scenes.length]}</svg>`;
      const label=element('strong');for(const line of concerns[index])label.append(element('span','',line));
      entry.append(element('small','qiita-map-number',String(index+1).padStart(2,'0')),art,label,element('span','',chapter.title));map.append(entry);
    });
    panel.append(map);
  }

  function home(leaf,goTo) {
    const tablist=element('div','qiita-tabs');tablist.style.setProperty('--tab-count',(data.tabNames||[0,1,2,3]).length);tablist.setAttribute('role','tablist');tablist.setAttribute('aria-label','記事の入口');
    const panel=element('div','qiita-home-panel');panel.id='qiita-home-panel';panel.setAttribute('role','tabpanel');
    const names=data.tabNames||['困りごと','学ぶ人','教える人','練習したい'];
    const paint=()=>{
      [...tablist.children].forEach((tab,index)=>{tab.setAttribute('aria-selected',String(index===homeTab));tab.tabIndex=index===homeTab?0:-1;});
      panel.setAttribute('aria-labelledby',`qiita-tab-${homeTab}`);panel.replaceChildren();
      if(homeTab===0){mapPanel(panel,goTo);return;}
      const route=data.routes[homeTab-1];panel.append(element('h2','',route.title),element('p','qiita-route-description',route.description));
      const steps=element('ol','qiita-route-steps');
      route.ids.forEach((id,index)=>{const step=element('li');step.append(element('span','qiita-step-number',String(index+1).padStart(2,'0')),card(articles.get(id)));steps.append(step);});panel.append(steps);
    };
    names.forEach((name,index)=>{
      const tab=button(name,()=>{homeTab=index;paint();});tab.id=`qiita-tab-${index}`;tab.setAttribute('role','tab');tab.setAttribute('aria-controls',panel.id);
      tab.addEventListener('keydown',event=>{
        let next=index;
        if(event.key==='ArrowRight')next=(index+1)%names.length;
        else if(event.key==='ArrowLeft')next=(index+names.length-1)%names.length;
        else if(event.key==='Home')next=0;
        else if(event.key==='End')next=names.length-1;
        else return;
        event.preventDefault();event.stopPropagation();homeTab=next;paint();tablist.children[next].focus();
      });tablist.append(tab);
    });leaf.append(tablist,panel);paint();
  }

  function render(leaf,page,{book,goTo}) {
    leaf.classList.add('qiita-page');
    if(searching) {
      leaf.append(element('h2','','見つかった記事'));
      const count=element('p','qiita-count');count.setAttribute('role','status');count.setAttribute('aria-live','polite');
      const results=element('div','qiita-results');results.id='qiita-results';
      const matches=filterArticles(data.articles,state);count.textContent=`${matches.length}件 / 全${data.articles.length}件`;
      results.replaceChildren(...matches.map(card));
      if(!matches.length)results.append(element('p','qiita-empty','見つかりませんでした。メニューから条件を変えてみてください。'));
      leaf.append(count,results);
    } else if(page===1) {
      home(leaf,goTo);
    } else {
      const chapter=data.chapters[page-2];
      leaf.append(element('small','qiita-kicker',`CHAPTER ${String(page-1).padStart(2,'0')}`),element('h2','',chapter.title),element('p','',chapter.description));
      for(const article of data.articles.filter(article=>article.chapter===chapter.id))leaf.append(card(article));
    }
    const heading=leaf.querySelector('h2');if(heading)heading.tabIndex=-1;
  }
  return {render,reset,mountMenu,isSearching:()=>searching,leaveResults:()=>{searching=false;}};
}
