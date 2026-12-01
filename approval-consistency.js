(() => {
 // Remove only the two old pending samples; retain their completed history.
 const oldRecords=approvalRecords;
 approvalRecords=function(){return oldRecords().filter(r=>!(r.status==='pending'&&['AP-DEMO-OWN-PENDING','AP-20260906-003'].some(id=>r.id===id||r.id.startsWith(id+'-snapshot-'))))};
 // Older prototype sessions contain several snapshots sharing the same id.
 const seen=new Set();for(const row of state.history){if(seen.has(row.id))row.id=row.id+'-snapshot-'+crypto.randomUUID();seen.add(row.id)}
 for(const row of state.history){
  if(/^AP-DEMO-OWN-/.test(row.id))row.baseVersion ||= 'V1.0.0';
  if(/^AP-DEMO-OWN-REJECTED/.test(row.id)){row.approver ||= '陈工';row.approvalTime ||= '2026-09-07 12:00:00';row.approvalEvents ||= [{node:'初审',operator:row.approver,time:row.approvalTime,decision:'rejected',opinion:row.rejectionReason||'请校对器件尺寸后重新提交'}]}
 }
 const version=r=>r.baseVersion||r.items?.find(i=>i.baseVersion)?.baseVersion||r.version||'版本未记录';
 const statusLabels={waiting:'待审批',reviewing:'审批中',completed:'已完成',withdrawn:'已撤回'};
 function paintApplicationStatus(badge,record){
  if(!badge)return;
  const status=initiatedApprovalState(record);
  if(!statusLabels[status])return;
  badge.textContent=statusLabels[status];
  badge.className=statusClass({waiting:'draft',reviewing:'pending',completed:'approved',withdrawn:'withdrawn'}[status]);
 }
 const drawDetail=renderDetail;
 renderDetail=function(record){
  drawDetail(record);if(!record)return;
  const host=document.querySelector('#requestDetail');
  const own=state.approvalFilter==='initiated';
  const actions=host.querySelector('.aggregate-top-actions,.detail-actions');
  if(own)actions?.replaceChildren();
  if(own&&actions&&record.status==='pending'){
   const button=document.createElement('button');
   button.type='button';button.className='btn';button.textContent='撤回';
   button.onclick=()=>{
    if(state.approvalFilter!=='initiated'||!hasLibraryPermission('aoi:withdraw'))return;
    const latest=approvalRecords().find(row=>row.id===record.id);
    if(latest?.status!=='pending'){toast('申请状态已变化，请刷新','error');renderApproval();return}
    latest.status='withdrawn';latest.withdrawnAt=aggregationTime();
    for(const item of latest.items||[]){
     if(item.approvalStatus&&item.approvalStatus!=='pending')continue;
     item.approvalStatus='withdrawn';
     const entry=approvalReceipts.find(receipt=>receipt.id===item.receiptId)?.items.find(entry=>entry.id===item.candidateId);
     if(entry?.status==='pending')entry.status='withdrawn';
    }
    aggregationSave();renderApproval();toast('申请已撤回');
   };
   actions.append(button);
  }
  if(own&&actions&&record.status==='withdrawn'){
   const button=document.createElement('button');button.type='button';button.className='btn btn--primary';button.textContent='编辑';button.dataset.reeditApplication=record.id;
   button.onclick=event=>{event.stopPropagation();
    if(state.approvalFilter!=='initiated'||record.status!=='withdrawn')return;
    persistLibraryDrafts();
    const key=libraryKey(record.library);
    const draft=libraryDrafts[key]||{id:'AP-'+crypto.randomUUID(),library:record.library,status:'draft',note:record.note||'',items:[],resubmittedFrom:record.id};
    for(const [index,original] of (record.items||[]).entries()){
     const origin=record.id+':'+(original.candidateId||index);
     if(draft.items.some(item=>item.reeditOrigin===origin))continue;
     const item=structuredClone(original);item.id=crypto.randomUUID();item.reeditOrigin=origin;item.selectedForApproval=true;
     for(const field of ['approvalStatus','approvalReason','approvalOpinion','reviewDraftOpinion','candidateId','previousNodeResult','receiptId'])delete item[field];
     draft.items.push(item);
    }
    draft.status='draft';libraryDrafts[key]=draft;state.batch=draft;persistLibraryDrafts();persistPrototypeState();
    switchSystem('programming');deviceBrowseLibrary=record.library;setView('library');state.batch=draft;state.popover=true;renderDraft();
   };
   actions.append(button);
  }
  const title=host.querySelector('.aggregate-topbar h2');
  if(title){const badge=title.querySelector('.status')?.cloneNode(true);title.textContent=record.library+' · '+version(record)+' ';if(badge){badge.textContent=statusText(record.status);badge.className=statusClass(record.status);title.append(badge);if(own)paintApplicationStatus(badge,record)}}
  if(state.approvalFilter==='initiated')for(const table of host.querySelectorAll('[data-approval-section=detail] table')){
   const head=table.tHead?.rows[0];if(!head)continue;
   for(let index=head.cells.length-1;index>=0;index--)if(['审批结果','审批意见'].includes(head.cells[index].textContent.trim())){head.deleteCell(index);for(const row of table.tBodies[0].rows)row.deleteCell(index);table.querySelector('colgroup')?.children[index]?.remove()}
  }
  const history=host.querySelector('[data-approval-section=record]');
  if(history){
   const events=[{node:'发起申请',operator:record.applicant||'未记录',time:record.time,text:record.note}];
   if(record.aggregate){for(const [part,p] of Object.entries(record.progress||{}))for(const event of p.log||[])events.push({...event,part})}
   else events.push(...(record.approvalEvents||[]));
   if(!record.aggregate&&!record.approvalEvents?.length&&record.approver)events.push({node:'审批',operator:record.approver,time:record.approvalTime,decision:record.status,opinion:record.approvalOpinion||record.rejectionReason});
   if(record.status==='withdrawn')events.push({node:'撤回申请',operator:record.applicant,time:record.withdrawnAt||record.withdrawTime,text:'已撤回'});
   // Reuse the same node-history renderer for applicant and reviewer views.
   if(!record.aggregate)history.innerHTML=renderApprovalRecordEntries(events);
   else if(!history.textContent.includes('发起申请'))history.insertAdjacentHTML('afterbegin',renderApprovalRecordEntries(events.slice(0,1)));
  }
 };
 const draw=renderApproval;
 renderApproval=function(){if(state.approvalFilter==='all')state.approvalFilter='initiated';draw();
  document.querySelector('#approvalView [data-filter=all]')?.setAttribute('hidden','');
  for(const card of document.querySelectorAll('#requestCards [data-request]')){const record=approvalRecords().find(r=>r.id===card.dataset.request);const name=card.querySelector('.request-title>span');if(record&&name)name.textContent=record.library+' · '+version(record);if(record&&state.approvalFilter==='initiated')paintApplicationStatus(card.querySelector('.request-title .status'),record)}
 };
 persistPrototypeState();renderApproval();
})();
