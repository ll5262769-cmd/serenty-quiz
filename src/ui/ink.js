(function(UQ){
  const {node,button}=UQ.library.ui;
  const {uuid}=UQ.library;
  const {colors,course,label,eligible,validate}=UQ.passages;
  const short=m=>m.quote.slice(0,70)||'区域标记';
  const matches=(r,q)=>r.cid===q.cid&&r.id===q.id&&r.stem===q.stem;
  function panel(title){
    const d=node('dialog',null,'ser-dialog ink-panel'),head=node('div',null,'ink-row');
    head.append(node('b',title),button('关闭',()=>d.close()));
    d.append(head);document.body.append(d);d.onclose=()=>d.remove();d.showModal();
    return d;
  }
  function input(placeholder){
    const el=node('input');el.placeholder=placeholder;el.setAttribute('aria-label',placeholder);
    el.type='search';el.maxLength=150;return el;
  }
  function textRange(root,start,end){
    const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),r=new Range();
    let i=0,t,found=false;
    while((t=walk.nextNode())){
      const j=i+t.length;
      if(!found&&start>=i&&start<j){r.setStart(t,start-i);found=true}
      if(found&&end<=j){r.setEnd(t,end-i);return r}
      i=j;
    }
  }
  const norm=x=>Math.min(1,Math.max(0,x));
  function rect(bounds,r){
    const x=norm((r.left-bounds.left)/bounds.width),y=norm((r.top-bounds.top)/bounds.height);
    const w=norm((r.right-bounds.left)/bounds.width)-x,h=norm((r.bottom-bounds.top)/bounds.height)-y;
    return w>0&&h>0?[x,y,w,h]:null;
  }
  function boxes(root,r){
    const b=root.getBoundingClientRect();
    return Array.from(r.getClientRects(),x=>rect(b,x)).filter(Boolean);
  }
  function overlay(root,arr,color,id){
    for(const [x,y,w,h] of arr){
      const el=node('i',null,'ink-patch ink-'+color);
      Object.assign(el.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'});
      el.dataset.id=id;root.append(el);
    }
  }
  function center(body,r){
    const b=body.getBoundingClientRect();
    body.scrollTop+=r.top-b.top-body.clientHeight*.32;
    if(r.left<b.left||r.right>b.right)body.scrollLeft+=r.left-b.left-body.clientWidth*.12;
  }
  function mount({api,model,f,blob,body,dlg,signal,context,pages,pdf,doc,show,pinPage}){
    const article=body.querySelector('article'),blocks=article?[...article.querySelectorAll('p,h3,td')]:[];
    const pictures=article?[...article.querySelectorAll('img')]:[];
    const cid=course(model,f),origin=context.origin;
    const bar=node('div',null,'ink-bar'),tip=node('small'),head=dlg.querySelector('.read-head');
    tip.setAttribute('role','status');
    const mark=button('批注',()=>mode(bar.hidden?'text':''));
    const draw=button('框选',()=>mode(state==='area'?'text':'area'));
    const list=button('全部',openList),save=button('标亮',capture,'btn-primary');
    const stateApi={get selecting(){return state==='text'},get drawing(){return state==='area'},start,paint,release};
    const active=new Map(),rendered=new WeakMap();
    let state='',drag,focus,hash,frame=0,locked=false,verified=!f.ink?.length&&!context.target;
    const digest=()=>hash??=api.digest(blob,signal).catch(error=>{hash=null;throw error});
    let selected;
    let verificationFailed=false;
    const say=t=>tip.textContent=verificationFailed?'原件校验失败，已停用批注':t;
    const marks=()=>verified?f.ink||[]:[];
    const target=context.target;
    bar.hidden=true;bar.append(save,draw,list,button(pdf?'本页题目':'可见题目',nearby),tip);
    head.insertBefore(mark,head.querySelector('.pdf-counter')||head.querySelector('span'));
    body.before(bar);
    if(origin)mark.title='批注并关联题目';
    function mode(next){
      state=next;bar.hidden=!next;
      dlg.dataset.ink=next;mark.setAttribute('aria-expanded',String(!!next));
      draw.textContent=next==='area'?'选文':'框选';save.hidden=next==='area';
      say(next==='area'?(pdf?'拖动框选本页区域':'在插图上拖动框选'):'选择文字后点标亮，或按 Alt+H');
      if(!next){
        clearHold();selected=null;drag?.ghost?.remove();drag=null;
        body.querySelectorAll('.ink-layer').forEach(el=>el.remove());active.clear();
      }
      else if(pdf)body.querySelectorAll('.pdf-page canvas').forEach(c=>paint(c.parentElement));
    }
    function release(el){active.delete(el);rendered.delete(el)}
    function renderPage(el){
      // Raster tile changes and live zoom do not invalidate relative rectangles.
      if(!verified||rendered.get(el)===f.ink)return;
      rendered.set(el,f.ink);
      el.querySelectorAll('.ink-patch').forEach(n=>n.remove());
      for(const m of marks())if(m.page===+el.dataset.page)overlay(el,m.boxes,m.color,m.id);
    }
    function paint(el){
      if(!el.offsetWidth||signal.aborted)return;
      renderPage(el);
      let layer=el.querySelector('.ink-layer');
      if(layer){layer.style.setProperty('--ink-scale',el.getBoundingClientRect().width/+layer.dataset.width);return}
      if((state==='text'||focus?.page===+el.dataset.page)&&!active.has(el))layerFor(el);
    }
    async function layerFor(el){
      const ticket={};active.set(el,ticket);
      const ok=()=>!signal.aborted&&active.get(el)===ticket;
      try{
        const p=await doc.getPage(+el.dataset.page);if(!ok())return;
        const content=await p.getTextContent();if(!ok())return;
        if(!content.items.some(t=>t.str?.trim())||content.items.length>12000){
          if(f.page===+el.dataset.page&&state==='text')say('本页无可用文字层，请框选');
          return;
        }
        const layer=node('div',null,'ink-layer'),view=p.getViewport({scale:1});
        const rotation=view.rotation;
        const viewport=p.getViewport({scale:1,rotation:0});
        const engine=new pdf.TextLayer({container:layer,textContentSource:content,viewport});
        await engine.render();if(!ok())return;
        layer.dataset.width=view.width;
        const rotated=rotation===90||rotation===270;
        Object.assign(layer.style,{width:(rotated?view.height/view.width:1)*100+'%',height:(rotated?view.width/view.height:1)*100+'%',
          transform:({90:'rotate(90deg) translateY(-100%)',180:'translate(100%,100%) rotate(180deg)',270:'rotate(270deg) translateX(-100%)'})[rotation]||''});
        layer.style.setProperty('--ink-scale',el.getBoundingClientRect().width/view.width);
        el.append(layer);
        if(focus?.page===+el.dataset.page)preview(layer,focus);
      }catch(e){if(ok())say('文字层不可用，可框选')}
    }
    function articleRange(m){
      const block=blocks[m.page-1];
      if(!block||block.textContent.slice(m.start,m.end)!==m.quote)return;
      return textRange(block,m.start,m.end);
    }
    function redraw(){
      list.textContent='全部 '+marks().length;
      if(pdf){
        for(const el of body.querySelectorAll('.pdf-page canvas:not(.pdf-detail)'))renderPage(el.parentElement);
        return;
      }
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        if(signal.aborted)return;
        article.querySelectorAll('.ink-patch').forEach(n=>n.remove());
        const patches=[];
        for(const m of marks()){
          const img=pictures[m.image-1];
          if(img&&m.image){
            const r=img.getBoundingClientRect(),a=article.getBoundingClientRect();
            const values=m.boxes.map(([x,y,w,h])=>rect(a,{left:r.x+x*r.width,top:r.y+y*r.height,right:r.x+(x+w)*r.width,bottom:r.y+(y+h)*r.height})).filter(Boolean);
            patches.push([values,m.color,m.id]);
          }else{
            const r=articleRange(m);
            if(r)patches.push([boxes(article,r),m.color,m.id]);
          }
        }
        for(const [arr,color,id] of patches)overlay(article,arr,color,id);
      });
    }
    function preview(root,m){
      focus=null;
      const r=textRange(root,m.start,m.end);
      if(!r||r.toString()!==m.quote){say('原文定位已变化，请重新选择');return}
      center(body,r.getBoundingClientRect());
      const sel=getSelection();sel.removeAllRanges();sel.addRange(r);
      if(pdf)pinPage(m.page);selected=r.cloneRange();say('核对选中原文，点标亮后确认关联');
    }
    function locate(m){
      if(!verified)return;
      focus=m.id?null:m;
      selected=null;getSelection().removeAllRanges();
      if(pdf){
        const el=pages[m.page-1];if(!el)return say('页码无效');
        show(m.page);
        if(m.id){
          const box=m.boxes[0],r=el.getBoundingClientRect();
          if(box)center(body,{left:r.x+box[0]*r.width,right:r.x+(box[0]+box[2])*r.width,top:r.y+box[1]*r.height});
          pinPage(m.page);
          return;
        }
        const layer=el.querySelector('.ink-layer');
        if(layer)preview(layer,m);else paint(el);
      }else if(m.image){
        const img=pictures[m.image-1];if(img)center(body,img.getBoundingClientRect());
      }else if(articleRange(m)){
        if(!m.id)preview(blocks[m.page-1],m);
        else center(body,articleRange(m).getBoundingClientRect());
      }else say('原文位置已失效，请重新选择');
    }
    async function start(){
      redraw();
      if(origin||target)mode('text');
      if(!verified){
        try{
          const sha=await digest();if(signal.aborted)return;
          if(f.sha&&sha!==f.sha||target?.sha&&sha!==target.sha)throw Error();
          verified=true;redraw();
          if(target)locate(target);
        }catch{if(!signal.aborted){verified=false;verificationFailed=true;mode('text');bar.querySelectorAll('button').forEach(b=>b.disabled=true);UQ.passages.drop(f.id)}}
      }
    }
    const observe=new ResizeObserver(()=>{
      if(article)redraw();
      else for(const layer of body.querySelectorAll('.ink-layer'))layer.style.setProperty('--ink-scale',layer.parentElement.getBoundingClientRect().width/+layer.dataset.width);
    });
    observe.observe(article||body);
    if(article){
      article.addEventListener('load',redraw,{capture:true,signal});
      const style=new MutationObserver(redraw);
      style.observe(body,{attributes:true,attributeFilter:['style']});style.observe(dlg,{attributes:true,attributeFilter:['style']});
      signal.addEventListener('abort',()=>style.disconnect());
    }
    signal.addEventListener('abort',()=>{cancelAnimationFrame(frame);active.clear();observe.disconnect()});
    let draggingText=false;
    if(article){
      body.addEventListener('pointerdown',()=>{draggingText=true},{signal,passive:true});
      for(const type of ['pointerup','pointercancel'])document.addEventListener(type,()=>{
        if(!draggingText)return;
        draggingText=false;
        const s=getSelection();
        if(!state&&!s.isCollapsed&&body.contains(s.anchorNode)&&body.contains(s.focusNode))mode('text');
      },{signal,passive:true});
    }
    document.addEventListener('selectionchange',()=>{
      const s=getSelection();
      if(!s.isCollapsed&&s.rangeCount&&body.contains(s.anchorNode)&&body.contains(s.focusNode)){
        selected=s.getRangeAt(0).cloneRange();
        if(!pdf&&!state&&!draggingText)mode('text');
      }
      else if(document.activeElement===body&&s.isCollapsed)selected=null;
    },{signal});
    // Some WebViews never expose selection handles on a transparent PDF span.
    // In annotation mode only, let a stationary hold fall back to the text run.
    // A native selection, movement or a second contact always takes precedence.
    let hold;
    function clearHold(){clearTimeout(hold?.timer);hold=null}
    body.addEventListener('pointerdown',e=>{
      clearHold();
      if(!e.isPrimary||state!=='text'||e.pointerType!=='touch')return;
      const line=e.target.closest(pdf?'.ink-layer span':'p,h3,td');
      if(!line?.textContent.trim()||line.firstChild?.nodeType!==Node.TEXT_NODE)return;
      const run={x:e.clientX,y:e.clientY};
      hold=run;
      run.timer=setTimeout(()=>{
        if(hold!==run||state!=='text'||!line.isConnected||!getSelection().isCollapsed||document.querySelector('.ink-panel[open] textarea'))return;
        const r=document.createRange();
        r.setStart(line.firstChild,0);
        r.setEnd(line.firstChild,Math.min(4096,line.firstChild.length));
        const s=getSelection();s.removeAllRanges();s.addRange(r);
        selected=r.cloneRange();say('已选文字，点标亮保存');
      },560);
    },{passive:true,signal});
    body.addEventListener('pointermove',e=>{
      if(hold&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>8)clearHold();
    },{passive:true,signal});
    for(const event of ['pointerup','pointercancel','scroll'])body.addEventListener(event,clearHold,{signal,passive:true});
    signal.addEventListener('abort',clearHold);
    save.onmousedown=e=>e.preventDefault();
    function capture(){
      if(!verified)return say('正在核验原件或校验失败');
      const s=getSelection(),r=!s.isCollapsed&&s.rangeCount&&body.contains(s.anchorNode)?s.getRangeAt(0):selected;
      const owner=n=>(n.nodeType===1?n:n.parentElement)?.closest(pdf?'.ink-layer':'p,h3,td');
      if(!r||r.collapsed||!body.contains(r.startContainer)||!body.contains(r.endContainer))return say('请先选择文字');
      const root=owner(r.startContainer);
      if(!root||root!==owner(r.endContainer))return say(pdf?'请在单页内选择':'请在同一段落或表格单元中选择');
      const prefix=new Range();prefix.selectNodeContents(root);prefix.setEnd(r.startContainer,r.startOffset);
      const quote=r.toString(),start=prefix.toString().length;
      if(!quote.trim()||quote.length>4096)return say('请选择 1–4096 字正文');
      const arr=boxes(pdf?root.parentElement:root,r);
      if(!arr.length||arr.length>180)return say('请选择更短的可见段落');
      edit({page:pdf?+root.parentElement.dataset.page:blocks.indexOf(root)+1,start,end:start+quote.length,quote,boxes:arr});
    }
    dlg.addEventListener('keydown',e=>{
      if(e.altKey&&e.key.toLowerCase()==='h'){e.preventDefault();if(!state)mode('text');capture()}
      if(e.key==='Escape'&&state){e.preventDefault();e.stopImmediatePropagation();mode('');mark.focus()}
      if(state==='text'&&e.shiftKey&&['ArrowRight','ArrowLeft'].includes(e.key)&&e.target===body&&getSelection().modify){
        e.preventDefault();
        const s=getSelection(),root=pdf?pages[f.page-1].querySelector('.ink-layer span'):blocks.find(b=>b.textContent&&b.getBoundingClientRect().bottom>body.getBoundingClientRect().top);
        if(!root)return;
        if(!body.contains(s.anchorNode))s.collapse(root.firstChild,0);
        s.modify('extend',e.key==='ArrowRight'?'forward':'backward',e.ctrlKey?'word':'character');
      }
    },{capture:true,signal});
    // A short tap in annotation mode opens the marker without taking pointer
    // events away from text selection or normal document navigation.
    body.addEventListener('click',e=>{
      if(state!=='text'||!getSelection().isCollapsed||!verified||e.detail>1)return;
      const root=pdf?e.target.closest('.pdf-page'):article;
      if(!root)return;
      for(const patch of root.querySelectorAll('.ink-patch')){
        const b=patch.getBoundingClientRect();
        if(e.clientX>=b.left&&e.clientX<=b.right&&e.clientY>=b.top&&e.clientY<=b.bottom){
          const found=marks().find(m=>m.id===patch.dataset.id);
          if(found)edit(found);
          break;
        }
      }
    },{signal});
    dlg.addEventListener('cancel',e=>{if(state){e.preventDefault();e.stopImmediatePropagation();mode('')}},{capture:true,signal});
    body.addEventListener('pointerdown',e=>{
      if(state!=='area'||e.button||!e.isPrimary)return;
      const root=e.target.closest(pdf?'.pdf-page':'img');
      if(!root)return;
      e.preventDefault();root.setPointerCapture(e.pointerId);
      drag={root,x:e.clientX,y:e.clientY,id:e.pointerId};
    },{signal});
    function outline(e){
      if(!drag||drag.id!==e.pointerId)return;
      const {x,y,root}=drag;
      const box=rect(root.getBoundingClientRect(),{left:Math.min(x,e.clientX),right:Math.max(x,e.clientX),top:Math.min(y,e.clientY),bottom:Math.max(y,e.clientY)});
      drag.ghost?.remove();
      if(!box)return;
      const ghost=drag.ghost=node('i',null,'ink-draft'),r=root.getBoundingClientRect();
      Object.assign(ghost.style,{left:r.x+box[0]*r.width+'px',top:r.y+box[1]*r.height+'px',width:box[2]*r.width+'px',height:box[3]*r.height+'px'});
      dlg.append(ghost);return box;
    }
    body.addEventListener('pointermove',outline,{signal});
    body.addEventListener('pointercancel',()=>{drag?.ghost?.remove();drag=null},{signal});
    body.addEventListener('pointerup',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const box=outline(e),{root,x,y}=drag;drag.ghost?.remove();drag=null;
      if(!box||Math.abs(e.clientX-x)<6||Math.abs(e.clientY-y)<6)return say('请框选较大区域');
      edit({page:pdf?+root.dataset.page:1,...(pdf?{}:{image:pictures.indexOf(root)+1}),start:0,end:0,quote:'',boxes:[box]});
    },{signal});
    function nearby(){
      const d=panel(pdf?'本页关联题':'可见段落关联题');
      const viewport=body.getBoundingClientRect(),rows=new Set();
      const visible=el=>{
        if(!el)return false;
        const r=el.getBoundingClientRect();
        return r.width>0&&r.bottom>viewport.top&&r.top<viewport.bottom&&r.left<viewport.right&&r.right>viewport.left;
      };
      for(const m of marks()){
        const el=pdf?pages[m.page-1]:m.image?pictures[m.image-1]:blocks[m.page-1];
        if(!visible(el))continue;
        for(const ref of m.refs){
          if(cid!==ref.cid||rows.has(ref.id))continue;
          rows.add(ref.id);
          d.append(button(label(f,m)+' · '+ref.stem.slice(0,100),async()=>{
            const all=await context.questions(cid).catch(()=>[]);
            if(!d.open)return;
            if(!all.some(q=>matches(q,ref))){d.append(node('small','题目已变更，请在全部批注中重新关联'));return}
            stateApi.destination=ref;d.close();dlg.close();
          }));
        }
      }
      if(!rows.size)d.append(node('p','当前未见关联题目。选择原文或框选后，在批注中添加关联。'));
    }
    function openList(){
      const d=panel('本书批注'),filter=input('筛选原文或笔记'),rows=node('div',null,'ink-rows');
      d.append(filter,rows);
      let limit=40;
      function render(){
        rows.replaceChildren();
        const shown=marks().filter(m=>(m.quote+' '+m.note).includes(filter.value.trim())).sort((a,b)=>a.page-b.page||a.start-b.start);
        if(!shown.length)rows.append(node('p','暂无批注。选中文字后点「标亮」，扫描页可用「框选」。'));
        for(const m of shown.slice(0,limit)){
          const row=node('div',null,'ink-row');
          const go=button(label(f,m)+' · '+short(m)+(m.note?' · '+m.note.slice(0,48):'')+(m.refs.length?' · 关联 '+m.refs.length+' 题':''),()=>{d.close();locate(m)});
          go.classList.add('ink-link','ink-'+m.color);
          row.append(go,button('编辑',()=>{d.close();edit(m)}));rows.append(row);
        }
        if(shown.length>limit)rows.append(button('继续显示',()=>{limit+=40;render()}));
      }
      filter.oninput=render;render();
    }
    async function edit(source){
      if(!verified||locked)return;
      const m={v:1,id:uuid(),note:'',color:0,refs:[],...structuredClone(source)};
      const d=panel(label(f,m)+' · '+(m.quote?'荧光笔':'区域标记')),palette=node('div',null,'ink-row');
      const note=node('textarea'),message=node('small'),refs=node('div',null,'ink-rows');
      note.placeholder='添加笔记（可选）';note.setAttribute('aria-label','批注笔记');note.maxLength=1500;note.value=m.note;
      const filter=input('按题号或题干手工关联'),results=node('div',null,'ink-rows');
      const footer=node('div',null,'ink-row');
      const showRefs=()=>{
        refs.replaceChildren();
        for(const ref of m.refs){
          const item=node('div',null,'ink-row');
          const go=button('回到题目 · '+ref.stem.slice(0,60),async()=>{
            if(locked)return;
            if(!source.refs?.some(a=>matches(a,ref))){message.textContent='请先保存关联';return}
            if(ref.cid!==cid||!questions.some(q=>matches(q,ref))){message.textContent='题目或课程已变更，请重新关联';return}
            stateApi.destination=ref;d.close();dlg.close();
          });go.classList.add('ink-link');
          item.append(go,button('解除',()=>{m.refs.splice(m.refs.indexOf(ref),1);showRefs();search()}));
          refs.append(item);
        }
      };
      const link=q=>{
        if(m.refs.length>=64){message.textContent='单条批注最多关联 64 题';return}
        m.refs.push({cid:q.cid,id:q.id,stem:q.stem});showRefs();filter.value='';search();
      };
      let questions=[];
      function search(){
        results.replaceChildren();
        const term=filter.value.trim().toLowerCase();
        const options=term?questions.filter(q=>(q.num+' '+q.id+' '+q.stem).toLowerCase().includes(term)):origin?[origin]:[];
        for(const q of options.filter(q=>!m.refs.some(a=>matches(a,q))).slice(0,12)){
          const el=button((q===origin?'关联当前题':'关联')+' · '+(q.wrong?'错题 · ':'')+(q.num||q.id)+' · '+q.stem.slice(0,90),()=>link(q));
          el.classList.add('ink-link');results.append(el);
        }
        if(term&&!options.length)results.append(node('small','同课程没有匹配题目'));
      }
      filter.oninput=search;
      async function commit(remove){
        if(locked)return;
        locked=true;d.oncancel=e=>e.preventDefault();
        for(const el of d.querySelectorAll('button,input,textarea'))el.disabled=true;
        const old=f.ink,oldSha=f.sha;
        try{
          m.note=note.value.trim();
          const sha=await digest();signal.throwIfAborted();
          if(f.sha&&sha!==f.sha)throw Error('原件不一致，请重新关联原件');
          const next=(old||[]).filter(a=>a.id!==m.id);
          if(!remove)next.push(m);
          try{validate({...f,ink:next})}catch{throw Error('批注无效或容量已满，请检查内容并精简后保存')}
          f.sha=sha;f.ink=next;
          await api.save();
          selected=null;getSelection().removeAllRanges();redraw();d.close();mode('text');
          say(remove?'已删除':m.refs.length?'已保存 · 已关联 '+m.refs.length+' 题':'已保存批注');
        }catch(e){
          f.ink=old;f.sha=oldSha;await api.save().catch(()=>{});
          message.textContent=e.message||'无法保存，请检查空间';
          for(const el of d.querySelectorAll('button,input,textarea'))el.disabled=false;
        }finally{locked=false;d.oncancel=null}
      }
      function choose(i){
        m.color=i;
        [...palette.children].forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)));
      }
      colors.forEach((name,i)=>{const el=button(name,()=>choose(i));el.classList.add('ink-'+i);palette.append(el)});
      choose(m.color);
      footer.append(button('保存批注',()=>commit(false),'btn-primary'),button('取消',()=>d.close()));
      if(source.id)footer.append(button('删除批注',async()=>{
        if(await UQ.controls.confirm('删除这条批注及其关联？'))commit(true);
      }));
      d.append(node('blockquote',m.quote||'仅标记所框区域，未识别文字'),palette,note,refs,filter,results,message,footer);
      showRefs();search();
      try{
        questions=await context.questions(cid);
        if(!questions.length)message.textContent='请在资料库中关联题库后再选题';
        if(d.open)search();
      }catch{message.textContent='暂时无法读取题库，仍可保存批注'}
    }
    return stateApi;
  }

  async function fromCard({store,origin,questions,jump,openLibrary,toast}){
    const api=UQ.library.create(store),model=await api.load();
    const files=model.files.filter(f=>eligible(f)&&course(model,f)===origin.cid);
    const d=panel('教材 · '+(origin.num||origin.id)),bound=node('div',null,'ink-rows'),found=node('div',null,'ink-rows');
    const term=input('输入教材原文检索'),hint=node('small'),row=node('div',null,'ink-row');
    const picker=node('select');picker.setAttribute('aria-label','手工选择教材');
    for(const f of files)picker.add(new Option(f.name,f.id));
    let generation=0,to;
    function read(f,target){
      generation++;UQ.passages.stop();
      UQ.readDoc(api,model,f,dest=>{
        UQ.passages.schedule(store,model,origin.cid);
        if(dest){to=dest;d.close()}else{linked();search()}
      },{origin,target,questions});
    }
    function linked(){
      bound.replaceChildren();
      for(const f of files)for(const m of f.ink||[]){
        if(m.refs.some(r=>matches(r,origin)))bound.append(button(f.name+' · '+label(f,m)+' · '+short(m)+' '+m.note.slice(0,32),()=>read(f,m)));
      }
    }
    async function search(){
      const id=++generation,manual=term.value.trim();
      found.replaceChildren();hint.textContent='查找本地原文…';
      const data=await UQ.passages.find(files,origin,manual,()=>id===generation&&d.open);
      if(!data||id!==generation||!d.open)return;
      const {hits,missing,partial}=data;
      let notes=0;
      if(manual)for(const f of files)for(const m of f.ink||[]){
        if(notes>=12||!m.note.includes(manual))continue;
        const b=button(f.name+' · '+label(f,m)+' · 笔记「'+m.note.slice(0,90)+'」',()=>read(f,m));
        b.classList.add('ink-link');found.append(b);notes++;
      }
      hint.textContent=(hits.length||notes?(manual?'本地命中':'候选 · 核对原文后手动确认'):(manual?'未找到原文':'暂无可靠候选，可手工选书'))+
        (missing?' · '+missing+' 份待索引或仅可手工定位':'')+(partial?' · 含扫描件或部分索引':'')+(model.prefs.pauseInk?' · 索引暂停中':'');
      for(const h of hits){
        const el=button(h.f.name+' · '+label(h.f,h)+(h.section?' · '+h.section:'')+'\n'+h.reason+'命中「'+h.quote+'」'+(h.marked?' · 已标亮':'')+'\n'+h.excerpt,()=>read(h.f,h));
        el.classList.add('ink-link');found.append(el);
      }
    }
    term.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)search()};
    term.oninput=()=>{generation++;found.replaceChildren();hint.textContent='按搜索核对原文'};
    row.append(term,button('搜索',search));
    d.append(node('blockquote',origin.stem),bound,row,hint,found);
    if(files.length){
      const pick=node('div',null,'ink-row');
      pick.append(picker,button('打开教材',()=>read(files.find(x=>x.id===picker.value))));d.append(pick);
    }
    d.append(button('管理课程资料',()=>{to='library';d.close()}));
    d.addEventListener('close',()=>{
      generation++;api.close();
      if(to==='library')openLibrary();
      else if(to&&!matches(to,origin))jump(to).catch(e=>toast(e.message));
    });
    linked();search();UQ.passages.schedule(store,model,origin.cid);
  }
  UQ.ink={mount,fromCard};
})(window.UQ);
