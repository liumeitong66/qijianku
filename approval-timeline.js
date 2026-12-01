(() => {
 const render=renderDetail;
 renderDetail=function(record){render(record);if(!record)return;
  const host=document.querySelector('#requestDetail'),own=state.approvalFilter==='initiated',pending=state.approvalFilter==='pending';
  const filters=host.querySelector('.aggregate-filter-fields');
  if(filters){const node=filters.querySelector('[data-filter-node]'),result=filters.querySelector('[data-filter-result]');if(node&&result){node.value='current';node.before(result);node.remove();result.setAttribute('aria-label','审批结果');result.title='审批结果';if(!pending)result.querySelector('option[value=pending]')?.remove()}const operation=filters.querySelector('[data-filter-operation]');if(operation){operation.value='';operation.remove()}const pendingOnly=filters.querySelector('[data-filter-pending]');if(pendingOnly){pendingOnly.checked=false;pendingOnly.closest('label')?.remove()}}
  if(pending)for(const table of host.querySelectorAll('[data-approval-section=detail] table')){
   const head=table.tHead?.rows[0];if(!head)continue;const index=[...head.cells].findIndex(c=>c.textContent.trim()==='本节点审批结果');if(index<0)continue;head.cells[index].textContent='审批结果';const th=document.createElement('th');th.textContent='审批意见';head.insertBefore(th,head.cells[index+1]||null);
   for(const [n,row] of [...table.tBodies[0].rows].entries()){
    const item=record.items.find(i=>i.candidateId===row.dataset.detailCandidate)||record.items[n];const cell=row.insertCell(index+1),input=document.createElement('input');input.className='field';input.style.width='180px';input.setAttribute('aria-label','审批意见 '+item.part);input.placeholder='填写审批意见';input.value=item.reviewDraftOpinion||'';input.disabled=!record.reviewStarted||item.approvalStatus==='withdrawn';
    input.oninput=()=>{item.reviewDraftOpinion=input.value;host.dispatchEvent(new Event('review-opinion-change'))};cell.append(input);
   }
   const start=[...host.querySelectorAll('.aggregate-top-actions button')].find(b=>b.textContent==='开始审批');if(start){const observe=new MutationObserver(()=>{if(start.hidden){table.querySelectorAll('input[aria-label^="审批意见"]').forEach(input=>{const item=record.items.find(i=>input.getAttribute('aria-label')==='审批意见 '+i.part);input.disabled=item?.approvalStatus==='withdrawn'});observe.disconnect()}});observe.observe(start,{attributes:true,attributeFilter:['hidden']})}
  }
  const sections=[...host.querySelectorAll('[data-approval-section=record]')];if(!sections.length)return;sections.slice(1).forEach(section=>section.remove());const section=sections[0];section.replaceChildren();const heading=document.createElement('h4');heading.className='approval-section-title';heading.textContent='审批记录';section.append(heading);
  const events=[];
  if(own||!record.aggregate)events.push({kind:'申请',user:record.applicant,time:record.time});
  else{const seen=new Set();for(const item of record.items){const user=item.applicant||record.applicant,time=item.submittedAt||record.time,key=user+'|'+time;if(!seen.has(key)){seen.add(key);events.push({kind:'申请',user,time})}}}
  const resultLabels={approved:'通过',rejected:'驳回',withdrawn:'已撤回',returned:'退回'};
  function addReview(event){
   const result=resultLabels[event.decision]||(event.winner?'通过':null)||(/^(通过|确认 .*候选)/.test(event.text||'')?'通过':/驳回/.test(event.text||'')?'驳回':'未记录');
   events.push({kind:'审批',user:event.operator,time:event.time,result});
  }
  for(const p of Object.values(record.progress||{}))for(const event of p.log||[])addReview(event);
  for(const event of record.approvalEvents||[])addReview(event);
  if(record.approver&&!events.some(e=>e.kind==='审批'))addReview({operator:record.approver,time:record.approvalTime,decision:record.status});
  if(record.status==='withdrawn')events.push({kind:'撤回',user:record.applicant,time:record.withdrawnAt||record.withdrawTime||record.withdrawalTime});
  const unique=[...new Map(events.map(e=>[[e.kind,e.user,e.time,e.result].join('|'),e])).values()];unique.sort((a,b)=>!a.time?1:!b.time?-1:String(a.time).localeCompare(String(b.time)));
  const list=document.createElement('ol');list.className='approval-simple-timeline';for(const event of unique){const row=document.createElement('li'),title=document.createElement('strong'),time=document.createElement('time');title.textContent=(event.kind==='申请'?'申请人：':event.kind==='撤回'?'撤回人：':'审批人：')+(event.user||'未记录');if(event.kind==='审批')title.textContent+=' · 审批结果：'+event.result;if(event.kind==='申请'){const items=(record.items||[]).filter(item=>(!record.aggregate||(item.applicant||record.applicant)===event.user)&&(!record.aggregate||(item.submittedAt||record.time)===event.time));const count=new Set(items.map(item=>item.part).filter(Boolean)).size;title.textContent+=' · 申请变更 '+count+' 个料号'}time.textContent=(event.kind==='申请'?'申请时间：':event.kind==='撤回'?'撤回时间：':'审批时间：')+(event.time||'未记录');row.append(title,time);list.append(row)}section.append(list);
 };
 renderApproval();
})();
