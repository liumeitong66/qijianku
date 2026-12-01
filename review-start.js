(() => {
 document.querySelector('#approvalView [data-filter=workflow]')?.remove();demoApprovalButton.remove();
 function paintReviewBadges(record){
  const pending=state.approvalFilter==='pending';
  const update=(badge,started)=>{
   if(!badge)return;
   if(pending){badge.textContent=started?'审批中':'待审批';badge.className=statusClass(started?'pending':'draft')}
   else if(state.approvalFilter==='done')badge.remove();
  };
  if(record)update(document.querySelector('#requestDetail .aggregate-topbar .status'),record.reviewStarted);
  const records=new Map(approvalRecords().map(row=>[row.id,row]));
  for(const card of document.querySelectorAll('#requestCards [data-request]'))update(card.querySelector('.request-title .status'),records.get(card.dataset.request)?.reviewStarted);
 }
 const render=renderApproval;renderApproval=function(){
  if(state.approvalFilter==='workflow')state.approvalFilter='pending';
  if(state.approvalFilter==='done')state.approvalStatusFilter='all';
  render();
  document.querySelector('#approvalStatusField').classList.toggle('hidden',state.approvalFilter!=='initiated');
 };
 const detail=renderDetail;
 renderDetail=function(record){const previous=document.querySelector('#requestDetail');previous._reviewObserver?.disconnect();if(previous._reviewSync)previous.removeEventListener('click',previous._reviewSync);if(previous._reviewSync)previous.removeEventListener('review-opinion-change',previous._reviewSync);detail(record);paintReviewBadges(record);if(!record||state.approvalFilter!=='pending'||record.status!=='pending')return;
  const host=document.querySelector('#requestDetail'),actions=host.querySelector('.aggregate-top-actions');if(!actions)return;
  const save=[...actions.querySelectorAll('button')].find(b=>b.textContent==='保存'),submit=[...actions.querySelectorAll('button')].find(b=>b.textContent==='提交');if(!save||!submit)return;
  let started=!!record.reviewStarted,saved=null;const signature=()=>[...host.querySelectorAll('[data-agg-result]')].map(c=>c.dataset.aggResult+':'+c.textContent).join('|')+JSON.stringify(record.items.map(i=>i.reviewDraftOpinion||''));
  const start=document.createElement('button');start.className='btn btn--primary';start.textContent='开始审批';actions.prepend(start);
  const decisions=()=>[...host.querySelectorAll('.aggregate-row-decisions button,input[name^=aggregate-],[data-agg-all],.aggregate-group-reject')];const disabledInitially=new Set(decisions().filter(b=>b.disabled));
  const sync=()=>{start.hidden=started;save.hidden=submit.hidden=!started;for(const b of decisions())if(!disabledInitially.has(b))b.disabled=!started;if(started){submit.disabled=!saved||saved!==signature()}};
  start.onclick=()=>{
   openWorkflowConfirmation('确认开始审批','开始审批后，当前批次将不再接收新的申请项。确认开始审批吗？','确认',()=>{
    const batch=record.id===state.batch.id?state.batch:record;
    batch.reviewStarted=record.reviewStarted=started=true;
    batch.lockedAt=record.lockedAt ||= aggregationTime();
    aggregationSave();paintReviewBadges(record);sync();
   });
   $('#dialogCancel').textContent='取消';
  };
  const saveAction=save.onclick;save.onclick=()=>{if(saveAction()===true){saved=signature();persistPrototypeState();sync()}};
  if(host._reviewGate)host.removeEventListener('click',host._reviewGate,true);
  host._reviewGate=event=>{if(!started&&event.target.closest('.aggregate-row-decisions,.aggregate-group-reject')){event.stopImmediatePropagation();event.preventDefault()}};host.addEventListener('click',host._reviewGate,true);
  host._reviewSync=sync;host.addEventListener('click',sync);host.addEventListener('review-opinion-change',sync);host._reviewObserver=new MutationObserver(()=>sync());host._reviewObserver.observe(host,{subtree:true,childList:true,characterData:true});sync();
 };
 document.querySelector('#createLibraryBtn').onclick=()=>{
  let name='',file=null;const people=['张工','李工','王工','陈工','赵工','管理员'];
  const selected={applicants:new Set(),approvers:new Set(),publishers:new Set()};
  function draw(step){$('#dialogHost').innerHTML='<div class="dialog-backdrop"><section class="dialog" role="dialog" aria-modal="true"><div class="dialog__header">新增器件库 · 第 '+step+' 步<button class="btn" id="newLibraryClose" style="margin-left:auto">×</button></div><div class="dialog__body">'+(step===1?'<label class="label">器件库名称 *</label><input class="field" id="newLibraryName" style="width:100%"><label class="label" style="margin-top:16px">导入器件库（可选）</label><input type="file" id="newLibraryFile" accept=".db">':Object.entries({applicants:'申请人',approvers:'审批人',publishers:'发布人'}).map(([key,label])=>'<section style="margin-bottom:18px"><label class="label">'+label+' *（可多选）</label><div style="display:flex;gap:16px;flex-wrap:wrap">'+people.map(person=>'<label><input type="checkbox" data-member="'+key+'" value="'+person+'" '+(selected[key].has(person)?'checked':'')+'> '+person+'</label>').join('')+'</div></section>').join(''))+'<div class="form-error" id="newLibraryError"></div></div><div class="dialog__footer"><button class="btn" id="newLibraryBack">'+(step===1?'取消':'上一步')+'</button><button class="btn btn--primary" id="newLibraryNext">'+(step===1?'下一步':'创建器件库')+'</button></div></section></div>';
   $('#newLibraryClose').onclick=closeDialog;$('#newLibraryBack').onclick=()=>step===1?closeDialog():draw(1);
   if(step===1){$('#newLibraryName').value=name;$('#newLibraryFile').onchange=e=>file=e.target.files[0]||null}else {
    for(const key of Object.keys(selected)){
     const container=$('[data-member="'+key+'"]').closest('section');const list=container.lastElementChild;list.replaceChildren();list.style.display='block';
     const tags=document.createElement('div');tags.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px';
     const search=document.createElement('input');search.className='field';search.placeholder='搜索并添加人员';search.setAttribute('aria-label','搜索'+({applicants:'申请人',approvers:'审批人',publishers:'发布人'})[key]);search.style.width='100%';search.dataset.personSearch=key;
     const results=document.createElement('div');results.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin-top:8px';
     function paint(){tags.replaceChildren();for(const person of selected[key]){const tag=document.createElement('button');tag.className='btn';tag.type='button';tag.textContent=person+' ×';tag.setAttribute('aria-label','移除'+person);tag.onclick=()=>{selected[key].delete(person);paint()};tags.append(tag)}results.replaceChildren();if(!search.value.trim())return;for(const person of people.filter(p=>p.includes(search.value.trim())&&!selected[key].has(p))){const b=document.createElement('button');b.className='btn';b.type='button';b.textContent=person+' ＋';b.onclick=()=>{selected[key].add(person);search.value='';paint();search.focus()};results.append(b)}if(!results.children.length)results.textContent='没有匹配的未添加人员'}
     search.oninput=paint;search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click()}};list.append(tags,search,results);paint();
    }
   }

   $('#newLibraryNext').onclick=()=>{const error=$('#newLibraryError');if(step===1){name=$('#newLibraryName').value.trim();if(!name||controlLibraryRows().some(r=>r.library===name)){error.textContent='请输入不重复的器件库名称';return}if(file&&!file.name.toLowerCase().endsWith('.db')){error.textContent='请选择 .db 文件';return}draw(2);return}
    if(Object.values(selected).some(set=>!set.size)){error.textContent='请分别选择申请人、审批人、发布人';return}
    const now=new Date().toLocaleString('sv-SE'),id='VER-'+crypto.randomUUID(),workflowId='WF-'+crypto.randomUUID(),members=Object.fromEntries(Object.entries(selected).map(([key,set])=>[key,[...set]]));
    state.approvalWorkflows.unshift({id:workflowId,name:name+'审批流程',libraries:[name],library:name,enabled:true,updated:now,operator:roleLabel(state.role),nodes:[{id:'NODE-'+crypto.randomUUID(),name:'审批',approvers:members.approvers}]});
    state.publishableVersions.unshift({id,library:name,workflowId,...members,createdBy:roleLabel(state.role),currentVersion:'',version:'V1.0.0',source:'新建器件库',operator:roleLabel(state.role),created:now,updated:now,status:'publishable',coverage:0,importedFile:file?.name||''});if(file)saveLibraryOriginal(id,file);
    state.versionHistories.unshift({library:name,version:'V1.0.0',previous:'—',originType:file?'import':'create',importedFile:file?.name||'',source:file?'导入器件库文件':'新建器件库',operator:roleLabel(state.role),time:now,added:[],modified:[],deleted:[]});persistPrototypeState();closeDialog();renderControlLibraries();toast('器件库已创建');
   };
  }draw(1);
 };
 renderApproval();
})();
