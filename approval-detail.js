// Approval presentation only. Decisions still use the existing row handlers and submit flow.
(() => {
 const esc=escapeDecisionText;
 const labels={frame:'器件框尺寸',threshold:'检测阈值',packageType:'封装类型',package:'封装类型',enabled:'器件启用',detectExtra:'检测多件',x:'X 坐标',y:'Y 坐标',width:'宽度',height:'高度',angle:'角度'};
 const format=v=>v==null?'无':typeof v==='boolean'?(v?'开启':'关闭'):Array.isArray(v)?v.map(format).join('、'):typeof v==='object'?JSON.stringify(v):String(v);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function flatten(data,prefix='',out={}){
  for(const [key,value] of Object.entries(data||{})){
   if(/image|imageUrl/i.test(key))continue;
   const path=prefix?prefix+'.'+key:key;
   if(value&&typeof value==='object'&&!Array.isArray(value))flatten(value,path,out);else out[path]=value;
  }return out;
 }
 function fields(item){
  if(item.parameterDetails)return item.parameterDetails.map(field=>{
   const before=field.id==='package'&&field.before!=null?demoPackageType(item.part,field.before):field.before;
   const after=field.id==='package'&&field.after!=null?demoPackageType(item.part,field.after):field.after;
   return {...field,before,after,changed:!same(before,after)};
  });
  const before=flatten(item.before),after=flatten(item.after);
  const actual=[...new Set([...Object.keys(before),...Object.keys(after)])].map(path=>({id:path,name:labels[path.split('.').pop()]||path,group:/threshold|偏移|误差/i.test(path)?'阈值调整':'基本参数',path,before:before[path],after:after[path],changed:!same(before[path],after[path])}));
  // Prefer real snapshot fields. Supplemental named details cover older requests without snapshots.
  return actual.length?[...approvalParameterSchema.map(schema=>({...schema,group:schema.group||'基本参数',before:before[schema.id],after:after[schema.id],changed:!same(before[schema.id],after[schema.id])})),...actual.filter(f=>!approvalParameterSchema.some(schema=>schema.id===f.id))]:(item.changeDetails||[]).map((f,n)=>({...f,id:'detail-'+n,group:f.group||'基本参数',changed:!same(f.before,f.after)}));
 }
 function seedSamples(){
  for(const record of state.history.filter(r=>r.demoNode)){
   for(const [n,item] of record.items.entries()){
    if(item.detailSampleVersion===3)continue;
    const rows=[
     {id:'enabled',group:'基本参数',path:'当前器件',name:'器件启用',before:true,after:true},
     {id:'detectExtra',group:'基本参数',path:'当前器件',name:'检测多件',before:true,after:false},
     {id:'package',group:'基本参数',path:'料号信息',name:'封装类型',before:approvalPackage(item),after:approvalPackage(item)},
     {id:'polarity',group:'基本参数',path:'算法配置',name:'极性搜索基本角度',before:['90° / 270°','180°'],after:['90° / 270°']},
     {id:'dl',group:'基本参数',path:'DL配置',name:'模型版本',before:'DL-0603 V1.2',after:'DL-0603 V1.3'},
     {id:'offsetX',group:'阈值调整',path:'错位偏移阈值',name:'最大允许偏移 X',before:'20%',after:'15%'},
     {id:'offsetY',group:'阈值调整',path:'错位偏移阈值',name:'最大允许偏移 Y',before:'20%',after:'20%'},
     {id:'angle',group:'阈值调整',path:'错位偏移阈值',name:'最大允许角度',before:'3°',after:'2°'},
     {id:'area',group:'阈值调整',path:'封装尺寸指标',name:'面积误差',before:'20%',after:'15%'}
    ];
    if(n!==0||record.demoNode!==1)rows.push(...['宽度','高度'].map((name,k)=>({id:'frame'+k,group:'基本参数',path:'器件框 1',name,before:(k?48:24)+' px',after:(k?50:26)+' px',boxId:'component-1',beforeBox:{x:26,y:25,w:48,h:50},afterBox:{x:24,y:23,w:52,h:54}})));
    const existing=new Map(rows.map(f=>[f.id,f]));
    const defaults={position:'C6',cad:'CAD 0',panel:'拼板5',enabled:true,detectExtra:false,badBoard:false,compareFrame:['器件框比对'],correctAngle:'旋转角度',partId:item.part,reference:'C6 (panel0)',package:approvalPackage(item),polarized:'无极性',polarity:['180°'],allowedAngles:[],colorRing:false,sameSide:true,generatePads:false,padOverlap:'0.60',pinGeneration:'基于封装框',regeneratePads:false,solderAnchor:'自动(引脚优先)',bodyImage:'RGB图',padImage:'RGB图',bodyDefectImage:'白图',padDefectImage:'RGB图',ocrLayer:'设置',ocrEnabled:true,ocrUnderline:false,ocrKeywords:[['D05',0]],ocrResult:[['D05','OK']],offsetUnit:'百分比',offsetX:'20.00',offsetY:'20.00',angle:'1.50°',sizeDetection:'错件',area:20,widthError:10,lengthError:10};
    const real=approvalParameterSchema.map(schema=>{const old=existing.get(schema.id);let value=defaults[schema.id];if(schema.type==='ai')value={enabled:schema.id!=='ai6',value:[50,50,85,75,65,50,0][Number(schema.id.slice(2))]};if(schema.type==='advanced')value=[70,50,50,50][Number(schema.id.slice(8))];return {...schema,group:schema.group||'基本参数',before:value,after:old?.after??value}});
    rows.splice(0,rows.length,...real,...rows.filter(f=>f.boxId));
(f=>{f.before=null});
    if(item.type==='删除')rows.forEach(f=>{f.after=null});
    item.parameterDetails=rows;item.detailSampleVersion=3;
    item.approvalScope=n===0?'料号共用参数 · 设备 A · D3、D6 · 拼板 1 / 2':'器件实例 · '+item.device+' · D3 · 拼板 1';
   }
  }
 }
 seedSamples();
 let activeDialog=null;
 function finalOpinion(record,item){
 const p=aggProgress(record,item.part),events=p.log||[];const last=events[events.length-1];
 return item.approvalOpinion||item.approvalReason||last?.opinion||record.approvalOpinion||record.rejectionReason||'—';
 }
 function enhance(record){
  if(!record)return;
  const host=document.querySelector('#requestDetail'),initiated=state.approvalFilter==='initiated';
  host.querySelectorAll('.aggregate-review-links').forEach(el=>el.remove());
  if(initiated){host.querySelectorAll('[data-filter-applicant]').forEach(el=>el.remove());host.querySelectorAll('.aggregate-group-reject').forEach(el=>el.remove())}

  for(const section of host.querySelectorAll('[data-approval-section="detail"] section.control-table-card')){
   const table=section.querySelector('table');if(!table||table.dataset.detailEnhanced)continue;
   table.dataset.detailEnhanced='true';
   const headers=[...table.tHead.rows[0].cells],names=headers.map(h=>h.textContent.trim());
   const summaryIndex=names.indexOf('变更项');if(summaryIndex<0)continue;
   const beforeIndex=names.indexOf('修改前'),afterIndex=names.indexOf('修改后');
   headers[summaryIndex].childNodes.forEach(node=>{if(node.nodeType===3)node.textContent='变更摘要'});
   const groupFields=[];
   for(const row of table.tBodies[0].rows){
    const id=row.querySelector('[data-agg-result]')?.dataset.aggResult,item=record.items.find(i=>i.candidateId===id);if(!item)continue;
    row.dataset.detailCandidate=id;
    const list=fields(item).filter(f=>f.changed);groupFields.push(...list);
    const cell=row.cells[summaryIndex];cell.className='approval-summary';
    cell.innerHTML='<span>基本参数 <b>'+list.filter(f=>f.group!=='阈值调整').length+'</b> 项</span><span class="ad-summary-separator">·</span><span>阈值调整 <b>'+list.filter(f=>f.group==='阈值调整').length+'</b> 项</span>';
    const more=document.createElement('button');more.type='button';more.className='btn';more.textContent='查看明细';more.onclick=()=>openCompare(record,item,row);cell.append(more);
    const pendingView=state.approvalFilter==='pending'&&record.status==='pending';
    const action=row.querySelector('.aggregate-row-action-cell');
    if(pendingView&&action&&!action.querySelector('.aggregate-row-decisions')){
     for(const text of ['通过','驳回']){const button=document.createElement('button');button.type='button';button.className='btn';button.textContent=text;button.disabled=true;button.title='该项已处理或上一节点未通过，仅供查看';action.append(button)}
    }
    [...row.querySelectorAll('.approval-comparison-cell .approval-thumb')].forEach(button=>button.onclick=()=>openCompare(record,item,row));
    [afterIndex,beforeIndex].sort((a,b)=>b-a).forEach(index=>{if(index>=0)row.deleteCell(index)});
   }
   for(const index of [afterIndex,beforeIndex].sort((a,b)=>b-a))if(index>=0){table.tHead.rows[0].deleteCell(index);table.querySelector('colgroup')?.children[index]?.remove()}
   if(initiated){
    const head=table.tHead.rows[0],prev=[...head.cells].findIndex(cell=>cell.textContent.trim()==='上一节点审批结果');
    if(prev>=0){head.deleteCell(prev);table.querySelector('colgroup')?.children[prev]?.remove();for(const row of table.tBodies[0].rows)row.deleteCell(prev)}
    const resultIndex=[...head.cells].findIndex(cell=>/本节点审批结果|^审批结果$/.test(cell.textContent.trim()));
    if(resultIndex>=0){head.cells[resultIndex].textContent='审批结果';const opinion=document.createElement('th');opinion.textContent='审批意见';head.cells[resultIndex].after(opinion);
     for(const row of table.tBodies[0].rows){const item=record.items.find(i=>i.candidateId===row.dataset.detailCandidate);if(!item)continue;row.cells[resultIndex].textContent={approved:'通过',rejected:'驳回',withdrawn:'已撤回'}[item.approvalStatus||record.status]||'审批中';const cell=row.insertCell(resultIndex+1);cell.textContent=finalOpinion(record,item)}
    }
   }
   const head=table.tHead.rows[0];
   // Hide image cells without discarding snapshot sources used by the comparison dialog.
   const imageIndex=[...head.cells].findIndex(cell=>cell.textContent.trim()==='器件图');
   if(imageIndex>=0){head.cells[imageIndex].hidden=true;const col=table.querySelector('colgroup')?.children[imageIndex];if(col)col.style.display='none';for(const row of table.tBodies[0].rows)row.cells[imageIndex].hidden=true}
   if(state.approvalFilter!=='pending'||record.status!=='pending'){
    const actionIndex=[...head.cells].findIndex(cell=>cell.textContent.trim()==='操作');
    if(actionIndex>=0){head.deleteCell(actionIndex);table.querySelector('colgroup')?.children[actionIndex]?.remove();for(const row of table.tBodies[0].rows)row.deleteCell(actionIndex)}
   }

  }
 }
 const originalRender=renderDetail;
 renderDetail=function(record){if(record&&!record.aggregate&&['initiated','done','all'].includes(state.approvalFilter))record={...record,items:(record.items||[]).map((item,index)=>({...item,candidateId:'record-'+index,approvalStatus:record.status,applicant:record.applicant}))};if(activeDialog)activeDialog.close();originalRender(record);enhance(record)};
 // The legacy image observer rebinds thumbnails; delegate this column in capture phase.
 document.querySelector('#requestDetail').addEventListener('click',event=>{
  const thumb=event.target.closest('.approval-comparison-cell .approval-thumb');if(!thumb)return;
  const row=thumb.closest('tr'),record=approvalRecords().find(r=>r.id===state.selectedApprovalId),item=record?.items.find(i=>i.candidateId===row.dataset.detailCandidate);
  if(item){event.preventDefault();event.stopImmediatePropagation();openCompare(record,item,row,"image")}
 },true);
 function openCompare(record,initial,initialRow,startTab){
  const visible=record.rollbackCompare?[initialRow]:[...document.querySelectorAll('#requestDetail [data-detail-candidate]')].filter(r=>!r.hidden&&!r.hasAttribute('data-filtered-row'));
  const itemsById=new Map(record.items.map(item=>[item.candidateId,item]));
  const rows=visible.filter(row=>itemsById.has(row.dataset.detailCandidate));
  if(!rows.includes(initialRow))rows.push(initialRow);
  let index=rows.indexOf(initialRow),mode='rgb',onlyChanged=false,overlay=false,zoom=1,pan={x:0,y:0},selectedBox=null,activeTab=startTab||'basic';
  let diffIndex=-1;
  const dialog=document.createElement('dialog');activeDialog=dialog;dialog.className='approval-detail-dialog ad-workspace ad-vertical-workspace';
  dialog.innerHTML='<header class="dialog__header"><div><strong data-title></strong><div class="ad-meta" data-meta hidden></div></div><button type="button" class="btn" data-close aria-label="关闭变更对比">×</button></header><div class="ad-toolbar"><button class="btn" data-prev>上一条申请</button><button class="btn" data-next>下一条申请</button><span class="ad-position"></span></div><div class="ad-body"><section class="ad-visual"><div class="ad-toolbar"><button class="btn" data-mode="rgb">RGB 图</button><button class="btn" data-mode="white">白图</button><button class="btn" data-layout>叠加对比</button><button class="btn" data-zoom="-1" aria-label="缩小">−</button><button class="btn" data-zoom="1" aria-label="放大">＋</button><button class="btn" data-reset>重置视图</button></div><div class="ad-images">'+['before','after'].map(side=>'<figure data-side="'+side+'"><figcaption>'+(side==='before'?'修改前 · 橙色虚线':'修改后 · 蓝色实线')+'</figcaption><div class="ad-viewport"><div class="ad-canvas"><img alt="'+(side==='before'?'修改前':'修改后')+'器件图"><div data-boxes></div></div><div class="ad-empty" hidden>无器件图</div></div></figure>').join('')+'</div></section><section class="ad-params"><div class="ad-toolbar"><button class="btn" data-only>仅看变更</button><button class="btn" data-all>全部参数</button></div><div data-parameters></div></section></div><footer class="ad-footer"><span data-status></span><input class="field ad-opinion" data-opinion placeholder="审批意见（可选，随当前节点审批记录保存）" aria-label="审批意见"><button class="btn" data-reject>驳回</button><button class="btn btn--primary" data-approve>通过</button></footer>';
  const q=selector=>dialog.querySelector(selector);
  dialog.classList.add('ad-comparison-workspace');
  const header=q('.dialog__header');
  const context=header.firstElementChild;
  context.className='ad-review-context';
  if(!record.rollbackCompare){
   const status=document.createElement('span');
   status.className=statusClass(record.status);
   status.textContent=document.querySelector('#requestDetail .aggregate-topbar .status')?.textContent||statusText(record.status)||'';
   context.querySelector('[data-title]').after(status);
  }
  const caption=document.createElement('strong');
  caption.textContent=record.rollbackCompare?'数据回滚':'审批详情';
  header.prepend(caption);
  header.after(context);
  const close=q('[data-close]');
  close.textContent='‹';
  close.setAttribute('aria-label',record.rollbackCompare?'返回器件库':'返回审批列表');
  header.prepend(close);
  const tabs=document.createElement('div');tabs.className='ad-tabs';tabs.setAttribute('role','tablist');tabs.innerHTML=['image','basic','threshold'].map(key=>'<button type="button" class="ad-tab" role="tab" data-tab="'+key+'"></button>').join('');q('.ad-body').before(tabs);
  const navigation=q('[data-prev]').parentElement;navigation.classList.add('ad-part-navigation');tabs.append(navigation);
  q('.ad-visual').id='ad-image-panel';q('.ad-params').id='ad-parameter-panel';
  function switchTab(key){activeTab=key;dialog.classList.toggle('ad-image-workspace',key==='image');q('.ad-visual').hidden=key!=='image';q('.ad-params').hidden=false;dialog.querySelectorAll('[data-tab]').forEach(b=>{b.setAttribute('aria-selected',String(b.dataset.tab===key));b.tabIndex=b.dataset.tab===key?0:-1});paintParams()}
  tabs.querySelectorAll('[data-tab]').forEach(b=>{b.onclick=()=>switchTab(b.dataset.tab);b.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const keys=['image','basic','threshold'],next=keys[(keys.indexOf(activeTab)+(e.key==='ArrowRight'?1:2))%3];switchTab(next);tabs.querySelector('[data-tab="'+next+'"]').focus()}}});

  if(record.rollbackCompare){
   const versions=document.createElement('div');versions.className='ad-rollback-version';const select=document.createElement('select');select.className='select';select.setAttribute('aria-label','对比可恢复版本');
   const renderVersions=()=>{
    const {sources,selected}=record.rollbackCompare;
    select.replaceChildren(...sources.map((source,n)=>new Option(source.version,n)));select.value=selected;
   };
   renderVersions();
   versions.append(select);tabs.before(versions);
   select.onchange=()=>{
    const compare=record.rollbackCompare,choice=Number(select.value);
    initial.after=compare.sources[choice].data;compare.selected=choice;
    compare.onChange(choice);compare.updateRow(initialRow,initial);show();
   };
   dialog.switchRollbackPart=config=>{
    const compare=record.rollbackCompare;
    Object.assign(compare,config);
    Object.assign(initial,{part:config.part,before:config.current,after:config.sources[config.selected].data});
    renderVersions();compare.updateRow(initialRow,initial);show();
   };
   q('.ad-footer').hidden=true;q('.ad-part-navigation').style.display='none';q('[data-prev]').hidden=q('[data-next]').hidden=q('.ad-position').hidden=true;
  }
  const rail=document.createElement('aside');rail.className='ad-part-rail';rail.innerHTML='<h3>变更料号</h3><input class="field" placeholder="搜索本申请料号" aria-label="搜索变更料号"><div data-rail-list></div>';q('.ad-body').before(rail);
  function drawRail(){
   const query=rail.querySelector('input').value.trim().toLowerCase();
   const list=rail.querySelector('[data-rail-list]');if(record.rollbackCompare){if(!list.children.length)list.textContent=initial.part;return}list.replaceChildren();
   const packages=new Map();
   const branch=(parent,label)=>{const group=document.createElement('details');group.open=true;const title=document.createElement('summary');title.textContent=label;group.append(title);parent.append(group);return group};
   rows.forEach((row,n)=>{
    const item=itemsById.get(row.dataset.detailCandidate);
    const applicant=item.applicant||record.applicant||'申请人未记录';
    if(![item.part,applicant].some(value=>value.toLowerCase().includes(query)))return;
    const pkg=aggregateDisplayPackage(item,/^(AP-DEMO-|FLOW-DEMO-)/.test(record.id||''));
    if(!packages.has(pkg))packages.set(pkg,{node:branch(list,pkg),parts:new Map()});
    const {node,parts}=packages.get(pkg);
    if(!parts.has(item.part))parts.set(item.part,branch(node,item.part));
    const button=document.createElement('button');button.type='button';button.className='ad-part-choice';
    button.classList.toggle('active',n===index);button.textContent=[item.type,applicant].filter(Boolean).join(' · ');
    button.title=[applicant,item.receiptId,item.submittedAt].filter(Boolean).join(' · ');
    button.onclick=()=>{index=n;show();list.querySelector('.active')?.focus({preventScroll:true})};
    parts.get(item.part).append(button);
   });
   if(!list.children.length)list.textContent='没有匹配的申请';
  }
  rail.querySelector('input').oninput=drawRail;
  const sideSwitch=document.createElement('div');sideSwitch.className='ad-sidebar-switch';sideSwitch.innerHTML='<span>参数预览</span><button class="btn" data-preview="before">变更前</button><button class="btn btn--primary" data-preview="after">变更后</button>';q('.ad-params').prepend(sideSwitch);dialog.dataset.previewSide='after';sideSwitch.querySelectorAll('button').forEach(button=>button.onclick=()=>{dialog.dataset.previewSide=button.dataset.preview;sideSwitch.querySelectorAll('button').forEach(b=>b.classList.toggle('btn--primary',b===button))});
  let verticalReady=false,pairedTab="basic";
  function paintParams(){if(verticalReady){buildVertical();dialog.dispatchEvent(new Event('rollback-view-updated'))}else paintParameterPanels()}
  function buildVertical(){
   const figures=['before','after'].map(side=>q('[data-side='+side+']'));
   const savedTab=activeTab;const content={before:{},after:{}};
   for(const key of ['basic','threshold']){activeTab=key;paintParameterPanels();dialog.querySelectorAll('.ad-form-side').forEach((panel,n)=>{const heading=document.createElement('h3');heading.textContent=key==='basic'?'基本参数':'阈值调整';heading.id='ad-vertical-'+key+'-'+n;content[n?'after':'before'][key]=[...panel.querySelector('.ad-form-scroll').children]})}
   activeTab=savedTab;
   const versionPicker=q('.ad-rollback-version');let scroll=q('.ad-vertical-scroll');if(!scroll){scroll=document.createElement('div');scroll.className='ad-vertical-scroll';q('.ad-body').append(scroll)}scroll.replaceChildren();
   ['before','after'].forEach((side,n)=>{
    const section=document.createElement('section');section.className='ad-vertical-side ad-paired-side';section.dataset.verticalSide=side;
    const title=document.createElement('h2');title.textContent=record.rollbackCompare?(side==='before'?'当前版本 · '+record.baseVersion:'历史版本'):side==='before'?'变更前':'变更后';
    if(!record.rollbackCompare){
     const versionLabel=document.createElement('small');
     versionLabel.textContent=side==='before'?'原始版本':'当前版本';
     title.append(versionLabel);
    }
    if(side==='after'&&versionPicker){
     const header=document.createElement('header');
     header.className='ad-history-heading';
     header.append(title,versionPicker);
     section.append(header);
     dialog.classList.add('ad-history-local');
    }else section.append(title);
    const layout=document.createElement('div');layout.className='ad-paired-layout';layout.append(figures[n]);
    const params=document.createElement('div');params.className='ad-paired-params';const nav=document.createElement('div');nav.className='ad-paired-tabs';nav.setAttribute('role','tablist');
    for(const key of ['basic','threshold']){const button=document.createElement('button');button.type='button';button.className='ad-tab';button.dataset.pairedTab=key;button.setAttribute('role','tab');button.textContent=key==='basic'?'基本参数':'阈值调整';button.onclick=()=>{pairedTab=key;syncPairedTabs()};nav.append(button)}params.append(nav);
    for(const key of ['basic','threshold']){const panel=document.createElement('section');panel.className='ad-paired-content';panel.dataset.pairedPanel=key;panel.setAttribute('role','tabpanel');panel.append(...content[side][key]);if(record.rollbackCompare&&itemNow()[side]===null){panel.replaceChildren();const empty=document.createElement('div');empty.className='empty-state';empty.textContent='该版本无此料号';panel.append(empty)}params.append(panel)}
    layout.append(params);section.append(layout);scroll.append(section);
   });
   syncPairedTabs();
   let syncSource=null;
   dialog.querySelectorAll('[data-paired-panel]').forEach(panel=>panel.onscroll=()=>{
    if(syncSource&&syncSource!==panel)return;syncSource=panel;
    const rows=[...panel.querySelectorAll('[data-param]')],bounds=panel.getBoundingClientRect();
    const anchor=rows.find(row=>row.getBoundingClientRect().bottom>bounds.top);
    for(const other of dialog.querySelectorAll('[data-paired-panel="'+panel.dataset.pairedPanel+'"]')){if(other===panel)continue;
     const match=anchor&&[...other.querySelectorAll('[data-param]')].find(row=>row.dataset.param===anchor.dataset.param);
     if(match)other.scrollTop+=match.getBoundingClientRect().top-other.getBoundingClientRect().top-(anchor.getBoundingClientRect().top-bounds.top);else other.scrollTop=panel.scrollTop;
    }requestAnimationFrame(()=>syncSource=null);
   });
   q('.ad-visual').hidden=true;q('.ad-params').hidden=true;dialog.classList.remove('ad-image-workspace');
   dialog.querySelectorAll('[data-view-box]').forEach(button=>button.onclick=()=>{const section=button.closest('.ad-vertical-side');section.querySelector('figure').scrollIntoView({block:'start'});selectField(button.dataset.viewBox)});
   dialog.querySelectorAll('.ad-box').forEach(button=>button.onclick=()=>{const section=button.closest('.ad-vertical-side');section.querySelector('[data-field-box="'+button.dataset.box+'"]')?.scrollIntoView({block:'center'});selectField(button.dataset.box)});
  }
  function syncPairedTabs(){dialog.querySelectorAll('[data-paired-tab]').forEach(button=>button.setAttribute('aria-selected',String(button.dataset.pairedTab===pairedTab)));dialog.querySelectorAll('[data-paired-panel]').forEach(panel=>panel.hidden=panel.dataset.pairedPanel!==pairedTab)}
  const itemNow=()=>record.items.find(i=>i.candidateId===rows[index].dataset.detailCandidate);
  const imageSource=(side,key)=>rows[index].querySelector('[data-rb-image='+side+']')?.dataset[key]||'';
  const imageChanged=key=>imageSource('before',key)!==imageSource('after',key)||
   (!!(imageSource('before',key)||imageSource('after',key))&&fields(itemNow()).some(field=>!same(field.beforeBox,field.afterBox)));
  const differences=()=>[
   ...['rgb','white'].filter(imageChanged).map(key=>({key})),
   ...fields(itemNow()).filter(field=>field.changed).map(field=>({...field,tab:field.group==='阈值调整'?'threshold':'basic'}))
  ];
  function updateDiffNavigation(jump=false){
   const previous=q('[data-change-prev]');if(!previous)return;
   const changes=differences(),active=changes[diffIndex];
   previous.disabled=diffIndex<=0;q('[data-change-next]').disabled=diffIndex>=changes.length-1;
   q('[data-change-position]').textContent=(active?(diffIndex+1)+' / ':'')+changes.length+' 项变更';
   if(jump&&active?.key){mode=active.key;paintImages()}
   if(jump&&active?.tab){pairedTab=active.tab;syncPairedTabs()}
   dialog.querySelectorAll('.ad-paired-layout figure').forEach(figure=>figure.classList.toggle('ad-image-current',active?.key===mode));
   dialog.querySelectorAll('.ad-paired-content [data-param]').forEach(row=>{
    const selected=!!active?.id&&row.dataset.param===active.id;
    row.classList.toggle('ad-form-current',selected);
    if(jump&&selected){const pane=row.closest('.ad-paired-content');pane.scrollTop+=row.getBoundingClientRect().top-pane.getBoundingClientRect().top-10}
   });
   if(jump&&active){const target=q(active.key?'.ad-paired-layout figure':'.ad-paired-content:not([hidden]) .ad-form-current');target?.closest('.ad-vertical-side').scrollIntoView({block:'nearest'})}
  }
  const transform=()=>dialog.querySelectorAll('.ad-canvas').forEach(canvas=>canvas.style.transform='translate('+pan.x+'px,'+pan.y+'px) scale('+zoom+')');
  const selectField=id=>{selectedBox=id;dialog.querySelectorAll('[data-field-box]').forEach(row=>row.classList.toggle('ad-active',row.dataset.fieldBox===id));dialog.querySelectorAll('.ad-box').forEach(box=>box.classList.toggle('active',box.dataset.box===id));q('[data-field-box="'+id+'"]')?.scrollIntoView({block:'nearest'})};
  function paintParameterPanels(){
   const all=fields(itemNow()),groups=new Map();
   for(const field of all){if(onlyChanged&&!field.changed)continue;const group=field.group||'基本参数';if((activeTab==='threshold')!==(group==='阈值调整'))continue;
    const section=field.path||group;if(!groups.has(section))groups.set(section,[]);groups.get(section).push(field);
   }
   const control=(field,side)=>{
    const value=field[side];
    if(value==null)return '<span class="ad-form-missing">'+(itemNow().type==='新增'&&side==='before'||itemNow().type==='删除'&&side==='after'?'无':'未记录')+'</span>';
    if(field.type==='text')return '<span>'+esc(value)+'</span>';
    if(field.type==='tag')return '<span class="ad-param-tag">'+esc(value)+'</span>';
    if(field.type==='checks'||field.type==='radio')return (field.options||[]).map(option=>'<label class="ad-form-check"><input type="'+(field.type==='checks'?'checkbox':'radio')+'" '+((Array.isArray(value)?value.includes(option):value===option)?'checked':'')+' disabled> '+esc(option)+'</label>').join('');
    if(field.type==='reference'){const src=rows[index].querySelector('[data-rb-image='+side+']')?.dataset.rgb;return '<div class="ad-reference-label">'+esc(value)+'</div><div class="ad-reference-image">'+(src?'<img src="'+src+'" alt="参考器件图">':'未记录器件图')+'</div>'}
    if(field.type==='table'||field.type==='result')return '<table class="ad-ocr-table"><thead><tr><th>'+(field.type==='table'?'关键行':'识别结果')+'</th><th>'+(field.type==='table'?'可错字符数':'OK')+'</th></tr></thead><tbody>'+value.map(v=>'<tr><td>'+esc(v[0])+'</td><td>'+esc(v[1])+'</td></tr>').join('')+'</tbody></table>';
    if(field.type==='config')return '<button class="btn" disabled>设置</button>';
    if(['slider','ai','advanced'].includes(field.type)){const num=typeof value==='object'?value.value:Number.parseFloat(value);return (field.type==='ai'?'<div class="ad-ai-heading"><span class="ad-form-switch '+(value.enabled?'on':'')+'"><span></span></span><span>'+esc(field.name)+'</span><span class="ad-ai-ok">'+(value.enabled?'✓':'')+'</span><button class="btn" disabled>应用AI配置</button></div>':field.type==='advanced'?'<div class="ad-ai-heading"><span>'+esc(field.name)+'</span><button class="btn" disabled>应用AI配置</button></div>':'')+'<div class="ad-slider-line"><input type="range" min="0" max="100" value="'+num+'" disabled><input class="field" value="'+num+'" readonly></div><div class="ad-slider-legend"><span>严格</span><span>中等</span><span>宽松</span></div>'}
    if(typeof value==='boolean')return '<span class="ad-form-switch '+(value?'on':'')+'" role="img" aria-label="'+(value?'开启':'关闭')+'"><span></span></span>';
    if(Array.isArray(value))return value.map(v=>'<label class="ad-form-check"><input type="checkbox" checked disabled> '+esc(v)+'</label>').join('');
    if(/角度/.test(field.name)&&typeof value==='string'&&value.includes('/'))return '<label class="ad-form-check"><input type="checkbox" checked disabled> '+esc(value)+'</label>';
    if(field.type==='select'||/封装类型|版本|模式|配置/.test(field.name))return '<select class="select" disabled aria-label="'+esc(field.name)+'"><option>'+esc(format(value))+'</option></select>';
    return '<input class="field" readonly tabindex="-1" aria-label="'+esc(field.name)+'" value="'+esc(format(value)).replaceAll('"','&quot;')+'">';
   };
   q('.ad-params > .ad-toolbar .ad-form-navigation')?.remove();
   q('[data-parameters]').innerHTML='<div class="ad-form-navigation"><button class="btn ad-diff-icon" data-diff-prev title="上一处变更" aria-label="上一处变更">↑</button><button class="btn ad-diff-icon" data-diff-next title="下一处变更" aria-label="下一处变更">↓</button><span data-diff-count></span></div><div class="ad-form-columns">'+['before','after'].map(side=>'<section class="ad-form-side"><h4>'+(side==='before'?'变更前':'变更后')+'</h4><div class="ad-form-scroll">'+([...groups].map(([group,list])=>'<section class="ad-form-card"><h5>'+esc(group)+'</h5>'+list.map(field=>(field.subheading?'<div class="ad-parameter-subheading">'+esc(field.subheading)+'</div>':'')+'<div class="ad-form-row" data-control="'+esc(field.type||'default')+'" data-param="'+esc(field.id)+'" data-changed="'+field.changed+'" data-control="'+(field.type||'')+'" data-stacked="'+!!field.stack+'" '+(field.boxId?'data-field-box="'+esc(field.boxId)+'"':'')+'><div class="ad-form-label">'+esc(field.name)+(field.changed?'<span class="ad-form-change">'+(field.before==null?'新增':field.after==null?'删除':'修改')+'</span>':'')+'</div><div class="ad-form-control">'+control(field,side)+'</div>'+(field.boxId?'<button class="btn" data-view-box="'+esc(field.boxId)+'">查看对应框</button>':'')+'</div>').join('')+'</section>').join('')||'<div class="empty-state">'+(onlyChanged?'当前分类没有参数变化':'未记录此分类的参数')+'</div>')+'</div></section>').join('')+'</div>';
   q('[data-only]').classList.toggle('btn--primary',onlyChanged);q('[data-all]').classList.toggle('btn--primary',!onlyChanged);
   q('.ad-params > .ad-toolbar').append(q('.ad-form-navigation'));
   if(record.rollbackCompare){const headings=dialog.querySelectorAll('.ad-form-side>h4');headings[0].textContent='当前版本 · '+record.baseVersion;headings[1].textContent='可恢复版本 · '+record.rollbackCompare.sources[record.rollbackCompare.selected].version;}
   const panes=[...dialog.querySelectorAll('.ad-form-scroll')];let scrolling=null;
   panes.forEach(pane=>pane.onscroll=()=>{if(scrolling&&scrolling!==pane)return;scrolling=pane;panes.forEach(other=>{if(other!==pane)other.scrollTop=pane.scrollTop});requestAnimationFrame(()=>{scrolling=null})});
   const changed=[...groups.values()].flat().filter(f=>f.changed);let at=-1;
   const jump=delta=>{if(!changed.length)return;at=(at+delta+changed.length)%changed.length;dialog.querySelectorAll('.ad-form-row').forEach(row=>row.classList.toggle('ad-form-current',row.dataset.param===changed[at].id));panes.forEach(pane=>{const target=[...pane.querySelectorAll('[data-param]')].find(r=>r.dataset.param===changed[at].id);if(target)pane.scrollTop+=target.getBoundingClientRect().top-pane.getBoundingClientRect().top-12});q('[data-diff-count]').textContent=(at+1)+' / '+changed.length};
   q('[data-diff-count]').textContent=changed.length+' 处变更';q('[data-diff-prev]').disabled=q('[data-diff-next]').disabled=!changed.length;
   q('[data-diff-prev]').onclick=()=>jump(-1);q('[data-diff-next]').onclick=()=>jump(1);
   dialog.querySelectorAll('[data-view-box]').forEach(button=>button.onclick=()=>{switchTab('image');selectField(button.dataset.viewBox)});
  }
  function paintImages(){
   const item=itemNow(),changed=imageChanged(mode),filterImage=!record.rollbackCompare&&onlyChanged&&!changed;
   for(const side of ['before','after']){
    const figure=q('[data-side='+side+']'),src=filterImage?'':imageSource(side,mode),image=figure.querySelector('img');
    const empty=figure.querySelector('.ad-empty');empty.hidden=!!src;empty.textContent=filterImage?'当前图像模式无变更':'无器件图';
    image.hidden=!src;if(src)image.src=src;else image.removeAttribute('src');
    const boxes=figure.querySelector('[data-boxes]');boxes.replaceChildren();
    // Coordinates must be supplied with the snapshot; never infer a real frame from a picture.
    const regions=new Map(fields(item).filter(f=>f.boxId&&f[side+'Box']&&(!onlyChanged||f.changed||!same(f.beforeBox,f.afterBox))).map(f=>[f.boxId,f]));
    if(src)for(const [id,field] of regions){const bounds=field[side+'Box'],button=document.createElement('button');button.type='button';button.className='ad-box';button.dataset.box=id;button.title=field.path;button.setAttribute('aria-label','查看 '+field.path+' 参数');Object.assign(button.style,{left:bounds.x+'%',top:bounds.y+'%',width:bounds.w+'%',height:bounds.h+'%'});button.onclick=()=>{pairedTab=field.group==='阈值调整'?'threshold':'basic';syncPairedTabs();selectField(id)};boxes.append(button)}
   }
   q('.ad-images').classList.toggle('overlay',overlay);q('[data-layout]').textContent=overlay?'并排对比':'叠加对比';dialog.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('btn--primary',b.dataset.mode===mode));transform();if(selectedBox)selectField(selectedBox);
  }
  function paintStatus(){
   if(record.rollbackCompare)return;
   q('[data-approve]').hidden=q('[data-reject]').hidden=state.approvalFilter!=='pending';
   if(state.approvalFilter!=='pending'){
    const item=itemNow();q('[data-status]').textContent='审批结果：'+({approved:'通过',rejected:'驳回',withdrawn:'已撤回'}[item.approvalStatus||record.status]||'审批中');q('[data-opinion]').value=finalOpinion(record,item);q('[data-opinion]').readOnly=true;q('[data-opinion]').placeholder='审批意见';q('[data-approve]').hidden=q('[data-reject]').hidden=true;return;
   }

   const row=rows[index],current=row.querySelector('[data-agg-result]')?.textContent.trim()||'—';q('[data-status]').textContent='审批结果：'+current;
   const editable=!!row.querySelector('.aggregate-row-decisions button:not(:disabled)');
   q('[data-approve]').disabled=q('[data-reject]').disabled=!editable;
   q('[data-opinion]').readOnly=!editable;
  }
  function show(){
   const item=itemNow(),row=rows[index],all=fields(item);zoom=1;pan={x:0,y:0};selectedBox=null;diffIndex=-1;
   q('[data-title]').textContent=record.rollbackCompare?record.library+' · '+record.baseVersion:record.library;
   const meta=q('[data-meta]');
   meta.hidden=false;
   meta.textContent='当前料号 '+[item.part,item.applicant,item.type,record.rollbackCompare?.demo?'含示例图和模拟参数':null].filter(Boolean).join(' · ');
   q('.ad-position').textContent=(index+1)+' / '+rows.length+' 条申请';q('[data-prev]').disabled=index===0;q('[data-next]').disabled=index===rows.length-1;q('[data-opinion]').value=item.reviewDraftOpinion||'';
   document.querySelector('#requestDetail .rollback-image-current')?.classList.remove('rollback-image-current');row.classList.add('rollback-image-current');row.scrollIntoView({block:'center',inline:'nearest'});drawRail();
   const counts={basic:all.filter(f=>f.group!=='阈值调整'&&f.changed).length,threshold:all.filter(f=>f.group==='阈值调整'&&f.changed).length};
   tabs.querySelector('[data-tab=image]').textContent='器件图对比';tabs.querySelector('[data-tab=basic]').textContent='基本参数';tabs.querySelector('[data-tab=threshold]').textContent='阈值调整';
   if(!startTab)activeTab=counts.basic?'basic':counts.threshold?'threshold':'image';switchTab(activeTab);paintImages();paintStatus();updateDiffNavigation();
  }
  const move=delta=>{if(index+delta>=0&&index+delta<rows.length){index+=delta;show()}};
  q('[data-prev]').onclick=()=>move(-1);q('[data-next]').onclick=()=>move(1);q('[data-close]').onclick=()=>dialog.close();q('[data-only]').onclick=()=>{onlyChanged=true;paintParams()};q('[data-all]').onclick=()=>{onlyChanged=false;paintParams()};dialog.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;paintImages()});q('[data-layout]').onclick=()=>{overlay=!overlay;paintImages()};dialog.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>{zoom=Math.max(.5,Math.min(5,zoom+Number(b.dataset.zoom)*.25));transform()});q('[data-reset]').onclick=()=>{zoom=1;pan={x:0,y:0};transform()};
  dialog.querySelectorAll('.ad-viewport').forEach(view=>{view.addEventListener('wheel',event=>{event.preventDefault();zoom=Math.max(.5,Math.min(5,zoom*(event.deltaY<0?1.12:1/1.12)));transform()},{passive:false});let drag;view.onpointerdown=e=>{if(e.target.closest('button'))return;drag={x:e.clientX,y:e.clientY,px:pan.x,py:pan.y};view.setPointerCapture(e.pointerId)};view.onpointermove=e=>{if(drag){pan={x:drag.px+e.clientX-drag.x,y:drag.py+e.clientY-drag.y};transform()}};view.onpointerup=view.onpointercancel=()=>{drag=null}});
  // Store the opinion on the request item; the submit hook below includes it in the node record.
  q('[data-opinion]').oninput=e=>{
   itemNow().reviewDraftOpinion=e.target.value;
   const rowOpinion=rows[index].querySelector('input[aria-label^="审批意见"]');
   if(rowOpinion)rowOpinion.value=e.target.value;
   document.querySelector('#requestDetail').dispatchEvent(new Event('review-opinion-change'));
  };
  for(const [selector,label] of [['[data-approve]','通过'],['[data-reject]','驳回']])q(selector).onclick=()=>{const button=[...rows[index].querySelectorAll('.aggregate-row-decisions button')].find(b=>b.textContent===label);button?.click();paintStatus()};
  dialog.onkeydown=e=>{if(record.rollbackCompare||e.target.matches('input,textarea'))return;if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(e.key==='ArrowLeft'?-1:1)}};
  dialog.onclose=()=>{activeDialog=null;dialog.remove();rows[index].scrollIntoView({block:'nearest'});rows[index].querySelector('.approval-summary button')?.focus({preventScroll:true})};document.body.append(dialog);dialog.showModal();show();
  const tools=document.createElement('div');tools.className='ad-vertical-tools';tools.append(...q('.ad-visual > .ad-toolbar').children);q('.ad-body').before(tools);
  verticalReady=true;buildVertical();
  const comparisonCaption=document.createElement('strong');
  comparisonCaption.className='ad-review-caption';
  comparisonCaption.textContent='变更对比';
  tools.prepend(comparisonCaption);
  if(!record.rollbackCompare){
   const reviewTools=document.createElement('div');reviewTools.className='ad-review-tools';
   reviewTools.innerHTML='<div class="ad-review-scope" role="group" aria-label="对比内容"><button type="button" class="btn" data-review-scope="all">全部内容</button><button type="button" class="btn" data-review-scope="changed">仅看变更</button></div><div class="ad-review-navigation" role="group" aria-label="变更项定位"><button type="button" class="btn" data-change-prev>上一项变更</button><button type="button" class="btn" data-change-next>下一项变更</button><span data-change-position aria-live="polite"></span></div>';
   tools.append(reviewTools);
   const scopeButtons=[...reviewTools.querySelectorAll('[data-review-scope]')];
   const paintScope=()=>scopeButtons.forEach(button=>{
    const active=(button.dataset.reviewScope==='changed')===onlyChanged;
    button.classList.toggle('btn--primary',active);button.setAttribute('aria-pressed',String(active));
   });
   scopeButtons.forEach(button=>button.onclick=()=>{
    onlyChanged=button.dataset.reviewScope==='changed';
    paintScope();paintParams();paintImages();updateDiffNavigation(true);
   });
   q('[data-change-prev]').onclick=()=>{diffIndex--;updateDiffNavigation(true)};
   q('[data-change-next]').onclick=()=>{diffIndex++;updateDiffNavigation(true)};
   tools.querySelectorAll('[data-mode]').forEach(button=>button.onclick=()=>{mode=button.dataset.mode;paintImages();updateDiffNavigation()});
   paintScope();updateDiffNavigation();
  }
  tabs.querySelectorAll('[data-tab]').forEach(button=>button.hidden=true);
  q('[data-layout]').hidden=true;
  return dialog;
 }
 function openVersionDialog(title,content,trigger,extraClass=''){
  const dialog=document.createElement('dialog');
  dialog.className='version-part-dialog '+extraClass;
  dialog.setAttribute('aria-label',title);
  dialog.innerHTML='<header class="dialog__header"><strong>'+esc(title)+'</strong><button type="button" class="btn" aria-label="关闭">×</button></header>';
  dialog.append(content);
  dialog.querySelector('header button').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{dialog.remove();trigger?.focus()},{once:true});
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
 }
 window.openVersionImagePreview=function(sources,title,trigger,mode='rgb'){
  const image=document.createElement('img');
  image.className='version-enlarged-image';
  const dialog=openVersionDialog(title,image,trigger,'version-image-dialog');
  const controls=document.createElement('div');
  controls.className='version-preview-controls';
  controls.setAttribute('role','group');controls.setAttribute('aria-label','器件图类型');
  for(const [key,label] of [['rgb','RGB 图'],['white','白图']]){
   const button=document.createElement('button');
   button.type='button';button.className='btn';button.textContent=label;button.dataset.mode=key;
   button.disabled=!sources[key];
   button.onclick=()=>{
    image.src=sources[key];image.alt=title+' · '+label;
    for(const option of controls.children){
     option.classList.toggle('btn--primary',option===button);
     option.setAttribute('aria-pressed',String(option===button));
    }
   };
   controls.append(button);
  }
  dialog.querySelector('header button').before(controls);
  const initial=controls.querySelector('[data-mode="'+mode+'"]:not(:disabled)')||controls.querySelector('button:not(:disabled)');
  initial?.click();
 };
 window.openVersionApprovalDetail=function(version,item,trigger,isDemo,view){
  const content=document.createElement('div');
  content.className='version-part-layout';
  content.innerHTML='<section class="version-part-picture"><div class="version-part-tabs" role="group" aria-label="器件图类型"><button type="button" class="btn" data-image="rgb">RGB 图</button><button type="button" class="btn" data-image="white">白图</button></div><div class="version-part-image"></div></section><section class="version-part-parameters"><div class="version-part-tabs" role="group" aria-label="器件参数类别"><button type="button" class="btn" data-group="基本参数">基本参数</button><button type="button" class="btn" data-group="阈值调整">阈值调整</button><button type="button" class="btn" data-group="库信息">库信息</button></div><div class="version-part-values"></div></section>';
  const picture=content.querySelector('.version-part-image');
  const images=document.createElement('tr');
  images.innerHTML=aggregateImageCells(item,isDemo);
  const sources=images.querySelector('[data-rb-image=after]')?.dataset;
  const imageSources={
   rgb:item.type==='删除'?'':sources?.rgb||rollbackDemoImage(item.part,'rgbImage'),
   white:item.type==='删除'?'':sources?.white||rollbackDemoImage(item.part,'whiteImage')
  };
  const title=versionPartPackage(version,item.part)+' - '+item.part;
  function markActive(selector,active){
   for(const button of content.querySelectorAll(selector)){
    button.classList.toggle('btn--primary',button===active);
    button.setAttribute('aria-pressed',String(button===active));
   }
  }
  function showImage(button){
   markActive('[data-image]',button);
   picture.replaceChildren();
   const src=imageSources[button.dataset.image];
   if(!src){picture.textContent=item.type==='删除'?'该版本已删除此器件':'无器件图';return}
   const zoom=document.createElement('button'),image=document.createElement('img');
   const imageTitle=item.part+' · '+button.textContent+(!sources?.[button.dataset.image]||src.startsWith('data:image/svg+xml')?'（示例）':'');
   zoom.type='button';zoom.className='version-image-thumb';zoom.setAttribute('aria-label','放大查看 '+imageTitle);
   image.src=src;image.alt=imageTitle;zoom.append(image);picture.append(zoom);
   if(imageTitle.endsWith('（示例）')){
    const caption=document.createElement('small');caption.textContent='示例图';picture.append(caption);
   }
   zoom.onclick=()=>openVersionImagePreview(imageSources,title,zoom,button.dataset.image);
  }
  const recordedFields=new Map(fields(item).map(field=>[field.id,field]));
  for(const field of item.versionParameters||[])recordedFields.set(field.id,{...field,changed:!same(field.before,field.after)});
  const schemaIds=new Set(approvalParameterSchema.map(field=>field.id));
  const parameters=item.type==='删除'?[]:[
   ...approvalParameterSchema.map(field=>({...field,...recordedFields.get(field.id)})),
   ...[...recordedFields.values()].filter(field=>!schemaIds.has(field.id))
  ];
  const hasRecordedValue=value=>value!=null&&value!=='—'&&value!=='未记录';
  const isUpdated=field=>field.changed&&(hasRecordedValue(field.before)||hasRecordedValue(field.after));
  const parameterTabs=[...content.querySelectorAll('[data-group]')];
  const parameterTools=document.createElement('div');
  parameterTools.className='version-parameter-tools';
  parameterTools.innerHTML='<div role="group" aria-label="参数范围"><button type="button" class="btn" data-scope="all">全部参数</button><button type="button" class="btn" data-scope="changed">更新参数</button></div><div role="group" aria-label="参数定位"><button type="button" class="btn version-param-arrow" data-step="-1" aria-label="上一项参数" title="上一项参数"><svg aria-hidden="true"><use href="#i-chevron-down"/></svg></button><button type="button" class="btn version-param-arrow" data-step="1" aria-label="下一项参数" title="下一项参数"><svg aria-hidden="true"><use href="#i-chevron-down"/></svg></button><span data-param-position aria-live="polite"></span></div>';
  const values=content.querySelector('.version-part-values');
  values.before(parameterTools);
  const category=field=>field.group||'基本参数';
  const available=()=>parameters.filter(field=>view.scope!=='changed'||isUpdated(field))
   .sort((a,b)=>Number(category(a)==='阈值调整')-Number(category(b)==='阈值调整'));
  let currentParameter=null;
  function showParameters(button){
   view.parameterGroup=button.dataset.group;
   markActive('[data-group]',button);
   parameterTools.hidden=button.dataset.group==='库信息';
   values.scrollTop=0;
   if(button.dataset.group==='库信息'){
    content.querySelector('.version-part-values').innerHTML='<section class="version-parameter-group"><dl>'+view.libraryInfo.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value||'—')+'</dd></div>').join('')+'</dl></section>';
    return;
   }
   const ordered=available();
   const index=ordered.indexOf(currentParameter);
   parameterTools.querySelector('[data-step="-1"]').disabled=index<=0;
   parameterTools.querySelector('[data-step="1"]').disabled=!ordered.length||index===ordered.length-1;
   parameterTools.querySelector('[data-param-position]').textContent=index<0?ordered.length+' 项':(index+1)+' / '+ordered.length+' 项';
   markActive('[data-scope]',parameterTools.querySelector('[data-scope="'+(view.scope||'all')+'"]'));
   const rows=ordered.filter(field=>category(field)===button.dataset.group);
   const groups=new Map();
   for(const field of rows){
    const heading=field.path&&field.path!==field.name?field.path:'当前器件';
    if(!groups.has(heading))groups.set(heading,[]);
    groups.get(heading).push(field);
   }
   values.innerHTML=rows.length
    ? [...groups].map(([heading,fields])=>'<section class="version-parameter-group"><h3>'+esc(heading)+'</h3><dl>'+fields.map(field=>{
     const updated=isUpdated(field),current=field===currentParameter;
     const className=[updated?'version-updated-parameter':'',current?'version-current-parameter':''].filter(Boolean).join(' ');
     const value=hasRecordedValue(field.after)?format(field.after):'未记录';
     return '<div class="'+className+'"'+(current?' aria-current="true"':'')+'><dt>'+esc(field.name)+(updated?' <span class="version-parameter-update-label">已更新</span>':'')+'</dt><dd>'+esc(value)+'</dd></div>';
    }).join('')+'</dl></section>').join('')
    : '<div class="empty-state">'+(view.scope==='changed'?'该类别没有更新参数':'暂无该类别的参数记录')+'</div>';
   const current=values.querySelector('.version-current-parameter');
   if(current)values.scrollTop=current.getBoundingClientRect().top-values.getBoundingClientRect().top;
  }
  for(const button of parameterTools.querySelectorAll('[data-scope]'))button.onclick=()=>{
   view.scope=button.dataset.scope;currentParameter=null;
   showParameters(parameterTabs.find(tab=>tab.dataset.group===view.parameterGroup));
  };
  for(const button of parameterTools.querySelectorAll('[data-step]'))button.onclick=()=>{
   const ordered=available();
   const next=ordered[ordered.indexOf(currentParameter)+Number(button.dataset.step)];
   if(!next)return;
   currentParameter=next;showParameters(parameterTabs.find(tab=>tab.dataset.group===category(next)));
  };
  for(const button of content.querySelectorAll('[data-image]'))button.onclick=()=>showImage(button);
  for(const button of parameterTabs)button.onclick=()=>{currentParameter=null;showParameters(button)};
  showImage(content.querySelector('[data-image=rgb]'));
  showParameters(parameterTabs.find(tab=>tab.dataset.group===view.parameterGroup)||parameterTabs[0]);
  const heading='器件视图 · '+item.part+' · '+version.version;
  if(!view.dialog){
   const tree=document.createElement('nav');
   tree.className='version-part-tree';tree.setAttribute('aria-label','封装类型和料号');
   const search=document.createElement('input');
   search.type='search';search.className='field version-part-search';
   search.placeholder='搜索料号';search.setAttribute('aria-label','搜索料号');
   tree.append(search);
   const packages=new Map();
   for(const row of view.parts){
    if(!packages.has(row.package)){
     const group=document.createElement('details'),caption=document.createElement('summary');
     caption.textContent=row.package;group.append(caption);tree.append(group);packages.set(row.package,group);
    }
    const button=document.createElement('button');
    button.type='button';button.className='version-tree-part';button.textContent=row.part;
    button.dataset.part=row.part;button.onclick=()=>view.select(row);
    packages.get(row.package).append(button);
   }
   const noMatch=document.createElement('p');
   noMatch.className='version-part-no-match';noMatch.textContent='没有匹配的料号';noMatch.hidden=true;
   tree.append(noMatch);
   let expandedBeforeSearch=null;
   search.oninput=()=>{
    const query=search.value.trim().toLowerCase();
    if(query&&!expandedBeforeSearch)expandedBeforeSearch=new Set([...packages.values()].filter(group=>group.open));
    let matched=false;
    for(const group of packages.values()){
     const buttons=[...group.querySelectorAll('.version-tree-part')];
     for(const button of buttons)button.hidden=!button.dataset.part.toLowerCase().includes(query);
     group.hidden=buttons.every(button=>button.hidden);matched||=!group.hidden;
     if(query)group.open=!group.hidden;
     else if(expandedBeforeSearch)group.open=expandedBeforeSearch.has(group)||!!group.querySelector('[aria-current="true"]');
    }
    if(!query)expandedBeforeSearch=null;
    noMatch.hidden=matched;
    view.updatePartNavigation();
   };
   content.prepend(tree);
   view.dialog=openVersionDialog(heading,content,trigger,'version-part-workspace');
   const partTools=document.createElement('div');
   partTools.className='version-part-navigation';
   partTools.innerHTML='<button type="button" class="btn version-part-arrow" data-part-step="-1" aria-label="上一个料号" title="上一个料号"><svg aria-hidden="true"><use href="#i-chevron-down"/></svg></button><button type="button" class="btn version-part-arrow" data-part-step="1" aria-label="下一个料号" title="下一个料号"><svg aria-hidden="true"><use href="#i-chevron-down"/></svg></button>';
   view.dialog.querySelector('header button').before(partTools);
  }else{
   const layout=view.dialog.querySelector('.version-part-layout');
   const tree=layout.querySelector('.version-part-tree');
   const scrollTop=tree.scrollTop,focused=tree.contains(document.activeElement)?document.activeElement:null;
   content.prepend(tree);
   layout.replaceWith(content);
   tree.scrollTop=scrollTop;
   focused?.focus({preventScroll:true});
   view.dialog.querySelector('header strong').textContent=heading;
   view.dialog.setAttribute('aria-label',heading);
  }
  const partButtons=[...view.dialog.querySelectorAll('.version-tree-part')];
  for(const button of partButtons){
   const active=button.dataset.part===item.part;
   button.setAttribute('aria-current',active?'true':'false');
   if(active)button.closest('details').open=true;
  }
  view.updatePartNavigation=()=>{
   const visible=partButtons.filter(button=>!button.hidden);
   const index=visible.findIndex(button=>button.dataset.part===item.part);
   for(const button of view.dialog.querySelectorAll('[data-part-step]')){
    const step=Number(button.dataset.partStep);
    const target=visible[index<0&&step<0?visible.length-1:index+step];
    button.disabled=!target;
    button.onclick=()=>{
     if(!target)return;
     target.closest('details').open=true;
     target.click();
     target.scrollIntoView({block:'nearest',inline:'nearest'});
    };
   }
  };
  view.updatePartNavigation();
 };
 function rollbackCompareConfig(config){
  const sources=[...config.sources].sort((a,b)=>rbCompare(b.version,a.version)).slice(0,5);
  return {...config,sources,selected:Math.max(0,Math.min(config.selected||0,sources.length-1))};
 }
 window.openRollbackParameterComparison=function(config){
  config=rollbackCompareConfig(config);
  const item={part:config.part,type:'修改',candidateId:'rollback-comparison',before:config.current,after:config.sources[config.selected].data};
  const row=document.createElement('tr');row.dataset.detailCandidate=item.candidateId;
  const updateRow=(row,item)=>{
   row.innerHTML=aggregateImageCells(item,config.demo===true);
   row.querySelectorAll('[data-rb-image]').forEach(button=>{
    if(item[button.dataset.rbImage]===null)button.closest('td').textContent='—';
    else button.disabled=true;
   });
  };
  updateRow(row,item);
  const record={library:config.library,baseVersion:config.currentVersion,items:[item],rollbackCompare:{...config,updateRow}};
  const dialog=openCompare(record,item,row,'image');
  return {dialog,showPart:next=>dialog.switchRollbackPart(rollbackCompareConfig(next))};
 };
 renderApproval();
})();
