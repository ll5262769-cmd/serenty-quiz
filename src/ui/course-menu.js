(function(){
  const match='.rail-course-btn[data-val],.course-card[data-val],.rail-sec-label,.rail-courses';
  let menu,origin,touch,block=0;
  function close(focus=false){
    if(!menu)return;
    menu.remove();menu=null;
    if(focus)origin?.focus({preventScroll:true});
  }
  function show(target,x,y){
    close();origin=target;
    menu=document.createElement('div');
    menu.className='course-pop';menu.setAttribute('role','menu');
    const id=target.dataset.val;
    const rt=window.__QUIZ_APP__.getState();
    const actions=id?[['查看资料','rail-open-course'],['开始刷题','switch-course-go-study'],
      [rt.prefs.pinnedCourse===id?'取消置顶':'置顶课程','pin-course'],['导出题库','export-course-pack'],['删除题库','delete-course']]:[];
    actions.push(['添加或管理课程','open-bookshelf-import']);
    for(const [name,action] of actions){
      const btn=document.createElement('button');btn.textContent=name;btn.dataset.act=action;
      btn.setAttribute('role','menuitem');btn.dataset.val=id||'';
      btn.addEventListener('click',()=>close());menu.append(btn);
    }
    document.body.append(menu);
    menu.style.left=Math.max(6,Math.min(innerWidth-menu.offsetWidth-8,x))+'px';
    menu.style.top=Math.max(6,Math.min(innerHeight-menu.offsetHeight-8,y))+'px';
    menu.firstChild.focus({preventScroll:true});
  }
  function at(t){const r=t.getBoundingClientRect();show(t,r.x+16,r.bottom)}
  document.addEventListener('contextmenu',e=>{
    const t=e.target.closest?.(match);
    if(!t||e.target.closest?.('input,textarea,[contenteditable]')||String(getSelection()).trim())return;
    e.preventDefault();show(t,e.clientX,e.clientY);
  });
  document.addEventListener('pointerdown',e=>{
    if(!menu?.contains(e.target))close();
    const t=e.target.closest?.(match);if(!t||e.pointerType!=='touch')return;
    const x=e.clientX,y=e.clientY;
    touch={x,y,timer:setTimeout(()=>{block=Date.now()+800;show(t,x,y)},500)};
  },true);
  function cancel(){clearTimeout(touch?.timer);touch=null}
  document.addEventListener('pointermove',e=>{if(touch&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>9)cancel()},{passive:true});
  for(const name of ['pointerup','pointercancel'])document.addEventListener(name,cancel,true);
  document.addEventListener('click',e=>{
    if(Date.now()<block&&e.target.closest?.(match)){e.preventDefault();e.stopImmediatePropagation();block=0}
    const btn=e.target.closest?.('[data-course-menu]');if(btn)at(btn);
  },true);
  document.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    const target=e.target.closest?.(match);
    if(target&&e.shiftKey&&e.key==='F10'){e.preventDefault();at(target);return}
    if(!menu)return;
    if(e.key==='Tab'){close();return}
    e.stopImmediatePropagation();
    if(e.key==='Escape'){close(true);return}
    if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){
      e.preventDefault();const btns=[...menu.children],n=btns.length;
      btns[e.key==='Home'?0:e.key==='End'?n-1:(btns.indexOf(document.activeElement)+(e.key==='ArrowUp'?-1:1)+n)%n].focus();
    }
  },true);
  for(const type of ['blur','resize','scroll'])window.addEventListener(type,e=>{if(type==='blur'&&e.target!==window)return;if(!menu?.contains(e.target instanceof Node?e.target:null))close()},true);
})();
