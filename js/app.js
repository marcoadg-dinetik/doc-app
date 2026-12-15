(() => {
"use strict";
const STORAGE_KEY = "visual-api-docs-v1";
const $ = (id) => document.getElementById(id);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2));
const esc = (s="") => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const blankProject = () => ({schemaVersion:1,project:{id:uid(),name:"Mi proyecto API",description:""},modules:[]});
let data = loadData(), selectedModuleId = null, selectedInterfaceId = null, selectedPinId = null;
let catalogTab = "endpoints", dialogSubmit = null, drag = null, toastTimer = null, viewer = false, flowLayoutMode = "auto";

function loadData(){try{const raw=localStorage.getItem(STORAGE_KEY);return raw?normalize(JSON.parse(raw)):blankProject()}catch(e){return blankProject()}}
function normalize(d){
 if(!d || !d.project || !Array.isArray(d.modules)) throw new Error("JSON no válido");
 d.schemaVersion=1; d.modules.forEach(m=>{m.id ||= uid();m.name ||= "Módulo";m.interfaces ||= [];m.endpoints ||= [];m.dataServices ||= [];
 m.interfaces.forEach((i,index)=>{i.id ||= uid();i.name ||= "Interfaz";i.displayOrder=Number.isFinite(Number(i.displayOrder))?Number(i.displayOrder):index;i.pins ||= [];i.nextInterfaceIds ||= [];i.pins.forEach(p=>{p.id ||= uid();p.endpointIds ||= [];p.x=Number(p.x)||50;p.y=Number(p.y)||50;p.color ||= "blue";p.label ||= "Nuevo pin";p.labelType ||= "custom"})});
 m.endpoints.forEach(e=>{e.id ||= uid();e.dataServiceIds ||= [];e.method ||= "GET";e.path ||= "/";e.authentication ??= (e.auth || (e.requiresAuth ? "JWT" : "No"));if(typeof e.authentication === "boolean")e.authentication=e.authentication?"JWT":"No";e.milestone ||= e.hito || "";});
 m.dataServices.forEach(s=>{s.id ||= uid();s.name ||= "Data Service"});
 });const validInterfaceIds=new Set(d.modules.flatMap(m=>m.interfaces.map(i=>i.id)));d.modules.forEach(m=>m.interfaces.forEach(i=>{i.nextInterfaceIds=[...new Set((i.nextInterfaceIds||[]).filter(id=>validInterfaceIds.has(id)&&id!==i.id))]}));return d;
}
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(data));$("saveStatus").textContent="Guardado local";$("projectName").textContent=data.project.name}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2400)}
const currentModule=()=>data.modules.find(m=>m.id===selectedModuleId);
const currentInterface=()=>currentModule()?.interfaces.find(i=>i.id===selectedInterfaceId);
const currentPin=()=>currentInterface()?.pins.find(p=>p.id===selectedPinId);
const findEndpointRef=(id)=>{for(const module of data.modules){const endpoint=module.endpoints.find(item=>item.id===id);if(endpoint)return {module,endpoint}}return null};
function init(){
 $("projectName").textContent=data.project.name;
 bind();
 if(data.modules.length){selectedModuleId=data.modules[0].id;if(data.modules[0].interfaces.length)selectedInterfaceId=data.modules[0].interfaces[0].id}
 renderAll();
 showViewer();
}
function bind(){
 $("addModuleBtn").onclick=()=>moduleDialog();
 $("createFirstModuleBtn").onclick=()=>moduleDialog();
 $("projectSettingsBtn").onclick=()=>projectDialog();
 $("importBtn").onclick=()=>$("importFile").click();
 $("viewerImportBtn").onclick=()=>$ ("importFile").click();
 $("importFile").onchange=importJSON;
 $("exportBtn").onclick=exportJSON;
 $("viewModeBtn").onclick=()=>showViewer();
 $("backToEditorBtn").onclick=()=>showEditor();
 $("addEndpointBtn").onclick=()=>endpointDialog();
 $("importCsvBtn").onclick=()=>$ ("csvFile").click();
 $("csvFile").onchange=importCSV;
 $("closeViewerDetail").onclick=()=>$ ("viewerDetailDialog").close();
 $("addDsBtn").onclick=()=>dsDialog();
 $("uploadImageBtn").onclick=()=>$("imageFile").click();
 $("emptyUploadBtn").onclick=()=>$("imageFile").click();
 $("imageFile").onchange=uploadImage;
 $("addPinBtn").onclick=addPin;
 $("editInterfaceBtn").onclick=()=>interfaceDialog(currentModule(),currentInterface());
 $("deleteInterfaceBtn").onclick=deleteInterface;
 $("catalogSearch").oninput=renderCatalog;
 $("viewerSearch").oninput=renderViewer;
 $("viewerModuleFilter").onchange=renderViewer;
 $("flowLayoutMode").onchange=()=>{flowLayoutMode=$("flowLayoutMode").value;renderViewer()};
 document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{catalogTab=b.dataset.tab;document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));renderCatalog()});
 $("canvasStage").addEventListener("pointerdown",startPinDrag);
 $("canvasStage").addEventListener("pointermove",movePinDrag);
 window.addEventListener("pointerup",endPinDrag);
 $("dialogSaveBtn").onclick=(ev)=>{ev.preventDefault();if(dialogSubmit)dialogSubmit()};
 $("entityForm").onsubmit=(ev)=>{ev.preventDefault();if(dialogSubmit)dialogSubmit()};
}
function renderAll(){renderTree();renderEditor();renderCatalog();$("welcomePanel").hidden=!!currentInterface() || !!currentModule();$("interfaceEditor").hidden=!currentInterface();$("catalogView").hidden=true}
function renderTree(){
 const host=$("moduleTree");host.innerHTML="";
 data.modules.forEach(m=>{
  const wrap=document.createElement("div");wrap.className="module-item";
  const row=document.createElement("div");row.className="module-row"+(m.id===selectedModuleId?" selected":"");
  row.innerHTML=`<span class="tree-icon">▦</span><span class="module-name">${esc(m.name)}</span><span class="tree-actions"><button class="mini-btn" title="Agregar interfaz">＋</button><button class="mini-btn" title="Opciones">⋯</button></span>`;
  row.querySelector(".module-name").onclick=()=>selectModule(m.id);
  const [add,more]=row.querySelectorAll("button");add.onclick=()=>interfaceDialog(m);more.onclick=()=>moduleMenu(m);
  wrap.append(row);
  const children=document.createElement("div");children.className="child-list";
  m.interfaces.forEach((i,index)=>{const c=document.createElement("div");c.className="tree-child"+(i.id===selectedInterfaceId?" active":"");c.innerHTML=`<span>▧</span><span class="child-name">${esc(i.name)}</span><span class="interface-order-actions"><button class="mini-btn" data-move="up" title="Mover arriba" ${index===0?"disabled":""}>↑</button><button class="mini-btn" data-move="down" title="Mover abajo" ${index===m.interfaces.length-1?"disabled":""}>↓</button></span><button class="mini-btn" title="Opciones">⋯</button>`;c.querySelector(".child-name").onclick=()=>selectInterface(m.id,i.id);c.querySelector("[title=Opciones]").onclick=()=>interfaceMenu(m,i);c.querySelectorAll("[data-move]").forEach(btn=>btn.onclick=()=>moveInterface(m,i,btn.dataset.move));children.append(c)});
  const api=document.createElement("div");api.className="tree-child"+(!selectedInterfaceId&&m.id===selectedModuleId?"":"");api.innerHTML="<span>⌘</span><span class='child-name'>Catálogo API</span>";api.onclick=()=>showCatalog(m.id);children.append(api);
  wrap.append(children);host.append(wrap);
 });
}
function moveInterface(module, iface, direction){
 const list=module.interfaces;const index=list.findIndex(x=>x.id===iface.id);const target=index+(direction==="up"?-1:1);if(index<0||target<0||target>=list.length)return;
 [list[index],list[target]]=[list[target],list[index]];list.forEach((item,position)=>item.displayOrder=position);save();renderTree();renderViewer();toast("Orden de interfaces actualizado");
}
function selectModule(id){selectedModuleId=id;selectedInterfaceId=null;selectedPinId=null;renderAll();$("screenTitle").textContent=currentModule().name;$("screenSubtitle").textContent="Selecciona una interfaz o abre el catálogo API del módulo."}
function selectInterface(mid,iid){selectedModuleId=mid;selectedInterfaceId=iid;selectedPinId=null;showEditor();renderAll()}
function renderEditor(){
 const m=currentModule(),i=currentInterface();
 $("welcomePanel").hidden=!!i;
 $("interfaceEditor").hidden=!i;
 $("interfaceActions").hidden=!i;
 if(!i){$("screenTitle").textContent=m?m.name:"Selecciona una interfaz";$("screenSubtitle").textContent=m?"Selecciona una interfaz o abre el catálogo API del módulo.":"Administra las pantallas y documenta sus conexiones con la API.";return}
 $("crumb").textContent=m.name.toUpperCase();$("screenTitle").textContent=i.name;$("screenSubtitle").textContent=i.description||"Documenta los elementos de esta interfaz y sus conexiones.";
 $("canvasInterfaceName").textContent=i.name;$("pinCount").textContent=`${i.pins.length} ${i.pins.length===1?"pin":"pines"}`;
 const img=$("interfaceImage"),empty=$("canvasEmpty"),stage=$("canvasStage");
 if(i.image){img.src=i.image;img.hidden=false;empty.hidden=true;stage.classList.add("has-image")}else{img.hidden=true;img.removeAttribute("src");empty.hidden=false;stage.classList.remove("has-image")}
 renderPins();renderInspector();
}
function renderPins(){
 const layer=$("pinLayer"),i=currentInterface();layer.innerHTML="";if(!i)return;
 i.pins.forEach((p,index)=>{const b=document.createElement("button");b.className=`pin ${esc(p.color)}${p.id===selectedPinId?" selected":""}`;b.style.left=p.x+"%";b.style.top=p.y+"%";b.dataset.pinId=p.id;b.innerHTML=`<span class="pin-dot">${index+1}</span><span class="pin-label">${esc(p.label||"Sin etiqueta")}</span>`;b.title=p.label;b.onclick=(e)=>{e.stopPropagation();selectedPinId=p.id;renderPins();renderInspector()};layer.append(b)});
}
function renderInspector(){
 const p=currentPin(),host=$("inspectorContent");$("inspectorTitle").textContent=p?"Editar pin":"Inspector";
 if(!p){host.innerHTML='<div class="inspector-empty">Selecciona un pin en la captura para consultar o editar sus propiedades.</div>';return}
 const endpointGroups=data.modules.filter(module=>module.endpoints?.length).map(module=>`<div class="endpoint-link-group"><div class="endpoint-link-module">${esc(module.name)}</div>${module.endpoints.map(e=>`<label class="check-row"><input type="checkbox" value="${e.id}" ${p.endpointIds.includes(e.id)?"checked":""}> <span><b>${esc(e.method)}</b> ${esc(e.path)}${e.name?` <small>· ${esc(e.name)}</small>`:""}</span></label>`).join("")}</div>`).join("");
 host.innerHTML=`<div class="field"><label>Etiqueta visible</label><input id="pinLabel" maxlength="90" value="${esc(p.label)}" placeholder="Ej. Validar acceso"><span class="field-hint">Texto libre que aparecerá junto al pin.</span></div>
 <div class="field-row"><div class="field"><label>Tipo de etiqueta</label><select id="pinType"><option value="endpoint">Endpoint</option><option value="description">Descripción</option><option value="custom">Personalizada</option></select></div><div class="field"><label>Color</label><select id="pinColor">${["blue","green","orange","purple","red"].map(c=>`<option value="${c}">${({blue:"Azul",green:"Verde",orange:"Naranja",purple:"Morado",red:"Rojo"})[c]}</option>`).join("")}</select></div></div>
 <div class="field"><label>Descripción / comportamiento</label><textarea id="pinDescription" placeholder="Describe qué hace este elemento…">${esc(p.description||"")}</textarea></div>
 <div class="field"><label>Endpoints relacionados</label><span class="field-hint">Puedes vincular endpoints de cualquier módulo. Se agrupan por módulo para identificarlos fácilmente.</span><div class="link-checks endpoint-link-checks">${endpointGroups||'<div class="field-hint">Primero agrega endpoints al catálogo de algún módulo.</div>'}</div></div>
 <div class="field-hint">Posición: X ${p.x.toFixed(1)}% · Y ${p.y.toFixed(1)}%</div>
 <div class="field-actions"><button class="btn btn-danger-ghost" id="deletePinBtn">Eliminar pin</button><button class="btn btn-primary" id="savePinBtn">Guardar</button></div>`;
 $("pinType").value=p.labelType;$("pinColor").value=p.color;
 $("savePinBtn").onclick=()=>{p.label=$("pinLabel").value.trim()||"Sin etiqueta";p.labelType=$("pinType").value;p.color=$("pinColor").value;p.description=$("pinDescription").value;p.endpointIds=[...host.querySelectorAll('input[type=checkbox]:checked')].map(x=>x.value);save();renderPins();renderInspector();toast("Pin actualizado")};
 $("deletePinBtn").onclick=()=>{if(confirm("¿Eliminar este pin?")){const i=currentInterface();i.pins=i.pins.filter(x=>x.id!==p.id);selectedPinId=null;save();renderEditor();toast("Pin eliminado")}};
}
function addPin(){
 const i=currentInterface();if(!i)return;if(!i.image){toast("Primero carga una captura");return}
 const p={id:uid(),x:50,y:50,label:"Nuevo elemento",labelType:"custom",color:"blue",description:"",endpointIds:[]};i.pins.push(p);selectedPinId=p.id;save();renderEditor();toast("Pin agregado. Arrástralo a su posición.");
}
function startPinDrag(e){const pin=e.target.closest(".pin");if(!pin)return;drag={id:pin.dataset.pinId,moved:false};pin.setPointerCapture?.(e.pointerId)}
function movePinDrag(e){if(!drag)return;const stage=$("canvasStage"),rect=stage.getBoundingClientRect(),img=$("interfaceImage"),ir=img.getBoundingClientRect();if(!img.naturalWidth)return;const x=Math.max(0,Math.min(100,(e.clientX-ir.left)/ir.width*100)),y=Math.max(0,Math.min(100,(e.clientY-ir.top)/ir.height*100));const p=currentInterface()?.pins.find(x=>x.id===drag.id);if(!p)return;p.x=x;p.y=y;drag.moved=true;const el=$(`pin-${p.id}`);renderPins();const pinEl=$("pinLayer").querySelector(`[data-pin-id="${p.id}"]`);if(pinEl){pinEl.style.left=x+"%";pinEl.style.top=y+"%"}}
function endPinDrag(){if(drag?.moved){save();renderInspector()}drag=null}
function uploadImage(e){const file=e.target.files?.[0];if(!file)return;if(!/^image\/(png|jpeg|webp)$/.test(file.type)){toast("Formato no compatible");return}const reader=new FileReader();reader.onload=()=>{const i=currentInterface();if(i){i.image=reader.result;save();renderEditor();toast("Captura cargada")}};reader.readAsDataURL(file);e.target.value=""}
function openDialog(title,eyebrow,fields,submit){
 $("dialogTitle").textContent=title;$("dialogEyebrow").textContent=eyebrow;$("dialogFields").innerHTML=fields;dialogSubmit=submit;$("entityDialog").showModal();
}
function closeDialog(){$("entityDialog").close();dialogSubmit=null}
function field(name,label,value="",type="text",placeholder=""){return `<div class="field"><label>${label}</label><input name="${name}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}"></div>`}
function area(name,label,value="",placeholder=""){return `<div class="field"><label>${label}</label><textarea name="${name}" placeholder="${esc(placeholder)}">${esc(value)}</textarea></div>`}
function formVal(name){return $("dialogFields").querySelector(`[name="${name}"]`)?.value?.trim()||""}
function projectDialog(){openDialog("Configuración del proyecto","PROYECTO",field("name","Nombre del proyecto",data.project.name)+area("description","Descripción",data.project.description),()=>{data.project.name=formVal("name")||"Mi proyecto API";data.project.description=formVal("description");save();closeDialog();renderAll();toast("Proyecto actualizado")})}
function moduleDialog(m=null){openDialog(m?"Editar módulo":"Nuevo módulo","MÓDULOS",field("name","Nombre del módulo",m?.name||"")+area("description","Descripción",m?.description||""),()=>{if(m){m.name=formVal("name");m.description=formVal("description")}else{const n={id:uid(),name:formVal("name")||"Nuevo módulo",description:formVal("description"),interfaces:[],endpoints:[],dataServices:[]};data.modules.push(n);selectedModuleId=n.id;selectedInterfaceId=null}save();closeDialog();renderAll();toast(m?"Módulo actualizado":"Módulo creado")})}
function moduleMenu(m){const action=prompt("Escribe: editar o eliminar","editar");if(action==="editar")moduleDialog(m);else if(action==="eliminar"&&confirm(`¿Eliminar el módulo "${m.name}" y todo su contenido?`)){const removedIds=new Set(m.interfaces.map(i=>i.id));data.modules=data.modules.filter(x=>x.id!==m.id);data.modules.forEach(mod=>mod.interfaces.forEach(i=>i.nextInterfaceIds=(i.nextInterfaceIds||[]).filter(id=>!removedIds.has(id))));if(selectedModuleId===m.id){selectedModuleId=data.modules[0]?.id||null;selectedInterfaceId=null}save();renderAll();toast("Módulo eliminado")}}
function interfaceDialog(m,i=null){
 if(!m)return;
 const all=data.modules.flatMap(mod=>mod.interfaces.map(x=>({interface:x,module:mod}))).filter(x=>x.interface.id!==i?.id);
 const currentLinks=new Set((i?.nextInterfaceIds||[]).filter(id=>all.some(x=>x.interface.id===id)));
 const relationFields=all.length?`<div class="field relation-editor"><label>Relaciones de navegación</label><div class="relation-add-row"><select id="relationTargetSelect"><option value="">Selecciona una interfaz destino…</option>${all.map(({interface:x,module:owner})=>`<option value="${esc(x.id)}">${esc(owner.name)} / ${esc(x.name)}</option>`).join("")}</select><button type="button" class="btn btn-ghost btn-sm" id="addRelationBtn">Agregar</button></div><div id="relationList" class="relation-list"></div><span class="field-hint">Las relaciones son dirigidas: esta interfaz será el origen y las seleccionadas serán sus destinos. Puedes conectar módulos distintos.</span></div>`:'<p class="field-hint">Agrega otra interfaz para crear una relación de navegación.</p>';
 openDialog(i?"Editar interfaz":"Nueva interfaz","INTERFACES",field("name","Nombre de la interfaz",i?.name||"")+area("description","Descripción",i?.description||"")+relationFields,()=>{
  if(i){i.name=formVal("name");i.description=formVal("description");i.nextInterfaceIds=[...currentLinks].filter(id=>all.some(x=>x.interface.id===id))}
  else{const n={id:uid(),name:formVal("name")||"Nueva interfaz",description:formVal("description"),image:null,pins:[],nextInterfaceIds:[]};m.interfaces.push(n);selectedModuleId=m.id;selectedInterfaceId=n.id;selectedPinId=null}
  save();closeDialog();renderAll();toast(i?"Interfaz actualizada":"Interfaz creada")
 });
 const list=$("relationList"),select=$("relationTargetSelect"),add=$("addRelationBtn");
 const renderRelations=()=>{if(!list)return;list.innerHTML=[...currentLinks].map(id=>{const item=all.find(x=>x.interface.id===id);return item?`<div class="relation-row"><span><b>${esc(item.interface.name)}</b><small>${esc(item.module.name)}</small></span><button type="button" class="relation-remove" data-remove-relation="${esc(id)}" aria-label="Eliminar relación">×</button></div>`:""}).join("")||'<small class="muted">No hay relaciones configuradas.</small>';list.querySelectorAll('[data-remove-relation]').forEach(btn=>btn.onclick=()=>{currentLinks.delete(btn.dataset.removeRelation);renderRelations()})};
 if(add)add.onclick=()=>{const id=select.value;if(!id)return;if(currentLinks.has(id)){toast("Esa relación ya existe");return}currentLinks.add(id);select.value="";renderRelations()};
 renderRelations();
}
function interfaceMenu(m,i){const action=prompt("Escribe: editar o eliminar","editar");if(action==="editar")interfaceDialog(m,i);else if(action==="eliminar"&&confirm(`¿Eliminar "${i.name}"?`)){m.interfaces=m.interfaces.filter(x=>x.id!==i.id);data.modules.forEach(mod=>mod.interfaces.forEach(x=>x.nextInterfaceIds=(x.nextInterfaceIds||[]).filter(id=>id!==i.id)));if(selectedInterfaceId===i.id)selectedInterfaceId=null;save();renderAll();toast("Interfaz eliminada")}}
function deleteInterface(){const i=currentInterface();if(!i||!confirm(`¿Eliminar la interfaz "${i.name}"?`))return;const m=currentModule();m.interfaces=m.interfaces.filter(x=>x.id!==i.id);data.modules.forEach(mod=>mod.interfaces.forEach(source=>source.nextInterfaceIds=(source.nextInterfaceIds||[]).filter(id=>id!==i.id)));selectedInterfaceId=null;selectedPinId=null;save();renderAll();toast("Interfaz eliminada y relaciones entrantes eliminadas")}
function showCatalog(mid){selectedModuleId=mid;selectedInterfaceId=null;selectedPinId=null;viewer=false;$("editorView").hidden=true;$("viewerView").hidden=true;$("catalogView").hidden=false;const m=currentModule();$("catalogTitle").textContent=`Catálogo API · ${m.name}`;$("catalogCrumb").textContent=m.name.toUpperCase();renderTree();renderCatalog()}
function renderCatalog(){
 const m=currentModule();if(!m)return;$("endpointCount").textContent=m.endpoints.length;$("dsCount").textContent=m.dataServices.length;
 $("endpointList").hidden=catalogTab!=="endpoints";$("dsList").hidden=catalogTab!=="dataservices";
 const q=$("catalogSearch").value.toLowerCase();
 if(catalogTab==="endpoints"){$("endpointList").innerHTML=m.endpoints.filter(e=>(e.method+" "+e.path+" "+e.description).toLowerCase().includes(q)).map(e=>`<article class="catalog-card"><span class="method ${e.method}">${esc(e.method)}</span><div class="catalog-card-main"><div class="catalog-card-title">${esc(e.path)}</div><div class="catalog-card-desc">${esc(e.description||"Sin descripción")}</div><div class="catalog-card-meta"><span class="meta-chip">${e.authentication?"Requiere autenticación":"Público"}</span><span class="meta-chip">${e.dataServiceIds.length} Data Services</span></div></div><div class="card-actions"><button class="mini-btn" data-edit="${e.id}">✎</button><button class="mini-btn" data-del="${e.id}">×</button></div></article>`).join("")||'<div class="empty-list">No hay endpoints que coincidan. Agrega el primero con “Endpoint”.</div>'}
 else{$("dsList").innerHTML=m.dataServices.filter(s=>(s.name+" "+s.operation+" "+s.description).toLowerCase().includes(q)).map(s=>`<article class="catalog-card"><span class="method">${esc(s.operation||"DS")}</span><div class="catalog-card-main"><div class="catalog-card-title">${esc(s.name)}</div><div class="catalog-card-desc">${esc(s.description||"Sin descripción")}</div><div class="catalog-card-meta"><span class="meta-chip">${m.endpoints.filter(e=>e.dataServiceIds.includes(s.id)).length} endpoints relacionados</span></div></div><div class="card-actions"><button class="mini-btn" data-edit="${s.id}">✎</button><button class="mini-btn" data-del="${s.id}">×</button></div></article>`).join("")||'<div class="empty-list">No hay Data Services que coincidan. Agrega el primero con “Data Service”.</div>'}
 const list=catalogTab==="endpoints"?$("endpointList"):$("dsList");
 list.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>catalogTab==="endpoints"?endpointDialog(m,m.endpoints.find(x=>x.id===b.dataset.edit)):dsDialog(m,m.dataServices.find(x=>x.id===b.dataset.edit)));
 list.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>deleteCatalogItem(catalogTab,b.dataset.del));
}
function endpointDialog(m=currentModule(),e=null){if(!m)return;const ds=m.dataServices;const checks=ds.length?`<div class="field"><label>Data Services relacionados</label><div class="link-checks">${ds.map(s=>`<label class="check-row"><input type="checkbox" name="ds" value="${s.id}" ${e?.dataServiceIds.includes(s.id)?"checked":""}> ${esc(s.name)}</label>`).join("")}</div></div>`:"<p class='field-hint'>No hay Data Services registrados todavía.</p>";
 openDialog(e?"Editar endpoint":"Nuevo endpoint","CATÁLOGO API",`<div class="field-row"><div class="field"><label>Método HTTP</label><select name="method">${["GET","POST","PUT","PATCH","DELETE"].map(x=>`<option ${e?.method===x?"selected":""}>${x}</option>`).join("")}</select></div><div class="field"><label>Ruta</label><input name="path" value="${esc(e?.path||"")}" placeholder="/auth/login"></div></div>${field("name","Nombre / operación",e?.name||"")}${area("description","Descripción",e?.description||"") }${field("authentication","Autenticación",typeof e?.authentication==="string"?e.authentication:(e?.authentication?"JWT":"No"),"text","JWT, Refresh Token, No…")}${field("milestone","Hito",e?.milestone||"","text","Core / Hito 2")}${checks}`,()=>{const obj={id:e?.id||uid(),method:$("dialogFields").querySelector('[name=method]').value,path:formVal("path")||"/",name:formVal("name"),description:formVal("description"),authentication:formVal("authentication")||"No",milestone:formVal("milestone"),dataServiceIds:[...$("dialogFields").querySelectorAll('[name=ds]:checked')].map(x=>x.value)};if(e)Object.assign(e,obj);else m.endpoints.push(obj);save();closeDialog();renderCatalog();renderTree();toast(e?"Endpoint actualizado":"Endpoint creado")})}
function dsDialog(m=currentModule(),s=null){if(!m)return;openDialog(s?"Editar Data Service":"Nuevo Data Service","DATA SERVICES",field("name","Nombre del Data Service",s?.name||"")+field("operation","Operación / tipo",s?.operation||"","text","Ej. SELECT, INSERT, updateUser")+area("description","Descripción",s?.description||""),()=>{const obj={id:s?.id||uid(),name:formVal("name")||"Data Service",operation:formVal("operation"),description:formVal("description")};if(s)Object.assign(s,obj);else m.dataServices.push(obj);save();closeDialog();renderCatalog();toast(s?"Data Service actualizado":"Data Service creado")})}
function deleteCatalogItem(type,id){if(!confirm("¿Eliminar este elemento? Se quitarán también sus relaciones."))return;const m=currentModule();if(type==="endpoints"){m.endpoints=m.endpoints.filter(x=>x.id!==id);data.modules.forEach(mod=>mod.interfaces.forEach(i=>i.pins.forEach(p=>p.endpointIds=p.endpointIds.filter(x=>x!==id))))}else{m.dataServices=m.dataServices.filter(x=>x.id!==id);m.endpoints.forEach(e=>e.dataServiceIds=e.dataServiceIds.filter(x=>x!==id))}save();renderCatalog();toast("Elemento eliminado")}
function exportJSON(){const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=(data.project.name||"visual-api-docs").toLowerCase().replace(/[^a-z0-9]+/g,"-")+".json";a.click();URL.revokeObjectURL(url);toast("JSON exportado")}
function importJSON(e){const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const incoming=normalize(JSON.parse(reader.result));if(!confirm("La importación reemplazará el proyecto actual en este navegador. ¿Continuar?"))return;data=incoming;selectedModuleId=data.modules[0]?.id||null;selectedInterfaceId=data.modules[0]?.interfaces[0]?.id||null;selectedPinId=null;save();$("viewerSearch").value="";if(viewer){showViewer()}else{renderAll()}toast("Proyecto importado correctamente")}catch(err){alert("No se pudo importar el archivo. Verifica que sea un JSON exportado desde Visual API Docs.");}finally{e.target.value=""}};reader.readAsText(file)}
function showEditor(){viewer=false;document.body.classList.remove("viewer-mode");$("viewerView").hidden=true;$("catalogView").hidden=true;$("editorView").hidden=false;renderAll()}
function showViewer(){viewer=true;document.body.classList.add("viewer-mode");$("editorView").hidden=true;$("catalogView").hidden=true;$("viewerView").hidden=false;$("viewerProjectName").textContent=data.project.name;$("viewerModuleFilter").innerHTML='<option value="">Todos los módulos</option>'+data.modules.map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join("");renderViewer()}

// Ordena el visor siguiendo las relaciones explícitas entre interfaces, no el orden de los módulos.
// Primero recorre los flujos que tienen inicio; después componentes conectados sin raíz (p. ej. ciclos);
// al final coloca las interfaces realmente huérfanas, sin entradas ni salidas.
function getViewerNavigationOrder(visibleModules){
 const records=visibleModules.flatMap(m=>(m.interfaces||[]).map((iface,index)=>({module:m,interface:iface,index})));
 const byId=new Map(records.map(record=>[record.interface.id,record]));
 const stable=(a,b)=>{
  const ao=Number(a.interface.displayOrder??a.index),bo=Number(b.interface.displayOrder??b.index);
  return ao-bo || a.interface.name.localeCompare(b.interface.name,undefined,{sensitivity:"base"});
 };
 const outgoing=new Map(),incoming=new Map(records.map(r=>[r.interface.id,0]));
 records.forEach(({interface:i})=>{
  const targets=[...new Set(i.nextInterfaceIds||[])].filter(id=>byId.has(id)&&id!==i.id);
  outgoing.set(i.id,targets);
  targets.forEach(id=>incoming.set(id,(incoming.get(id)||0)+1));
 });
 const ordered=[],visited=new Set();
 const walk=start=>{
  const stack=[start];
  while(stack.length){
   const record=stack.pop(),id=record.interface.id;
   if(visited.has(id))continue;
   visited.add(id);ordered.push({module:record.module,interface:record.interface});
   const next=(outgoing.get(id)||[]).map(target=>byId.get(target)).filter(Boolean).sort(stable);
   // Pila LIFO: invertir para conservar el orden elegido de las ramas.
   for(let n=next.length-1;n>=0;n--)if(!visited.has(next[n].interface.id))stack.push(next[n]);
  }
 };
 const starts=records.filter(r=>(incoming.get(r.interface.id)||0)===0&&(outgoing.get(r.interface.id)||[]).length>0).sort(stable);
 starts.forEach(start=>walk(start));
 // Los ciclos y componentes enlazados que no tienen nodo inicial van después de los flujos normales.
 records.filter(r=>!visited.has(r.interface.id)&&(incoming.get(r.interface.id)>0||(outgoing.get(r.interface.id)||[]).length>0)).sort(stable).forEach(walk);
 // Las interfaces sin ninguna relación se muestran al final.
 records.filter(r=>!visited.has(r.interface.id)).sort(stable).forEach(walk);
 return ordered;
}

function viewerSearchText(value){
 return String(value??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
}
function viewerInterfaceMatches(module,iface,query){
 if(!query)return true;
 const q=viewerSearchText(query);
 // Buscar por módulo o por los datos propios de la interfaz.
 if(viewerSearchText(module.name).includes(q))return true;
 const parts=[iface.name,iface.description,...(iface.pins||[]).flatMap(pin=>[pin.label,pin.description])];
 const endpointIds=new Set((iface.pins||[]).flatMap(pin=>pin.endpointIds||[]));
 const endpoints=(module.endpoints||[]).filter(endpoint=>endpointIds.has(endpoint.id));
 endpoints.forEach(endpoint=>{
  parts.push(endpoint.name,endpoint.method,endpoint.path,endpoint.description,endpoint.authentication,endpoint.milestone);
  (endpoint.dataServiceIds||[]).forEach(id=>{
   const service=(module.dataServices||[]).find(item=>item.id===id);
   if(service)parts.push(service.name,service.operation,service.description);
  });
 });
 return parts.some(value=>viewerSearchText(value).includes(q));
}
function renderViewer(){
 const q=$("viewerSearch").value.trim(),filter=$("viewerModuleFilter").value,host=$("viewerContent");
 // Los filtros definen exactamente qué interfaces se muestran. No expandir recursivamente
 // a todos sus vecinos: eso anulaba la búsqueda cuando el grafo estaba conectado.
 const modules=data.modules.map(module=>({
  ...module,
  interfaces:(module.interfaces||[]).filter(iface=>(!filter||module.id===filter)&&viewerInterfaceMatches(module,iface,q))
 })).filter(module=>module.interfaces.length);
 const visibleInterfaceIds=new Set(modules.flatMap(module=>module.interfaces.map(iface=>iface.id)));
 // Orden global basado en todas las relaciones; después se proyecta únicamente la selección visible.
 const interfaces=getViewerNavigationOrder(data.modules).filter(record=>visibleInterfaceIds.has(record.interface.id));
 const flow=interfaces.length?`<section class="flow-section viewer-global-flow"><div class="flow-heading">FLUJO DE NAVEGACIÓN <span>Las capturas y sus pines contienen toda la documentación.</span></div><div class="flow-canvas" data-layout="${flowLayoutMode}" data-flow-ids="${interfaces.map(x=>x.interface.id).join(',')}"><div class="flow-stage"><svg class="flow-connectors" aria-hidden="true"></svg><div class="flow-nodes">${interfaces.map(({module:m,interface:i},idx)=>{
  const pinMarkup=(i.pins||[]).map((pin,n)=>{const related=(pin.endpointIds||[]).map(findEndpointRef).filter(Boolean);
   const endpointMarkup=related.map(({module:em,endpoint:e})=>`<div class="pin-hover-endpoint"><div class="pin-hover-endpoint-head"><span class="method ${esc(e.method)}">${esc(e.method)}</span><b>${esc(e.path)}</b></div><small>${esc(em.name)} · ${esc(e.name||"Endpoint")} · Auth: ${esc(e.authentication||"No")} · Hito: ${esc(e.milestone||"—")}</small>${e.description?`<pre class="pin-hover-code">${esc(e.description)}</pre>`:""}<div class="pin-hover-ds">${(e.dataServiceIds||[]).map(id=>(em.dataServices||[]).find(x=>x.id===id)).filter(Boolean).map(d=>`<span class="pin-hover-ds-chip"><b>◈ ${esc(d.name)}</b>${d.operation?`<small>${esc(d.operation)}</small>`:""}${d.description?`<small>${esc(d.description)}</small>`:""}</span>`).join("")||'<small>Sin Data Services</small>'}</div></div>`).join("");
   return `<button type="button" class="viewer-pin-marker ${esc(pin.color||"blue")}" style="left:${Number(pin.x)||0}%;top:${Number(pin.y)||0}%" data-module="${m.id}" data-interface="${i.id}" data-pin="${pin.id}" aria-label="Abrir detalle: ${esc(pin.label)}"><span class="pin-number">${n+1}</span><em class="pin-label-trigger">${esc(pin.label||"Pin")}<span class="pin-hover-card"><strong>${esc(pin.label||"Elemento")}</strong>${endpointMarkup||'<small>Este pin no tiene endpoints relacionados.</small>'}<small class="pin-hover-hint">Haz clic en el pin para ver el detalle completo</small></span></em></button>`;
  }).join("");
  return `<article class="flow-node" data-flow-node="${i.id}" data-module-id="${m.id}"><header class="flow-node-caption"><span class="flow-node-index">${idx+1}</span><div><strong>${esc(i.name)}</strong><small>${esc(m.name)}</small></div></header>${i.image?`<div class="flow-screen"><div class="flow-screen-media"><img class="flow-screen-image" src="${i.image}" alt="Captura de ${esc(i.name)}">${pinMarkup}</div></div>`:`<div class="flow-screen flow-screen-empty">Sin captura de interfaz${pinMarkup}</div>`}</article>`;
 }).join("")}</div></div></div></section>`:'<div class="empty-list">No hay interfaces documentadas para mostrar.</div>';
 host.innerHTML=flow||`<div class="viewer-empty-state"><h2>Tu documentación está lista para comenzar</h2><p>Entra a edición para crear módulos, interfaces y capturas.</p></div>`;
 host.querySelectorAll(".viewer-pin-marker").forEach(b=>{
  b.onclick=e=>{e.stopPropagation();openViewerPin(b.dataset.module,b.dataset.interface,b.dataset.pin)};
  const label=b.querySelector(".pin-label-trigger"),sourceCard=b.querySelector(".pin-hover-card");
  if(!label||!sourceCard)return;
  let portal=null,closeTimer=null;
  const close=()=>{if(closeTimer)clearTimeout(closeTimer);closeTimer=setTimeout(()=>{portal?.remove();portal=null},140)};
  const place=()=>{
   if(!portal)return;const r=label.getBoundingClientRect(),gap=10,w= Math.min(310,window.innerWidth-24);
   portal.style.width=w+"px";portal.style.maxHeight=Math.max(150,window.innerHeight-24)+"px";
   const h=Math.min(portal.scrollHeight,window.innerHeight-24);
   let left=r.right+gap;if(left+w>window.innerWidth-12)left=r.left-w-gap;if(left<12)left=Math.max(12,Math.min(r.left,window.innerWidth-w-12));
   let top=r.top;if(top+h>window.innerHeight-12)top=window.innerHeight-h-12;if(top<12)top=12;
   portal.style.left=left+"px";portal.style.top=top+"px";
  };
  const open=()=>{
   if(closeTimer)clearTimeout(closeTimer);if(portal)return;
   portal=sourceCard.cloneNode(true);portal.classList.add("pin-hover-portal");portal.style.display="flex";document.body.appendChild(portal);place();
   portal.addEventListener("pointerenter",()=>{if(closeTimer)clearTimeout(closeTimer)});
   portal.addEventListener("pointerleave",close);
   portal.addEventListener("click",e=>e.stopPropagation());
  };
  label.addEventListener("pointerenter",e=>{if(e.pointerType!=="touch")open()});
  label.addEventListener("pointerleave",close);
  label.addEventListener("focus",open);label.addEventListener("blur",close);
  window.addEventListener("scroll",()=>{if(portal)place()},{passive:true});
  window.addEventListener("resize",()=>{if(portal)place()});
 });
 host.querySelectorAll(".flow-canvas").forEach(canvas=>drawInterfaceFlow(canvas));
 observeViewerFlows();
}
function drawInterfaceFlow(canvas){
 const ids=(canvas.dataset.flowIds||"").split(",").filter(Boolean),entries=ids.map(id=>{for(const m of data.modules){const i=m.interfaces.find(x=>x.id===id);if(i)return {module:m,interface:i}}return null}).filter(Boolean);
 const stage=canvas.querySelector(".flow-stage"),wrap=canvas.querySelector(".flow-nodes"),svg=canvas.querySelector(".flow-connectors");
 const nodes=[...canvas.querySelectorAll("[data-flow-node]")];if(!nodes.length||!stage||!wrap||!svg)return;
 const available=canvas.clientWidth,requested=canvas.dataset.layout||"auto",layout=requested==="auto"?(available<700?"mobile":"desktop"):requested,cols=layout==="mobile"?1:3;
 stage.dataset.layout=layout;stage.style.width=layout==="mobile"?"390px":"1050px";stage.style.maxWidth=layout==="mobile"?"390px":"1050px";stage.style.margin="0 auto";wrap.style.setProperty("--flow-cols",cols);
 nodes.forEach((node,index)=>{const row=Math.floor(index/cols),offset=index%cols,col=row%2===0?offset:cols-1-offset;node.style.gridColumn=String(col+1);node.style.gridRow=String(row+1)});
 requestAnimationFrame(()=>{
  const sr=stage.getBoundingClientRect(),w=stage.scrollWidth,h=stage.scrollHeight;svg.setAttribute("viewBox",`0 0 ${w} ${h}`);svg.setAttribute("width",w);svg.setAttribute("height",h);svg.style.width=`${w}px`;svg.style.height=`${h}px`;
  const moduleKey=ids.join("-").replace(/[^a-zA-Z0-9_-]/g,"");svg.innerHTML=`<defs><marker id="flow-arrow-${moduleKey}" markerWidth="11" markerHeight="11" refX="9" refY="5.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 L10 5.5 L0 11 Z" fill="#5655d9"/></marker></defs>`;
  const rects=nodes.map(node=>{const r=node.getBoundingClientRect();return {x:r.left-sr.left,y:r.top-sr.top,w:r.width,h:r.height,cx:r.left-sr.left+r.width/2,cy:r.top-sr.top+r.height/2}}),ns="http://www.w3.org/2000/svg",marker=`url(#flow-arrow-${moduleKey})`;
  const indexById=new Map(nodes.map((node,index)=>[node.dataset.flowNode,index]));
  entries.forEach(({interface:source},sourceIndex)=>(source.nextInterfaceIds||[]).forEach(targetId=>{
   const targetIndex=indexById.get(targetId);if(targetIndex==null||targetIndex===sourceIndex)return;
   const a=rects[sourceIndex],b=rects[targetIndex];
   const dx=b.cx-a.cx,dy=b.cy-a.cy;
   let sx=a.cx,sy=a.cy,ex=b.cx,ey=b.cy;
   if(Math.abs(dx)>Math.abs(dy)){sx=a.cx+Math.sign(dx)*a.w/2;ex=b.cx-Math.sign(dx)*b.w/2;}
   else{sy=a.cy+Math.sign(dy)*a.h/2;ey=b.cy-Math.sign(dy)*b.h/2;}
   const bend=Math.max(34,Math.min(100,Math.abs(dx)*.22+Math.abs(dy)*.12));
   const c1x=sx+(Math.abs(dx)>=Math.abs(dy)?Math.sign(dx)*bend:0),c1y=sy+(Math.abs(dx)<Math.abs(dy)?Math.sign(dy)*bend:0);
   const c2x=ex-(Math.abs(dx)>=Math.abs(dy)?Math.sign(dx)*bend:0),c2y=ey-(Math.abs(dx)<Math.abs(dy)?Math.sign(dy)*bend:0);
   const path=document.createElementNS(ns,"path");path.setAttribute("d",`M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${ex} ${ey}`);path.setAttribute("class","flow-path flow-path-extra");path.setAttribute("marker-end",marker);path.dataset.relation=`${source.id}->${targetId}`;svg.appendChild(path);
  }));
 });
}
let flowResizeObserver;
function observeViewerFlows(){if(flowResizeObserver)flowResizeObserver.disconnect();if(!window.ResizeObserver)return;flowResizeObserver=new ResizeObserver(entries=>entries.forEach(entry=>drawInterfaceFlow(entry.target)));document.querySelectorAll(".flow-canvas").forEach(el=>flowResizeObserver.observe(el));}
function formatViewerDescription(value){return value?`<pre class="viewer-code-description">${esc(value)}</pre>`:'<p class="muted small">Sin descripción adicional.</p>'}
function openViewerPin(mid,iid,pid){
 const m=data.modules.find(x=>x.id===mid),i=m?.interfaces.find(x=>x.id===iid),p=i?.pins.find(x=>x.id===pid);if(!m||!i||!p)return;
 const related=(p.endpointIds||[]).map(findEndpointRef).filter(Boolean);
 $("viewerDetailTitle").textContent=p.label||"Detalle del elemento";
 $("viewerDetailBody").innerHTML=`<div class="detail-meta"><span>${esc(i.name)}</span><span>${esc(p.labelType||"custom")}</span></div><h3>Descripción / request o response</h3>${formatViewerDescription(p.description)}<h3>Endpoints relacionados</h3>${related.map(({module:em,endpoint:e})=>`<article class="detail-endpoint"><span class="method ${esc(e.method)}">${esc(e.method)}</span><div><small class="endpoint-owner">${esc(em.name)}</small><b>${esc(e.path)}</b>${formatViewerDescription(e.description)}<small>Autenticación: ${esc(e.authentication||"No")} · Hito: ${esc(e.milestone||"—")}</small><div class="detail-ds">${(e.dataServiceIds||[]).map(id=>(em.dataServices||[]).find(s=>s.id===id)).filter(Boolean).map(s=>`<button class="detail-ds-link" data-detail-ds="${s.id}" data-detail-module="${em.id}">${esc(s.name)}</button>`).join("")}</div></div></article>`).join("")||'<p class="muted small">Este pin no tiene endpoints relacionados.</p>'}`;
 $("viewerDetailBody").querySelectorAll("[data-detail-ds]").forEach(b=>b.onclick=()=>openViewerDataService(b.dataset.detailModule,b.dataset.detailDs));
 $("viewerDetailDialog").showModal();
}
function openViewerEndpoint(mid,eid){
 const m=data.modules.find(x=>x.id===mid),e=m?.endpoints.find(x=>x.id===eid);if(!m||!e)return;
 const services=(e.dataServiceIds||[]).map(id=>m.dataServices.find(s=>s.id===id)).filter(Boolean);
 $("viewerDetailTitle").textContent=`${e.method} ${e.path}`;
 $("viewerDetailBody").innerHTML=`<div class="detail-meta"><span>${esc(e.authentication||"No auth")}</span><span>${esc(e.milestone||"Sin hito")}</span></div><h3>Descripción / request o response body</h3>${formatViewerDescription(e.description)}<h3>Data Services relacionados</h3><div class="detail-ds detail-ds-expanded">${services.map(s=>`<button class="detail-ds-link" data-detail-ds="${s.id}" data-detail-module="${m.id}"><b>${esc(s.name)}</b><small>${esc(s.operation||"Data Service")}</small></button>`).join("")||'<span class="muted small">Sin Data Services relacionados.</span>'}</div>`;
 $("viewerDetailBody").querySelectorAll("[data-detail-ds]").forEach(b=>b.onclick=()=>openViewerDataService(b.dataset.detailModule,b.dataset.detailDs));
 $("viewerDetailDialog").showModal();
}
function openViewerDataService(mid,sid){
 const m=data.modules.find(x=>x.id===mid),s=m?.dataServices.find(x=>x.id===sid);if(!m||!s)return;
 const endpoints=m.endpoints.filter(e=>(e.dataServiceIds||[]).includes(s.id));
 $("viewerDetailTitle").textContent=s.name;
 $("viewerDetailBody").innerHTML=`<div class="detail-meta"><span>DATA SERVICE</span><span>${esc(s.operation||"Operación no especificada")}</span></div><h3>Descripción</h3>${formatViewerDescription(s.description)}<h3>Endpoints que lo utilizan</h3>${endpoints.map(e=>`<article class="detail-endpoint"><span class="method ${esc(e.method)}">${esc(e.method)}</span><div><b>${esc(e.path)}</b><p>${esc(e.name||e.description||"")}</p></div></article>`).join("")||'<span class="muted small">No está relacionado con endpoints.</span>'}`;
 $("viewerDetailDialog").showModal();
}
function parseCSV(text){const first=text.split(/\r?\n/,1)[0]||"";const candidates=[",",";","\t"];const delim=candidates.sort((a,b)=>first.split(b).length-first.split(a).length)[0];const rows=[];let row=[],cell="",quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'&&quoted&&text[i+1]==='"'){cell+='"';i++}else if(c==='"'){quoted=!quoted}else if(c===delim&&!quoted){row.push(cell.trim());cell=""}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell.trim());if(row.some(v=>v!==""))rows.push(row);row=[];cell=""}else cell+=c}row.push(cell.trim());if(row.some(v=>v!==""))rows.push(row);return rows}
function importCSV(ev){const file=ev.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const rows=parseCSV(String(reader.result||""));if(rows.length<2)throw new Error("El CSV no contiene filas de datos.");const norm=x=>String(x||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");const headers=rows[0].map(norm);const col=(...names)=>{for(const n of names){const idx=headers.indexOf(norm(n));if(idx>=0)return idx}return -1};const ix={module:col("Modulo"),method:col("Metodo","HTTP Method"),path:col("Endpoint","Ruta","Path"),desc:col("Funcionalidad","Descripcion","Description"),ds:col("Data Services","DataService","Data Services relacionados"),auth:col("Auth","Autenticacion","Authentication"),milestone:col("Hito","Milestone")};if([ix.module,ix.method,ix.path].some(x=>x<0))throw new Error("No identifiqué las columnas obligatorias: Módulo, Método y Endpoint.");let created=0,updated=0,firstImportedModuleId=null;for(const row of rows.slice(1)){const get=k=>ix[k]>=0?(row[ix[k]]||"").trim():"";const moduleName=get("module")||"General";let m=data.modules.find(x=>x.name.toLowerCase()===moduleName.toLowerCase());if(!m){m={id:uid(),name:moduleName,description:"Importado desde CSV",interfaces:[],endpoints:[],dataServices:[]};data.modules.push(m)}if(!firstImportedModuleId)firstImportedModuleId=m.id;const method=get("method").toUpperCase()||"GET",path=get("path");if(!path)continue;const dsNames=get("ds").split(/\s*\+\s*/).map(x=>x.trim()).filter(Boolean);const dsIds=dsNames.map(name=>{let d=m.dataServices.find(x=>x.name.toLowerCase()===name.toLowerCase());if(!d){d={id:uid(),name,operation:"",description:"Importado desde CSV"};m.dataServices.push(d)}return d.id});const auth=get("auth")||"No",milestone=get("milestone"),description=get("desc");const existing=m.endpoints.find(e=>e.method===method&&e.path===path);const obj={id:existing?.id||uid(),method,path,name:"",description,authentication:auth,milestone,dataServiceIds:dsIds};if(existing){Object.assign(existing,obj);updated++}else{m.endpoints.push(obj);created++}}selectedModuleId=firstImportedModuleId||data.modules[0]?.id||null;selectedInterfaceId=null;save();showCatalog(selectedModuleId);toast(`CSV importado: ${created} endpoints nuevos, ${updated} actualizados`)}catch(err){alert("No se pudo importar el CSV: "+err.message)}finally{ev.target.value=""}};reader.readAsText(file,"UTF-8")}

init();
})();
