(function(UQ){
  const {kind,group,safe,uuid}=UQ.library,{node,button,size}=UQ.library.ui;
  UQ.openLibrary=async function({store,questions,jump,courses,cid,study,refresh,toast,fileId,backupLearning,restoreLearning}){
    const api=UQ.library.create(store),model=await api.load();
    for(const c of courses){
      if(!model.courses.some(x=>x.id===c.courseId))model.courses.push({id:c.courseId,title:c.title});
    }
    const dlg=node('dialog',null,'ser-dialog lib-view');
    dlg.innerHTML=`<div class="ser-actions lib-title"><button class="btn-soft" data-close>‹ 返回</button><select aria-label="当前课程"></select><button class="btn-soft" data-new>＋ 新课程</button><button class="btn-soft" data-quiz>去刷题 →</button></div>
    <div class="lib-heading"><h2>课程资料库</h2><button class="btn-soft" data-link>关联题库</button><small data-total></small></div><div class="ser-actions lib-bar"><button class="btn-primary" data-add>＋ 添加资料</button><button class="btn-soft" data-index>暂停索引</button><input type="search" placeholder="搜索文件名" aria-label="搜索文件名">
    <select aria-label="类型" data-kind><option value="">全部类型</option><option value="pdf">PDF</option><option value="docx">文档</option><option value="xlsx">表格</option><option value="image">图片</option><option value="text">文本与网页</option><option value="media">影音</option><option value="other">其他</option></select>
    <select aria-label="排序" data-sort><option value="added">最近添加</option><option value="opened">最近阅读</option><option value="name">名称</option><option value="size">文件大小</option></select>
    <button class="btn-soft" data-grid>网格</button></div>
    <div class="lib-status" role="status"></div><div class="lib-list"></div>
    <div class="lib-bottom ser-actions"><span></span><button class="btn-soft" data-export>导出本课</button><button class="btn-soft" data-all>导出全部资料</button><button class="btn-soft" data-restore>恢复 ZIP</button><button class="btn-primary" data-migrate>完整迁移包</button></div>
    <small>资料 ZIP 含原件与批注，完整迁移包另含学习记录。整机 JSON 和进度码不含原件与批注。<span class="backup-age"></span></small>`;
    const q=s=>dlg.querySelector(s),select=q('select'),bar=q('.lib-status'),list=q('.lib-list'),search=q('input');
    let busy=false,abort,limit=60;
    const statusEls=new Map();
    function refreshStatuses(){
      for(const [f,el] of statusEls){
        if(!el.isConnected){statusEls.delete(f);continue}
        el.textContent=UQ.passages.status(f)||(model.prefs.pauseInk?'已暂停':'等待本地索引');
      }
    }
    const unsubStatus=UQ.passages.subscribe(refreshStatuses);
    function note(s){bar.textContent=s}
    function index(){
      q('[data-index]').textContent=model.prefs.pauseInk?'继续索引':'暂停索引';
      UQ.passages.schedule(store,model,cid);
    }
    q('[data-index]').onclick=()=>job(async()=>{
      model.prefs.pauseInk=!model.prefs.pauseInk;
      note(model.prefs.pauseInk?'本地教材索引已暂停，仍可手工关联':'已恢复后台索引');
    });
    function read(f){
      UQ.passages.stop();
      return UQ.readDoc(api,model,f,ref=>{
        render();index();
        if(ref){dlg.close();jump(ref).catch(e=>toast(e.message))}
      },{questions});
    }
    function updateCourses(){
      select.replaceChildren();
      for(const c of model.courses)select.add(new Option(c.title,c.id));
      if(!model.courses.some(c=>c.id===cid))cid=model.courses[0]?.id;
      select.value=cid||'';
      const linked=courses.find(c=>c.courseId===cid)||courses.find(c=>c.courseId===model.courses.find(x=>x.id===cid)?.linked);
      q('[data-quiz]').hidden=!linked;
      q('[data-quiz]').title=linked?'开始刷题 · '+linked.title:'';
      q('[data-link]').hidden=!cid||!courses.length||courses.some(c=>c.courseId===cid);
      q('[data-link]').textContent=linked?'更改关联':'关联题库';
    }
    function pick(multi,fn){
      const input=node('input');input.type='file';input.multiple=multi;
      if(!multi)input.accept='.zip';
      input.onchange=()=>{if(input.files.length)fn([...input.files])};input.click();
    }
    async function job(fn,persist=true){
      if(busy)return;UQ.passages.stop();busy=true;abort=new AbortController();
      for(const el of dlg.querySelectorAll('button,input,select'))el.disabled=true;
      try{await fn();if(persist)await api.save()}
      catch(err){note(err.message||'操作失败')}
      finally{busy=false;for(const el of dlg.querySelectorAll('button,input,select'))el.disabled=false;render();index()}
    }
    async function importFiles(files){
      if(!cid)return note('请先新建资料课程');
      await job(async()=>{
        const stop=button('取消',()=>abort.abort());
        let n=0;
        for(const f of files){
          const progress=r=>{note('正在保存 '+(n+1)+' / '+files.length+' · '+Math.round(r*100)+'% ');bar.append(stop)};
          progress(0);
          const added=await api.add(cid,f,f.name,abort.signal,progress);
          try{await api.save();n++}
          catch(e){
            model.files=model.files.filter(x=>x!==added);
            await api.save().catch(()=>{});await api.remove(added.id).catch(()=>{});throw e;
          }
        }
        search.value='';q('[data-kind]').value='';note('已保存 '+n+' 份资料');
      });
    }
    async function deleteFile(f){
      if(!await UQ.controls.confirm('移除「'+f.name+'」？12 秒内可撤销。'))return;
      model.files=model.files.filter(x=>x!==f);
      try{await api.save()}catch{model.files.push(f);await api.save().catch(()=>{});note('未能保存删除操作');return}
      const timeout=setTimeout(async()=>{await api.remove(f.id).catch(()=>toast('原件清理失败'));restore.remove()},12000);
      const restore=button('撤销移除',async()=>{
        clearTimeout(timeout);model.files.push(f);
        try{await api.save();restore.remove();render();index()}catch{note('未能恢复，请检查空间')}
      });
      restore.classList.add('undo-file');q('.lib-bottom').append(restore);render();index();
    }
    function render(){
      const all=model.files.filter(f=>f.cid===cid),sort=q('[data-sort]').value,filter=q('[data-kind]').value;
      const visible=all.filter(f=>(!filter||filter===group(f.name))&&f.name.toLowerCase().includes(search.value.toLowerCase()))
        .sort((a,b)=>Number(b.star)-Number(a.star)||(sort==='name'?a.name.localeCompare(b.name,'zh'):(b[sort]||0)-(a[sort]||0)));
      q('[data-total]').textContent='全部资料 · '+size(model.files.reduce((n,f)=>n+f.size,0));
      list.replaceChildren();statusEls.clear();list.classList.toggle('grid',!!model.prefs.grid);
      q('[data-grid]').textContent=model.prefs.grid?'列表':'网格';
      q('.lib-bottom span').textContent=all.length+' 份 · '+size(all.reduce((n,f)=>n+f.size,0));
      if(!visible.length)list.append(node('div',all.length?'没有匹配的资料':cid?'将讲义或试卷拖到这里，或点击「添加资料」':'先新建一门课程，就能在这里保存讲义和试卷。','lib-empty'));
      for(const f of visible.slice(0,limit)){
        const row=node('div',null,'lib-row');
        const open=button('',()=>read(f),'lib-open');open.title=f.name;
        const label=node('div');label.append(node('b',f.name),node('small',[size(f.size),new Date(f.added).toLocaleDateString(),f.opened?(group(f.name)==='pdf'?'第 '+f.page+' 页':'已读 '+Math.round(f.ratio*100)+'%'):'未读'].join('   ·   ')));
        if(f.ink?.length)label.append(node('small',f.ink.length+' 条批注'));
        if(UQ.passages.eligible(f)){
          const state=node('small','本地索引');label.append(state);
          statusEls.set(f,state);
          const status=()=>{
            const text=UQ.passages.status(f);
            state.textContent=text||(model.prefs.pauseInk?'已暂停':'等待本地索引');
            if(!text&&!model.prefs.pauseInk)setTimeout(()=>{if(state.isConnected)status()},1500);
          };
          status();
        }
        open.append(node('span',kind(f.name).toUpperCase().slice(0,5)),label);
        const star=button(f.star?'★':'☆',()=>job(async()=>{f.star=!f.star}),'lib-star');star.title=f.star?'取消星标':'添加星标';star.setAttribute('aria-label',star.title+' · '+f.name);star.setAttribute('aria-pressed',String(!!f.star));
        const more=button('···',()=>{
          const actions=node('dialog',null,'ser-dialog lib-more');
          const act=(text,fn)=>button(text,()=>{actions.close();fn()});
          actions.append(node('b',f.name),act('重命名',async()=>{
            const ext=kind(f.name),name=await UQ.controls.prompt('输入新名称',f.name);
            if(!name?.trim())return;
            const next=safe(name);if(kind(next)!==ext||all.some(x=>x!==f&&x.name===next))return note('请保留扩展名，且不要使用重复名称');
            job(async()=>{f.name=next});
          }),act('导出副本',()=>job(()=>api.output(f))));
          if(api.native)actions.append(act('用系统应用打开',()=>job(()=>api.output(f,true))));
          actions.append(act('删除资料',()=>deleteFile(f)),act('返回',()=>{}));
          document.body.append(actions);actions.onclose=()=>actions.remove();actions.showModal();
        },'lib-more-btn');more.title='文件选项';more.setAttribute('aria-label','文件选项 · '+f.name);row.append(open,star,more);list.append(row);
      }
      if(visible.length>limit)list.append(button('继续显示',()=>{limit+=60;render()}));
    }
    select.onchange=()=>{cid=select.value;updateCourses();search.value='';note('');render();if(!busy&&!model.prefs.pauseInk)index()};
    let filterFrame=0;
    search.oninput=q('[data-sort]').onchange=q('[data-kind]').onchange=()=>{
      limit=60;list.scrollTop=0;
      if(!filterFrame)filterFrame=requestAnimationFrame(()=>{filterFrame=0;if(dlg.open)render()});
    };
    q('[data-grid]').onclick=()=>job(async()=>{model.prefs.grid=!model.prefs.grid});
    q('[data-add]').onclick=()=>pick(true,importFiles);
    q('[data-close]').onclick=()=>dlg.close();
    q('[data-new]').onclick=async()=>{const name=await UQ.controls.prompt('新建资料课程 · 课程名称');if(!name?.trim())return;
      if(model.courses.some(c=>c.title===name.trim()))return note('该名称已存在，请在课程列表中选择');
      job(async()=>{cid=uuid();model.courses.push({title:name.trim().slice(0,80),id:cid});updateCourses();note('已新建资料课程')})};
    q('[data-quiz]').onclick=()=>{const target=courses.some(c=>c.courseId===cid)?cid:model.courses.find(x=>x.id===cid)?.linked;if(target){dlg.close();study(target)}};
    q('[data-link]').onclick=()=>{
      const current=model.courses.find(c=>c.id===cid);if(!current)return;
      const d=node('dialog',null,'ser-dialog lib-more');
      d.append(node('b','选择对应题库'),node('p','修改刷题目标与批注可关联的题库。已有跨课程关联会保留，切回原题库后可用。'));
      for(const course of [...courses,{courseId:'',title:'取消关联'}]){
        d.append(button(course.title,()=>{d.close();job(async()=>{current.linked=course.courseId;updateCourses()})}));
      }
      d.append(button('返回',()=>d.close()));document.body.append(d);d.onclose=()=>d.remove();d.showModal();
    };
    function progress(i,n,stage='恢复'){
      note('正在'+stage+' '+i+' / '+n+' ');
      if(!['提交','保存'].includes(stage))bar.append(button('取消',()=>{
        abort.abort();note('正在取消…');
      }));
    }
    const age=q('.backup-age');
    async function updateAge(){
      const time=await store.loadMeta('last_migration');
      age.textContent=time?' · 上次生成 '+new Date(time).toLocaleString():'';
    }
    updateAge().catch(()=>{});
    async function exportPack(scope,title,complete=false){
      progress(0,1,'准备');
      const groups=api.volumes(scope);
      let selection;
      const selected=groups.flat();
      if(groups.length>1&&(selected.reduce((n,f)=>n+f.size,0)>220*1048576||selected.length>3000||new Blob([JSON.stringify(selected)]).size>3.5*1048576)){
        if(complete)throw Error('资料过多，请先导出整机 JSON，再分卷导出全部资料');
        const part=await UQ.controls.prompt('共 '+groups.length+' 卷，每卷可单独恢复。输入本次导出卷号（1–'+groups.length+'），请依次保存各卷。','1');
        if(part===null)return note('已取消');
        if(!Number.isInteger(+part)||!groups[+part-1])throw Error('卷号无效');
        selection=groups[+part-1];title+='_'+part+'共'+groups.length+'卷';
      }
      const result=await api.backup(scope,title,progress,complete?await backupLearning():null,selection,abort.signal);
      if(result==='cancel')return note('已取消保存');
      if(complete){await store.saveMeta('last_migration',Date.now());await updateAge()}
      note(api.native?'已导出，请妥善保存备份':'已生成，请检查浏览器下载记录');
    }
    q('[data-export]').onclick=()=>{if(cid)job(()=>exportPack(cid,select.selectedOptions[0].text),false)};
    q('[data-all]').onclick=()=>job(()=>exportPack(null,'全部'),false);
    q('[data-migrate]').onclick=()=>job(()=>exportPack(null,'完整迁移',true),false);
    q('[data-restore]').onclick=()=>pick(false,files=>job(async()=>{progress(0,1,'读取');note(await api.restore(files[0],progress,restoreLearning,abort.signal));updateCourses()},false));
    dlg.ondragover=e=>{e.preventDefault();e.stopPropagation()};
    dlg.ondrop=e=>{e.preventDefault();e.stopPropagation();importFiles([...e.dataTransfer.files])};
    dlg.oncancel=e=>{if(busy)e.preventDefault()};
    dlg.onclose=()=>{cancelAnimationFrame(filterFrame);unsubStatus();statusEls.clear();api.close();dlg.remove();refresh()};
    document.body.append(dlg);updateCourses();render();dlg.showModal();index();
    const target=fileId&&model.files.find(f=>f.id===fileId&&f.cid===cid);
    if(target)await read(target);
  }
})(window.UQ);
