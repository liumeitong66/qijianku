(() => {
 const render=renderDetail;
 renderDetail=function(record){render(record);if(!record)return;if(state.approvalFilter==='pending'){for(const table of document.querySelectorAll('#requestDetail [data-approval-section=detail] table')){const head=table.tHead?.rows[0];const n=head?[...head.cells].findIndex(c=>c.textContent.trim()==='上一节点审批结果'):-1;if(n>=0){head.deleteCell(n);for(const row of table.tBodies[0].rows)row.deleteCell(n);table.querySelector('colgroup')?.children[n]?.remove()}}return}if(!['initiated','done'].includes(state.approvalFilter))return;
  const own=state.approvalFilter==='initiated';
  for(const table of document.querySelectorAll('#requestDetail [data-approval-section=detail] table')){
   const head=table.tHead?.rows[0];if(!head)continue;
   const remove=own?['申请人','提交申请时间','上一节点审批结果','本节点审批结果','审批结果','审批意见','审批人']:['上一节点审批结果','审批意见'];
   for(let n=head.cells.length-1;n>=0;n--)if(remove.includes(head.cells[n].textContent.trim())){head.deleteCell(n);for(const row of table.tBodies[0].rows)row.deleteCell(n);table.querySelector('colgroup')?.children[n]?.remove()}
   if(!own){const result=[...head.cells].find(c=>c.textContent.trim()==='本节点审批结果');if(result)result.textContent='审批结果'}
   const anchor=[...head.cells].findIndex(c=>c.textContent.trim()===(own?'变更摘要':'审批结果'));if(anchor<0)continue;
   const columns=own?['审批人','审批结果','审批意见']:['审批意见'];
   columns.forEach((name,n)=>{const th=document.createElement('th');th.textContent=name;head.insertBefore(th,head.cells[anchor+1+n]||null)});
   for(const row of table.tBodies[0].rows){
    const index=[...table.tBodies[0].rows].indexOf(row),item=record.items?.find(i=>i.candidateId===row.dataset.detailCandidate)||record.items?.[index];
    const log=item?aggProgress(record,item.part).log||[]:[];
    const event=[...log].reverse().find(e=>e.decision||e.opinion)||record.approvalEvents?.at(-1);
    const status=record.status==='withdrawn'?'withdrawn':item?.approvalStatus||record.status;
    const values={审批人:item?.approver||event?.operator||record.approver||'—',审批结果:({approved:'通过',rejected:'驳回',withdrawn:'已撤回'})[status]||({approved:'通过',rejected:'驳回'})[event?.decision]||'审批中',审批意见:item?.approvalOpinion||event?.opinion||record.approvalOpinion||record.rejectionReason||'—'};
    columns.forEach((name,n)=>{const cell=row.insertCell(anchor+1+n);cell.textContent=values[name];if(name==='审批意见'){cell.style.whiteSpace='normal';cell.style.minWidth='180px'}});
   }
  }
 };
 renderApproval();
})();
