"use strict";
/* CommonNest servicios.js — Servicios de confianza. Orden de carga obligatorio: ver index.html. */
/* ===== Servicios de confianza (v4.12.30) ===== */
const SVC_CATS=["Fontanería","Electricidad","Cerrajería","Pintura","Albañilería","Carpintería","Climatización","Limpieza","Jardinería","Empleadas de hogar","Otros"];
let svcBoard=null,svcCat="Todas",svcEditId=null;
/* URL pública de HomeControlPro: rellenar al publicar (sin barra final). Vacía = sin enlace externo todavía. */
const HOMECONTROLPRO_URL=""; /* Rellenar con la dirección pública de HomeControlPro al publicarla. */
const HCP_BACKEND_URL="https://bxpptrxwmjyaqtpxagoa.supabase.co";
const HCP_BACKEND_KEY="sb_publishable_-H5GGzFvfO09AsE7NM2CRw_nB01fD9O"; /* clave pública/publishable de HomeControlPro: solo lee disponibilidad opt-in */
let svcHcp=[],svcHcpLoaded=false;
async function svcFetchHcp(){try{const r=await fetch(HCP_BACKEND_URL+"/rest/v1/disponibilidad_commonnest?optin=eq.true&select=nombre,perfil,perfiles,turnos,dias,desde,hasta,comunidad,comunidad_id",{headers:{apikey:HCP_BACKEND_KEY,Authorization:"Bearer "+HCP_BACKEND_KEY}});if(r.ok)svcHcp=await r.json()}catch(e){}finally{svcHcpLoaded=true}}
const svcHcpProviders=()=>{const c=comm();const norm=s=>(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();return svcHcp.filter(x=>(typeof neighborDemo!=="undefined"&&neighborDemo)||(x.comunidad_id?x.comunidad_id===(c&&c.id):(!x.comunidad||norm(x.comunidad)===norm(c&&c.name)))).map((x,i)=>({id:"hcp-"+i,communityId:c&&c.id,name:x.nombre,category:"Empleadas de hogar",phone:"",whatsapp:"",zone:x.comunidad||"",note:"",availability:(Array.isArray(x.turnos)&&x.turnos.length?x.turnos.map(t=>[(t.dias||[]).join(", "),t.desde&&t.hasta?t.desde+"–"+t.hasta:""].filter(Boolean).join(" · ")).join(" | "):[x.dias,x.desde&&x.hasta?x.desde+"–"+x.hasta:""].filter(Boolean).join(" · ")),profiles:(Array.isArray(x.perfiles)&&x.perfiles.length?x.perfiles.join(", "):x.perfil||""),optIn:true,fee:0,status:"active"}))};
const svcHomeLinkHtml=()=>HOMECONTROLPRO_URL?`<div class="row"><a class="btn green" href="${esc(HOMECONTROLPRO_URL)}" target="_blank" rel="noopener noreferrer">Abrir HomeControlPro</a></div>`:"";
const SVC_HOME_PROFILES=["Limpieza","Cocina","Cuidado de niños","Cuidado de mayores","Plancha","Interna","Por horas"];
const svcStars=n=>{const r=Math.round(+n||0);return "★".repeat(r)+"☆".repeat(Math.max(0,5-r))};
const svcPeriod=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-01"};
function svcMapBoard(b){return{
 providers:(b.providers||[]).map(p=>({id:p.id,communityId:p.community_id,name:p.name,category:p.category,phone:p.phone||"",whatsapp:p.whatsapp||"",zone:p.zone_text||"",note:p.note||"",availability:p.availability_text||"",profiles:p.home_profiles||"",optIn:p.home_opt_in!==false,fee:+p.monthly_fee||0,status:p.status})),
 reviews:(b.reviews||[]).map(r=>({id:r.id,contactId:r.contact_id,providerId:r.provider_id,name:r.neighbor_name||"",home:r.home||"",rating:+r.rating||0,text:r.review_text||"",status:r.status,createdAt:msOf(r.created_at)})),
 contacts:(b.contacts||[]).map(c=>({id:c.id,providerId:c.provider_id,name:c.neighbor_name||"",home:c.home||"",channel:c.channel,createdAt:msOf(c.created_at)})),
 months:(b.months||[]).map(m=>({providerId:m.provider_id,period:String(m.period_month).slice(0,10),status:m.payment_status}))}}
function svcData(){const c=comm();if(!c)return{providers:[],reviews:[],contacts:[],months:[]};
 if(LIVE){const base=svcBoard&&svcBoard.communityId===c.id?svcBoard.data:{providers:[],reviews:[],contacts:[],months:[]};return{...base,providers:[...base.providers,...svcHcpProviders()]}}
 return{providers:S.serviceProviders.filter(p=>p.communityId===c.id),
  reviews:S.serviceReviews.filter(r=>r.communityId===c.id),
  contacts:S.serviceContacts.filter(x=>x.communityId===c.id),
  months:S.serviceMonths.filter(m=>S.serviceProviders.some(p=>p.id===m.providerId&&p.communityId===c.id))}}
function ensureServices(){const c=comm();if(!c)return true;if(typeof neighborDemo!=="undefined"&&neighborDemo){if(!svcHcpLoaded)svcFetchHcp().then(()=>{if(tab==="servicios")render()});return true}if(!LIVE)return true;
 if(svcBoard&&svcBoard.communityId===c.id)return !svcBoard.loading;
 svcBoard={communityId:c.id,loading:true,data:{providers:[],reviews:[],contacts:[],months:[]}};
 Promise.all([liveRpc("services_board",{p_community:c.id}),svcFetchHcp()]).then(([b])=>b).then(b=>{svcBoard={communityId:c.id,loading:false,data:svcMapBoard(b||{})};if(tab==="servicios"||adminInternalView==="servicios")render()})
 .catch(e=>{svcBoard={communityId:c.id,loading:false,error:true,data:{providers:[],reviews:[],contacts:[],months:[]}};if(tab==="servicios"||adminInternalView==="servicios")render();liveErr(e)});
 return false}
async function svcRefresh(msg){svcBoard=null;if(msg)toast(msg);render()}
function svcReviewsHtml(p,reviews,admin){const list=reviews.filter(r=>r.providerId===p.id&&(admin||r.status==="visible"));
 if(!list.length)return '<p class="muted">Sin valoraciones todavía.</p>';
 return list.map(r=>`<div class="svcReview"><span class="svcStars" aria-label="${r.rating} de 5">${svcStars(r.rating)}</span> <b>${esc(r.name||"Vecino")}</b>${r.home?" · "+esc(r.home):""}${r.status==="hidden"?' <span class="pill pending">Oculta</span>':""}${r.text?`<br>${esc(r.text)}`:""}${admin?`<div class="row"><button class="soft" onclick="moderateServiceReview('${r.id}',${r.status!=="hidden"})">${r.status==="hidden"?"Mostrar valoración":"Ocultar valoración"}</button></div>`:""}</div>`).join("")}
function svcAvg(p,reviews){const list=reviews.filter(r=>r.providerId===p.id&&r.status==="visible");
 return list.length?{avg:list.reduce((a,r)=>a+r.rating,0)/list.length,n:list.length}:null}
function viewServices(){const c=comm();if(!c)return;const admin=role==="admin";
 if(!ensureServices()){$("view").innerHTML='<section class="card"><h2>Servicios de confianza</h2><p class="muted">Cargando…</p></section>';return}
 const d=svcData();
 if(svcBoard&&svcBoard.error&&LIVE){$("view").innerHTML='<section class="card"><h2>Servicios de confianza</h2><p class="muted">No se ha podido cargar el tablón. Inténtalo otra vez en unos minutos.</p></section>';return}
 const cats=["Todas",...new Set([...SVC_CATS,...d.providers.map(p=>p.category)])];
 const visible=d.providers.filter(p=>(admin||p.status==="active")&&(svcCat==="Todas"||p.category===svcCat));
 const period=svcPeriod();
 const monthState=p=>{const n=d.contacts.filter(x=>x.providerId===p.id&&x.createdAt&&svcPeriodOf(x.createdAt)===period).length;
  const m=d.months.find(x=>x.providerId===p.id&&x.period===period);
  return{n,label:!n?"Sin avisos este mes · no cobra":m&&m.status==="declared_paid"?"Con avisos · cuota declarada pagada":"Con avisos · cuota pendiente",paid:!!(m&&m.status==="declared_paid")}};
 const demoCards=admin&&!d.providers.length?`<div class="card turn"><b>Fontanería Ejemplo</b> <span class="pill free">Fontanería</span><br><span class="muted">Ejemplo para la demo · sin teléfono real</span></div><div class="card turn"><b>Electricidad Ejemplo</b> <span class="pill free">Electricidad</span><br><span class="muted">Ejemplo para la demo · sin teléfono real</span></div><div class="card turn"><b>Limpieza Ejemplo</b> <span class="pill free">Limpieza</span><br><span class="muted">Ejemplo para la demo · sin teléfono real</span></div>`:"";
 const cards=visible.length?visible.map(p=>{const a=svcAvg(p,d.reviews);const ms=admin?monthState(p):null;
  return `<div class="card turn"><div><b>${esc(p.name)}</b> <span class="pill free">${esc(p.category)}</span>${p.status!=="active"?` <span class="pill pending">${p.status==="paused"?"En pausa":"Retirado"}</span>`:""}
  <br><span class="muted">${a?`<span class="svcStars">${svcStars(a.avg)}</span> ${a.avg.toFixed(1).replace(".",",")} (${a.n} ${a.n===1?"valoración":"valoraciones"})`:"Sin valoraciones todavía"}${p.zone?" · "+esc(p.zone):""}</span>
  ${p.note?`<br>${esc(p.note)}`:""}${p.category==="Empleadas de hogar"&&p.availability?`<br><span class="muted">Disponibilidad: ${esc(p.availability)}</span>`:""}${p.category==="Empleadas de hogar"&&p.profiles?`<br><span class="muted">Perfil: ${esc(p.profiles)}</span>`:""}
  ${admin?`<br><span class="muted">Cuota ${money(p.fee)}/mes solo si hay aviso · ${ms.label} (${ms.n} ${ms.n===1?"aviso":"avisos"})</span>`:""}
  <details><summary>Valoraciones de vecinos</summary>${svcReviewsHtml(p,d.reviews,admin)}</details></div>
  ${admin?`<div class="row"><button class="soft" onclick="editServiceProvider('${p.id}')">Editar</button>
   ${p.status==="active"?`<button class="soft" onclick="setServiceStatus('${p.id}','paused')">Pausar</button>`:`<button class="green" onclick="setServiceStatus('${p.id}','active')">Volver al tablón</button>`}
   ${p.status!=="removed"?`<button class="dangerSoft" onclick="setServiceStatus('${p.id}','removed')">Retirar del tablón</button>`:""}
   ${ms.n?`<button class="${ms.paid?"soft":"green"}" onclick="declareServiceMonth('${p.id}',${!ms.paid})">${ms.paid?"Marcar cuota pendiente":"Declarar cuota pagada"}</button>`:""}</div>`
  :`<div class="row">${p.category==="Empleadas de hogar"?`<button class="green" onclick="svcSelectHomeEmployee('${p.id}')">Seleccionar empleada</button>`:""}${p.phone?`<button class="green" onclick="contactService('${p.id}','phone')">Llamar ${esc(p.phone)}</button>`:""}
   ${p.whatsapp?`<button class="green" onclick="contactService('${p.id}','whatsapp')">WhatsApp</button>`:""}</div>`}
  </div>`}).join(""):(svcCat==="Empleadas de hogar"
   ?`<section class="card"><h3>Todavía no hay empleadas de hogar en tu urbanización</h3><p class="muted">Cuando una empleada se apunte aparecerá aquí con su perfil: ${SVC_HOME_PROFILES.join(", ").toLowerCase()}. El contacto es gratis para las dos partes y a la empleada no se le cobra nada por aparecer ni por conseguir trabajo.</p><p class="muted">Si contratas a una, HomeControlPro te ayuda a gestionarlo: alta guiada en Seguridad Social, coste mensual según horas, nómina, vacaciones y avisos de cambios. CommonNest solo pone en contacto; la contratación y el alta son responsabilidad del propietario.</p>${svcHomeLinkHtml()}</section>`
   :'<p class="muted">Todavía no hay profesionales en esta categoría en el tablón de tu urbanización.</p>');
 let extra="";
 if(admin){const p=d.providers.find(x=>x.id===svcEditId);
  extra=`<section class="card"><h2>${p?"Editar profesional":"Añadir profesional al tablón"}</h2>
  <div class="grid"><div><label for="svcName">Nombre</label><input id="svcName" value="${esc(p?.name||"")}" placeholder="Nombre o empresa"></div>
  <div><label for="svcCategory">Categoría</label><select id="svcCategory">${SVC_CATS.map(x=>`<option ${x===(p?.category||"Fontanería")?"selected":""}>${x}</option>`).join("")}</select></div>
  <div><label for="svcPhone">Teléfono</label><input id="svcPhone" type="tel" value="${esc(p?.phone||"")}" placeholder="600 000 000"></div>
  <div><label for="svcWhatsapp">WhatsApp</label><input id="svcWhatsapp" type="tel" value="${esc(p?.whatsapp||"")}" placeholder="600 000 000"></div>
  <div><label for="svcZone">Zona</label><input id="svcZone" value="${esc(p?.zone||"")}" placeholder="Barrio o zona que cubre"></div>
  <div><label for="svcFee">Cuota (€/mes, solo si hay aviso)</label><input id="svcFee" type="number" min="0" max="15" step="1" value="${p?p.fee:12}"></div></div>
  <label for="svcNote">Nota</label><input id="svcNote" value="${esc(p?.note||"")}" placeholder="Urgencias, horario, especialidad…">
  <div class="row"><button class="green" onclick="saveServiceProvider()">${p?"Guardar cambios":"Añadir al tablón"}</button>${p?'<button class="soft" onclick="editServiceProvider(null)">Cancelar edición</button>':""}</div></section>
  <section class="card"><h2>Avisos de este mes</h2>${d.contacts.filter(x=>x.createdAt&&svcPeriodOf(x.createdAt)===period).length?d.contacts.filter(x=>x.createdAt&&svcPeriodOf(x.createdAt)===period).map(x=>{const pr=d.providers.find(y=>y.id===x.providerId);return `<p><b>${esc(pr?.name||"Profesional")}</b> · ${esc(x.name||"Vecino")}${x.home?" · "+esc(x.home):""} · ${x.channel==="whatsapp"?"WhatsApp":"Teléfono"} · ${fmtDateTime(x.createdAt)}</p>`}).join(""):'<p class="muted">Sin avisos este mes: nadie paga cuota.</p>'}</section>`;
 }else{const mine=d.contacts.filter(x=>!d.reviews.some(r=>r.contactId===x.id));
  if(mine.length)extra=`<section class="card"><h2>Valora el servicio</h2><p class="muted">Solo puedes valorar un profesional al que hayas contactado desde aquí. Sé honesto: ayuda a tus vecinos.</p>${mine.map(x=>{const pr=d.providers.find(y=>y.id===x.providerId);return `<div class="card turn"><div><b>${esc(pr?.name||"Profesional")}</b> · contactado el ${fmtDateTime(x.createdAt)}</div>
   <label for="revRating_${x.id}">Valoración</label><select id="revRating_${x.id}"><option value="5">★★★★★ Muy bien</option><option value="4">★★★★ Bien</option><option value="3">★★★ Regular</option><option value="2">★★ Mal</option><option value="1">★ Muy mal</option></select>
   <label for="revText_${x.id}">Tu experiencia</label><textarea id="revText_${x.id}" rows="2" maxlength="500" placeholder="Cómo fue el trato y el servicio"></textarea>
   <button class="green" onclick="submitServiceReview('${x.id}')">Publicar valoración</button></div>`}).join("")}</section>`;
 }
 $("view").innerHTML=`<section class="card"><h2>Servicios de confianza</h2>
 <p class="muted">Profesionales del tablón de ${esc(c.name)}. CommonNest solo pone en contacto: no garantiza el trabajo ni el precio, y la contratación y el alta en Seguridad Social son responsabilidad del propietario.</p><section class="card"><h3>Empleadas de hogar · HomeControlPro</h3><p class="muted">Perfiles: limpieza, cocina, cuidado de niños, cuidado de mayores, plancha, interna o por horas. Contacto gratis para las dos partes: a la empleada no se le cobra nada por aparecer ni por conseguir trabajo. Solo pagas la suscripción de HomeControlPro si decides usarlo para gestionar: alta guiada en Seguridad Social, coste mensual según horas, nómina, vacaciones y avisos de cambios de horas o sueldo.</p><div class="row"><button class="green" onclick="svcSetCatHome()">Ver empleadas de hogar</button>${svcHomeLinkHtml()}</div></section>
 <div class="svcCats" role="group" aria-label="Categorías">${cats.map((x,i)=>`<button type="button" class="${svcCat===x?"on":"soft"}" aria-pressed="${svcCat===x}" onclick="svcSetCat(${i})">${esc(x)}</button>`).join("")}</div>
 <div id="svcCards">${demoCards}${cards}</div></section>${extra}`}
const svcPeriodOf=ms=>{const d=new Date(ms);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-01"};
async function contactService(id,channel){const d=svcData();const p=d.providers.find(x=>x.id===id);if(!p)return;
 try{
  if(LIVE)await liveRpc("service_contact_register",{p_provider:id,p_channel:channel});
  else{const me=currentNeighbor();const recent=S.serviceContacts.find(x=>x.providerId===id&&x.neighborId===currentNeighborId&&Date.now()-x.createdAt<86400000);
   if(!recent)S.serviceContacts.unshift({id:uid(),communityId:currentId,providerId:id,neighborId:currentNeighborId,name:me?.name||"",home:me?.home||"",channel,createdAt:Date.now()})}
 }catch(e){liveErr(e);return}
 if(channel==="whatsapp"){const phone=normalizeWhatsAppPhone(p.whatsapp||p.phone);
  if(phone)window.open("https://wa.me/"+phone+"?text="+encodeURIComponent("Hola, te contacto desde el tablón de servicios de mi urbanización en CommonNest."),"_blank","noopener")}
 else if(p.phone)location.href="tel:"+p.phone.replace(/[^+0-9]/g,"");
 svcRefresh("Aviso registrado. Cuando termine el servicio, podrás valorarlo aquí.")}
async function submitServiceReview(contactId){const rating=+$("revRating_"+contactId)?.value||0;
 const text=($("revText_"+contactId)?.value||"").trim();
 try{
  if(LIVE)await liveRpc("service_review_create",{p_contact:contactId,p_rating:rating,p_text:text});
  else{const x=S.serviceContacts.find(y=>y.id===contactId);if(!x)return;
   if(S.serviceReviews.some(r=>r.contactId===contactId))return toast("Ya valoraste este aviso");
   S.serviceReviews.unshift({id:uid(),communityId:currentId,contactId,providerId:x.providerId,name:x.name,home:x.home,rating,text,status:"visible",createdAt:Date.now()})}
  svcRefresh("Valoración publicada. Gracias por ayudar a tus vecinos.")
 }catch(e){liveErr(e)}}
function svcSelectHomeEmployee(id){if(!HOMECONTROLPRO_URL)return toast("HomeControlPro todavía no está enlazado: falta su dirección pública");window.open(HOMECONTROLPRO_URL+"/?empleada="+encodeURIComponent(id),"_blank","noopener")}
function svcSetCatHome(){svcCat="Empleadas de hogar";render();setTimeout(()=>$("svcCards")?.scrollIntoView({behavior:"smooth",block:"start"}),50)}
function svcSetCat(i){const d=svcData();const cats=["Todas",...new Set([...SVC_CATS,...d.providers.map(p=>p.category)])];svcCat=cats[i]||"Todas";render()}
function editServiceProvider(id){svcEditId=id;render()}
async function saveServiceProvider(){const c=comm();const name=$("svcName").value.trim(),category=$("svcCategory").value,
 phone=$("svcPhone").value.trim(),whatsapp=$("svcWhatsapp").value.trim(),zone=$("svcZone").value.trim(),
 note=$("svcNote").value.trim(),fee=+$("svcFee").value||0;
 if(name.length<2)return toast("Pon el nombre del profesional");
 if(!phone&&!whatsapp)return toast("Pon un teléfono o WhatsApp de contacto");
 if(category==="Empleadas de hogar"&&fee!==0)return toast("Las empleadas de hogar no pagan cuota: pon 0");
 if(category!=="Empleadas de hogar"&&(fee<10||fee>15))return toast("La cuota debe estar entre 10 y 15 €/mes");
 try{
  if(LIVE)await liveRpc("service_provider_save",{p_id:svcEditId,p_community:c.id,p_name:name,p_category:category,p_phone:phone,p_whatsapp:whatsapp,p_zone:zone,p_note:note,p_fee:fee});
  else if(svcEditId){Object.assign(S.serviceProviders.find(p=>p.id===svcEditId),{name,category,phone,whatsapp,zone,note,fee})}
  else S.serviceProviders.unshift({id:uid(),communityId:c.id,name,category,phone,whatsapp,zone,note,fee,status:"active"});
  svcEditId=null;svcRefresh("Profesional guardado en el tablón")
 }catch(e){liveErr(e)}}
async function setServiceStatus(id,status){
 if(status==="removed"&&!confirm("¿Retirar a este profesional del tablón? Dejará de verse para los vecinos."))return;
 try{
  if(LIVE)await liveRpc("service_provider_set_status",{p_id:id,p_status:status});
  else{const p=S.serviceProviders.find(x=>x.id===id);if(p)p.status=status}
  svcRefresh(status==="active"?"Profesional de vuelta en el tablón":status==="paused"?"Profesional en pausa":"Profesional retirado del tablón")
 }catch(e){liveErr(e)}}
async function declareServiceMonth(id,paid){const period=svcPeriod();
 try{
  if(LIVE)await liveRpc("service_month_declare",{p_provider:id,p_period:period,p_paid:paid});
  else{const m=S.serviceMonths.find(x=>x.providerId===id&&x.period===period);
   if(m)m.status=paid?"declared_paid":"pending";
   else S.serviceMonths.push({providerId:id,period,status:paid?"declared_paid":"pending"})}
  svcRefresh(paid?"Cuota declarada pagada":"Cuota marcada pendiente")
 }catch(e){liveErr(e)}}
async function moderateServiceReview(id,hidden){
 try{
  if(LIVE)await liveRpc("service_review_moderate",{p_review:id,p_hidden:hidden});
  else{const r=S.serviceReviews.find(x=>x.id===id);if(r)r.status=hidden?"hidden":"visible"}
  svcRefresh(hidden?"Valoración oculta":"Valoración visible")
 }catch(e){liveErr(e)}}

/* ===== Tablón de anuncios / mercadillo (v4.12.31) ===== */
