const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
let fail=false,vals={};
const ctx=vm.createContext({window:{__QUIZ_BRIDGE__:{kvGet:async key=>vals[key],kvSet:async(key,v)=>{if(fail)throw Error('disk');vals[key]=v}}}});
for(const f of ['storage','today','grades'])vm.runInContext(fs.readFileSync('src/core/'+f+'.js','utf8'),ctx);
(async()=>{
const s=ctx.window.UQ.storage.createStorageAdapter();await s.init();
await s.saveGlobalPrefs({todos:Array.from({length:301},(_,i)=>({id:'id'+i,title:'通知',noticeId:'n'}))});assert.equal(JSON.parse(vals['meta/prefs']).todos.length,301);
fail=true;for(let save of [()=>s.saveGlobalPrefs({theme:'dark'}),()=>s.saveGradesArchive({records:[]}),()=>s.saveProgress('mock',{records:{}})])await assert.rejects(save,/disk/);
fail=false;await s.retryWrites();assert.equal(JSON.parse(vals['meta/prefs']).theme,'dark');assert.ok(vals['grades/archive']&&vals['progress/mock']);
const parse=s=>ctx.window.UQ.today.parseNoticeToTodoDraft(s,[],new Date(2026,11,30,10).getTime());
assert.equal(parse('明天下午3:30交作业').dueTime,'15:30');assert.equal(parse('今天布置，明晚8点前交报告').dueDate,'2026-12-31');assert.equal(parse('2027年2月30日截止').dueDate,'');assert.equal(parse('通知').dueDate,'');
console.log('PASS: storage, failed writes, retry, deadlines')
})();
