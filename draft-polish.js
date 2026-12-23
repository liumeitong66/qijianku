(() => {
 const esc=escapeDecisionText;
 function counts(item){
  const result={basic:0,threshold:0};
  if(item.parameterDetails){for(const f of item.parameterDetails)if(JSON.stringify(f.before)!==JSON.stringify(f.after))result[f.group==='阈值调整'?'threshold':'basic']++;return result}
  function walk(a,b,path=''){for(const key of new Set([...Object.keys(a||{}),...Object.keys(b||{})])){if(/image/i.test(key))continue;const av=a?.[key],bv=b?.[key],p=path+'.'+key;if(av&&bv&&typeof av==='object'&&typeof bv==='object'&&!Array.isArray(av))walk(av,bv,p);else if(JSON.stringify(av)!==JSON.stringify(bv))result[/threshold|offset|误差|阈值/i.test(p)?'threshold':'basic']++}}walk(item.before,item.after);return result;
 }
 let visible=[];
 function update(){const items=visible.map(v=>v.item),n=items.filter(draftChecked).length,all=document.querySelector('#draftSelectAll');if(all){all.checked=items.length>0&&n===items.length;all.indeterminate=n>0&&n<items.length}const remove=document.querySelector('#draftBulkRemove');if(remove)remove.disabled=!n;const submit=document.querySelector('#submitBatchBtn');submit.disabled=!n||!hasLibraryPermission('aoi:submit');submit.textContent=n?'提交审批（'+n+'）':'提交审批'}
 const original=renderDraft;
 renderDraft=function(){for(const draft of aggregationDrafts())for(const item of draft.items)item.fields ||= [];original();visible=aggregationDrafts().flatMap(draft=>draft.items.map(item=>({draft,item})));
  const host=document.querySelector('#changeList');host.innerHTML='<div style="display:flex;justify-content:flex-end;padding:8px 0"><button class="btn" id="draftBulkRemove">批量移除</button></div><table class="draft-table"><thead><tr><th><label><input type="checkbox" id="draftSelectAll">序号</label></th><th>料号ID</th><th>操作方式</th><th>变更项</th><th>器件库</th><th>操作</th></tr></thead><tbody>'+visible.map(({draft,item},n)=>{const c=counts(item);return '<tr><td><label><input type="checkbox" data-draft-check="'+n+'" '+(draftChecked(item)?'checked':'')+'> '+(n+1)+'</label></td><td><button type="button" class="link-btn" data-draft-locate="'+n+'" aria-label="定位料号 '+esc(item.part)+'">'+esc(item.part)+'</button></td><td>'+esc(/新增/.test(item.type)?'新增':/删除/.test(item.type)?'删除':'修改')+'</td><td>基本参数 '+c.basic+' 项 · 阈值调整 '+c.threshold+' 项</td><td title="'+esc(draft.library)+'">'+esc(draft.library)+'</td><td><button class="remove-change" data-draft-remove="'+n+'">移除</button></td></tr>'}).join('')+'</tbody></table>';
  host.querySelectorAll('[data-draft-locate]').forEach(button=>button.onclick=event=>{
   event.stopPropagation();const {draft,item}=visible[Number(button.dataset.draftLocate)];
   const name=[...document.querySelector('#deviceLibrarySelect').options].map(option=>option.value).find(value=>libraryKey(value)===libraryKey(draft.library))||draft.library;
   treeLibrarySearch.value='';expandedLibraryRoots.add(libraryKey(name));batchBranchStates.set(batchKey('package',name,batchPackage(item.part)),true);
   deviceBrowseLibrary=name;state.selectedPart=item.part;state.currentPage=1;state.popover=false;
   try{localStorage.setItem('aoi-browse-library',name)}catch(e){}
   if(state.system!=='programming')switchSystem('programming');setView('library');renderDeviceVersions();renderLibrary();renderLibraryRoots();selectLibraryPart(item.part);renderDraft();
   const node=[...document.querySelectorAll('#libraryTree .batch-part')].find(row=>row.dataset.libpart===item.part&&libraryKey(row.dataset.partLibrary)===libraryKey(name));
   if(node){node.scrollIntoView({block:'nearest'});node.tabIndex=-1;node.focus({preventScroll:true})}else toast('已定位器件库；该料号尚未存在于正式库中');
  });
  host.querySelectorAll('[data-draft-check]').forEach(input=>input.onchange=()=>{visible[Number(input.dataset.draftCheck)].item.selectedForApproval=input.checked;persistLibraryDrafts();update()});
  host.querySelector('#draftSelectAll').onchange=e=>{visible.forEach(v=>v.item.selectedForApproval=e.target.checked);persistLibraryDrafts();renderDraft()};
  function remove(rows){for(const {draft,item} of rows)draft.items=draft.items.filter(x=>x!==item);persistLibraryDrafts();persistPrototypeState();renderDraft()}
  host.querySelectorAll('[data-draft-remove]').forEach(button=>button.onclick=e=>{e.stopPropagation();remove([visible[Number(button.dataset.draftRemove)]])});
  host.querySelector('#draftBulkRemove').onclick=e=>{e.stopPropagation();remove(visible.filter(v=>draftChecked(v.item)))};
  document.querySelectorAll('#draftPopover>label').forEach(label=>{if(label.textContent.includes('来源设备'))label.style.display='none'});update();
 };
 const refresh=refreshDraftSelection;refreshDraftSelection=function(){refresh();update()};
 document.querySelectorAll('.nav-rail [data-view=myApplications]').forEach(button=>button.style.setProperty('display','none','important'));
 document.querySelectorAll('.dashboard-todo-panel .control-panel-head .link-btn,.dashboard-release-panel .control-panel-head .link-btn').forEach(button=>button.remove());
 const metrics=document.querySelectorAll('.dashboard-metrics .metric-card');for(const metric of metrics)if(metric.textContent.includes('已发布器件库'))metric.style.display='none';
 const metricGrid=document.querySelector('.dashboard-metrics');if(metricGrid)metricGrid.style.setProperty('grid-template-columns','repeat('+[...metrics].filter(m=>m.style.display!=='none').length+',minmax(0,1fr))','important');
 const dashboard=renderControlCenterV2;renderControlCenterV2=function(){dashboard();const metric=document.querySelector('#metricRunning');metric.closest('.metric-card').querySelector('.metric-label').textContent='已发布版本';metric.closest('.metric-card').dataset.view='controlLibraries';metric.textContent=new Set([...state.releaseTasks.filter(task=>task.status==='success').map(task=>libraryKey(task.library)+'|'+task.version),...state.versionHistories.filter(row=>versionRecordStatus(row.library,row.version)==='已发布').map(row=>libraryKey(row.library)+'|'+row.version),...controlLibraryRows().filter(row=>row.currentVersion&&row.currentVersion!=='—').map(row=>libraryKey(row.library)+'|'+row.currentVersion)]).size;document.querySelectorAll('.dashboard-todo-action').forEach(el=>el.textContent='查看')};
 const dashboardWithMetrics=renderControlCenterV2;
 renderControlCenterV2=function(){
  dashboardWithMetrics();
  document.querySelectorAll('.dashboard-todo-action').forEach(el=>el.textContent='查看');
  const heading=document.querySelector('.dashboard-library-panel .control-panel-head');heading?.querySelector('.link-btn')?.remove();if(heading)heading.firstChild.textContent='器件统计';
  document.querySelector('.dashboard-release-heading')?.remove();
  const host=document.querySelector('#recentReleaseTasks'),esc=escapeDecisionText;
  const publishedRecords=new Map();
  for(const task of state.releaseTasks)publishedRecords.set(libraryKey(task.library)+'|'+task.version,task);
  for(const entry of state.versionHistories)if(versionRecordStatus(entry.library,entry.version)==='已发布'){const key=libraryKey(entry.library)+'|'+entry.version;if(!publishedRecords.has(key))publishedRecords.set(key,{library:entry.library,version:entry.version,creator:entry.publishedBy||entry.operator,time:entry.publishedAt||entry.time,status:'success'})}
  for(const library of controlLibraryRows())if(library.currentVersion&&library.currentVersion!=='—'){const key=libraryKey(library.library)+'|'+library.currentVersion;if(!publishedRecords.has(key))publishedRecords.set(key,{library:library.library,version:library.currentVersion,creator:library.operator,time:library.updated,status:'success'})}
  const rows=[...publishedRecords.values()].sort((a,b)=>(b.completed||b.time||'').localeCompare(a.completed||a.time||'')).slice(0,10);
  host.innerHTML='<table class="table dashboard-release-table"><thead><tr>'+['序号','器件库名称','器件库版本','发布人','发布时间','发布状态','操作'].map(label=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+rows.map((task,index)=>'<tr><td>'+(index+1)+'</td><td>'+esc(task.library)+'</td><td>'+esc(task.version)+'</td><td>'+esc(task.creator||'—')+'</td><td>'+esc(task.completed||task.time||'—')+'</td><td><span class="status status--'+esc(task.status)+'">'+esc(taskStatusText(task.status))+'</span></td><td><button type="button" class="dashboard-todo-action" style="background:none;border:0;padding:0;cursor:pointer" data-recent-version="'+index+'">查看</button></td></tr>').join('')+(rows.length?'':'<tr><td colspan="7" class="dashboard-release-empty">暂无发布任务</td></tr>')+'</tbody></table>';
  host.querySelectorAll('[data-recent-version]').forEach(button=>button.onclick=()=>{const task=rows[Number(button.dataset.recentVersion)];if(!state.versionHistories.some(entry=>libraryKey(entry.library)===libraryKey(task.library)&&entry.version===task.version)){toast('该版本的记录暂不可用','error');return}const name=state.versionHistories.find(entry=>libraryKey(entry.library)===libraryKey(task.library)&&entry.version===task.version).library;openVersionHistoryPageV2(name,task.version)});
 };
 renderControlCenter=renderControlCenterV2;
 renderDraft();renderControlCenter();
})();
