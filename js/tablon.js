"use strict";
/* CommonNest tablon.js — Tablón de anuncios / mercadillo. Orden de carga obligatorio: ver index.html. */
const BOARD_KINDS={vendo:"Vendo",alquilo:"Alquilo",busco:"Busco",regalo:"Regalo"};
const BOARD_CATS={garaje:"Garaje",mobiliario:"Mobiliario",electrodomesticos:"Electrodomésticos",otros:"Otros"};
let boardData=null,boardKind="todos",boardCat="todas",boardQuery="",boardMine=false,boardEditId=null;
function boardMap(b){return{manager:!!b.manager,me:b.me||null,ads:(b.ads||[]).map(a=>({id:a.id,communityId:a.community_id,authorId:a.author_user_id,name:a.author_name||"",home:a.home||"",kind:a.kind,category:a.category,title:a.title||"",description:a.description||"",price:a.price==null?null:+a.price,phone:a.contact_phone||"",whatsapp:a.contact_whatsapp||"",status:a.status,expiresAt:msOf(a.expires_at),createdAt:msOf(a.created_at)}))}}
function boardAds(){const c=comm();if(!c)return[];
 if(LIVE)return boardData&&boardData.communityId===c.id?boardData.data.ads:[];
 return S.boardAds.filter(a=>a.communityId===c.id&&(role==="admin"||a.authorId===currentNeighborId||(a.status==="active"&&a.expiresAt>Date.now())))}
function ensureBoard(){const c=comm();if(!LIVE||!c)return true;
 if(boardData&&boardData.communityId===c.id)return !boardData.loading;
 boardData={communityId:c.id,loading:true,data:{manager:false,me:null,ads:[]}};
 liveRpc("board_list",{p_community:c.id}).then(b=>{boardData={communityId:c.id,loading:false,data:boardMap(b||{})};if(tab==="tablon"||adminInternalView==="tablon")render()})
 .catch(e=>{boardData={communityId:c.id,loading:false,error:true,data:{manager:false,me:null,ads:[]}};if(tab==="tablon"||adminInternalView==="tablon")render();liveErr(e)});
 return false}
async function boardRefresh(msg){boardData=null;if(msg)toast(msg);render()}
const boardIsMine=a=>LIVE?!!(boardData&&boardData.data.me&&a.authorId===boardData.data.me):a.authorId===currentNeighborId;
const boardPrice=a=>a.kind==="regalo"?"Gratis":a.price==null?"Precio a convenir":money(a.price)+(a.kind==="alquilo"?"/mes":"");
const boardStatusLabel=a=>a.status==="sold"?(a.kind==="alquilo"?"Alquilado":a.kind==="busco"?"Conseguido":a.kind==="regalo"?"Entregado":"Vendido"):a.status==="hidden"?"Oculto por administración":a.status==="removed"?"Retirado":a.expiresAt<=Date.now()?"Caducado":"Activo";
function boardCard(a,admin){const mine=boardIsMine(a),expired=a.expiresAt<=Date.now();
 return `<div class="card turn"><div><span class="pill free">${BOARD_KINDS[a.kind]||esc(a.kind)}</span> <span class="pill pending">${BOARD_CATS[a.category]||esc(a.category)}</span> <b>${esc(a.title)}</b>
 <br><span class="boardPrice">${boardPrice(a)}</span> <span class="muted">· ${esc(a.name||"Vecino")}${a.home?" · "+esc(a.home):""} · ${fmtDateTime(a.createdAt)}</span>
 ${a.description?`<br>${esc(a.description)}`:""}
 <br><span class="muted">${mine||admin?boardStatusLabel(a)+" · ":""}${a.status==="active"&&!expired?"Caduca el "+fmtDateTime(a.expiresAt):""}</span></div>
 <div class="row">${!mine&&a.status==="active"&&!expired?`<button class="green" onclick="openBoardChat('${a.id}')">Chat interno</button>`:""}
 ${mine&&a.status!=="removed"?`<button class="soft" onclick="editBoardAd('${a.id}')">Editar</button>
 ${a.status==="active"?`<button class="soft" onclick="setBoardStatus('${a.id}','sold')">${a.kind==="alquilo"?"Alquilado / ya no disponible":a.kind==="regalo"?"Entregado":"Vendido / ya no disponible"}</button>`:""}
 ${a.status==="active"||a.status==="sold"?`<button class="soft" onclick="renewBoardAd('${a.id}')">${expired||a.status==="sold"?"Volver a publicar":"Renovar 30 días"}</button>`:""}
 <button class="dangerSoft" onclick="setBoardStatus('${a.id}','removed')">Retirar anuncio</button>`:""}
 ${admin&&!mine?`${a.status!=="hidden"&&a.status!=="removed"?`<button class="soft" onclick="setBoardStatus('${a.id}','hidden')">Ocultar anuncio</button>`:""}
 ${a.status==="hidden"?`<button class="green" onclick="setBoardStatus('${a.id}','active')">Mostrar anuncio</button>`:""}
 ${a.status!=="removed"?`<button class="dangerSoft" onclick="setBoardStatus('${a.id}','removed')">Retirar anuncio</button>`:""}`:""}
 </div></div>`}
function viewBoard(){const c=comm();if(!c)return;const admin=role==="admin";
 if(!ensureBoard()){ $("view").innerHTML='<section class="card"><h2>Tablón de anuncios</h2><p class="muted">Cargando…</p></section>';return}
 if(boardData&&boardData.error&&LIVE){$("view").innerHTML='<section class="card"><h2>Tablón de anuncios</h2><p class="muted">No se ha podido cargar el tablón. Inténtalo otra vez en unos minutos.</p></section>';return}
 const q=foldText(boardQuery);
 const ads=boardAds().filter(a=>(boardKind==="todos"||a.kind===boardKind)&&(boardCat==="todas"||a.category===boardCat)
  &&(!boardMine||boardIsMine(a))
  &&(!q||foldText(a.title+" "+a.description+" "+(BOARD_CATS[a.category]||"")).includes(q)));
 const edit=boardAds().find(a=>a.id===boardEditId&&boardIsMine(a));
 const form=admin?"":`<section class="card" id="boardForm"><h2>${edit?"Editar anuncio":"Publicar anuncio"}</h2>
 <div class="grid"><div><label for="bdKind">Tipo</label><select id="bdKind">${Object.entries(BOARD_KINDS).map(([k,v])=>`<option value="${k}" ${k===(edit?.kind||"vendo")?"selected":""}>${v}</option>`).join("")}</select></div>
 <div><label for="bdCategory">Categoría</label><select id="bdCategory">${Object.entries(BOARD_CATS).map(([k,v])=>`<option value="${k}" ${k===(edit?.category||"otros")?"selected":""}>${v}</option>`).join("")}</select></div>
 <div><label for="bdTitle">Título</label><input id="bdTitle" maxlength="80" value="${esc(edit?.title||"")}" placeholder="Plaza de garaje, sofá, nevera…"></div>
 <div><label for="bdPrice">Precio (€, opcional)</label><input id="bdPrice" type="number" min="0" step="1" inputmode="decimal" value="${edit&&edit.price!=null?edit.price:""}" placeholder="Sin precio = a convenir"></div>
 </div>
 <label for="bdDescription">Descripción</label><textarea id="bdDescription" rows="3" maxlength="1000" placeholder="Estado, medidas, planta del garaje, cuándo se puede ver…">${esc(edit?.description||"")}</textarea>
 <p class="muted">El contacto es por chat interno, sin enseñar tu teléfono. El anuncio caduca a los 30 días y puedes renovarlo. Máximo 5 anuncios activos.</p>
 <div class="row"><button class="green" onclick="saveBoardAd()">${edit?"Guardar cambios":"Publicar anuncio"}</button>${edit?'<button class="soft" onclick="editBoardAd(null)">Cancelar edición</button>':""}</div></section>`;
 $("view").innerHTML=`<section class="card"><h2>Tablón de anuncios</h2>
 <p class="muted">Mercadillo entre vecinos de ${esc(c.name)}: se vende, se alquila, se busca y se regala. CommonNest no intermedia en el pago ni en la entrega. <b>No pagues por adelantado</b> a quien no conozcas: queda en persona y revisa lo que compras.</p>
 <div class="grid"><div><label for="bdSearch">Buscar</label><input id="bdSearch" type="search" value="${esc(boardQuery)}" placeholder="Garaje, sofá, bici…" oninput="boardSearch(this)"></div>
 <div><label for="bdKindFilter">Tipo</label><select id="bdKindFilter" onchange="boardSetFilter()"><option value="todos">Todos</option>${Object.entries(BOARD_KINDS).map(([k,v])=>`<option value="${k}" ${k===boardKind?"selected":""}>${v}</option>`).join("")}</select></div>
 <div><label for="bdCatFilter">Categoría</label><select id="bdCatFilter" onchange="boardSetFilter()"><option value="todas">Todas</option>${Object.entries(BOARD_CATS).map(([k,v])=>`<option value="${k}" ${k===boardCat?"selected":""}>${v}</option>`).join("")}</select></div></div>
 ${admin?"":`<label class="boardMine"><input type="checkbox" id="bdMine" ${boardMine?"checked":""} onchange="boardSetFilter()"> Solo mis anuncios</label>`}
 <div id="boardList">${ads.length?ads.map(a=>boardCard(a,admin)).join(""):admin?'<div class="card turn"><b>Ejemplo: se vende mesa</b><br><span class="muted">Anuncio de ejemplo para la demo</span></div><div class="card turn"><b>Ejemplo: se alquila plaza de garaje</b><br><span class="muted">Anuncio de ejemplo para la demo</span></div>':'<p class="muted">No hay anuncios con ese filtro. Sé el primero en publicar.</p>'}</div></section><section class="card"><h2>Avisos por palabra clave</h2><p class="muted">Te avisamos aquí cuando salga un anuncio que coincida, por ejemplo «plaza de garaje».</p><div class="row"><input id="bdAlertWord" maxlength="60" placeholder="plaza de garaje"><button class="green" onclick="saveBoardAlert()">Crear aviso</button></div><div id="boardAlerts"></div></section><section class="card" id="boardChatBox" hidden><h2>Chat interno</h2><div id="boardChatMsgs"></div><div class="row"><input id="bdChatText" maxlength="1000" placeholder="Escribe sin compartir tu teléfono"><button class="green" onclick="sendBoardChat()">Enviar</button></div></section>${form}`;loadBoardAlerts()}
function boardSearch(el){boardQuery=el.value;const box=$("boardList");if(!box)return;
 const admin=role==="admin",q=foldText(boardQuery);
 const ads=boardAds().filter(a=>(boardKind==="todos"||a.kind===boardKind)&&(boardCat==="todas"||a.category===boardCat)
  &&(!boardMine||boardIsMine(a))&&(!q||foldText(a.title+" "+a.description+" "+(BOARD_CATS[a.category]||"")).includes(q)));
 box.innerHTML=ads.length?ads.map(a=>boardCard(a,admin)).join(""):'<p class="muted">No hay anuncios con ese filtro.</p>'}
function boardSetFilter(){boardKind=$("bdKindFilter")?.value||"todos";boardCat=$("bdCatFilter")?.value||"todas";
 boardMine=!!$("bdMine")?.checked;render()}
function editBoardAd(id){boardEditId=id;render();
 if(id)setTimeout(()=>$("boardForm")?.scrollIntoView({behavior:"smooth",block:"start"}),50)}
async function saveBoardAd(){const c=comm();const kind=$("bdKind").value,category=$("bdCategory").value,
 title=$("bdTitle").value.trim(),description=$("bdDescription").value.trim(),
 priceRaw=$("bdPrice").value.trim(),price=priceRaw===""?null:+priceRaw,
 phone=$("bdPhone").value.trim(),whatsapp=$("bdWhatsapp").value.trim();
 if(title.length<3)return toast("Pon un título claro al anuncio");
 if(price!==null&&(!(price>=0)||price>999999))return toast("Precio no válido");
 
 try{
  if(LIVE)await liveRpc("board_ad_save",{p_id:boardEditId,p_community:c.id,p_kind:kind,p_category:category,p_title:title,p_description:description,p_price:price,p_phone:phone,p_whatsapp:whatsapp});
  else if(boardEditId){const a=S.boardAds.find(x=>x.id===boardEditId);if(a)Object.assign(a,{kind,category,title,description,price:kind==="regalo"?null:price,phone,whatsapp})}
  else{if(S.boardAds.filter(a=>a.communityId===c.id&&a.authorId===currentNeighborId&&a.status==="active"&&a.expiresAt>Date.now()).length>=5)
    return toast("Tienes 5 anuncios activos: retira o marca vendido alguno antes");
   const me=currentNeighbor();
   S.boardAds.unshift({id:uid(),communityId:c.id,authorId:currentNeighborId,name:me?.name||"",home:me?.home||"",kind,category,title,description,price:kind==="regalo"?null:price,phone,whatsapp,status:"active",expiresAt:Date.now()+30*86400000,createdAt:Date.now()})}
  boardEditId=null;boardRefresh("Anuncio publicado en el tablón")
 }catch(e){liveErr(e)}}
async function setBoardStatus(id,status){
 if(status==="removed"&&!confirm("¿Retirar este anuncio del tablón? Dejará de verse para los vecinos."))return;
 try{
  if(LIVE)await liveRpc("board_ad_set_status",{p_id:id,p_status:status});
  else{const a=S.boardAds.find(x=>x.id===id);if(a){a.status=status;if(status==="active"&&a.expiresAt<=Date.now())a.expiresAt=Date.now()+30*86400000}}
  boardRefresh(status==="sold"?"Anuncio marcado como vendido":status==="hidden"?"Anuncio oculto":status==="active"?"Anuncio visible otra vez":"Anuncio retirado")
 }catch(e){liveErr(e)}}
async function renewBoardAd(id){
 try{
  if(LIVE)await liveRpc("board_ad_renew",{p_id:id});
  else{const a=S.boardAds.find(x=>x.id===id);if(a){a.status="active";a.expiresAt=Date.now()+30*86400000}}
  boardRefresh("Anuncio renovado 30 días")
 }catch(e){liveErr(e)}}
function contactBoardAd(id,channel){const a=boardAds().find(x=>x.id===id);if(!a)return;
 if(channel==="whatsapp"){const phone=normalizeWhatsAppPhone(a.whatsapp||a.phone);
  if(phone)window.open("https://wa.me/"+phone+"?text="+encodeURIComponent("Hola, te escribo por tu anuncio «"+a.title+"» del tablón de la urbanización en CommonNest."),"_blank","noopener")}
 else if(a.phone)location.href="tel:"+a.phone.replace(/[^+0-9]/g,"")}


let boardChatId=null,boardDemoMsgs={};
async function loadBoardAlerts(){const c=comm();if(!LIVE||!c)return;try{const r=await liveRpc("board_alerts_list",{p_community:c.id});const box=$("boardAlerts");if(box)box.innerHTML=(r.alerts||[]).map(a=>`<p><b>${esc(a.keyword)}</b> <button class="soft" onclick="deleteBoardAlert('${a.id}')">Quitar</button></p>`).join("")+(r.hits||[]).map(h=>`<p class="muted">Nuevo anuncio para «${esc(h.keyword)}»: ${esc(h.title)}</p>`).join("")}catch(e){}}
async function saveBoardAlert(){const c=comm(),w=$("bdAlertWord").value.trim();if(w.length<3)return toast("Escribe una palabra clave");try{if(LIVE)await liveRpc("board_alert_save",{p_community:c.id,p_keyword:w});toast("Aviso creado");loadBoardAlerts()}catch(e){liveErr(e)}}
async function deleteBoardAlert(id){try{if(LIVE)await liveRpc("board_alert_delete",{p_id:id});loadBoardAlerts()}catch(e){liveErr(e)}}
async function openBoardChat(adId){try{const r=(typeof neighborDemo!=="undefined"&&neighborDemo)?{chat_id:adId}:LIVE?await liveRpc("board_chat_open",{p_ad:adId}):{chat_id:adId};boardChatId=r.chat_id||r;const box=$("boardChatBox");if(box){box.hidden=false;box.scrollIntoView({behavior:"smooth"})}loadBoardChat()}catch(e){liveErr(e)}}
async function loadBoardChat(){if(!boardChatId)return;if(typeof neighborDemo!=="undefined"&&neighborDemo){const box=$("boardChatMsgs");if(box)box.innerHTML=(boardDemoMsgs[boardChatId]||[]).map(m=>`<p><b>${esc(m.name)}</b>: ${esc(m.body)}</p>`).join("")||'<p class="muted">Chat de prueba: escribe un mensaje, no se guarda fuera de esta pantalla.</p>';return}if(!LIVE)return;try{const r=await liveRpc("board_chat_messages",{p_chat:boardChatId});const box=$("boardChatMsgs");if(box)box.innerHTML=(r.messages||[]).map(m=>`<p><b>${esc(m.author_name||"Vecino")}</b>: ${esc(m.body)}</p>`).join("")||'<p class="muted">Sin mensajes todavía.</p>'}catch(e){liveErr(e)}}
async function sendBoardChat(){const txt=$("bdChatText").value.trim();if(!txt||!boardChatId)return;try{if(typeof neighborDemo!=="undefined"&&neighborDemo){(boardDemoMsgs[boardChatId]??=[]).push({name:"Vecino de prueba",body:txt})}else if(LIVE)await liveRpc("board_chat_send",{p_chat:boardChatId,p_body:txt});$("bdChatText").value="";loadBoardChat()}catch(e){liveErr(e)}}
