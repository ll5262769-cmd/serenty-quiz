(function(UQ){
  const {bytes,kind,group,safe,uuid}=UQ.library;
  const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el};
  const button=(text,fn,cls='btn-soft')=>{const el=node('button',text,cls);el.type='button';el.onclick=fn;return el};
  const size=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB';
  let pdfPromise;
  function pdfModule(){
    if(!pdfPromise)pdfPromise=(async()=>{
      const code=id=>URL.createObjectURL(new Blob([Uint8Array.from(atob(document.getElementById(id).textContent),x=>x.charCodeAt(0))],{type:'text/javascript'}));
      const url=code('pdf-code');
      try{const pdf=await import(url);pdf.GlobalWorkerOptions.workerSrc=code('pdf-worker');return pdf}
      finally{URL.revokeObjectURL(url)}
    })();
    return pdfPromise;
  }
  function xml(data){
    if(!data)return null;
    const text=fflate.strFromU8(data);
    if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('不支持外部实体');
    const doc=new DOMParser().parseFromString(text,'application/xml');
    if(doc.querySelector('parsererror'))throw Error('文档内容不可解析');
    return doc;
  }
  const tags=(root,tag)=>Array.from(root?.getElementsByTagNameNS('*',tag)||[]);
  function office(data,ext,body,urls){
    let total=0,count=0;
    const files=fflate.unzipSync(data,{filter:e=>{
      if(!/^(word\/(document\.xml|_rels\/document\.xml\.rels|media\/[\w.-]+\.(png|jpe?g))|xl\/(workbook|sharedStrings|worksheets\/sheet\d+)\.xml)$/i.test(e.name))return false;
      if(++count>60||(total+=e.originalSize)>24*1048576||e.originalSize>10*1048576)throw Error('文档过大，请用系统应用查看');
      return true;
    }});
    if(ext==='docx'){
      const doc=xml(files['word/document.xml']);
      if(!doc)throw Error('未找到正文');
      const root=tags(doc,'body')[0]||doc.documentElement,article=node('article',null,'reader-text');
      let n=0;
      const pictures=new Map(),resolved=new Map();
      const rels=xml(files['word/_rels/document.xml.rels']);
      for(const rel of tags(rels,'Relationship')){
        const target=rel.getAttribute('Target')||'';
        if(!rel.hasAttribute('TargetMode')&&/^media\/[\w.-]+\.(png|jpe?g)$/i.test(target))pictures.set(rel.getAttribute('Id'),'word/'+target);
      }
      function insertImages(el,parent){
        for(const blip of tags(el,'blip')){
          const path=pictures.get(blip.getAttribute('r:embed')),data=path&&files[path];
          if(!data)continue;
          const png=data[0]===137&&data[1]===80&&data[2]===78&&data[3]===71;
          if(!png&&!(data[0]===255&&data[1]===216))continue;
          if(!resolved.has(path)){
            const src=URL.createObjectURL(new Blob([data],{type:png?'image/png':'image/jpeg'}));
            urls.push(src);resolved.set(path,src);
          }
          const img=node('img');img.loading='lazy';img.decoding='async';img.alt='文档插图';img.src=resolved.get(path);parent.append(img);
        }
      }
      const para=p=>tags(p,'t').map(t=>t.textContent).join('');
      for(const element of root.children){
        if(++n>12000)throw Error('预览段落过多，请使用系统应用');
        if(element.localName==='p'){
          const title=tags(element,'pStyle')[0]?.getAttribute('w:val')||'';
          article.append(node(/^(Heading|标题)[1-4]/i.test(title)?'h3':'p',para(element)));insertImages(element,article);
        }else if(element.localName==='tbl'){
          const table=node('table',null,'reader-table');
          for(const tr of tags(element,'tr')){
            const row=table.insertRow();for(const cell of tags(tr,'tc')){const td=row.insertCell();td.textContent=para(cell);insertImages(cell,td)}
          }
          article.append(table);
        }
      }
      body.append(article);
    }else{
      const keys=Object.keys(files).filter(s=>s.startsWith('xl/worksheets/')).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
      if(!keys.length)throw Error('未找到工作表');
      const titles=tags(xml(files['xl/workbook.xml']),'sheet').map(s=>s.getAttribute('name'));
      const strings=tags(xml(files['xl/sharedStrings.xml']),'si').map(x=>x.textContent);
      const bar=node('div',null,'ser-actions'),table=node('table',null,'reader-table');
      body.append(bar,table);let page=0,rows;
      function render(){
        bar.replaceChildren();table.replaceChildren();
        keys.forEach((key,i)=>bar.append(button((titles[i]||'表 '+(i+1)),()=>load(key))));
        if(page>0)bar.append(button('上一页',()=>{page--;render()}));
        if((page+1)*150<rows.length)bar.append(button('下一页',()=>{page++;render()}));
        bar.append(node('small','第 '+(page+1)+' 页 · 共 '+rows.length+' 行'));
        for(const row of rows.slice(page*150,page*150+150)){
          const tr=table.insertRow();let col=0;
          for(const c of tags(row,'c')){
            const ref=(c.getAttribute('r')||'').match(/^[A-Z]+/)?.[0]||'';
            const idx=[...ref].reduce((n,a)=>26*n+a.charCodeAt(0)-64,0);
            if(idx>150||col>=150){tr.insertCell().textContent='… 仅预览前 150 列';break}
            while(col<idx-1){tr.insertCell();col++}
            const val=tags(c,'v')[0]?.textContent||tags(c,'is')[0]?.textContent||'';
            tr.insertCell().textContent=c.getAttribute('t')==='s'?strings[Number(val)]||'':val;col++;
          }
        }
      }
      function load(key){page=0;rows=tags(xml(files[key]),'row');render()}
      load(keys[0]);
    }
  }
  // Index the same paragraphs and table cells as the DOCX preview. Ignore binary media.
  async function paragraphs(blob,signal){
    const data=await bytes(blob);
    signal.throwIfAborted();
    const files=await new Promise((resolve,reject)=>{
      const abort=()=>{task();reject(Error('已暂停'))};
      const task=fflate.unzip(data,{filter:e=>e.name==='word/document.xml'&&e.originalSize<=6*1048576},(err,files)=>{
        signal.removeEventListener('abort',abort);err?reject(err):resolve(files);
      });
      signal.addEventListener('abort',abort,{once:true});
    });
    const doc=xml(files['word/document.xml']);
    if(!doc)throw Error('正文过大或缺失');
    const root=tags(doc,'body')[0]||doc.documentElement,lines=[];
    const add=(p,heading=false)=>lines.push({heading,text:tags(p,'t').map(t=>t.textContent).join('')});
    let n=0;
    for(const el of root.children){
      if(++n%80===0){await new Promise(r=>setTimeout(r,12));signal.throwIfAborted()}
      if(n>12000||lines.length>16000)break;
      if(el.localName==='p')add(el,/^(Heading|标题)[1-4]/i.test(tags(el,'pStyle')[0]?.getAttribute('w:val')||''));
      if(el.localName==='tbl')for(const tr of tags(el,'tr'))for(const cell of tags(tr,'tc'))add(cell);
    }
    return lines;
  }
  UQ.readerSource={pdfModule,paragraphs};
  async function reader(api,model,f,returnView,context={}){
    const dlg=node('dialog',null,'ser-dialog reading');
    dlg.innerHTML=`<div class="read-head ser-actions"><button class="btn-soft">‹ 资料库</button><b></b><span></span></div>
    <div class="ser-actions read-tools">
      <select aria-label="界面"><option value="">跟随应用</option><option value="light">浅色界面</option><option value="dark">深色界面</option></select>
      <select aria-label="页面背景"><option value="source">原稿</option><option value="paper">暖白</option><option value="carbon">夜炭</option><option value="green">灰绿</option><option value="parchment">羊皮纸</option></select>
      <button class="btn-soft">−</button><button class="btn-soft">适宽</button><button class="btn-soft">＋</button>
    </div><div tabindex="0" class="reading-area">正在打开…</div>`;
    document.body.append(dlg);dlg.showModal();
    const [theme,paper]=dlg.querySelectorAll('select'),[back,minus,fit,plus]=dlg.querySelectorAll('button');
    const body=dlg.querySelector('.reading-area'),tools=dlg.querySelector('.read-tools'),status=dlg.querySelector('span');
    dlg.querySelector('b').textContent=f.name;
    if(context.origin)back.textContent='‹ 返回';
    back.onclick=()=>dlg.close();
    let ink,scale=f.zoom||1,task,url,timer,ready=false,controller=new AbortController();
    const ext=kind(f.name),format=group(f.name);
    if(format==='xlsx'||format==='media'){minus.hidden=plus.hidden=fit.hidden=true}
    const settings=model.prefs,urls=[];
    const findBar=node('div',null,'ser-actions find-bar');
    const query=node('input'),result=node('small'),hitPages=[];
    query.type='search';query.placeholder='搜索文档';query.setAttribute('aria-label','搜索文档');
    result.setAttribute('role','status');
    let generation=0,hit=-1,provider=null;
    const openSearch=button('查找',()=>{findBar.hidden=false;query.focus();query.select()});
    const prevHit=button('上一处',()=>move(-1)),nextHit=button('下一处',()=>move(1));
    const closeFind=button('关闭',()=>{generation++;findBar.hidden=true;openSearch.focus()});
    function move(step){
      if(!hitPages.length)return;
      hit=(hit+hitPages.length+step)%hitPages.length;
      const item=hitPages[hit];item.go();
      result.textContent=(hit+1)+' / '+hitPages.length+' · '+item.label;
    }
    const startFind=async()=>{
      const token=++generation;
      hit=-1;hitPages.length=0;result.textContent='';
      const needle=query.value.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
      if(!needle||!provider)return;
      try{
        await provider(needle,()=>token===generation&&dlg.open);
        if(token!==generation||!dlg.open)return;
        if(hitPages.length)move(1);else if(!result.textContent)result.textContent='未找到匹配内容';
      }catch(e){if(token===generation)result.textContent='无法完成检索'}
    };
    query.oninput=()=>{generation++;hitPages.length=0;result.textContent=''};
    findBar.hidden=true;findBar.append(query,button('搜索',startFind),prevHit,nextHit,result,closeFind);
    body.before(findBar);
    dlg.addEventListener('keydown',e=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'&&provider){e.preventDefault();openSearch.click()}
      if(!findBar.hidden&&e.key==='Escape'){e.preventDefault();closeFind.click()}
      if(e.target===query&&e.key==='Enter'&&!e.isComposing){e.preventDefault();hitPages.length?move(e.shiftKey?-1:1):startFind()}
      e.stopPropagation();
    });
    function bindArticleSearch(){
      provider=async (needle,active)=>{
        const walk=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);
        let t;
        while((t=walk.nextNode())&&active()&&hitPages.length<1000){
          const text=t.nodeValue,lower=text.toLowerCase(),term=query.value.trim().toLowerCase();
          if(!term)break;
          for(let i=lower.indexOf(term);i>=0&&hitPages.length<1000;i=lower.indexOf(term,i+term.length)){
            const range=new Range();range.setStart(t,i);range.setEnd(t,Math.min(text.length,i+term.length));
            hitPages.push({label:text.slice(Math.max(0,i-6),i+term.length+12),go:()=>{
              const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
              body.scrollTop+=range.getBoundingClientRect().top-body.getBoundingClientRect().top-body.clientHeight*.38;
            }});
          }
        }
      };
      qHead();
    }
    function qHead(){dlg.querySelector('.read-head').insertBefore(openSearch,status)}
    
    theme.value=settings.theme||'';paper.value=f.paper||settings.paper||'source';
    function apply(){
      dlg.dataset.tone=theme.value;dlg.dataset.paper=paper.value;
      dlg.style.setProperty('--zoom',scale);fit.textContent=scale===1?'适宽':Math.round(scale*100)+'%';
    }
    function remember(){clearTimeout(timer);timer=setTimeout(()=>api.save().catch(()=>{status.hidden=false;status.textContent='保存失败'}),450)}
    theme.onchange=()=>{settings.theme=theme.value;apply();remember()};
    paper.onchange=()=>{settings.paper=f.paper=paper.value;apply();remember()};
    apply();
    
    function zoom(v){
      const ratio=body.scrollTop/Math.max(1,body.scrollHeight-body.clientHeight);
      f.zoom=scale=Math.min(3,Math.max(.6,+v.toFixed(2)));apply();
      body.scrollTop=ratio*(body.scrollHeight-body.clientHeight);remember();
    }
    minus.onclick=()=>zoom(scale-.15);plus.onclick=()=>zoom(scale+.15);fit.onclick=()=>zoom(1);
    if(format==='pdf')paper.title='原稿保留原色，其余背景会改变页面显示颜色';
    function position(){
      if(!ready)return;
      f.ratio=body.scrollTop/Math.max(1,body.scrollHeight-body.clientHeight);
      if(format!=='pdf')status.textContent=Math.round(f.ratio*100)+'%';
    }
    body.onscroll=()=>{position();remember()};
    dlg.onclose=()=>{
      generation++;urls.forEach(src=>URL.revokeObjectURL(src));
      clearTimeout(timer);controller.abort();
      if(typeof clearSearchCache==='function')clearSearchCache();
      if(task){const t=task;task=null;Promise.resolve(docRef?.cleanup?.()).catch(()=>{}).finally(()=>t.destroy?.().catch(()=>{}))}
      if(url)URL.revokeObjectURL(url);dlg.remove();api.save().catch(()=>{});returnView(ink?.destination);
    };
    let docRef=null,clearSearchCache=null;
    try{
      const blob=await api.read(f,controller.signal);if(!dlg.open)return;
      body.replaceChildren();f.opened=Date.now();
      const mount=extra=>UQ.ink.mount({api,model,f,blob,body,dlg,back,signal:controller.signal,context,...extra});
      if(format==='pdf'){
        const pdf=await pdfModule();if(!dlg.open)return;
        const data=await bytes(blob);if(!dlg.open)return;
        task=pdf.getDocument({data,isEvalSupported:false,useSystemFonts:true,enableXfa:false,maxImageSize:24000000,isOffscreenCanvasSupported:false});
        const doc=await task.promise;if(!dlg.open)return;
        docRef=doc;
        const heavyPdf=blob.size>12*1048576,maxActive=heavyPdf?1:2;
        const first=await doc.getPage(1),base=first.getViewport({scale:1});if(!dlg.open)return;
        if(doc.numPages>4000)throw Error('页数过多，请用系统应用打开');
        const pages=[],jobs=new Map();
        let layout=['scroll','pair','single'].includes(settings.layout)?settings.layout:(settings.single?'single':'scroll'),single=layout!=='scroll';
        const stride=()=>layout==='pair'?2:1;
        const searchCache=new Map();let chars=0;
        clearSearchCache=()=>{searchCache.clear();chars=0};
        provider=async (needle,active)=>{
          let any=false;
          for(let i=1;i<=doc.numPages&&active();i++){
            let line=searchCache.get(i);
            if(line===undefined){
              const p=await doc.getPage(i);if(!active())return;
              const content=await p.getTextContent();if(!active())return;
              line=content.items.map(x=>x.str||'').join('').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
              if(chars+line.length<4000000){searchCache.set(i,line);chars+=line.length}
              if(!jobs.has(pages[i-1]))p.cleanup();
            }
            if(line)any=true;
            const ix=line.indexOf(needle);
            if(ix>=0)hitPages.push({label:'第 '+i+' 页 · '+line.slice(Math.max(0,ix-6),ix+needle.length+8),go:()=>show(i)});
            if(i%4===0){
              result.textContent='检索 '+i+' / '+doc.numPages;
              await new Promise(r=>setTimeout(r,0));
            }
          }
          if(active())result.textContent=any?'':'未提取到文字，扫描件需先识别';
        };
        qHead();query.placeholder='按关键词定位 PDF 页';
        prevHit.textContent='上一页匹配';nextHit.textContent='下一页匹配';
        const input=node('input');input.type='number';input.min=1;input.max=doc.numPages;input.style.width='66px';input.setAttribute('aria-label','页码');
        const mode=node('select');mode.setAttribute('aria-label','翻页方式');
        for(const [v,name] of [['scroll','连续'],['single','单页'],['pair','双页']])mode.add(new Option(name,v));
        mode.value=layout;
        // Keep the first row available even while the document has focus.
        dlg.classList.add('pdf-reader');
        const head=dlg.querySelector('.read-head'),count=node('small','/ '+doc.numPages);
        const jump=button('',()=>{expand(true);input.focus();input.select()});
        jump.setAttribute('aria-label','跳转页码');jump.classList.add('pdf-counter');
        const menu=button('工具',()=>expand(!dlg.classList.contains('show-tools')));
        menu.setAttribute('aria-controls','pdf-controls');tools.id='pdf-controls';
        head.insertBefore(jump,status);head.append(menu);status.hidden=true;
        back.setAttribute('aria-label',context.origin?'返回教材关联':'返回资料库');
        minus.setAttribute('aria-label','缩小');plus.setAttribute('aria-label','放大');
        fit.setAttribute('aria-label','适宽');fit.title='恢复适宽';
        const group=(...children)=>{const row=node('div',null,'pdf-group');row.append(...children);return row};
        const prev=button('‹',()=>show(f.page-stride())),next=button('›',()=>show(f.page+stride()));
        prev.setAttribute('aria-label','上一页');next.setAttribute('aria-label','下一页');
        tools.replaceChildren(group(prev,input,count,next),group(minus,fit,plus),group(mode,theme,paper));
        function expand(on){
          if(on&&!findBar.hidden)closeFind.click();
          dlg.classList.toggle('show-tools',on);
          menu.setAttribute('aria-expanded',String(on));menu.textContent=on?'收起':'工具';
        }
        expand(false);
        openSearch.addEventListener('click',()=>expand(false));
        prevHit.textContent='上一处';nextHit.textContent='下一处';
        dlg.addEventListener('cancel',e=>{
          if(!findBar.hidden){e.preventDefault();closeFind.click()}
          else if(dlg.classList.contains('show-tools')){e.preventDefault();expand(false);menu.focus()}
        });
        const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
        scale=clamp(Number(scale)||1,.6,3);apply();
        const signal=controller.signal;
        let frame=0,delay=0,gesture=null,active=0,queue=[],lastTap=null;
        const valid=()=>dlg.open&&!signal.aborted;
        const indexAt=y=>{
          if(single)return f.page-1;
          let lo=0,hi=pages.length;
          while(lo+1<hi){
            const mid=(lo+hi)>>1;
            if(pages[mid].offsetTop<=y)lo=mid;else hi=mid;
          }
          return lo;
        };
        function update(){
          const left=layout==='pair'?Math.floor((f.page-1)/2)*2:f.page-1;
          prev.disabled=left===0;next.disabled=left+stride()>=pages.length;
          if(document.activeElement!==input)input.value=f.page;
          const text=f.page+' / '+pages.length;
          if(jump.textContent!==text)jump.textContent=text;
          minus.disabled=scale<=.6;plus.disabled=scale>=3;
        }
        let selectedTop=null;
        function positionPdf(){
          if(!valid()||gesture||!body.clientWidth)return;
          if(!single&&selectedTop!==body.scrollTop){
            selectedTop=null;
            f.page=indexAt(body.scrollTop+body.clientHeight*.25)+1;
          }
          const el=pages[f.page-1];
          f.pageOffset=(body.scrollTop-el.offsetTop)/Math.max(1,el.offsetHeight);
          f.pageX=body.scrollLeft/Math.max(1,body.scrollWidth-body.clientWidth);
          update();remember();
        }
        // Page-relative screen anchor. Measurements are in CSS pixels, independent of DPR.
        function anchor(x=body.clientWidth/2,y=body.clientHeight*.45){
          let el=pages[indexAt(body.scrollTop+y)];
          if(layout==='pair')el=pages.find(p=>!p.hidden&&p.offsetLeft<=body.scrollLeft+x&&p.offsetLeft+p.offsetWidth>=body.scrollLeft+x)||el;
          const r=el.getBoundingClientRect(),b=body.getBoundingClientRect();
          return {el,x,y,u:(b.left+x-r.left)/r.width,v:(b.top+y-r.top)/r.height};
        }
        function restore(a,x=a.x,y=a.y){
          if(a.el.hidden||!valid())return;
          const r=a.el.getBoundingClientRect(),b=body.getBoundingClientRect();
          body.scrollTo({left:body.scrollLeft+r.left-b.left+r.width*a.u-x,
            top:body.scrollTop+r.top-b.top+r.height*a.v-y,behavior:'instant'});
        }
        function show(n,resume=false){
          f.page=clamp(Math.trunc(n)||1,1,pages.length);input.value=f.page;
          const left=layout==='pair'?Math.floor((f.page-1)/2)*2:f.page-1;
          body.classList.toggle('pair-mode',layout==='pair');
          if(body.dataset.layout!==layout||single){
            body.dataset.layout=layout;
            pages.forEach((el,i)=>{const hide=single&&(i<left||i>=left+stride());if(el.hidden!==hide)el.hidden=hide});
          }
          const p=pages[f.page-1],y=resume&&Number.isFinite(f.pageOffset)?clamp(f.pageOffset,-1,1):0;
          const x=resume&&Number.isFinite(f.pageX)?clamp(f.pageX,0,1):0;
          body.scrollTop=p.offsetTop+p.offsetHeight*y;
          body.scrollLeft=(body.scrollWidth-body.clientWidth)*x;
          if(!resume&&layout==='pair'&&left!==f.page-1)body.scrollLeft=Math.max(0,p.offsetLeft);
          selectedTop=body.scrollTop;positionPdf();schedule();
        }
        mode.onchange=()=>{const n=f.page;layout=settings.layout=mode.value;single=layout!=='scroll';show(n)};
        input.onchange=()=>show(+input.value||f.page);
        input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur();expand(false);body.focus({preventScroll:true})}};
        const dispose=c=>{if(c){c.remove();c.width=0;c.height=0}};
        function stop(job){
          job.cancelled=true;
          job.render?.cancel();
        }
        function release(el){
          const job=jobs.get(el);
          if(job){stop(job);jobs.delete(el);job.page?.cleanup()}
          for(const c of el.querySelectorAll('canvas'))dispose(c);
          ink?.release(el);el.replaceChildren();delete el.dataset.pending;
        }
        // Two serial lanes. Render a complete page when cheap, otherwise a bounded
        // preview plus a DPR-native window with a small pan margin.
        function plan(el,visible){
          const r=el.getBoundingClientRect(),b=body.getBoundingClientRect(),w=r.width,h=r.height;
          if(!(w>0&&h>0))return null;
          const dpr=window.devicePixelRatio||1;
          const full=w*h*dpr*dpr<=5200000&&Math.max(w,h)*dpr<=6000;
          const density=full?dpr:Math.min(dpr,Math.sqrt(960000/(w*h)),4000/Math.max(w,h));
          const base={w:Math.max(1,Math.ceil(w*density)),h:Math.max(1,Math.ceil(h*density)),x:0,y:0,pw:w,ph:h};
          const key=[base.w,base.h,w,h,dpr].join('/');
          if(full||!visible)return {base,key};
          const left=clamp(b.left-r.left,0,w),top=clamp(b.top-r.top,0,h);
          const right=clamp(b.left+body.clientWidth-r.left,0,w),bottom=clamp(b.top+body.clientHeight-r.top,0,h);
          if(right<=left||bottom<=top)return {base,key};
          const old=jobs.get(el);
          if(old?.key===key&&old.tile&&old.tile.x<=left+.1&&old.tile.y<=top+.1&&
             old.tile.x+old.tile.pw>=right-.1&&old.tile.y+old.tile.ph>=bottom-.1)return old;
          const x=Math.max(0,Math.floor(left-80)),y=Math.max(0,Math.floor(top-80));
          const pw=Math.min(w,Math.ceil(right+80))-x,ph=Math.min(h,Math.ceil(bottom+80))-y;
          const output=Math.min(dpr,Math.sqrt(12500000/(pw*ph)),6000/Math.max(pw,ph));
          return {base,key,tile:{x,y,pw,ph,w:Math.ceil(pw*output),h:Math.ceil(ph*output)}};
        }
        async function raster(job,section,isTile){
          const {page,el}=job,canvas=node('canvas');
          canvas.width=section.w;canvas.height=section.h;
          const sx=section.w/section.pw,sy=section.h/section.ph;
          const viewport=page.getViewport({scale:job.base.pw/page.getViewport({scale:1}).width});
          if(isTile){
            canvas.className='pdf-detail';
            Object.assign(canvas.style,{left:section.x+'px',top:section.y+'px',width:section.pw+'px',height:section.ph+'px'});
          }
          try{
            job.render=page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport,
              transform:[sx,0,0,sy,-section.x*sx,-section.y*sy]});
            await job.render.promise;
            if(!valid()||job.cancelled||jobs.get(el)!==job)return;
            if(isTile)dispose(el.querySelector('.pdf-detail'));
            else{
              for(const c of el.querySelectorAll('canvas'))dispose(c);
              for(const child of [...el.childNodes])if(child.nodeType===3)child.remove();
              el.dataset.base=job.key;
            }
            el.querySelector('.pdf-error')?.remove();el.append(canvas);
          }finally{job.render=null;if(!canvas.isConnected)dispose(canvas)}
        }
        async function paint(job){
          const el=job.el;
          try{
            const p=await doc.getPage(+el.dataset.page);
            if(!valid()||job.cancelled)return;
            job.page=p;
            const real=p.getViewport({scale:1});
            if(Math.abs(job.base.ph-job.base.pw*real.height/real.width)>.5){
              const a=anchor(body.clientWidth/2,0);
              el.style.aspectRatio=real.width+'/'+real.height;
              restore(a);
              if(selectedTop!==null)selectedTop=body.scrollTop;
              jobs.delete(el);schedule();return;
            }
            if(el.dataset.base!==job.key||!el.querySelector('canvas'))await raster(job,job.base,false);
            if(valid()&&!job.cancelled&&job.tile)await raster(job,job.tile,true);
            if(valid()&&!job.cancelled)ink?.paint(el);
          }catch(err){
            if(valid()&&!job.cancelled){
              if(!el.querySelector('canvas'))el.textContent='无法渲染本页';
              else if(!el.querySelector('.pdf-error'))el.append(node('small','高清重绘失败','pdf-error'));
            }
          }finally{
            if(jobs.get(el)===job)el.dataset.pending='0';
            if(job.page&&!jobs.get(el)?.render)job.page.cleanup();
          }
        }
        function pump(){
          while(valid()&&active<maxActive&&queue.length){
            const job=queue.shift();if(job.cancelled)continue;
            active++;paint(job).finally(()=>{active--;pump()});
          }
        }
        function refresh(){
          if(!valid()||gesture)return;
          const top=body.scrollTop,bottom=top+body.clientHeight;
          const lo=single?Math.floor((f.page-1)/stride())*stride():indexAt(top);
          const hi=single?Math.min(pages.length-1,lo+stride()-1):indexAt(bottom);
          const targets=new Map();
          for(let i=lo;i<=hi;i++)targets.set(pages[i],true);
          if(!single&&!(heavyPdf&&scale>1.25)){
            if(lo>0)targets.set(pages[lo-1],false);
            if(hi+1<pages.length)targets.set(pages[hi+1],false);
          }
          for(const el of [...jobs.keys()])if(!targets.has(el))release(el);
          queue=queue.filter(j=>!j.cancelled);
          for(const [el,visible] of targets){
            const next=plan(el,visible),old=jobs.get(el);
            if(!next||old===next||old?.key===next.key&&!next.tile&&!old.tile)continue;
            if(old)stop(old);
            if(!next.tile||old?.key!==next.key)dispose(el.querySelector('.pdf-detail'));
            const job={el,...next,visible};
            el.dataset.pending='1';jobs.set(el,job);queue.push(job);
          }
          queue=queue.filter(j=>!j.cancelled).sort((a,b)=>Number(targets.get(b.el))-Number(targets.get(a.el)));
          pump();
        }
        function schedule(ms=0){
          clearTimeout(delay);
          if(ms){delay=setTimeout(()=>schedule(),ms);return}
          if(!frame)frame=requestAnimationFrame(()=>{frame=0;refresh()});
        }
        const fragment=document.createDocumentFragment();
        for(let i=1;i<=doc.numPages;i++){
          const el=node('div',null,'pdf-page');el.dataset.page=i;
          el.style.aspectRatio=base.width+'/'+base.height;
          fragment.append(el);pages.push(el);
        }
        body.append(fragment);
        let debounce=0;
        body.onscroll=()=>{
          if(gesture||!valid())return;
          if(!debounce)debounce=requestAnimationFrame(()=>{debounce=0;positionPdf();schedule()});
        };
        function setZoom(v,a=anchor(),x=a.x,y=a.y,live=false){
          scale=clamp(Math.round(v*100)/100,.6,3);
          apply();restore(a,x,y);
          if(!live){f.zoom=scale;positionPdf();schedule(45)}
        }
        minus.onclick=()=>setZoom(scale-.15);plus.onclick=()=>setZoom(scale+.15);fit.onclick=()=>setZoom(1);
        dlg.addEventListener('keydown',e=>{
          if(e.target.matches('input,select,textarea')||e.isComposing||e.defaultPrevented||ink?.selecting&&e.shiftKey)return;
          if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
            e.preventDefault();show(f.page+(e.key==='ArrowRight'?stride():-stride()));
          }else if((e.ctrlKey||e.metaKey)&&['+','=','-','0'].includes(e.key)){
            e.preventDefault();setZoom(e.key==='0'?1:scale+(e.key==='-'?-.15:.15));
          }
        });
        const point=(x,y)=>{const b=body.getBoundingClientRect();return {x:x-b.left,y:y-b.top}};
        const pair=e=>{
          const [l,r]=e.touches;
          return {...point((l.clientX+r.clientX)/2,(l.clientY+r.clientY)/2),
            gap:Math.max(1,Math.hypot(r.clientX-l.clientX,r.clientY-l.clientY))};
        };
        function toggleAt(pt){setZoom(scale>1.01?1:2,anchor(pt.x,pt.y))}
        let start=null,drag=null,lastTouch=0;
        body.addEventListener('touchstart',e=>{
          start=null;
          if(ink?.drawing)return;
          if(e.touches.length===2){
            const pt=pair(e);lastTap=null;
            gesture={...pt,scale,a:anchor(pt.x,pt.y)};
          }else if(e.touches.length===1){
            const t=e.touches[0];start={x:t.clientX,y:t.clientY,time:performance.now()};
          }
        },{passive:true,signal});
        body.addEventListener('touchmove',e=>{
          if(e.touches.length!==2||!gesture)return;
          if(e.cancelable)e.preventDefault();
          const pt=pair(e);
          setZoom(gesture.scale*pt.gap/gesture.gap,gesture.a,pt.x,pt.y,true);
        },{passive:false,signal});
        body.addEventListener('touchend',e=>{
          lastTouch=performance.now();
          if(gesture){
            gesture=null;start=null;f.zoom=scale;positionPdf();schedule();return;
          }
          if(!start||e.touches.length)return;
          const t=e.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;
          if(ink?.selecting)return;
          if(single&&scale<=1&&start.x>22&&start.x<innerWidth-22&&Math.abs(dx)>64&&Math.abs(dy)<35)show(f.page+(dx<0?stride():-stride()));
          if(Math.hypot(dx,dy)<9&&lastTouch-start.time<300){
            if(lastTap&&lastTouch-lastTap.time<320&&Math.hypot(t.clientX-lastTap.x,t.clientY-lastTap.y)<26){
              toggleAt(point(t.clientX,t.clientY));lastTap=null;
            }else lastTap={x:t.clientX,y:t.clientY,time:lastTouch};
          }else lastTap=null;
          start=null;
        },{signal});
        body.addEventListener('touchcancel',()=>{
          const old=gesture;gesture=null;start=lastTap=null;
          if(old)setZoom(old.scale,old.a);
        },{signal});
        body.addEventListener('dblclick',e=>{if(!ink?.selecting&&!ink?.drawing&&performance.now()-lastTouch>480)toggleAt(point(e.clientX,e.clientY))},{signal});
        body.addEventListener('wheel',e=>{
          if(!e.ctrlKey&&!e.metaKey)return;
          e.preventDefault();const pt=point(e.clientX,e.clientY);
          setZoom(scale*(e.deltaY<0?1.1:1/1.1),anchor(pt.x,pt.y));
        },{passive:false,signal});
        body.addEventListener('pointerdown',e=>{
          if(ink?.drawing||ink?.selecting||e.pointerType!=='mouse'||e.button||scale<=1||!e.target.closest('.pdf-page'))return;
          drag={x:e.clientX,y:e.clientY,left:body.scrollLeft,top:body.scrollTop};
          body.setPointerCapture(e.pointerId);body.classList.add('panning');
        },{signal});
        body.addEventListener('pointermove',e=>{
          if(!drag||e.pointerType!=='mouse')return;
          body.scrollTo(drag.left+drag.x-e.clientX,drag.top+drag.y-e.clientY);
        },{signal});
        body.addEventListener('lostpointercapture',()=>{drag=null;body.classList.remove('panning')},{signal});
        ink=mount({pdf,doc,pages,show,pinPage(n){
          // Explicit marker jumps can center a page start below the scroll tracker.
          // Keep that page until the next actual scroll, just as show() does.
          if(!valid()||!pages[n-1]||pages[n-1].hidden)return;
          f.page=n;selectedTop=body.scrollTop;positionPdf();schedule();
        }});
        show(f.page,true);
        let width=body.clientWidth;
        const resize=new ResizeObserver(()=>{
          if(!valid()||gesture)return;
          if(width!==body.clientWidth){width=body.clientWidth;show(f.page,true)}
          schedule();
        });
        resize.observe(body);
        window.addEventListener('resize',()=>schedule(80),{signal});
        signal.addEventListener('abort',()=>{
          resize.disconnect();clearTimeout(delay);cancelAnimationFrame(frame);cancelAnimationFrame(debounce);
          queue=[];for(const el of [...jobs.keys()])release(el);
        });

      }else if(format==='image'||format==='media'){
        const media=node(format==='image'?'img':'video');media.controls=true;media.className='reader-media';
        media.src=url=URL.createObjectURL(blob);body.append(media);
        if(format==='image')await media.decode();else{media.onloadedmetadata=()=>media.currentTime=f.elapsed||0;media.ontimeupdate=()=>{f.elapsed=media.currentTime;remember()} }
      }else if(format==='docx'||format==='xlsx'){
        if(blob.size>24*1048576)throw Error('Office 预览上限为 24 MB');
        status.textContent=ext==='docx'?'正文预览':'表格预览';office(await bytes(blob),ext,body,urls);
      }else if(format==='text'){
        if(blob.size>12*1048576)throw Error('文本预览上限为 12 MB');
        const raw=await bytes(blob),article=node('article',null,'reader-text');
        const decode=encoding=>{
          let text=new TextDecoder(encoding).decode(raw);
          if(ext==='html'||ext==='htm'){
            const tpl=document.createElement('template');tpl.innerHTML=text;
            tpl.content.querySelectorAll('script,style,iframe,object,embed,link,meta,noscript').forEach(e=>e.remove());
            tpl.content.querySelectorAll('br,p,li,h1,h2,h3,tr,div').forEach(e=>e.after('\n'));
            text=tpl.content.textContent;
          }
          article.textContent=text;
        };
        decode('utf-8');body.append(article);const encoding=button('UTF-8',()=>{encoding.textContent=encoding.textContent==='UTF-8'?'GB18030':'UTF-8';decode(encoding.textContent)});
        tools.append(encoding);
      }else throw Error('此格式暂不支持内置预览');
      if(['text','docx'].includes(format)){
        function typography(){
          body.style.setProperty('--reader-face',settings.sans?'var(--font-sans)':'var(--font-serif)');
          body.style.setProperty('--reader-spacing',settings.spacious?'2.2':'1.8');
          body.style.setProperty('--reader-width',settings.wide?'100%':'46em');
        }
        typography();bindArticleSearch();
        for(const [label,key] of [['字体','sans'],['行距','spacious'],['页宽','wide']])tools.append(button(label,()=>{settings[key]=!settings[key];typography();remember()}));
      }
      if(!dlg.open)return;
      if(format==='docx')ink=mount({});
      if(format!=='pdf')body.scrollTop=(f.ratio||0)*(body.scrollHeight-body.clientHeight);ready=true;
      ink?.start();
    }catch(err){
      if(!dlg.open)return;
      body.replaceChildren(node('p',err.message||'无法打开'),button('导出原件',()=>api.output(f).catch(e=>status.textContent=e.message)));
      if(!ready)body.append(button('重新关联原件',()=>{
        const pick=node('input');pick.type='file';
        pick.onchange=async()=>{
          if(!pick.files.length||!dlg.open)return;
          try{if(await api.relink(f,pick.files[0]))dlg.close()}
          catch(e){body.querySelector('p').textContent=e.message}
        };pick.click();
      }));
      if(api.native)body.append(button('用系统应用打开',()=>api.output(f,true).catch(e=>status.textContent=e.message)));
    }
  }
  UQ.readDoc=reader;
  UQ.library.ui={node,button,size};
})(window.UQ);
