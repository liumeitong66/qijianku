function openLibraryRoleDialog(mode,id){
 const role=libraryRoles.find(r=>r.id===id);
 const menu=mode==='menu', creating=mode==='new';
 if((!role&&!creating)||(!menu&&state.role!=='admin'))return;
 const title=menu?'菜单权限':creating?'新增角色':'编辑角色';
 const locked=state.role!=='admin'||role?.id==='admin';
 $('#dialogHost').innerHTML=`<div class="dialog-backdrop"><section class="dialog role-modal ${menu?'role-menu':''}" role="dialog" aria-modal="true" aria-labelledby="roleTitle">
  <header class="dialog__header"><strong id="roleTitle">${title}</strong><button class="btn" id="dialogClose" aria-label="关闭"><svg aria-hidden="true"><use href="#i-close"/></svg></button></header>
  <div class="dialog__body"></div>
  <footer class="dialog__footer"><button id="roleDialogCancel" class="btn">取消</button><button class="btn btn--primary" id="roleDialogSave">${menu?'保存权限':'保存'}</button></footer>
 </section></div>`;
 const body=$('.role-modal .dialog__body'), save=$('#roleDialogSave');
 $('#dialogClose').onclick=$('#roleDialogCancel').onclick=closeDialog;
 function commit(fields){
  if(state.role!=='admin'||locked)return;
  const target=role||{id:'custom-'+crypto.randomUUID(),permissions:[],system:false};
  Object.assign(target,fields,{updated:permissionNow(),operator:roleLabel(state.role)});
  if(creating){libraryRoles.unshift(target);rolePage=1}
  savePermissionData();closeDialog();renderLibraryRoles();renderSpcPermissions();
  toast(menu?'菜单权限已保存':creating?'角色已创建':'角色已更新');
 }
 if(menu){renderRoleMenu(body,role,locked,save,commit);return}
 body.innerHTML=`<label for="roleDialogName">角色名称 <em>*</em></label>
  <input id="roleDialogName" class="field" required maxlength="30" placeholder="请输入角色名称">
  <div class="form-error" role="alert" id="roleDialogError"></div>
  <label for="roleDialogDescription">角色说明</label>
  <input class="field" id="roleDialogDescription" placeholder="请输入角色说明（可选）">
  <label for="roleDialogStatus">状态</label>
  <select class="select" id="roleDialogStatus"><option value="enabled">启用</option><option value="disabled">停用</option></select>
  <p>${locked?'系统内置管理员角色不可修改':creating?'创建后可在角色列表使用「菜单权限」勾选现有权限。':'可在角色列表使用「菜单权限」调整权限。'}</p>`;
 const name=$('#roleDialogName'),desc=$('#roleDialogDescription'),status=$('#roleDialogStatus');
 name.value=role?.name||'';desc.value=role?.description||'';status.value=role?.enabled===false?'disabled':'enabled';
 name.disabled=desc.disabled=status.disabled=save.disabled=locked;
 name.focus();
 save.onclick=()=>{
  const value=name.value.trim();
  if(!value||libraryRoles.some(r=>r!==role&&r.name===value)){
   $('#roleDialogError').textContent=value?'角色名称已存在':'请输入角色名称';name.focus();return;
  }
  commit({name:value,description:desc.value.trim(),enabled:status.value==='enabled'});
 };
}
function renderRoleMenu(body,role,locked,save,commit){
 const groups=[
  ['模板管理','新建 编辑 重新运行 更换模型 删除 导入 导出 拼接模板 裁剪模板 调整板宽 编辑基础信息 另存为 迁移到C盘 更换模板大图'],
  ['检测','检测（同步、异步） 直通 检测配置修改 告警统计管控 检测图像存储配置'],
  ['复判','复判操作 二次复判 多次复判 重新运行 复判配置 智能调整 替换参考器件 编程优化（含模板库管理） 缺陷自定义配置'],
  ['元器件库','查看 导出 导入 另存为 删除 上传 应用'],
  ['设置','基础配置 检测配置 运控配置 告警配置 模型配置 编程配置 3D配置 数据存储配置 重置/导出配置'],
  ['Hub 平台','自定义图表修改 设备管理修改']
 ].map(([name,items])=>({name,sections:[{actions:items.split(' ').map(label=>[name+'/'+label,label])}]}));
 groups.push({name:'器件库管理平台',sections:libraryPermissionModules});
 const disabled=locked?'disabled':'';
 body.innerHTML=`<div class="role-tabs"><button class="btn" aria-pressed="true">AOI 权限</button><button class="btn" aria-pressed="false">SPI 权限</button></div>
 <p>角色：${escapeDecisionText(role.name)}</p>${locked?'<p>'+(role.id==='admin'?'系统内置管理员角色不可修改':'仅管理员可修改权限')+'</p>':''}
 <div id="roleAOI"><div class="role-tools"><strong id="roleTotal"></strong>
 <button class="link-btn" data-check="all" ${disabled}>全选</button><button class="link-btn" data-check="none" ${disabled}>清空</button>
 <button class="btn" data-expand="all">全部展开</button><button class="btn" data-expand="none">全部收起</button></div>
 ${groups.map(({name,sections})=>`<details open><summary><input type="checkbox" aria-label="选择${name}" ${disabled}>${name}<span></span></summary>
 ${sections.map(section=>`<div class="role-options">${section.name?`<b>${section.name}</b>`:''}
 ${section.actions.map(([key,text])=>`<label><input type="checkbox" value="${key}" data-kind="${section.id?'permissions':'menuPermissions'}" ${disabled}>${text}</label>`).join('')}</div>`).join('')}</details>`).join('')}</div>
 <p id="roleSPI" hidden>暂无可配置的 SPI 权限</p>`;
 const boxes=Array.from(body.querySelectorAll('[data-kind]'));
 const panels=Array.from(body.querySelectorAll('details'));
 for(const box of boxes)box.checked=role[box.dataset.kind]?.includes(box.value)??(role.id==='admin');
 function refresh(){
  $('#roleTotal').textContent='已选权限数量：'+boxes.filter(b=>b.checked).length+' / '+boxes.length;
  for(const panel of panels){
   const parent=panel.querySelector('summary input'),total=panel.querySelectorAll('[data-kind]').length;
   const count=panel.querySelectorAll('[data-kind]:checked').length;
   parent.checked=count===total;parent.indeterminate=count>0&&count<total;
   panel.querySelector('summary span').textContent='（'+count+'/'+total+'）';
  }
 }
 body.onchange=e=>{
  if(e.target.closest('summary'))e.target.closest('details').querySelectorAll('[data-kind]').forEach(b=>b.checked=e.target.checked);
  refresh();
 };
 body.querySelectorAll('[data-check]').forEach(btn=>btn.onclick=()=>{boxes.forEach(b=>b.checked=btn.dataset.check==='all');refresh()});
 body.querySelectorAll('[data-expand]').forEach(btn=>btn.onclick=()=>panels.forEach(p=>p.open=btn.dataset.expand==='all'));
 const tabs=Array.from(body.querySelectorAll('.role-tabs button'));
 tabs.forEach((tab,i)=>tab.onclick=()=>{
  tabs.forEach(t=>t.setAttribute('aria-pressed',String(t===tab)));
  $('#roleAOI').hidden=i===1;$('#roleSPI').hidden=i===0;save.disabled=locked||i===1;
 });
 save.disabled=locked;
 const values=kind=>boxes.filter(b=>b.checked&&b.dataset.kind===kind).map(b=>b.value);
 save.onclick=()=>commit({permissions:values('permissions'),menuPermissions:values('menuPermissions')});
 refresh();
}
