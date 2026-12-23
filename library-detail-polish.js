const rollbackSampleVersions=['V1.23.0','V1.23.33','V1.23.34','V1.23.35','V2.0.0'];
function rollbackPreviewSnapshot(part,version,data){
 const revision=rollbackSampleVersions.indexOf(version);
 if(data===null||revision<0)return data;
 return {
  partId:part,package:demoPackageType(part,data.packageType,data.package),
  enabled:true,detectExtra:revision===0,polarity:['180°'],
  offsetUnit:'百分比',offsetX:24-revision*2,offsetY:20-revision,
  angle:`${(3-revision*.25).toFixed(2)}°`,area:20-revision,
  ...data
 };
}

function openLibraryRollbackWorkspace(library){
 if(!rbAllowed()||!library.currentVersion||library.currentVersion==='—')return;
 const timeline=rbTimeline(library);
 const versions=[...new Set([...timeline.values()].flatMap(states=>states.map(state=>state.version))
  .filter(version=>rbCompare(version,library.currentVersion)<0))]
  .sort((a,b)=>rbCompare(b,a)).slice(0,5);
 const at=(states,version)=>states.filter(s=>rbCompare(s.version,version)<=0).at(-1)?.data??null;
 const candidates=[...timeline].map(([part,states])=>({part,current:at(states,library.currentVersion),sources:versions.map(version=>({version,data:at(states,version)}))})).filter(row=>row.sources.length);let selectedVersion=versions[0];if(!candidates.length){toast('该器件库暂无可对比的历史版本');return}
 const demo=library.id==='VER-20260902-012'&&rollbackSampleVersions.includes(library.currentVersion);
 if(demo){
  const hasBothVersions=row=>row.current&&row.sources[0].data;
  const preferred=candidates.findIndex(row=>row.part==='0603-100NF'&&hasBothVersions(row));
  const comparable=preferred>=0?preferred:candidates.findIndex(hasBothVersions);
  if(comparable>0)candidates.unshift(...candidates.splice(comparable,1));
 }
 const comparison=index=>{
  const row=candidates[index];
  const current=demo?rollbackPreviewSnapshot(row.part,library.currentVersion,row.current):row.current;
  const sources=demo?row.sources.map(({version,data})=>({version,data:rollbackPreviewSnapshot(row.part,version,data)})):row.sources;
  return {library:library.library,currentVersion:library.currentVersion,part:row.part,current,sources,demo,selected:sources.findIndex(s=>s.version===selectedVersion),onChange:n=>{selectedVersion=sources[n].version}};
 };
 const {dialog,showPart}=openRollbackParameterComparison(comparison(0));
 attachRollbackBasket(library,candidates,dialog,index=>showPart(comparison(index)));
}

(() => {
 const demoInitialParts=[
  {part:'0603-100NF',package:'CHIP',frame:'24 × 48'},
  {part:'1206-1.5K',package:'CHIP',frame:'30 × 54'},
  {part:'SOT23-2N7002',package:'SOT',frame:'18 × 36'},
  {part:'SOD123-SS14',package:'SOD',frame:'20 × 40'},
  {part:'QFN32-MCU01',package:'UNKNOWN',frame:'64 × 64'}
 ];
 for(const library of controlLibraryRows()){
  for(const [version,status] of [[library.currentVersion,'published'],[isPendingLibraryVersion(library)?library.version:null,'pending']]){
   if(!version||version==='—')continue;
   let entry=state.versionHistories.find(v=>rbSame(v.library,library.library)&&v.version===version);
   if(!entry){entry={library:library.library,version,previous:'—',level:'修订版本',source:library.id,operator:library.operator,time:library.updated||library.created,added:[],modified:[],deleted:[],status};state.versionHistories.unshift(entry)}
   // Backfill the seeded initial releases, including empty records saved by older previews.
   const isDemoInitial=version==='V1.0.0'&&status==='published'&&
    /^(AP-DEMO-NODE-[1-3]-VERSION|VER-DEMO-MULTI)$/.test(library.id)&&entry.source===library.id;
   if(isDemoInitial&&![entry.added,entry.modified,entry.deleted].some(rows=>rows?.length)){
    entry.added=demoInitialParts.map(({part,package:packageType,frame})=>({
     part,package:packageType,changes:[{item:'器件框',before:'—',after:frame}]
    }));
   }
  }
 }
 const detail=showLibraryRecord;
 showLibraryRecord=function(library){detail(library);const view=document.querySelector('#controlLibraryEditView'),tabs=view.querySelector('.library-detail-tabs');
  if(tabs){tabs.querySelector('button')?.click();tabs.remove()}view.querySelector('#rollbackPanel')?.remove();
  const source=state.publishableVersions.find(r=>r.id===library.id)||library;
  const users=new Map(),add=(name,operation)=>{if(!name)return;if(!users.has(name))users.set(name,new Set());users.get(name).add(operation)};
  (source.applicants||[]).forEach(name=>add(name,'申请'));(source.approvers||[]).forEach(name=>add(name,'审批'));(source.publishers||[]).forEach(name=>add(name,'发布'));add(source.createdBy||source.operator,'创建');
  const workflow=state.approvalWorkflows.find(w=>w.id===source.workflowId);
  for(const node of workflow?.nodes||[])for(const name of Array.isArray(node.approvers)?node.approvers:[])add(name,'审批');
  const related=approvalRecords().filter(r=>rbSame(r.library,library.library));
  const times=new Map();const note=(name,time)=>{if(name&&time&&(!times.has(name)||times.get(name)<time))times.set(name,time)};
  for(const record of related){add(record.applicant,'申请');note(record.applicant,record.time);for(const p of Object.values(record.progress||{}))for(const event of p.log||[]){add(event.operator,'审批');note(event.operator,event.time)}}
  for(const task of state.releaseTasks.filter(r=>rbSame(r.library,library.library))){add(task.creator,'发布');note(task.creator,task.completed||task.time)}
  note(source.createdBy,source.created);for(const event of state.auditLogs.filter(e=>e.target===library.id||e.target===library.library))note(event.user,event.time);
  const card=view.querySelectorAll('.control-body>section.control-table-card')[1];
  if(card){
   card.innerHTML='<h3 class="library-permissions-title">用户权限</h3><input class="field library-permissions-search" type="search" aria-label="搜索用户名称" placeholder="搜索用户名称" autocomplete="off"><table class="table"><thead><tr><th>序号</th><th>用户名称</th><th>可进行的操作</th><th>最近操作时间</th></tr></thead><tbody></tbody></table>';
   const search=card.querySelector('input'),body=card.querySelector('tbody');
   const renderUsers=()=>{
    const query=search.value.trim().toLocaleLowerCase();
    const matches=[...users].filter(([name])=>name.toLocaleLowerCase().includes(query));
    body.innerHTML=matches.map(([name,operations],index)=>'<tr><td>'+(index+1)+'</td><td>'+escapeDecisionText(name)+'</td><td>'+escapeDecisionText([...operations].join('、'))+'</td><td>'+escapeDecisionText(times.get(name)||'暂无操作记录')+'</td></tr>').join('')||'<tr><td colspan="4">'+(query?'没有匹配的用户':'暂无用户')+'</td></tr>';
   };
   search.oninput=renderUsers;renderUsers();
  }
 };
 if(state.view==='controlLibraryEdit'){const id=sessionStorage.getItem('aoi-control-library-detail-id');const library=controlLibraryRows().find(r=>r.id===id);if(library)showLibraryRecord(library)}
 persistPrototypeState();
})();
