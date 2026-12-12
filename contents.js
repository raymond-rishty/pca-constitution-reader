/* Contextual document navigation and reading position. */
(function(){
  let readingRef = null, readingBook = null, frame = 0;
  const safe = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const route = (book, ref) => '#'+encodeURIComponent(book)+'/'+encodeURIComponent(ref);
  const names = {front:'Preface & Principles', fog:'Form of Government', rod:'Rules of Discipline', dow:'Directory for Worship', appx:'Appendices'};
  function sectionsFor(book, item){
    const data=book==='wcf' ? window.WCF?.[item.ch]?.sections : pagedData(book)?.map[item.ch]?.sections;
    if(data) return data.filter(s=>s.ref).map(s=>({ref:String(s.ref), label:book==='bco-subject-index' ? String(s.blocks?.[0]?.[2]||s.ref).replace(/<[^>]*>/g,'') : String(s.ref)}));
    return (buildChapter(book,{ch:item.ch,part:item.part}).railSub||[]).map(ref=>({ref:String(ref),label:String(ref)}));
  }
  function canLinkSection(book, chapter, ref){
    const target=pagedRoute(book,ref);
    return String(target.ch)===String(chapter) && target.anchor===ref;
  }
  function scrollToActive(){
    const tree=document.querySelector('#rail .contents-tree');
    const active=tree?.querySelector('[aria-current="true"]')||tree?.querySelector('.chapter-current');
    if(!tree || !active || !tree.clientHeight) return;
    const top=active.getBoundingClientRect().top-tree.getBoundingClientRect().top+tree.scrollTop;
    if(top<tree.scrollTop || top>tree.scrollTop+tree.clientHeight-40) tree.scrollTop=Math.max(0,top-tree.clientHeight/3);
  }

  function renderContents(){
    const rail = document.getElementById('rail');
    if(!rail) return;
    if((view !== 'read' && view !== 'component') || !COMPONENTS[current]){ rail.innerHTML=''; return; }
    trackLocation();
    const book=current, component=COMPONENTS[book], scrolling=component.mode==='scroll';
    const chapter = view==='read' && !scrolling ? String(cur.o.ch) : null;
    let html = '<div class="contents-heading"><div><span class="contents-eyebrow">Explore</span><h2>Contents</h2></div><button class="contents-close" type="button" data-close-contents aria-label="Close contents">×</button></div>';
    html += '<a class="contents-document" href="#'+safe(encodeURIComponent(book))+'">'+safe(component.name)+'</a>';
    html += '<form class="contents-jump"><label for="contentsJump">Quick jump</label><div><input id="contentsJump" autocomplete="off" placeholder="'+(scrolling?'Question number':'Chapter or section')+'"><button type="submit">Go</button></div><span class="contents-error" role="status"></span></form>';
    html += '<nav class="contents-tree" aria-label="'+safe(component.name)+' contents">';
    if(scrolling){
      const groups=book==='wsc'?WSC_SECTIONS:WLC_SECTIONS;
      groups.forEach(([start,end,title])=>{
        const active=readingBook===book && +String(readingRef||'').replace('Q.','')>=+start && +String(readingRef||'').replace('Q.','')<=+end;
        html += '<details'+(active || (!readingRef && +start===1)?' open':'')+'><summary><span>'+safe(title)+'</span><small>Q. '+safe(start)+'–'+safe(end)+'</small></summary><ol>';
        for(let i=+start;i<=+end;i++) html += '<li><a href="'+route(book,'Q.'+i)+'" data-reading-ref="Q.'+i+'">Question '+i+'</a></li>';
        html += '</ol></details>';
      });
    } else {
      const spine=SPINE[book]||[];
      let part=null;
      spine.forEach(item=>{
        const p=item.part||'';
        if(p!==part){
          if(part!==null) html+=part ? '</details>' : '</div>';
          part=p;
          const partActive=spine.some(s=>String(s.ch)===chapter && (s.part||'')===p);
          html+=p ? '<details class="contents-part"'+(partActive?' open':'')+'><summary>'+safe(BCO_EDITION.component.parts?.[p]||names[p]||p)+'</summary>' : '<div class="contents-part">';
        }
        const id=String(item.ch), isCurrent=id===chapter;
        const title=(/^\d+$/.test(id)?'Chapter '+id+(item.title?' · '+item.title:''):(item.title||id));
        html+='<div class="contents-chapter"><a href="'+route(book,id)+'" data-book="'+safe(book)+'" data-ch="'+safe(id)+'"'+(isCurrent?' class="chapter-current" aria-current="location"':'')+'>'+safe(title)+'</a>';
        const sections=sectionsFor(book,item).filter(s=>canLinkSection(book,id,s.ref));
        if(sections.length){
          html+='<details class="contents-section-group"'+(isCurrent?' open':'')+'><summary>Sections</summary><ol class="contents-sections">'+sections.map(s=>'<li><a href="'+route(book,s.ref)+'" data-reading-ref="'+safe(s.ref)+'">'+safe(s.label)+'</a></li>').join('')+'</ol></details>';
        }
        html+='</div>';
      });
      if(part!==null) html+=part ? '</details>' : '</div>';
    }
    rail.innerHTML=html+'</nav>';
    rail.querySelector('.contents-jump').addEventListener('submit', function(e){
      e.preventDefault();
      const input=this.querySelector('input'), error=this.querySelector('.contents-error');
      let value=input.value.trim(), destination='';
      if(scrolling){
        const n=/^(?:q(?:uestion)?\.?\s*)?(\d+)$/i.exec(value);
        const max=book==='wsc'?107:196;
        if(n && +n[1]>=1 && +n[1]<=max) destination='Q.'+Number(n[1]);
      } else {
        value=value.replace(/^(?:chapter|ch\.?)\s*/i,'');
        const target=pagedRoute(book,value), entry=(SPINE[book]||[]).find(s=>String(s.ch)===String(target.ch));
        if(entry){
          if(!target.anchor || sectionsFor(book,entry).some(s=>s.ref===target.anchor)) destination=target.anchor||target.ch;
        }
      }
      if(!destination){ error.textContent='Enter a valid '+(scrolling?'question':'chapter or section')+'.'; input.setAttribute('aria-invalid','true'); return; }
      error.textContent=''; input.removeAttribute('aria-invalid');
      navigatePage(book+'/'+destination);
    });
    trackLocation();
    requestAnimationFrame(scrollToActive);
  }
  function trackLocation(){
    const label=document.getElementById('locationLabel');
    if(view!=='read'){
      readingBook=null; readingRef=null;
      if(label) label.textContent=view==='component' && COMPONENTS[current] ? COMPONENTS[current].name : '';
      return;
    }
    const nodes=document.querySelectorAll('#doc .prov[id]');
    let selected=nodes[0]||null;
    const threshold=(document.querySelector('header')?.getBoundingClientRect().height||54)+45;
    // Provisions are in document order. Avoid measuring every question or index entry on scroll.
    let lo=0, hi=nodes.length;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(nodes[mid].getBoundingClientRect().top<=threshold) lo=mid+1;
      else hi=mid;
    }
    if(lo) selected=nodes[lo-1];
    if(nodes.length && window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-2){
      const target=document.getElementById('p-'+(visit.target?.anchor||cur.o?.anchor||visit.route.split('/')[1]));
      selected=target && target.getBoundingClientRect().top>=threshold-45 ? target : nodes[nodes.length-1];
    }
    const previousRef=readingRef, previousBook=readingBook;
    readingBook=current; readingRef=selected?selected.id.slice(2):null;
    if(label){
      if(cur.mode==='scroll') label.textContent=readingRef ? readingRef.replace('Q.','Question ') : COMPONENTS[current].name;
      else { const head=document.querySelector('#doc h1')?.textContent || ''; const refLabel=current==='bco-subject-index' && selected ? selected.querySelector('.lead')?.textContent.trim().slice(0,70) : readingRef; label.textContent=head+(refLabel?' · '+refLabel:''); }
    }
    const rail=document.getElementById('rail');
    if(rail){
      const active=rail.querySelector('[data-reading-ref][aria-current="true"]');
      if(active && active.dataset.readingRef===readingRef) return;
      const next=readingRef && rail.querySelector('[data-reading-ref="'+CSS.escape(readingRef)+'"]');
      [active,next].filter(Boolean).forEach(a=>{
        const active=a.dataset.readingRef===readingRef;
        a.classList.toggle('here',active);
        if(active){ a.setAttribute('aria-current','true'); const group=a.closest('details'); if(group && (previousBook!==current || previousRef!==readingRef)) group.open=true; } else a.removeAttribute('aria-current');
      });
      if((previousBook!==current || previousRef!==readingRef) && document.body.classList.contains('tree-open')) requestAnimationFrame(scrollToActive);
    }
  }
  function currentReadingRoute(){
    if(view!=='read') return '';
    if(readingBook===current && readingRef && (cur.mode==='scroll' || canLinkSection(current,cur.o.ch,readingRef))) return current+'/'+readingRef;
    return current+'/'+(cur.o?.ch || '');
  }
  window.renderContents=renderContents;
  window.trackLocation=trackLocation;
  window.currentReadingRoute=currentReadingRoute;
  window.addEventListener('scroll',()=>{ if(!frame) frame=requestAnimationFrame(()=>{frame=0; trackLocation();}); },{passive:true});

})();
