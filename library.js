/* Library, document switching and the responsive reading shell. */
const wideReader=matchMedia('(min-width:1001px)');
let sidebar=true, readingTimer, recent=[], positions={};
try {
  const stored=JSON.parse(localStorage.getItem('pcacon.reading')||'{}');
  if(Array.isArray(stored.recent)) recent=stored.recent;
  positions=stored.positions||{};
  sidebar=stored.sidebar!==false;
} catch(_){}
function storeReading(){
  try{ localStorage.setItem('pcacon.reading',JSON.stringify({positions,recent,sidebar})); }catch(_){}
}
function scheduleReading(){
  clearTimeout(readingTimer);
  if(view==='read' && visit && !visit.panel) readingTimer=setTimeout(rememberReading,300);
}
function rememberReading(){
  if(view!=='read' || !visit || visit.panel) return;
  trackLocation();
  const route=currentReadingRoute();
  const ref=route.slice(current.length+1);
  const node=byId('p-'+ref);
  const offset=node ? document.querySelector('header').offsetHeight+12-node.getBoundingClientRect().top : 0;
  const title=byId('doc').querySelector('.subtitle')?.textContent || byId('doc').querySelector('h1')?.textContent || '';
  const label=COMPONENTS[current].abbr+' '+(current==='bco-subject-index'?node?.querySelector('.lead')?.textContent.trim()||'Index':ref);
  const item={route,book:current,offset,title,label,y:scrollY,width:innerWidth};
  if(cur.mode==='scroll') item.density=document.querySelector('.density [aria-pressed=true]')?.dataset.density;
  positions[current]=item;
  recent=[item,...recent.filter(x=>x.route!==route)].slice(0,7);
  storeReading();
}
function libraryGroups(){
  const groups=[['Constitution',['bco','wcf','wlc','wsc']]];
  const added=new Map();
  for(const {component:c} of window.BOOK_PACKS){
    const label=DIVISIONS[c.division]?.label || 'On this device';
    if(!added.has(label)) added.set(label,[]);
    added.get(label).push(c.key);
  }
  return groups.concat([...added]);
}
function libraryChoices(){
  return '<a class="mm-item" href="#" data-route="">All documents</a>'+libraryGroups().map(([label,books])=>
    '<p class="lib-heading">'+esc(label)+'</p>'+books.map(k=>'<a class="mm-item" data-switch="'+esc(k)+'" href="#'+esc(k)+'">'+esc(COMPONENTS[k].name)+'</a>').join('')).join('');
}
function libraryHome(){
  const items=recent.filter(x=>COMPONENTS[x.book]);
  const last=items[0];
  const entry=k=>{
    const c=COMPONENTS[k], pos=positions[k];
    return `<div class="library-row"><a class="library-book" data-route="${esc(k)}" href="#${esc(k)}"><span class="hicon">${HOME_ICONS[k]||resolveIcon(c)}</span><span>${esc(c.name)}</span><span aria-hidden="true">›</span></a>
      ${pos?`<a class="lib-resume" href="#${esc(pos.route)}" data-resume="${esc(k)}">Resume ${esc(pos.label)}</a>`:''}</div>`;
  };
  const groups=libraryGroups().map(([label,books],i)=>`<section><h2 class="lib-heading">${esc(label)}</h2>
    ${i?'<p class="lib-note">Separate from the PCA Constitution</p>':''}
    <div class="library-grid">${books.map(entry).join('')}</div></section>`);
  return `<div class="landing library">
    <h1>Library</h1>
    <button class="home-jump" id="homeJump"><span>Search by reference, phrase, or topic</span><span class="mag">⌕</span></button>
    ${last?`<a class="lib-continue" href="#${esc(last.route)}" data-resume="${esc(last.book)}"><span class="lib-heading">Continue reading</span><strong>${esc(last.label)}</strong><span>${esc(last.title)}</span></a>`:''}
    ${groups.shift()}
    ${items.length>1?`<section><h2 class="lib-heading">Recently viewed</h2><div class="lib-recent">${items.slice(1).map(x=>`<a href="#${esc(x.route)}" data-recent="${esc(x.route)}">${esc(x.label)}</a>`).join('')}</div></section>`:''}
    ${groups.join('')}
    <p class="home-edition">${esc(activeBcoEditionLine())} · Westminster Standards in the American revision (received 1788) · <a class="home-about" href="#about" data-route="about">About &amp; sources</a></p>
  </div>`;
}
function resumeReading(item){
  if(!item) return;
  writeVisit({route:item.route,resume:{offset:item.offset},density:item.density,
    y:item.width===innerWidth && !item.offset ? item.y : undefined},transientPanel());
}
function makeReaderLinks(){
  byId('doc').querySelectorAll('a[data-home],a[data-book],a[data-anchor]').forEach(a=>{
    const d=a.dataset;
    const ref=d.qstart?'Q.'+d.qstart:d.ch||d.anchor;
    const route=a.hasAttribute('data-home')?'':(d.book??current)+(ref?'/'+ref:'');
    a.href='#'+route;
    a.dataset.route=route;
  });
}
function measureHeader(){
  const h=document.querySelector('header').offsetHeight;
  document.documentElement.style.setProperty('--reader-top',h+'px');
}
function showTree(rebuild=true){
  const active=['read','component'].includes(view);
  const open=active && (visit.panel==='contents'||(wideReader.matches && sidebar && view==='read'));
  document.body.classList.toggle('tree-open',open);
  document.body.classList.toggle('tree-modal',visit.panel==='contents' && !wideReader.matches);
  for(const id of ['locationLabel','treeButton']) byId(id).setAttribute('aria-expanded',String(open));
  if(!open) byId('rail').replaceChildren();
  else if(rebuild || !byId('rail').firstChild) renderContents();
  if(visit.panel==='contents') byId('rail').focus({preventScroll:true});
  alignGutter();
}
function toggleTree(){
  if(visit.panel==='contents'){ readerBack(); return; }
  if(!['read','component'].includes(view)){ toggleLibrary(); return; }
  if(!wideReader.matches || view==='component'){ openPanel('contents'); return; }
  const node=byId('p-'+currentReadingRoute().slice(current.length+1));
  const top=node?.getBoundingClientRect().top;
  sidebar=!sidebar; storeReading(); showTree();
  if(node && scrollY) window.scrollBy(0,node.getBoundingClientRect().top-top);
}
function toggleLibrary(){
  if(visit.panel==='library') readerBack(); else openPanel('library');
}
function updateReaderChrome(changed){
  const inBook=['component','read'].includes(view);
  byId('where').hidden=!inBook;
  byId('bookLabel').textContent=inBook?COMPONENTS[current].name+' ▾':'';
  byId('locationLabel').hidden=view!=='read';
  byId('treeButton').hidden=!inBook;
  byId('libraryMenu').classList.toggle('open',visit.panel==='library');
  for(const id of ['libraryButton','bookLabel']) byId(id).setAttribute('aria-expanded',String(visit.panel==='library'));
  document.querySelectorAll('.bn').forEach(b=>{
    const active=visit.panel==='search'?'search':view==='saved'?'saved':inBook?'contents':'library';
    if(b.dataset.bn===active) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current');
  });
  if(changed){
    makeReaderLinks();
    if(view==='read') enhanceStudy();
    document.title=(inBook?COMPONENTS[current].name:view==='saved'?'Saved':view==='about'?'About':'Library')+' · PCA Constitution';
  }
  measureHeader();
  showTree(changed);

  const contentsModal=visit.panel==='contents' && !wideReader.matches;
  const drawerModal=visit.panel==='drawer' && !matchMedia('(min-width:1500px)').matches;
  const blocking=drawerModal || ['packs','search'].includes(visit.panel);
  for(const el of document.querySelectorAll('header, main, .botnav, #gutter')) el.inert=contentsModal||blocking;
  byId('rail').inert=blocking;
  byId('drawer').setAttribute('aria-modal',String(drawerModal));
  document.body.classList.toggle('panel-modal',blocking);
  if(visit.panel==='library') byId('libraryMenu').querySelector('a').focus({preventScroll:true});
}
function handleReaderClick(e){
  const el=e.target;
  const link=el.closest('#rail a[href^="#"],a[data-route],a[data-switch],a[data-resume],a[data-recent]');
  if(link){
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.defaultPrevented) return true;
    e.preventDefault();
    const d=link.dataset;
    const item=d.recent?recent.find(x=>x.route===d.recent):positions[d.resume||d.switch];
    if(item) resumeReading(item);
    else navigatePage(d.route??decodeURIComponent(link.hash.slice(1)));
    return true;
  }
  if(el.closest('#rail')) {
    if(el.closest('[data-close-contents]')) toggleTree();
    return true;
  }
  if(el.closest('[data-close-contents],#treeButton,#locationLabel')){ toggleTree(); return true; }
  if(el.closest('#libraryButton,#bookLabel')){ toggleLibrary(); return true; }
  const action=el.closest('.bn')?.dataset.bn;
  if(action==='library') navigatePage('');
  else if(action==='search') openPal();
  else if(action==='contents') toggleTree();
  else if(action==='saved'||el.closest('#savedButton')) navigatePage('saved');
  else if(visit.panel==='library' && !el.closest('header')) dismissPanel();
  else return false;
  return true;
}
function initLibrary(){
  new ResizeObserver(measureHeader).observe(document.querySelector('header'));
  for(const media of [wideReader,matchMedia('(min-width:1500px)')]){
    media.addEventListener('change',()=>updateReaderChrome(false));
  }
  window.addEventListener('scroll',scheduleReading,{passive:true});
  document.addEventListener('keydown',e=>{
    if(e.key!=='Tab' || !document.querySelector('body.tree-modal,body.panel-modal')) return;
    const container=byId(({contents:'rail',search:'palWrap',drawer:'drawer',packs:'packWrap'})[visit.panel]);
    if(!container) return;
    const controls=[...container.querySelectorAll('button:enabled,input,textarea,select,summary,a[href],[tabindex="0"]')].filter(x=>x.getClientRects().length);
    const first=controls[0],last=controls.at(-1);
    if(e.shiftKey && [first,container].includes(document.activeElement)){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && document.activeElement===last){ e.preventDefault(); first.focus(); }
  });
}
