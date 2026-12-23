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
 renderDetail=function(record){
  detail(record);
  paintReviewBadges(record);
 };
 document.querySelector('#createLibraryBtn').onclick=()=>openLibraryForm();
 window.openLibraryForm=function(library,onSave){
  const editing=!!library;
  let name=library?.library||'',remark=library?.remark||'',file=null;
  const roles={applicants:'申请人',approvers:'审批人',publishers:'发布人'};

  const selected={
   applicants:new Set(library?.applicants),
   approvers:new Set(library?.approvers),
   publishers:new Set(library?.publishers)
  };
  const people=[...new Set(['张工','李工','王工','陈工','赵工','管理员',...Object.values(selected).flatMap(set=>[...set])])];
  function draw(step){
   const title=editing?'编辑器件库':'新增器件库 · 第 '+step+' 步';
   const basic='<label class="label" for="newLibraryName">器件库名称 *</label><input class="field" id="newLibraryName" style="width:100%">'+
    (editing?'':
     '<label class="label" style="margin-top:16px" for="newLibraryFile">导入器件库（可选）</label><input type="file" id="newLibraryFile" accept=".db">')+
     '<label class="label" for="libraryRemark" style="margin-top:16px">备注</label><textarea class="field" id="libraryRemark" style="width:100%;min-height:68px;resize:vertical" placeholder="请输入备注（可选）"></textarea>';
   const members=Object.entries(roles).map(([key,label])=>'<section style="margin-bottom:18px"><label class="label">'+label+' *（可多选）</label><div data-member="'+key+'"></div></section>').join('');
   $('#dialogHost').innerHTML='<div class="dialog-backdrop"><section class="dialog" role="dialog" aria-modal="true" aria-label="'+title+'">'+
    '<div class="dialog__header">'+title+'<button class="btn" id="newLibraryClose" aria-label="关闭" style="margin-left:auto">×</button></div>'+
    '<div class="dialog__body">'+(step===1?basic:members)+'<div class="form-error" id="newLibraryError" role="alert"></div></div>'+
    '<div class="dialog__footer"><button class="btn" id="newLibraryBack">'+(step===1?'取消':'上一步')+'</button><button class="btn btn--primary" id="newLibraryNext">'+(editing?'确定':step===1?'下一步':'创建器件库')+'</button></div></section></div>';
   $('#newLibraryClose').onclick=closeDialog;$('#newLibraryBack').onclick=()=>step===1?closeDialog():draw(1);
   if(step===1){$('#newLibraryName').value=name;$('#libraryRemark').value=remark;if(!editing) $('#newLibraryFile').onchange=e=>file=e.target.files[0]||null}else {
    for(const key of Object.keys(selected)){
     const list=$('[data-member="'+key+'"]');
     const tags=document.createElement('div');tags.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px';
     const search=document.createElement('input');search.className='field';search.placeholder='搜索并添加人员';search.setAttribute('aria-label','搜索'+roles[key]);search.style.width='100%';search.dataset.personSearch=key;
     const results=document.createElement('div');results.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin-top:8px';
     function paint(){tags.replaceChildren();for(const person of selected[key]){const tag=document.createElement('button');tag.className='btn';tag.type='button';tag.textContent=person+' ×';tag.setAttribute('aria-label','移除'+person);tag.onclick=()=>{selected[key].delete(person);paint()};tags.append(tag)}results.replaceChildren();if(!search.value.trim())return;for(const person of people.filter(p=>p.includes(search.value.trim())&&!selected[key].has(p))){const b=document.createElement('button');b.className='btn';b.type='button';b.textContent=person+' ＋';b.onclick=()=>{selected[key].add(person);search.value='';paint();search.focus()};results.append(b)}if(!results.children.length)results.textContent='没有匹配的未添加人员'}
     search.oninput=paint;search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click()}};list.append(tags,search,results);paint();
    }
   }

   $('#newLibraryNext').onclick=()=>{const error=$('#newLibraryError');if(step===1){name=$('#newLibraryName').value.trim();if(!name||controlLibraryRows().some(r=>r.id!==library?.id&&libraryKey(r.library).toLowerCase()===libraryKey(name).toLowerCase())){error.textContent='请输入不重复的器件库名称';return}remark=$('#libraryRemark').value.trim();if(editing){onSave(name,remark);return}if(file&&!file.name.toLowerCase().endsWith('.db')){error.textContent='请选择 .db 文件';return}draw(2);return}
    if(Object.values(selected).some(set=>!set.size)){error.textContent='请分别选择申请人、审批人、发布人';return}
    const now=new Date().toLocaleString('sv-SE'),members=Object.fromEntries(Object.entries(selected).map(([key,set])=>[key,[...set]]));

    const id='VER-'+crypto.randomUUID(),workflowId='WF-'+crypto.randomUUID();
    state.approvalWorkflows.unshift({id:workflowId,name:name+'审批流程',libraries:[name],library:name,enabled:true,updated:now,operator:roleLabel(state.role),nodes:[{id:'NODE-'+crypto.randomUUID(),name:'审批',approvers:members.approvers}]});
    state.publishableVersions.unshift({id,library:name,remark,workflowId,...members,createdBy:roleLabel(state.role),currentVersion:'',version:'V1.0.0',source:'新建器件库',operator:roleLabel(state.role),created:now,updated:now,status:'publishable',coverage:0,importedFile:file?.name||''});if(file)saveLibraryOriginal(id,file);
    state.versionHistories.unshift({library:name,version:'V1.0.0',previous:'—',originType:file?'import':'create',importedFile:file?.name||'',source:file?'导入器件库文件':'新建器件库',operator:roleLabel(state.role),time:now,added:[],modified:[],deleted:[]});persistPrototypeState();closeDialog();renderControlLibraries();toast('器件库已创建');
   };
  }draw(1);
 };
 renderApproval();
})();
