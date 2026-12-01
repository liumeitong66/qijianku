function openVersionPartDetail(version,part,type,trigger,view){
 const samePart=item=>item.part===part;
 const source=approvalRecords().find(record=>record.id===version.source);
 const approved=source?.items?.find(item=>samePart(item)&&item.type===type&&
  (item.approvalStatus||source.status)==='approved');
 const isDemo=version.source==='演示数据'||/^(AP-DEMO-NODE-[1-3]-VERSION|VER-DEMO-MULTI)$/.test(version.source);
 const examples=isDemo?approvalRecords().filter(record=>rbSame(record.library,version.library))
  .flatMap(record=>record.items||[]).filter(item=>samePart(item)&&item.after):[];
 const example=examples.find(item=>item.parameterDetails?.length)||examples[0];
 const rollback=version.rollbackItems?.find(samePart);
 const before={},after={};
 for(const change of buildVersionChangeRows(version).filter(samePart)){
  const key=change.item==='器件框'?'frame':change.item;
  if(change.before!=null&&change.before!=='—')before[key]=change.before;
  if(change.after!=null&&change.after!=='—')after[key]=change.after;
 }
 const item={
  ...approved,part,type,
  before:type==='新增'?null:(rollback?.before??approved?.before??before),
  after:type==='删除'?null:(rollback?.after??approved?.after??{
   ...example?.after,...after,package:versionPartPackage(version,part),partId:part
  })
 };
 if(example?.parameterDetails){
  item.parameterDetails=example.parameterDetails.map(field=>({
   ...field,before:null,after:field.id==='package'?versionPartPackage(version,part):field.after
  }));
  if(after.frame)item.parameterDetails.push({id:'release-frame',name:'器件框尺寸',group:'基本参数',path:'器件框',before:null,after:after.frame});
 }
 if(!view){
  const library=controlLibraryRows().find(row=>libraryKey(row.library)===libraryKey(version.library));
  view={
   parts:[...new Map(buildVersionChangeRows(version).map(row=>[row.part,{part:row.part,type:row.type,package:versionPartPackage(version,row.part)}])).values()],
   libraryInfo:[['器件库名称',version.library],['器件库版本',version.version],['创建时间',library?.created],['更新时间',versionRecordMetadata(version).time]],
   select:row=>openVersionPartDetail(version,row.part,row.type,trigger,view)
  };
 }
 openVersionApprovalDetail(version,item,trigger,isDemo,view);
}

function openVersionComparison(version){
 const changes=buildVersionChangeRows(version),parts=[...new Set(changes.map(r=>r.part))];if(!parts.length){toast('暂无变更明细');return}
 function show(part){
  document.querySelector('.approval-detail-dialog[open]')?.close();
  const rows=changes.filter(r=>r.part===part),before={},after={};
  rows.forEach(row=>{before[row.item||'料号参数']=row.before;after[row.item||'料号参数']=row.after});
  openRollbackParameterComparison({library:version.library,currentVersion:version.previous||'未记录',part,current:before,sources:[{version:version.version,data:after}],selected:0,onChange:()=>{}});
  const dialog=document.querySelector('.approval-detail-dialog[open]');const label=dialog.querySelector('.ad-rollback-version');label.querySelector('select').setAttribute('aria-label','对比版本');
  const select=document.createElement('select');select.className='select';select.setAttribute('aria-label','查看变更料号');parts.forEach(p=>{const o=new Option(p,p);o.selected=p===part;select.append(o)});select.onchange=()=>show(select.value);label.prepend(select);
 }show(parts[0]);
}
(() => {
 const originalSetView=setView;setView=function(name){return originalSetView(name==='releaseManagement'?'controlDashboard':name)};
 document.querySelectorAll('.nav-rail button').forEach(button=>{if(button.dataset.view==='releaseManagement'||button.getAttribute('aria-label')==='设置')button.style.setProperty('display','none','important')});
 if(state.view==='releaseManagement')setView('controlDashboard');
 // Remove only the source column; preserve table event handlers.
 const fixLibraries=()=>{const table=document.querySelector('#controlLibrariesView table');if(!table)return;const head=table.tHead?.rows[0];if(!head)return;
  for(const row of table.tBodies[0].rows)if(row.cells.length===head.cells.length+1)row.deleteCell(4)
 };
 const librariesRender=renderControlLibraries;renderControlLibraries=function(){librariesRender();fixLibraries()};fixLibraries();
 if(!state.versionHistories.some(v=>v.source==='DEMO-ROLLBACK-VERSION')){
  state.versionHistories.push({library:'经典器件库',version:'V1.23.33',previous:'V1.23.32',level:'修订版本',releaseType:'rollback',source:'DEMO-ROLLBACK-VERSION',operator:'陈工',time:'2026-08-19 10:30:00',added:[],modified:[{part:'0603-100NF',changes:[{item:'检测阈值',before:'72',after:'68'}]}],deleted:[],rollbackItems:[{part:'0603-100NF',sourceVersion:'V1.23.30',before:{threshold:72},after:{threshold:68}}]});
  state.releaseTasks.push({id:'DEMO-ROLLBACK-VERSION',library:'经典器件库',version:'V1.23.33',status:'success',creator:'陈工',time:'2026-08-19 10:30:00',completed:'2026-08-19 10:30:00',releaseType:'rollback'});persistPrototypeState();
 }
})();

// Explicit provenance for seeded examples; real historical records retain their recorded source.
for(const entry of state.versionHistories){if(entry.source==='演示数据'&&!entry.originType)entry.originType='import';}
