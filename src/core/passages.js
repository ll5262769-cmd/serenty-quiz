// Optional, local-only anchors. Source of truth is library_v1, never the search cache.
(function(UQ){
  const {group,bytes}=UQ.library;
  const eligible=f=>['pdf','docx'].includes(group(f.name));
  const course=(model,f)=>model.courses.find(c=>c.id===f.cid)?.linked||f.cid;
  const colors=['蜜黄','青绿','雾蓝','玫红'];
  const label=(f,m)=>m.image?'插图 '+m.image:(group(f.name)==='pdf'?'第 '+m.page+' 页':'第 '+m.page+' 段');
  function validate(f){
    if(f.ink===undefined)return [];
    const int=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
    const str=(x,n)=>typeof x==='string'&&x.length<=n;
    const ids=new Set(),bad=()=>{throw Error('批注格式无效，未导入资料')};
    if(!eligible(f)||!Array.isArray(f.ink)||f.ink.length>1500||new Blob([JSON.stringify(f.ink)]).size>3000000)bad();
    for(const m of f.ink){
      if(m?.v!==1||!str(m.id,36)||!/^[a-f0-9-]{36}$/.test(m.id)||ids.has(m.id)||
        !int(m.page,100000)||!m.page||!str(m.quote,4096)||!str(m.note,1500)||!int(m.color,3)||
        !int(m.start,24000000)||!int(m.end,24000000)||m.end-m.start!==m.quote.length||
        !Array.isArray(m.boxes)||m.boxes.length>180||(!m.quote&&!m.boxes.length)||
        !Array.isArray(m.refs)||m.refs.length>64||m.image!==undefined&&!int(m.image,10000))bad();
      if(group(f.name)==='pdf'?(m.image!==undefined||!m.boxes.length||m.page>4000):
          m.image!==undefined?(!m.image||m.quote||m.boxes.length!==1):!m.quote)bad();
      if(!m.quote&&(m.start||m.end||m.boxes.length!==1))bad();
      for(const r of m.boxes)if(!Array.isArray(r)||r.length!==4||!r.every(x=>Number.isFinite(x)&&x>=0&&x<=1)||
        !r[2]||!r[3]||r[0]+r[2]>1.0001||r[1]+r[3]>1.0001)bad();
      for(const a of m.refs)if(!str(a?.cid,64)||!str(a.id,160)||!str(a.stem,300)||!a.id||!a.cid)bad();
      ids.add(m.id);
    }
    return f.ink;
  }
  // Same bytes may get a new file UUID on restore. Anchors are relative to their owning record.
  function mergeMarks(local,other){
    const merged=[...(local.ink||[])];
    for(const m of validate(other)){
      if(!merged.some(x=>x.id===m.id))merged.push(m);
    }
    return validate({...local,ink:merged});
  }

  // Evictable, bounded page cache. Only one source is decoded at a time.
  let dbPromise,job,timer,lastPreferCid='';
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const idle=()=>new Promise(r=>typeof window!=='undefined'&&window.requestIdleCallback?requestIdleCallback(()=>r(),{timeout:450}):setTimeout(r,20));
  async function cache(mode,fn){
    const db=await (dbPromise??=new Promise((resolve,reject)=>{
      const req=indexedDB.open('serenty-local-passages-v1',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('pages');
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    }));
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('pages',mode),op=fn(tx.objectStore('pages'));
      tx.oncomplete=()=>resolve(op.result);tx.onabort=()=>reject(tx.error);
    });
  }
  const summary=new Map(),activeProgress=new Map(),listeners=new Set();
  function notify(){
    for(const fn of listeners){try{fn()}catch{}}
  }
  function subscribe(fn){
    listeners.add(fn);
    return ()=>listeners.delete(fn);
  }
  function summarize(id,x){
    const status=x?.done?(x.count?(x.partial?'部分原文':'已索引'):'无文字，可框选'):'';
    if(status)summary.set(id,status);else summary.delete(id);
    return status;
  }
  const drop=id=>{
    pending.delete(id);activeProgress.delete(id);summary.delete(id);notify();
    return cache('readwrite',s=>s.delete(id)).catch(()=>{});
  };
  const load=f=>cache('readonly',s=>s.get(f.id)).then(x=>x?.size===f.size&&(!f.sha||x.sha===f.sha)?x:null);
  const pending=new Map();
  // The list reads lightweight statuses. Never deserialize many complete books in parallel.
  const status=f=>summary.get(f.id)||activeProgress.get(f.id)||pending.get(f.id);
  function stop(){
    if(typeof clearTimeout==='function')clearTimeout(timer);
    job?.abort();job=null;
    if(activeProgress.size){activeProgress.clear();notify()}
  }
  function schedule(store,model,preferCid){
    if(preferCid!==undefined)lastPreferCid=preferCid||'';
    stop();
    if(model.prefs.pauseInk)return;
    const controller=job=new AbortController();
    timer=setTimeout(()=>run(store,controller.signal,lastPreferCid).catch(()=>{
      if(!controller.signal.aborted){
        activeProgress.clear();
        for(const f of model.files.filter(eligible))if(!summary.has(f.id))pending.set(f.id,'缓存不可用，请手工定位');
        notify();
      }
    }),180);
  }
  async function run(store,signal,preferCid){
    const api=UQ.library.create(store);
    try{
      const model=await api.load();
      const files=model.files.filter(eligible),keys=new Set(files.map(f=>f.id));
      for(const id of await cache('readonly',s=>s.getAllKeys())){
        if(signal.aborted)return;
        if(!keys.has(id))await drop(id);
      }
      let todo=[],summarizedAny=false;
      for(const f of files){
        if(signal.aborted)return;
        try{
          const old=await load(f);
          if(signal.aborted)return;
          if(summarize(f.id,old)){activeProgress.delete(f.id);pending.delete(f.id);summarizedAny=true;continue}
          if(group(f.name)!=='pdf'&&f.size>24*1048576){pending.set(f.id,'大文件请手工定位');summarizedAny=true;continue}
          todo.push({f,old});
        }catch(e){
          if(!signal.aborted){pending.set(f.id,'未能提取，请手工定位');summarizedAny=true}
        }
      }
      if(summarizedAny)notify();
      const rank=f=>preferCid&&(f.cid===preferCid||course(model,f)===preferCid)?0:1;
      todo.sort((a,b)=>(rank(a.f)-rank(b.f))||(a.f.size-b.f.size)||((b.f.added||0)-(a.f.added||0)));
      while(todo.length&&!signal.aborted){
        const nextRound=[],quantum=todo.length>1?18:0;
        for(const entry of todo){
          if(signal.aborted)return;
          const f=entry.f;
          try{
            await idle();
            if(signal.aborted)return;
            const res=await extract(api,f,entry.old,signal,quantum);
            if(signal.aborted)return;
            if(res.done){
              activeProgress.delete(f.id);pending.delete(f.id);
              summarize(f.id,res);notify();
            }else{
              entry.old=res;nextRound.push(entry);
            }
          }catch(e){
            if(!signal.aborted){activeProgress.delete(f.id);pending.set(f.id,'未能提取，请手工定位');notify()}
          }
        }
        todo=nextRound;
      }
    }finally{api.close()}
  }
  async function extract(api,f,old,signal,maxBatches=0){
    const isReading=()=>typeof document!=='undefined'&&(document.hidden||!!document.querySelector('dialog.reading[open]'));
    const pause=async()=>{
      do{await wait(60);await idle();signal.throwIfAborted()}
      while(isReading());
    };
    await pause();
    const blob=await api.read(f,signal);
    // Avoid duplicating a large PDF solely for hashing. Its UUID changes on
    // relink or import, and every proposed excerpt is checked again in the reader.
    const large=blob.size>24*1048576;
    const sha=large?(f.sha||''):await api.digest(blob,signal);
    signal.throwIfAborted();
    if(f.sha&&f.sha!==sha){await drop(f.id);throw Error('原件变化')}
    const x=old?.sha===sha?old:{sha,size:f.size,rows:[],count:0,next:1};
    const save=()=>{signal.throwIfAborted();return cache('readwrite',s=>s.put(x,f.id))};
    let task;
    const cancel=()=>task?.destroy().catch(()=>{});
    try{
      const isPdf=group(f.name)==='pdf';
      let doc,lines;
      if(isPdf){
        const pdf=await UQ.readerSource.pdfModule();
        let source;
        if(large){
          const range=new pdf.PDFDataRangeTransport(blob.size,new Uint8Array());
          range.requestDataRange=(begin,end)=>{
            blob.slice(begin,end).arrayBuffer().then(data=>{
              if(!signal.aborted)range.onDataRange(begin,new Uint8Array(data));
            }).catch(()=>task?.destroy());
          };
          source={range,rangeChunkSize:262144,disableAutoFetch:true,disableStream:true};
        }else source={data:await bytes(blob)};
        signal.throwIfAborted();
        task=pdf.getDocument({...source,isEvalSupported:false,enableXfa:false,maxImageSize:24000000});
        signal.addEventListener('abort',cancel,{once:true});
        doc=await task.promise;
      }else lines=await UQ.readerSource.paragraphs(blob,signal);
      const end=isPdf?doc.numPages:lines.length;
      let section=x.rows.at(-1)?.section||'';
      for(let batch=0;x.next<=end;){
        await pause();
        const batchStart=performance.now();
        const until=Math.min(end,x.next+(isPdf?1:47));
        while(x.next<=until){
          const n=x.next++;
          let text,heading;
          if(isPdf){
            const p=await doc.getPage(n);
            try{
              const items=(await p.getTextContent()).items;
              text=items.map(t=>t.str||'').join('');
              heading=items.find(t=>t.str?.trim())?.str;
            }
            finally{p.cleanup()}
          }else text=lines[n-1].text;
          const h=(heading||text).match(/^\s*(第[一二三四五六七八九十百零〇\d]{1,6}[章节篇部][^。！？\n]{0,28})/);
          if(h||lines?.[n-1].heading)section=h?h[1]:text.slice(0,36);
          if(text.length>48000){x.partial=true;text=text.slice(0,48000)}
          if(text.trim()){x.rows.push({page:n,text,section});x.count+=text.length}
          if(x.count>=750000||x.rows.length>=6000||n>=4000&&isPdf){x.partial=x.next<=end||x.partial;x.next=end+1;break}
          if(isPdf&&performance.now()-batchStart>=12)break;
        }
        batch++;
        if(batch%6===0){
          await save();
          if(x.next<=end){
            activeProgress.set(f.id,'索引中 '+Math.min(end,x.next-1)+' / '+end+(isPdf?' 页':''));
            notify();
          }
        }
        if(maxBatches>0&&batch>=maxBatches&&x.next<=end){
          await save();
          activeProgress.set(f.id,'索引中 '+Math.min(end,x.next-1)+' / '+end+(isPdf?' 页':''));
          notify();
          return x;
        }
      }
      x.done=true;await save();return x;
    }finally{signal.removeEventListener('abort',cancel);if(!signal.aborted)await task?.destroy()}
  }

  // Return only verbatim excerpts. Never create a relationship during retrieval.
  function terms(stem){
    const out=new Set();
    const pieces=stem.slice(0,260).split(/[^a-zA-Z0-9\u3400-\u9fff]+|下列|以下|关于|说法|正确的是|错误的是|为什么|试说明|请选择|简述|分析|试述/);
    for(const t of pieces){
      if(t.length<8||!/[a-zA-Z\u3400-\u9fff]/.test(t)||new Set(t).size<5)continue;
      if(!/选择|正确|错误|选项|描述|问题|答案|说法|判断|哪一项|以上各项|下列各项/.test(t))out.add(t);
      for(let i=0;i+8<=t.length&&out.size<48;i+=2){
        const k=t.slice(i,i+8);
        if(new Set(k).size>=5&&!/选择|正确|错误|选项|描述|问题|答案|一种|说法|判断/.test(k)&&/[a-zA-Z\u3400-\u9fff]/.test(k))out.add(k);
      }
    }
    return [...out].sort((a,b)=>b.length-a.length).slice(0,48);
  }
  async function find(files,origin,manual,alive){
    const reasons=new Map();
    const add=(text,reason)=>{for(const t of terms(text||''))if(!reasons.has(t))reasons.set(t,reason)};
    if(manual)reasons.set(manual,'关键词');
    else{
      add(origin.stem,'题干');
      add(origin.topic,'知识点');
      add(origin.explanation,'解析');
    }
    const needles=[...reasons.keys()].slice(0,72),hits=[];
    let missing=0,partial=0;
    for(const f of files){
      if(!alive())return;
      const x=await load(f).catch(()=>null);
      if(!x?.done)missing++;
      if(!x)continue;
      if(x.partial||!x.rows.length)partial++;
      let startTime=performance.now();
      for(const row of x.rows){
        if(performance.now()-startTime>7){await wait(10);if(!alive())return;startTime=performance.now()}
        for(const quote of needles){
          let start=row.text.indexOf(quote);
          if(start<0)continue;
          do{
            const end=start+quote.length;
            const reason=reasons.get(quote);
            const relevant=(f.ink||[]).find(m=>m.page===row.page&&m.start<=start&&m.end>=end&&m.quote.slice(start-m.start,end-m.start)===quote);
            hits.push({f,page:row.page,section:row.section,quote,start,end,reason,
              marked:!!relevant,excerpt:row.text.slice(Math.max(0,start-20),end+26),sha:x.sha});
            start=row.text.indexOf(quote,end);
          }while(start>=0&&hits.length<100);
          break;
        }
        if(hits.length>=100)break;
      }
      if(hits.length>=100)break;
    }
    const weight=h=>(h.reason==='题干'?1000:h.reason==='知识点'?500:0)+h.quote.length;
    hits.sort((a,b)=>weight(b)-weight(a));
    const best=hits.filter(h=>weight(h)===weight(hits[0]));
    return {missing,partial,hits:manual?hits.slice(0,20):best.length===1&&hits.length<100?[best[0]]:[]};
  }
  UQ.passages={validate,mergeMarks,colors,eligible,course,label,stop,schedule,drop,find,load,pending,status,terms,subscribe};
})(window.UQ);
