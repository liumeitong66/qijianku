function attachRollbackBasket(library,candidates,dialog,showPart){
 dialog.querySelector('.ad-part-rail > h3')?.remove();
 const baseline=library.currentVersion,queue=new Map(),selected=new Set(),esc=escapeDecisionText;
 const packageOf=item=>demoPackageType(item.part,item.current?.packageType,item.current?.package);
  let index=0,visible=[];
  const packages=new Map();
  candidates.forEach((item,n)=>{
   const pkg=packageOf(item);
   if(!packages.has(pkg))packages.set(pkg,[]);
   packages.get(pkg).push(n);
  });
  const order=new Map([...packages.values()].flat().map((n,position)=>[n,position]));
  const rail=dialog.querySelector('[data-rail-list]'),input=dialog.querySelector('.ad-part-rail input');
  input.type='search';input.placeholder='搜索料号';
  const navigation=document.createElement('div');navigation.className='ad-rollback-navigation';
  navigation.innerHTML='<button type="button" class="btn" data-rollback-prev>上一个料号</button><button type="button" class="btn" data-rollback-next>下一个料号</button>';
  dialog.querySelector('.ad-vertical-tools').append(navigation);
  const previous=navigation.firstElementChild,next=navigation.lastElementChild;
  const adjacent=()=>[visible.findLast(n=>order.get(n)<order.get(index)),visible.find(n=>order.get(n)>order.get(index))];
  function syncNavigation(reveal=false){
   const [before,after]=adjacent();previous.disabled=before===undefined;next.disabled=after===undefined;
   for(const button of rail.querySelectorAll('[data-rollback-part]')){
    const active=Number(button.dataset.rollbackPart)===index;button.classList.toggle('active',active);
    button.setAttribute('aria-current',String(active));
   }
   const active=rail.querySelector('.active');
   if(reveal&&active){
    active.closest('details').open=true;
    const target=active.getBoundingClientRect(),viewport=rail.getBoundingClientRect();
    if(target.top<viewport.top)rail.scrollTop+=target.top-viewport.top;
    else if(target.bottom>viewport.bottom)rail.scrollTop+=target.bottom-viewport.bottom;
   }
  }
  function open(n){if(n===undefined||n===index)return;index=n;showPart(n);syncNavigation(true)}
  previous.onclick=()=>open(adjacent()[0]);next.onclick=()=>open(adjacent()[1]);
  function tree(){
   rail.replaceChildren();visible=[];
   const query=input.value.trim().toLowerCase();
   for(const [pkg,allParts] of packages){
    const parts=allParts.filter(n=>candidates[n].part.toLowerCase().includes(query));
    if(!parts.length)continue;
    const group=document.createElement('details');group.open=true;
    const title=document.createElement('summary');title.textContent=pkg;group.append(title);
    for(const n of parts){
     const button=document.createElement('button');button.type='button';button.className='ad-part-choice';
     button.dataset.rollbackPart=n;button.textContent=candidates[n].part;button.onclick=()=>open(n);
     group.append(button);visible.push(n);
    }
    rail.append(group);
   }
   if(!visible.length)rail.textContent='没有匹配的料号';
   syncNavigation();
  }
  input.oninput=tree;tree();
  const add=document.createElement('button'),list=document.createElement('button');
  add.type=list.type='button';add.className='btn btn--primary';add.textContent='加入待回滚';
  list.className='btn ad-rollback-list-trigger';
  const contextRow=dialog.querySelector(':scope > .ad-tabs');
  const contextTitle=document.createElement('strong');contextTitle.className='ad-rollback-context';contextTitle.textContent=library.library+' · '+baseline;
  contextRow.removeAttribute('role');contextRow.prepend(contextTitle);contextRow.append(list);
  const count=()=>{list.textContent='待回滚清单（'+queue.size+'）';dialog.querySelector('.rollback-floating-list')?.refresh?.()};count();
  function restore(){dialog.querySelector('[data-vertical-side=after] .ad-rollback-version')?.append(add)}
  restore();dialog.addEventListener('rollback-view-updated',restore);
  add.onclick=()=>{const item=candidates[index],choice=dialog.querySelector('.ad-rollback-version select'),source=item.sources[Number(choice.value)];if(!source){toast('请先选择可恢复版本');return}queue.set(item.part,{part:item.part,sourceVersion:source.version,before:structuredClone(item.current),after:structuredClone(source.data),package:packageOf(item)});selected.add(item.part);count();toast('已加入待回滚清单')};
  list.onclick=()=>{
   const existing=dialog.querySelector('.rollback-floating-list');if(existing){existing.remove();return}const modal=document.createElement('section');modal.className='rollback-gallery rollback-floating-list';modal.setAttribute('aria-label','待回滚清单');modal.close=()=>modal.remove();modal.style.cssText='position:fixed;right:22px;top:135px;width:min(840px,64vw);max-height:72vh;overflow:auto;padding:18px;background:white;border:1px solid var(--color-border);box-shadow:0 8px 30px #17274233;z-index:30';
   function draw(){modal.innerHTML='<header class="dialog__header"><strong>待回滚清单</strong><button class="btn" data-close>×</button></header><div style="display:flex;justify-content:flex-end;padding:10px"><button class="btn" data-remove-selected>批量移除</button></div><div style="max-height:45vh;overflow:auto"><table class="table"><thead><tr><th><input type="checkbox" data-all>序号</th><th>封装类型</th><th>料号</th><th>当前版本</th><th>回滚来源版本</th><th>操作</th></tr></thead><tbody>'+[...queue.values()].map((row,n)=>'<tr><td><input type="checkbox" data-select="'+esc(row.part)+'" '+(selected.has(row.part)?'checked':'')+'> '+(n+1)+'</td><td>'+esc(row.package)+'</td><td>'+esc(row.part)+'</td><td>'+esc(baseline)+'</td><td>'+esc(row.sourceVersion)+'</td><td><button class="btn" data-remove="'+esc(row.part)+'">移除</button></td></tr>').join('')+'</tbody></table></div><label class="label" style="margin-top:16px">回滚原因 *</label><textarea class="field" data-reason style="width:100%;height:65px"></textarea><div role="alert" data-error class="form-error"></div><div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn--primary" data-submit>提交回滚</button></div>';
    modal.querySelector('[data-close]').onclick=()=>modal.close();const all=modal.querySelector('[data-all]');all.checked=queue.size>0&&[...queue.keys()].every(k=>selected.has(k));all.onchange=()=>{for(const key of queue.keys())all.checked?selected.add(key):selected.delete(key);draw()};
    modal.querySelectorAll('[data-select]').forEach(b=>b.onchange=()=>b.checked?selected.add(b.dataset.select):selected.delete(b.dataset.select));
    const remove=keys=>{for(const key of keys){queue.delete(key);selected.delete(key)}count();draw()};modal.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>remove([b.dataset.remove]));modal.querySelector('[data-remove-selected]').onclick=()=>remove([...selected]);
    modal.querySelector('[data-submit]').onclick=()=>{const rows=[...queue.values()].filter(r=>selected.has(r.part)),reason=modal.querySelector('[data-reason]').value.trim();if(!rows.length||!reason){modal.querySelector('[data-error]').textContent=!rows.length?'请选择回滚料号':'请填写回滚原因';return}const confirm=document.createElement('dialog');confirm.className='rollback-gallery';confirm.style.padding='20px';confirm.innerHTML='<h3>确认提交回滚</h3><p>将选中的 '+rows.length+' 个料号恢复到清单中的对应版本，并生成新的回滚版本。</p><button class="btn" data-cancel>取消</button> <button class="btn btn--primary" data-confirm>确认回滚</button>';confirm.querySelector('[data-cancel]').onclick=()=>confirm.close();confirm.querySelector('[data-confirm]').onclick=()=>{if(rbPublish(library,baseline,rows,reason)){confirm.close();modal.close();dialog.close();showLibraryRecord(controlLibraryRows().find(r=>r.id===library.id)||library);toast('已生成并发布回滚版本')}else{confirm.close();modal.querySelector('[data-error]').textContent='当前版本或权限已变化，请关闭后重新查看'}};confirm.onclose=()=>confirm.remove();document.body.append(confirm);confirm.showModal()};
   }modal.refresh=()=>{const reason=modal.querySelector('[data-reason]')?.value||'';draw();modal.querySelector('[data-reason]').value=reason};draw();modal.onclose=()=>modal.remove();dialog.append(modal);
  };
}
