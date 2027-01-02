// One modal surface for single choice, short text and ordinary confirmation.
// The select remains the source of truth and retains its form and change handlers.
(function(UQ){
  'use strict';
  let active=null;
  const node=(tag,text,cls)=>{
    const x=document.createElement(tag);
    if(text!=null)x.textContent=text;
    if(cls)x.className=cls;
    return x;
  };
  function surface(title,owner){
    const dlg=node('dialog',null,'ui-panel');
    dlg.setAttribute('aria-labelledby','ui-panel-name');
    const tone=owner?.closest('[data-tone]')?.dataset.tone;
    if(tone)dlg.dataset.tone=tone;
    const heading=node('h2',title);heading.id='ui-panel-name';
    const foot=node('div',null,'ui-foot'),cancel=node('button','取消','ui-cancel');
    cancel.type='button';foot.append(cancel);dlg.append(heading,foot);
    const show=focus=>{
      active=dlg;
      document.body.append(dlg);
      cancel.onclick=()=>dlg.close();
      let outside=false;
      dlg.onpointerdown=e=>{outside=e.target===dlg&&off(e)};
      const off=e=>{const r=dlg.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom};
      dlg.onclick=e=>{e.stopPropagation();if(outside&&e.target===dlg&&off(e))dlg.close()};
      dlg.addEventListener('keydown',e=>e.stopPropagation());
      dlg.addEventListener('close',()=>{
        if(active===dlg)active=null;
        dlg.remove();
        if(owner?.isConnected&&!active)owner.focus({preventScroll:true});
      },{once:true});
      focus.autofocus=true;
      dlg.showModal();focus.focus({preventScroll:true});
    };
    return {dlg,foot,cancel,show};
  }
  const names={'tt-year-sel':'学年','tt-term-sel':'学期','ov-action':'操作类型','ov-day':'星期','ov-period':'节次','gen-tt-day':'星期','gen-tt-period':'节次','gr-inp-cat':'成绩类别','eq-ans-bool':'判断题答案'};
  function openChoice(s){
    if(active||!s.isConnected||s.matches(':disabled'))return;
    const title=s.getAttribute('aria-label')||s.labels?.[0]?.textContent.trim()||names[s.id]||s.previousElementSibling?.textContent.trim()||'选择项目';
    s.focus({preventScroll:true});
    const {dlg,foot,cancel,show}=surface(title,s);
    const list=node('div',null,'ui-options');
    list.setAttribute('role','listbox');list.setAttribute('aria-labelledby','ui-panel-name');
    foot.before(list);
    const enabled=[];
    let current;
    for(const o of s.options){
      if(o.hidden||o.parentElement.hidden)continue;
      const b=node('button',o.label,'ui-choice');
      b.type='button';b.setAttribute('role','option');
      b.setAttribute('aria-selected',String(o.selected));
      b.disabled=o.disabled||o.parentElement.disabled;
      b.tabIndex=-1;
      if(!b.disabled){enabled.push(b);if(o.selected)current=b}
      const value=o.value;
      b.onclick=()=>{
        if(!dlg.open)return;
        dlg.close();
        if(!s.isConnected||!s.contains(o)||s.matches(':disabled')||o.matches(':disabled')||o.value!==value||o.selected)return;
        s.selectedIndex=o.index;
        for(const type of ['input','change'])s.dispatchEvent(new Event(type,{bubbles:true}));
      };
      list.append(b);
    }
    if(list.childElementCount<=7)dlg.classList.add('ui-short');
    current=current||enabled[0];
    if(current)current.tabIndex=0;
    let query='',last=0;
    list.onkeydown=e=>{
      if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
      const i=enabled.indexOf(e.target),n=enabled.length;
      if(i<0)return;
      let j={ArrowDown:(i+1)%n,ArrowUp:(i+n-1)%n,Home:0,End:n-1,PageDown:Math.min(i+6,n-1),PageUp:Math.max(i-6,0)}[e.key];
      if(e.key.length===1&&e.key!==' '){
        const t=performance.now();query=(t-last<650?query:'')+e.key.toLocaleLowerCase();last=t;
        j=enabled.findIndex(x=>x.textContent.trim().toLocaleLowerCase().startsWith(query));
      }
      if(j==null||j<0)return;
      e.preventDefault();current.tabIndex=-1;current=enabled[j];current.tabIndex=0;current.focus();
    };
    show(current||cancel);
    current?.scrollIntoView({block:'nearest'});
  }
  function eligible(e){
    const s=e.target.closest?.('select');
    return s&&!s.multiple&&s.size<=1&&!s.matches(':disabled')&&typeof HTMLDialogElement!=='undefined'&&HTMLDialogElement.prototype.showModal?s:null;
  }
  document.addEventListener('mousedown',e=>{
    const s=eligible(e);
    if(s&&e.button===0){e.preventDefault();s.focus({preventScroll:true})}
  },true);
  document.addEventListener('click',e=>{
    const s=eligible(e);if(!s)return;
    e.preventDefault();e.stopImmediatePropagation();openChoice(s);
  },true);
  document.addEventListener('keydown',e=>{
    if(e.isComposing||e.ctrlKey||e.metaKey)return;
    const s=eligible(e);
    if(s&&['Enter',' ','ArrowUp','ArrowDown','F4'].includes(e.key)){
      e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)openChoice(s);
    }
  },true);
  function ask(message,initial,isText){
    const no=isText?null:false;
    if(active)return Promise.resolve(no);
    if(typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)
      return Promise.resolve(isText?window.prompt(message,initial):window.confirm(message));
    return new Promise(resolve=>{
      const {dlg,foot,cancel,show}=surface(isText?'输入内容':'确认操作',document.activeElement);
      const body=node('div',null,'ui-message'),msg=node('p',message),ok=node('button',isText?'确定':'确认','ui-ok');
      msg.id='ui-message';body.append(msg);foot.before(body);foot.append(ok);
      dlg.setAttribute('aria-describedby',msg.id);
      let result=no,input;
      if(isText){
        input=node('input');input.type='text';input.value=initial;input.setAttribute('aria-labelledby',msg.id);
        input.dataset.noTrail='1';body.append(input);
        input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!e.repeat){e.preventDefault();ok.click()}};
      }
      ok.onclick=()=>{if(dlg.open){result=isText?input.value:true;dlg.close()}};
      dlg.addEventListener('close',()=>resolve(result),{once:true});
      show(input||cancel);
      if(input)input.select();
    });
  }
  UQ.controls={confirm:message=>ask(message,'',false),prompt:(message,value='')=>ask(message,value,true)};
})(window.UQ);

