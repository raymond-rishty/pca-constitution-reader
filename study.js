/* Personal study tools. The reader owns navigation and drawer rendering. */
(function(){
  const KEY='pcacon.study.v1';
  let data={bookmarks:[],highlights:[]};
  try { const v=JSON.parse(localStorage.getItem(KEY)); if(v && Array.isArray(v.bookmarks) && Array.isArray(v.highlights)) data=v; } catch(_) {}
  const persist=()=>{ try { localStorage.setItem(KEY,JSON.stringify(data)); } catch(_) {} };
  const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const key=(book,ref)=>book+'|'+ref;
  window.isBookmarked=(ref,book)=>data.bookmarks.some(x=>x.ref===ref && x.book===(book||current));
  function label(book,ref){ return ((COMPONENTS[book]||{}).abbr||book.toUpperCase())+' '+ref; }
  function textOf(prov){ const c=prov.cloneNode(true); c.querySelectorAll('.study-actions,.study-preview,.n,.sig-inline,.ptag,.proofs,.pf-toggle,.pf-more,sup.pf').forEach(x=>x.remove()); return c.textContent.replace(/\s+/g,' ').trim(); }
  function link(book,ref){ return appURL()+'#'+book+'/'+encodeURIComponent(ref); }
  function jump(book,ref){ if(!COMPONENTS[book]) return; navigatePage(book+'/'+ref); }
  function refreshSaved(){ if(visit.route==='saved') document.getElementById('doc').innerHTML=renderSaved(); }
  function noteBook(n,ref){ return n.book || (/^Q\./i.test(ref)?null:/^\d+\.\d+/.test(ref)?'wcf':'bco'); }
  function entries(){
    const list=[];
    data.bookmarks.forEach((x,i)=>list.push({...x,type:'Bookmark',index:i}));
    data.highlights.forEach((x,i)=>list.push({...x,type:'Highlight',index:i}));
    Object.entries(NOTES).forEach(([ref,notes])=>notes.forEach((n,i)=>list.push({book:noteBook(n,ref),ref,text:n.text,type:'Note',index:i,when:n.when})));
    return list;
  }
  window.renderSaved=function(){
    const items=entries();
    return `<div class="landing study-saved"><p class="kicker">Your study</p><h1>Saved</h1><p class="subtitle">Bookmarks, highlights, and notes stored in this browser.</p>${items.length?`<div class="study-saved-list">${items.map(x=>`<article class="study-card"><div class="study-card-head"><span>${safe(x.type)}${x.when?' · '+safe(x.when):''}</span><button class="study-remove" data-type="${x.type}" data-ref="${safe(x.ref)}" data-index="${x.index}" aria-label="Remove ${x.type.toLowerCase()}">Remove</button></div><strong>${safe(x.book?label(x.book,x.ref):x.ref+' · book unspecified')}</strong>${x.text?`<p>${safe(x.text)}</p>`:''}<div class="study-card-links">${x.book?`<button data-study-jump="${safe(x.book)}" data-ref="${safe(x.ref)}">Open passage →</button>`:`<button data-study-jump="wsc" data-ref="${safe(x.ref)}">Open WSC →</button> <button data-study-jump="wlc" data-ref="${safe(x.ref)}">Open WLC →</button>`}</div></article>`).join('')}</div>`:'<p class="study-empty">Nothing saved yet. Open the actions beside a provision to bookmark it, add a note, or highlight selected text.</p>'}</div>`;
  };
  // Positions are offsets in the source text, excluding reader controls.
  function textNodes(prov){
    const walker=document.createTreeWalker(prov,NodeFilter.SHOW_TEXT,{acceptNode:n=>
      n.parentElement.closest('.study-actions,.study-preview,.n,.sig-inline,.ptag,.pf-toggle,.proofs,sup')?
        NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
    const nodes=[];
    let text='';
    while(walker.nextNode()){
      const node=walker.currentNode;
      nodes.push({node,start:text.length});
      text+=node.nodeValue;
    }
    return {nodes,text};
  }
  function markHighlights(prov,book,ref){
    const list=data.highlights.filter(x=>x.book===book && x.ref===ref);
    if(!list.length) return;
    for(const el of prov.querySelectorAll('mark.study-highlight')) el.replaceWith(...el.childNodes);
    const {nodes,text}=textNodes(prov);
    const ranges=list.map(h=>{
      const start=Number.isInteger(h.start) && text.startsWith(h.text,h.start)?h.start:text.indexOf(h.text);
      return {start,end:start+h.text.length};
    }).filter(h=>h.start>=0).sort((a,b)=>a.start-b.start);
    const merged=[];
    for(const range of ranges){
      const last=merged.at(-1);
      if(last && last.end>=range.start) last.end=Math.max(last.end,range.end);
      else merged.push(range);
    }
    for(const h of merged.reverse()) for(const {node,start} of nodes){
      const a=Math.max(0,h.start-start), b=Math.min(node.length,h.end-start);
      if(a>=b) continue;
      const range=document.createRange();
      range.setStart(node,a); range.setEnd(node,b);
      const mark=document.createElement('mark');
      mark.className='study-highlight';
      range.surroundContents(mark);
    }
  }
  let lastSelection=null;
  const toolbar=document.createElement('div');
  toolbar.className='selection-tools';
  toolbar.hidden=true;
  toolbar.setAttribute('role','group');
  toolbar.setAttribute('aria-label','Selected text');
  toolbar.innerHTML='<button data-selection="copy">Copy</button><button data-selection="highlight">Highlight</button><button data-selection="note">Add note</button><button data-selection="close" aria-label="Dismiss selection">×</button>';
  document.body.append(toolbar);
  toolbar.addEventListener('pointerdown',e=>e.preventDefault());
  toolbar.addEventListener('click',async e=>{
    const action=e.target.dataset.selection;
    if(!action || !lastSelection) return;
    const {text,ref}=lastSelection;
    const provision=document.getElementById('p-'+ref);
    if(action==='copy'){
      try{ await navigator.clipboard.writeText(text); }
      catch(_){ e.target.textContent='Copy unavailable'; return; }
    } else if(action==='highlight'){
      provision?.querySelector('[data-study-action=highlight]')?.click();
    } else if(action==='note'){
      openPanel('drawer',{ref,tab:'notes'});
      const input=document.querySelector('#dBody .note-input');
      if(input && !input.value) input.value='“'+text+'”\n\n';
    }
    window.getSelection()?.removeAllRanges();
    toolbar.hidden=true;
    lastSelection=null;
  });
  document.addEventListener('selectionchange',()=>{
    const selection=window.getSelection();
    toolbar.hidden=true;
    if(!selection || selection.isCollapsed || !selection.rangeCount || visit?.panel) return;
    const range=selection.getRangeAt(0);
    const prov=range.startContainer.parentElement?.closest('#doc .prov[id]');
    if(!prov || !prov.contains(range.endContainer)) return;
    const {nodes,text}=textNodes(prov);
    const start=nodes.find(x=>x.node===range.startContainer);
    const end=nodes.find(x=>x.node===range.endContainer);
    if(!start || !end) return;
    const offset=start.start+range.startOffset;
    lastSelection={book:current,ref:prov.id.slice(2),start:offset,text:text.slice(offset,end.start+range.endOffset)};
    toolbar.hidden=!lastSelection.text.trim();
  });
  window.enhanceStudy=function(){
    toolbar.hidden=true;
    lastSelection=null;
    if(view!=='read') return;
    document.querySelectorAll('#doc .prov[id]').forEach(prov=>{
      if(prov.querySelector('.study-actions')) return;
      const ref=prov.id.slice(2), book=current;
      markHighlights(prov,book,ref);
      const actions=document.createElement('details'); actions.className='study-actions';
      actions.innerHTML=`<summary aria-label="Actions for ${safe(label(book,ref))}">•••</summary><div class="study-menu"><button data-study-action="bookmark">${isBookmarked(ref,book)?'Remove bookmark':'Bookmark'}</button><button data-study-action="note">Add note</button><button data-study-action="highlight">Highlight selection</button><button data-study-action="copy">Copy passage</button><button data-study-action="share">Share passage</button><button data-study-action="study">Study &amp; citations</button></div>`;
      actions.classList.toggle('bookmarked',isBookmarked(ref,book));
      actions.addEventListener('toggle',()=>{
        if(!actions.open) return;
        document.querySelectorAll('.study-actions[open]').forEach(el=>{ if(el!==actions) el.open=false; });
        const menu=actions.querySelector('.study-menu');
        menu.classList.toggle('above',innerHeight-actions.getBoundingClientRect().bottom<menu.offsetHeight+65 && actions.getBoundingClientRect().top>menu.offsetHeight+80);
      });
      prov.append(actions);
    });
  };
  document.addEventListener('click',async e=>{
    const remove=e.target.closest('.study-remove'); if(remove){ const i=Number(remove.dataset.index),type=remove.dataset.type; if(type==='Note'){const a=NOTES[remove.dataset.ref]; if(a){a.splice(i,1);if(!a.length) delete NOTES[remove.dataset.ref];saveNotes();}} else {const a=type==='Bookmark'?data.bookmarks:data.highlights;a.splice(i,1);persist();}refreshSaved();return;}
    const go=e.target.closest('[data-study-jump]'); if(go){e.stopPropagation();jump(go.dataset.studyJump,go.dataset.ref);return;}
    const action=e.target.closest('[data-study-action]'); if(!action){ if(e.target.closest('.study-actions')) e.stopPropagation(); else document.querySelectorAll('.study-actions[open]').forEach(x=>x.open=false); return; }
    e.stopImmediatePropagation(); const prov=action.closest('.prov'),ref=prov.id.slice(2),book=current,kind=action.dataset.studyAction;
    if(kind==='bookmark'){const idx=data.bookmarks.findIndex(x=>key(x.book,x.ref)===key(book,ref));if(idx<0)data.bookmarks.push({book,ref});else data.bookmarks.splice(idx,1);persist();action.textContent=idx<0?'Remove bookmark':'Bookmark';
      action.closest('details').classList.toggle('bookmarked',idx<0);}
    else if(kind==='note'||kind==='study'){openPanel('drawer',{ref,tab:kind==='note'?'notes':undefined});}
    else if(kind==='copy'){const value=label(book,ref)+'. '+textOf(prov);try{await navigator.clipboard.writeText(value);action.textContent='Copied';}catch(_){action.textContent='Copy unavailable';}}
    else if(kind==='share'){const status=await shareData({title:label(book,ref),text:label(book,ref),url:link(book,ref)});if(status==='copied')action.textContent='Link copied';else if(status==='fail')action.textContent='Share unavailable';}
    else if(kind==='highlight'){const selection=window.getSelection(); const text=lastSelection && lastSelection.book===book && lastSelection.ref===ref ? lastSelection.text : ''; if(!text){action.textContent='Select passage text first';return;} data.highlights.push({...lastSelection});persist();selection?.removeAllRanges();lastSelection=null;markHighlights(prov,book,ref);action.textContent='Highlighted';}
    if(['note','study','bookmark','highlight'].includes(kind)) action.closest('details').open=false;
  },true);
})();
