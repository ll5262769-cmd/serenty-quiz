/* Course assets. Only generated IDs ever reach native storage. */
(function(UQ){
  const MB=1048576,limit=100*MB,block=262144;
  const safe=s=>String(s).replace(/[<>:"/\\|?*\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'_').trim().replace(/[. ]+$/,'').slice(0,145)||'资料';
  const uuid=()=>crypto.randomUUID();
  const kind=name=>name.split('.').pop().toLowerCase();
  const group=name=>{
    const ext=kind(name);
    return ['pdf','docx','xlsx'].includes(ext)?ext:/^(png|gif|jpg|jpeg|bmp|webp)$/.test(ext)?'image':/^(mp3|mp4|wav|ogg|webm|m4a)$/.test(ext)?'media':/^(txt|md|csv|json|xml|js|ts|py|cpp|java|css|html?|svg|log)$/.test(ext)?'text':'other';
  };
  const base64=bytes=>{
    if(bytes.toBase64)return bytes.toBase64();
    let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(s);
  };
  const bytes=async blob=>new Uint8Array(await blob.arrayBuffer());
  const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),v=>v.toString(16).padStart(2,'0')).join('');
  // A worker owns the ZIP writer and the per-file integrity buffer, never the UI thread.
  function archiveWorker(){
    const parts=[];
    const hash=async arr=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',arr)),v=>v.toString(16).padStart(2,'0')).join('');
    const zip=new fflate.Zip((err,chunk)=>{if(err)throw err;parts.push(new Blob([chunk]))});
    self.onmessage=async ({data:{op,blob,name}})=>{
      try{
        if(op==='end'){zip.end();self.postMessage({value:new Blob(parts,{type:'application/zip'})});return}
        const arr=new Uint8Array(await blob.arrayBuffer());
        const value=await hash(arr);
        if(op==='pack'){
          const entry=new fflate.ZipPassThrough(name);
          zip.add(entry);entry.push(arr,true);
        }
        self.postMessage({value});
      }catch(e){self.postMessage({error:e.message||'资料处理失败'})}
    };
  }
  async function archiveJob(fn,signal){
    if(signal?.aborted)throw Error('已取消');
    const url=URL.createObjectURL(new Blob([document.getElementById('archive-code').textContent,';\n(',archiveWorker.toString(),')();'],{type:'text/javascript'}));
    let worker,fail;
    const cancel=()=>fail?.(Error('已取消'));
    try{
      worker=new Worker(url);signal?.addEventListener('abort',cancel);
      return await fn((op,blob,name)=>new Promise((resolve,reject)=>{
        if(signal?.aborted)return reject(Error('已取消'));
        fail=reject;
        worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data.value);
        worker.onerror=e=>reject(Error(e.message||'无法启动资料处理线程'));
        worker.postMessage({op,blob,name});
      }));
    }finally{worker?.terminate();URL.revokeObjectURL(url);signal?.removeEventListener('abort',cancel)}
  }
  // Only the store-only ZIP subset produced by this app is accepted. Keep payloads as file slices.
  async function openArchive(file){
    const bad=()=>{throw Error('资料包结构异常，未写入')};
    const read=async (pos,n)=>{
      if(pos<0||n<0||pos+n>file.size)bad();
      const data=new DataView(await file.slice(pos,pos+n).arrayBuffer());
      return {u16:i=>data.getUint16(i,true),u32:i=>data.getUint32(i,true),
        name:(i,len)=>new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(data.buffer,i,len))};
    };
    const end=await read(file.size-22,22);
    const offset=end.u32(16),length=end.u32(12),count=end.u16(10);
    if(end.u32(0)!==0x06054b50||end.u32(4)||end.u16(20)||end.u16(8)!==count||count<1||count>3002||length>2*MB||offset+length!==file.size-22)bad();
    const dir=await read(offset,length),data=Object.create(null),seen=new Set();
    let cur=0,total=0,prevEnd=0;
    for(let i=0;i<count;i++){
      if(cur+46>length||dir.u32(cur)!==0x02014b50)bad();
      const start=dir.u32(cur+42),size=dir.u32(cur+24),n=dir.u16(cur+28),flags=dir.u16(cur+8);
      if(n>36||cur+46+n>length||start<prevEnd||dir.u16(cur+10)!==0||(flags&~0x808)||dir.u32(cur+20)!==size||size>limit||(total+=size)>256*MB)bad();
      const key=dir.name(cur+46,n);
      if(seen.has(key)||!/^([a-f0-9-]{36}|library\.json|learning\.json)$/.test(key))bad();
      const local=await read(start,30+n);
      if(local.u32(0)!==0x04034b50||local.u16(8)!==0||local.u16(6)!==flags||local.u16(26)!==n||local.name(30,n)!==key)bad();
      const begin=start+30+n+local.u16(28);
      prevEnd=begin+size;
      if(prevEnd>offset)bad();
      data[key]=file.slice(begin,prevEnd);seen.add(key);
      cur+=46+n+dir.u16(cur+30)+dir.u16(cur+32);
    }
    if(cur!==length)bad();
    return {data,seen,count};
  }
  function create(store){
    let db,model;
    const native=store.getBridge()?.libraryIO;
    async function ensureSpace(size){
      if(native){
        const available=Number(await native('space',uuid()));
        if(Number.isFinite(available)&&available<size+MB)throw Error('可用存储空间不足，请先清理空间');
      }else if(navigator.storage?.estimate){
        const {quota,usage}=await navigator.storage.estimate();
        if(quota-usage<size+MB)throw Error('可用存储空间不足，请先清理空间');
      }
    }
    async function op(method,key,file){
      db??=await new Promise((resolve,reject)=>{
        const req=indexedDB.open('serenty_local_files_v1',1);
        req.onupgradeneeded=()=>req.result.createObjectStore('files');
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
      return new Promise((resolve,reject)=>{
        const tx=db.transaction('files',method==='get'?'readonly':'readwrite');
        const os=tx.objectStore('files'),req=method==='put'?os.put(file,key):os[method](key);
        tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error);
      });
    }
    async function load(){
      return model??=await store.loadMeta('library_v1')||{courses:[],files:[],prefs:{}};
    }
    const save=()=>store.saveMeta('library_v1',structuredClone(model));
    async function remove(id){UQ.passages.drop(id);if(native)await native('remove',id);else await op('delete',id)}
    async function write(id,blob,signal,progress){
      if(signal?.aborted)throw Error('已取消');
      if(!native){await op('put',id,blob.slice());return}
      for(let offset=0;offset<blob.size;offset+=block){
        if(signal?.aborted)throw Error('已取消');
        await native('write',id,offset,base64(await bytes(blob.slice(offset,offset+block))));
        progress?.(Math.min(1,(offset+block)/blob.size));
      }
      await native('finish',id,blob.size);
    }
    async function read(f,signal){
      if(!model.files.includes(f))throw Error('找不到资料');
      let blob;
      if(native){
        const parts=[];
        for(let i=0;i<f.size;i+=block){
          if(signal?.aborted)throw Error('已取消');
          const txt=await native('read',f.id,i);
          let arr;
          if(Uint8Array.fromBase64)arr=Uint8Array.fromBase64(txt);
          else{
            const raw=atob(txt);arr=new Uint8Array(raw.length);
            for(let k=0;k<raw.length;k++)arr[k]=raw.charCodeAt(k);
          }
          if(arr.length!==Math.min(block,f.size-i))throw Error('原件长度异常，请重新关联');
          parts.push(new Blob([arr]));
        }
        blob=new Blob(parts);
      }else blob=await op('get',f.id);
      if(!blob||blob.size!==f.size)throw Error('原件缺失或大小不一致，请从资料包恢复');
      return blob;
    }
    async function add(cid,file,name,signal,progress,extra={}){
      if(!file.size||file.size>limit)throw Error('文件为空或超过 100 MB');
      await ensureSpace(file.size);
      const id=uuid(),base=safe(name),dot=base.lastIndexOf('.');
      let n=1;name=base;
      while(model.files.some(x=>x.cid===cid&&x.name===name)){
        const suffix=' ('+(++n)+')';name=dot>0?base.slice(0,dot)+suffix+base.slice(dot):base+suffix;
      }
      const f={id,cid,name,size:file.size,added:Date.now(),star:!!extra.star,page:Number(extra.page)||1,ratio:Number(extra.ratio)||0};
      try{
        await write(id,file,signal,progress);
        if(signal?.aborted)throw Error('已取消');
        model.files.push(f);return f;
      }catch(err){await remove(id).catch(()=>{});throw err}
    }
    async function relink(f,file){
      if(!model.files.includes(f)||!file||!f.size||file.size!==f.size||kind(file.name)!==kind(f.name))throw Error('请选择同类型、同大小的原件');
      const hash=await archiveJob(process=>process('hash',file));
      if(f.sha&&f.sha!==hash)throw Error('文件校验不符，请选择相同原件');
      if(!f.sha&&!await UQ.controls.confirm('旧记录没有校验值。请确认所选文件就是「'+f.name+'」的原件。'))return;
      const id=uuid(),old=f.id;
      const next={...f,id,sha:hash};
      if(!f.sha&&f.ink?.length)throw Error('缺少批注原件校验值，请从备份恢复');
      try{
        await write(id,file);
        model.files[model.files.indexOf(f)]=next;
        await save();
      }catch(e){
        const index=model.files.indexOf(next);if(index>=0){model.files[index]=f;await save().catch(()=>{})}
        await remove(id).catch(()=>{});throw e;
      }
      await remove(old).catch(()=>{});return next;
    }
    async function output(f,open=false){
      if(native)return native(open?'open':'save',f.id,0,safe(f.name));
      const blob=f.blob||await read(f);
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=safe(f.name);a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }
    async function backup(scope,title,progress,learning=null,selection=null,signal){
      return archiveJob(async process=>{
      const files=selection||model.files.filter(f=>!scope||f.cid===scope);
      if(files.length>3000)throw Error('单包最多 3000 个文件，请分卷导出');
      if(files.reduce((n,f)=>n+f.size,0)>220*MB)throw Error('超过单包 220 MB，请分课程导出');
      const manifest={format:'serenty-library-1',courses:model.courses.filter(c=>!scope||c.id===scope),files:[]};
      for(const f of files){
        progress?.(manifest.files.length,files.length,'打包');
        const digest=await process('pack',await read(f,signal),f.id);
        if(f.sha&&f.sha!==digest)throw Error('原件已变化，请检查 '+f.name);
        manifest.files.push({...f,sha:digest});progress?.(manifest.files.length,files.length);
      }
      if(learning){
        const payload=fflate.strToU8(JSON.stringify(learning));
        if(payload.length>32*MB)throw Error('学习记录超过 32 MiB，请将 JSON 和资料分开导出');
        manifest.format='serenty-migration-1';manifest.learningSha=await process('pack',new Blob([payload]),'learning.json');
      }
      const meta=fflate.strToU8(JSON.stringify(manifest));
      if(meta.length>4*MB)throw Error('清单过大，请分卷导出');
      await process('pack',new Blob([meta]),'library.json');
      const blob=await process('end'),id=uuid();
      try{
        if(native){await ensureSpace(blob.size);await write(id,blob,signal)}
        if(signal?.aborted)throw Error('已取消');
        progress?.(files.length,files.length,'保存');
        return await output({id,blob,name:'Serenty_'+safe(title)+'_资料.zip'});
      }finally{if(native)await remove(id).catch(()=>{})}
      },signal);
    }
    async function restore(file,progress,restoreLearning,signal){
      if(!file||file.size>258*MB)throw Error('资料包超过限制');
      return archiveJob(async process=>{
      const {data,seen,count}=await openArchive(file);
      if(!data['library.json']||data['library.json'].size>4*MB)throw Error('缺少资料清单');
      const manifest=JSON.parse(await data['library.json'].text());
      const full=manifest.format==='serenty-migration-1';
      if((!full&&manifest.format!=='serenty-library-1')||full!==seen.has('learning.json')||!Array.isArray(manifest.files)||manifest.files.length>3000||manifest.files.length!==count-(full?2:1)||!Array.isArray(manifest.courses))throw Error('资料包版本或数量不符');
      let payload;
      if(full){
        if(!restoreLearning)throw Error('请在资料库中恢复完整迁移包');
        const learning=data['learning.json'];
        if(learning.size>32*MB||await process('hash',learning)!==manifest.learningSha)throw Error('学习记录校验失败');
        payload=JSON.parse(await learning.text());
        if(payload?.format!=='serenty-full-backup-v1')throw Error('学习记录格式不正确');
      }
      const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{2,64}$/.test(id);
      const courseIds=new Set(),ids=new Set(),skip=new Set();
      for(const c of manifest.courses){
        if(!valid(c?.id)||courseIds.has(c.id)||typeof c.title!=='string')throw Error('课程清单无效');
        courseIds.add(c.id);
      }
      const updates=new Map();
      let required=0,collisions=0;
      for(const f of manifest.files){
        if(!f||!valid(f.cid)||!courseIds.has(f.cid)||typeof f.name!=='string'||ids.has(f.id)||!seen.has(f.id)||!/^[a-f0-9-]{36}$/.test(f.id)||!f.size||data[f.id].size!==f.size||await process('hash',data[f.id])!==f.sha)throw Error('校验未通过，未导入资料');
        UQ.passages.validate(f);
        ids.add(f.id);progress?.(ids.size,manifest.files.length,'校验');
        if(full){
          const matches=model.files.filter(x=>x.cid===f.cid&&x.size===f.size&&(x.id===f.id||x.importId===f.id||x.name===f.name));
          for(const x of matches){
            if(await process('hash',await read(x,signal))===f.sha){skip.add(f.id);
              if(f.ink?.length){
                const previous=updates.get(x)||{old:x.ink,sha:x.sha};
                previous.next=UQ.passages.mergeMarks({...x,ink:previous.next||x.ink},f);previous.digest=f.sha;updates.set(x,previous);
              }
              break}
          }
        }
        if(!skip.has(f.id)){
          required+=f.size;
          if(model.files.some(x=>x.cid===f.cid&&x.name===f.name))collisions++;
        }
      }
      await ensureSpace(required+(data['learning.json']?.size||0));
      if(signal?.aborted)throw Error('已取消');
      const summary=full?'完整迁移 · 智能合并 '+Object.keys(payload.progressByCourse||{}).length+' 门进度、'+(payload.prefs?.todos?.length||0)+' 条待办及成绩。已有同编号待办保留本地记录。':'资料恢复 · 合并同编号课程。';
      if(!await UQ.controls.confirm(summary+'\n新增 '+(ids.size-skip.size)+' 份，跳过 '+skip.size+' 份相同原件（补入缺失批注，同编号保留本地），'+collisions+' 份同名文件另行编号。\n至少需要 '+(required/MB).toFixed(1)+' MiB，另需快照空间。继续？'))return '已取消，未更改数据';
      const old=model.courses.slice(),added=[];
      let index;
      try{
        for(const [x,u] of updates){x.ink=u.next;x.sha=u.digest}
        for(const c of manifest.courses){
          if(!valid(c.id))throw Error('课程编号无效');
          if(!model.courses.some(x=>x.id===c.id))model.courses.push({id:c.id,title:safe(c.title),linked:valid(c.linked)?c.linked:''});
        }
        for(const f of manifest.files){
          if(!model.courses.some(c=>c.id===f.cid))model.courses.push({id:f.cid,title:f.cid});
          if(skip.has(f.id))continue;
          const x=await add(f.cid,data[f.id],f.name,signal,null,f);added.push(x);
          x.importId=f.id;x.sha=f.sha;
          if(f.ink?.length)x.ink=f.ink;
          for(const k of ['opened','elapsed','pageOffset','pageX','zoom'])if(Number.isFinite(f[k]))x[k]=f[k];
          if(['source','green','paper','carbon','parchment'].includes(f.paper))x.paper=f.paper;
          progress?.(added.length,ids.size-skip.size);
        }
        if(signal?.aborted)throw Error('已取消');
        progress?.(ids.size,ids.size,'提交');
        if(full){
          index=structuredClone(model);
          await restoreLearning(payload,index);
        }else await save();
        return '已恢复 '+added.length+' 份资料'+(full?'，学习记录已合并':'');
      }catch(e){
        if(index?.committed)throw Error('记录已写入，请重启刷新界面');
        for(const [x,u] of updates){x.ink=u.old;x.sha=u.sha}
        model.courses=old;model.files=model.files.filter(x=>!added.includes(x));
        for(const f of added)await remove(f.id).catch(()=>{});
        if(!full)await save().catch(()=>{});throw e;
      }
      },signal);
    }
    function volumes(cid){
      const groups=[];let used=0,metadata=0;
      for(const f of model.files.filter(x=>!cid||x.cid===cid)){
        const n=new Blob([JSON.stringify(f)]).size+100;
        if(!groups.length||used+f.size>200*MB||groups.at(-1).length>=2800||metadata+n>3.5*MB){groups.push([]);used=metadata=0}
        metadata+=n;
        groups.at(-1).push(f);used+=f.size;
      }
      return groups;
    }
    function close(){db?.close();db=null}
    const digest=(blob,signal)=>archiveJob(process=>process('hash',blob),signal);
    return {digest,load,save,read,remove,output,add,backup,restore,volumes,relink,close,native:!!native};
  }
  UQ.library={create,group,kind,safe,uuid,bytes};
})(window.UQ);
