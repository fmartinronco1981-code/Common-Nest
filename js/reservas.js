"use strict";
/* CommonNest reservas.js — Estado, navegación, calendario, reservas, pendientes, avisos y vecinos. Orden de carga obligatorio: ver index.html. */
function renderTpl(c,key,v={}){let t=(c.templates&&c.templates[key])||defaultTemplates()[key]||"";
 const vals={nombre:v.nombre||"María García",comunidad:c.name||"Tu urbanización",zona:zoneNameText(v.zona||c.zones?.[0]?.name||"Sala común"),fecha:v.fecha?fmt(v.fecha):fmt(addD(7)),turno:v.turno||c.zones?.[0]?.turns?.[0]?.label||"Mañana",cuota:money(v.cuota??50),fianza:money(v.fianza??100),total:money((v.cuota??50)+(v.fianza??100)),iban:c.iban||"pendiente de configurar",concepto:(c.paymentConcept||"Reserva zona común")+" "+fmtDMY(v.fecha||addD(7)),horas:c.paymentHours??48,plazo:fmtDateTime(v.plazo||Date.now()+(c.paymentHours??48)*3600000)};
 return t.replace(/\{\{(\w+)\}\}/g,(m,k)=>vals[k]??m)}
function emptyState(){return{account:null,communities:[],neighbors:[],reservations:[],waitlist:[],blocks:[],notices:[],monthlyAccounts:[],debtBlocks:[]}}
let S;try{S=JSON.parse(localStorage.getItem("communityhub_v4_1"))||emptyState()}catch(e){S=emptyState()} S=normalize(S);
/* Enlace de invitación: ?invitacion=TOKEN / ?admin=TOKEN sobreviven a WhatsApp
   y a los navegadores internos; el #hash antiguo se sigue aceptando. El token
   se guarda en sessionStorage para no perderlo si la página se recarga o el
   navegador limpia la URL, y la URL se normaliza a formato query. */
function inviteTokenFromUrl(name){
 const re=new RegExp("[?&#]"+name+"=([A-Za-z0-9_.~%-]+)");
 const m=(location.search||"").match(re)||(location.hash||"").match(re);
 let t=m?m[1]:null;
 if(t){try{t=decodeURIComponent(t)}catch(e){}}
 if(!t){try{t=sessionStorage.getItem("cn_"+name)||null}catch(e){}}
 if(t){try{sessionStorage.setItem("cn_"+name,t)}catch(e){}}
 return t||null;
}
function stripInviteParams(){
 try{sessionStorage.removeItem("cn_invitacion");sessionStorage.removeItem("cn_admin")}catch(e){}
 const q=new URLSearchParams(location.search||"");
 q.delete("invitacion");q.delete("admin");
 const qs=q.toString();
 history.replaceState(null,"",location.pathname+(qs?"?"+qs:""));
}
function normalizeInviteUrl(){
 const q=new URLSearchParams(location.search||"");
 let changed=false;
 if(pendingInviteToken&&q.get("invitacion")!==pendingInviteToken){q.set("invitacion",pendingInviteToken);changed=true}
 if(pendingAdminToken&&q.get("admin")!==pendingAdminToken){q.set("admin",pendingAdminToken);changed=true}
 if(changed||location.hash)history.replaceState(null,"",location.pathname+"?"+q.toString());
}
let role=null,currentId=null,currentNeighborId=null,pendingInviteToken=inviteTokenFromUrl("invitacion"),pendingAdminToken=inviteTokenFromUrl("admin"),liveAdminPreview=null,liveAdminPreviewState=pendingAdminToken?"loading":"none",liveInvitePreviewState=pendingInviteToken?"loading":"none",pendingFilter="all",tab="pendientes",selDate=addD(1),selZone=null,monthOff=0,accepted=false,pendingTurn=null,pendingRange=null,selStart=null,selDuration=90,extraSel={},settingsTab="normas",importPreview=null,adminCalendarOpen=false,adminInside=false,urbSearch="",urbSort="pendientes",adminInternalView=null;
const save=()=>{if(APP_CONFIG.backendUrl&&APP_CONFIG.publicKey)return;localStorage.setItem("communityhub_v4_1",JSON.stringify(S))};
const currentNeighbor=()=>S.neighbors.find(n=>n.id===currentNeighborId)||null;
let navReady=false,skipNavRestore=false,renderCache=null;
const NAV_PREFIX="commonnest_nav_v1_",ADMIN_TABS=["pendientes","vecinos","dinero","ajustes"],NEIGHBOR_TABS=["calendario","mis","servicios","tablon","avisos"],SETTINGS_TABS=["normas","precios","avisos","zonas","comunidad","gestion"];
function navOwner(){try{if(LIVE)return liveUser?.id||null}catch(e){}return role==="admin"?"local-admin":role==="neighbor"&&currentNeighborId?"local-neighbor-"+currentNeighborId:null}
function saveNav(){if(!navReady||!role||pendingInviteToken||pendingAdminToken)return;const owner=navOwner();if(!owner)return;
 try{localStorage.setItem(NAV_PREFIX+owner,JSON.stringify({role,currentId,currentNeighborId,adminInside:role==="admin"?!!adminInside:false,tab,settingsTab}))}catch(e){}}
function clearNav(owner){try{const o=owner||navOwner();if(o)localStorage.removeItem(NAV_PREFIX+o)}catch(e){}}
function readNav(owner){try{return JSON.parse(localStorage.getItem(NAV_PREFIX+owner))}catch(e){return null}}
function saveSession(){try{if(role)localStorage.setItem("communityhub_v4_1_session",JSON.stringify({role,currentId,currentNeighborId,adminInside,tab,settingsTab}));else localStorage.removeItem("communityhub_v4_1_session")}catch(e){}saveNav()}
function restoreSession(){try{const x=JSON.parse(localStorage.getItem("communityhub_v4_1_session"));
 if(x&&x.role==="admin"&&S.account){role="admin";const valid=S.communities.some(c=>c.id===x.currentId);currentId=valid?x.currentId:null;
  adminInside=false;pendingFilter="all";tab="pendientes"; /* auditoría: aterrizar en Todas */
  settingsTab=SETTINGS_TABS.includes(x.settingsTab)?x.settingsTab:"normas"}
 else if(x&&x.role==="neighbor"){const n=S.neighbors.find(n=>n.id===x.currentNeighborId&&n.status==="joined");
  if(n){role="neighbor";currentNeighborId=n.id;currentId=n.communityId;tab=NEIGHBOR_TABS.includes(x.tab)?x.tab:"calendario"}}
 }catch(e){}navReady=true}
function restoreLiveNav(isAdmin,myMember,communities){
 if(skipNavRestore){skipNavRestore=false;clearNav(liveUser?.id);navReady=true;return}
 const x=readNav(liveUser?.id);navReady=true;if(!x)return;
 if(isAdmin){if(x.role!=="admin"){clearNav();return}
  const valid=communities.some(c=>c.id===x.currentId);
  if(valid){currentId=x.currentId;adminInside=false;pendingFilter="all";tab="pendientes";settingsTab=SETTINGS_TABS.includes(x.settingsTab)?x.settingsTab:"normas"} /* auditoría: aterrizar en Todas */
  else{adminInside=false;tab="pendientes";pendingFilter="all";if(valid)currentId=x.currentId}}
 else if(myMember){if(x.role!=="neighbor"||x.currentId!==myMember.community_id){clearNav();return}
  tab=NEIGHBOR_TABS.includes(x.tab)?x.tab:"calendario"}
 else clearNav()}
const comm=()=>S.communities.find(c=>c.id===currentId);
const zone=()=>{const c=comm();return c&&(c.zones.find(z=>z.id===selZone)||c.zones[0])};
function toast(t){const msg=/supabase|migraci|resend|verify jwt|edge function|sql|rls|studio|token|jwt/i.test(String(t))?"No se ha podido completar. Inténtalo otra vez o pide ayuda a administración.":String(t);const isErr=/no se|no puedes|incorrect|error|falta|pon |elige|revisa|inválid|no válido|ya no|debes|bloquead/i.test(msg);const box=$("toast");box.setAttribute("aria-live",isErr?"assertive":"polite");box.innerHTML='<div class="toast" role="+(isErr?"alert":"status")+"">'+esc(msg)+'</div>';clearTimeout(toast._t);toast._t=setTimeout(()=>box.innerHTML="",msg.length>90?12000:3600)}
function notice(cid,to,text){S.notices.unshift({id:uid(),communityId:cid,to,text,read:false,createdAt:Date.now()})}
const ACTIVE=["waiting_margin","pending","standby","awaiting_payment","confirmed"];
const daysUntil=(date,now=Date.now())=>Math.round((new Date(date+"T12:00")-new Date(dk(now)+"T12:00"))/86400000);
function resTimes(r,z){if(r.start&&r.end)return[toMin(r.start),toMin(r.end)];
 const t=z&&(z.turns||[]).find(x=>x.id===r.turnId);if(t)return[toMin(t.start),toMin(t.end)];
 if(r.turnId&&String(r.turnId).startsWith("h-")){const st=toMin(String(r.turnId).slice(2,7));return[st,st+(+z?.durationMin||90)]}return[0,1440]}
function blockTimes(b,z){if(b.start&&b.end)return[toMin(b.start),toMin(b.end)];
 if(!b.turnId)return[0,1440];const t=z&&(z.turns||[]).find(x=>x.id===b.turnId);if(t)return[toMin(t.start),toMin(t.end)];
 if(String(b.turnId).startsWith("h-")){const st=toMin(String(b.turnId).slice(2,7));return[st,st+(+z?.durationMin||90)]}return[0,1440]}
function rangeState(c,z,date,start,end){if(isPastSlot(date,start))return"blocked";if(!dayAllowed(c,z,date))return"blocked";const s1=toMin(start),e1=toMin(end);
 if(S.blocks.some(b=>b.communityId===c.id&&b.zoneId===z.id&&b.date===date&&overlaps(s1,e1,...blockTimes(b,z))))return"blocked";
 const rs=S.reservations.filter(r=>r.communityId===c.id&&r.zoneId===z.id&&r.date===date&&ACTIVE.includes(r.status)&&overlaps(s1,e1,...resTimes(r,z)));
 if(rs.some(r=>["confirmed","awaiting_payment"].includes(r.status)))return"reserved";return rs.length?"pending":"free"}
function turnState(cid,zid,date,tid){const c=S.communities.find(x=>x.id===cid),z=c&&c.zones.find(x=>x.id===zid);if(!c||!z)return"blocked";
 const t=(z.turns||[]).find(x=>x.id===tid);
 if(t)return rangeState(c,z,date,t.start,t.end);
 if(tid&&String(tid).startsWith("h-")){const st=String(tid).slice(2,7);return rangeState(c,z,date,st,toTime(toMin(st)+(+z.durationMin||90)))}
 return rangeState(c,z,date,"00:00","23:59")}
const sameSlot=(x,r)=>x.communityId===r.communityId&&x.zoneId===r.zoneId&&x.date===r.date&&(x.start&&r.start?overlaps(toMin(x.start),toMin(x.end),toMin(r.start),toMin(r.end)):x.turnId===r.turnId);
const stateLabel={free:"Libre",pending:"Pendiente",reserved:"Reservado",blocked:"Bloqueado"};
function annualCount(cid,home,year,excludeIds=null){const c=S.communities.find(x=>x.id===cid);const salaIds=new Set((c?.zones||[]).filter(z=>z.type!=="hourly").map(z=>z.id));return S.reservations.filter(r=>r.communityId===cid&&salaIds.has(r.zoneId)&&r.home===home&&r.date.startsWith(year)&&["confirmed","awaiting_payment"].includes(r.status)&&!(excludeIds&&excludeIds.has(r.id))).length}
const countedUse=r=>!r._occ&&r.eventType!=="community"&&["confirmed","awaiting_payment"].includes(r.status);
function zoneUseCount(c,home,zoneId,prefix){const hk=homeKey(home),key=c.id+"|"+zoneId+"|"+hk+"|"+prefix;
 if(renderCache&&renderCache.use.has(key))return renderCache.use.get(key);
 const n=S.reservations.filter(r=>r.communityId===c.id&&r.zoneId===zoneId&&homeKey(r.home)===hk&&String(r.date||"").startsWith(prefix)&&countedUse(r)).length;
 if(renderCache)renderCache.use.set(key,n);return n}
const zoneUseLabel=z=>{const n=zoneNameText(z?.name||"zona");return /sala/i.test(n)?"sala":n.charAt(0).toLowerCase()+n.slice(1)};
function reservationUseText(c,r){if(!c||!r.home||r.eventType==="community")return"";const z=(c.zones||[]).find(x=>x.id===r.zoneId);if(!z)return"";const yr=String(r.date||"").slice(0,4),mo=String(r.date||"").slice(0,7);
 if(z.type==="hourly")return ` (<b>${esc(zoneUseLabel(z))}: ${zoneUseCount(c,r.home,z.id,mo)}</b> este mes · <b>${zoneUseCount(c,r.home,z.id,yr)}</b> este año)`;
 const n=/sala/i.test(z.name)?(c.zones||[]).filter(x=>x.type!=="hourly"&&/sala/i.test(x.name)).reduce((a,x)=>a+zoneUseCount(c,r.home,x.id,yr),0):zoneUseCount(c,r.home,z.id,yr);
 return ` (<b>${esc(zoneUseLabel(z))}: ${n}</b> este año)`}
function homeUseCountsHtml(c,home){if(!c||!home)return"";const now=dk(new Date()),yr=now.slice(0,4),mo=now.slice(0,7),parts=[],zones=c.zones||[];
 const sala=zones.filter(z=>z.type!=="hourly"&&/sala/i.test(z.name));
 if(sala.length)parts.push(`<b>Sala: ${sala.reduce((a,z)=>a+zoneUseCount(c,home,z.id,yr),0)}</b> este año`);
 zones.filter(z=>z.type==="hourly").forEach(z=>parts.push(`<b>${esc(zoneNameText(z.name))}: ${zoneUseCount(c,home,z.id,mo)}</b> este mes · <b>${zoneUseCount(c,home,z.id,yr)}</b> este año`));
 zones.filter(z=>z.type!=="hourly"&&!/sala/i.test(z.name)).forEach(z=>parts.push(`<b>${esc(zoneNameText(z.name))}: ${zoneUseCount(c,home,z.id,yr)}</b> este año`));
 return parts.length?`<br><span class="useCounts">${parts.join(" · ")}</span>`:""}
function sortCandidates(c,list){const z=c.zones.find(x=>x.id===list[0]?.zoneId);if(!z||z.type==="hourly"||c.allocationMode!=="priority")return [...list].sort((a,b)=>a.createdAt-b.createdAt);
 const ids=new Set(list.map(r=>r.id)),counts=new Map(list.map(r=>[r.id,annualCount(c.id,r.home,r.date.slice(0,4),ids)]));
 return [...list].sort((a,b)=>counts.get(a.id)-counts.get(b.id)||a.createdAt-b.createdAt)}
function tplVars(r,extra={}){return{nombre:r.name,zona:r.zoneName,fecha:r.date,turno:r.turnLabel,cuota:r.fee,fianza:r.deposit,plazo:r.paymentDeadline,...extra}}
function giveApproval(r,now=Date.now()){const c=S.communities.find(x=>x.id===r.communityId);if(!c)return;
 if(r.billingMode==="monthly"){
  const a=ensureMonthlyAccountLocal(r);r.approvedAt=now;
  if((+r.deposit||0)>0){r.status="awaiting_payment";r.paid=false;r.paymentDeadline=now+(c.paymentHours??48)*3600000;
   notice(c.id,r.home,"Visto bueno para "+r.zoneName+" el "+fmt(r.date)+". La cuota de "+money(r.fee)+" se suma a tu cuenta mensual de "+periodLabel(periodOf(r.date))+(a?" (acumulado: "+money(accountTotal(a))+")":"")+". La fianza de "+money(r.deposit)+" sí hay que pagarla en "+(c.paymentHours??48)+" horas por transferencia"+(c.iban?" al IBAN "+c.iban:"; administración te indicará cómo pagar la fianza")+", concepto: Fianza "+r.zoneName+" "+fmtDMY(r.date)+".");
   notice(c.id,"admin","Visto bueno de pista el "+fmt(r.date)+" ("+r.home+"): cuota a cuenta mensual y fianza pendiente en "+(c.paymentHours??48)+" horas.")}
  else{r.status="confirmed";r.paid=false;r.paymentDeadline=null;
   notice(c.id,r.home,"Tu reserva de "+r.zoneName+" el "+fmt(r.date)+" está confirmada. "+((+r.fee||0)>0?"Se suman "+money(r.fee)+" a tu cuenta mensual de "+periodLabel(periodOf(r.date))+(a?" (acumulado: "+money(accountTotal(a))+")":"")+". No pagues esta reserva suelta: al cerrar el mes se te pedirá el total.":"Es gratis."))}
  return}
 if((+r.fee||0)+(+r.deposit||0)<=0){r.status="confirmed";r.paid=true;r.paidAt=now;r.paymentDeadline=null;notice(c.id,r.home,renderTpl(c,"confirmed",tplVars(r)));return}
 r.status="awaiting_payment";r.paid=false;r.paymentDeadline=now+(c.paymentHours??48)*3600000;r.approvedAt=now;
 notice(c.id,r.home,renderTpl(c,"paymentRequest",tplVars(r)));notice(c.id,"admin","Visto bueno dado: "+r.zoneName+" el "+fmt(r.date)+" ("+r.home+"). Pago en "+(c.paymentHours??48)+" horas, hasta el "+fmtDateTime(r.paymentDeadline)+".")}
function adjudicateGroup(c,list,now=Date.now()){const candidates=list.filter(r=>["waiting_margin","pending","standby"].includes(r.status));if(!candidates.length)return null;
 const winner=sortCandidates(c,candidates)[0];
 const wz=c.zones.find(z=>z.id===winner.zoneId);candidates.filter(r=>r.id!==winner.id).forEach(r=>{r.status="standby";notice(c.id,r.home,"Tu solicitud de "+r.zoneName+" el "+fmt(r.date)+" ("+r.turnLabel+") queda en espera: "+(wz?.type==="hourly"?"el tramo se adjudicó a quien lo solicitó primero":c.allocationMode==="priority"?"el turno se adjudicó a otra vivienda con menos reservas de sala este año":"el turno se adjudicó a quien lo solicitó primero")+". Si se libera, pasará a ti si eres el siguiente.")});
 giveApproval(winner,now);return winner}
function promoteNext(r,now=Date.now()){const c=S.communities.find(x=>x.id===r.communityId);if(!c)return;
 const next=S.reservations.filter(x=>x.id!==r.id&&sameSlot(x,r)&&["standby","pending","waiting_margin"].includes(x.status));
 const rz=c.zones.find(z=>z.id===r.zoneId);
 if(next.length&&(rz?.type==="hourly"||daysUntil(r.date,now)<=(c.priorityDays??14))){
   if(c.managementMode==="manual"){next.forEach(x=>{if(x.status!=="waiting_margin")x.status="pending"});
     notice(c.id,"admin","Horario liberado el "+fmt(r.date)+": hay "+next.length+" solicitud(es) esperando tu confirmación manual en Gestionar / Pendientes.")}
   else adjudicateGroup(c,next,now)}
 else freeWaitlist(r)}
function processReservations(now=Date.now()){let changed=false;
 // 1) Vencimiento del plazo de pago: anula y pasa al siguiente
 [...S.reservations].forEach(r=>{if(r.status==="awaiting_payment"&&!r.paid&&r.paymentDeadline&&r.paymentDeadline<now){
   r.status="cancelled";r.cancelReason="Sin pago en plazo";r.refundFee=0;r.refundDeposit=0;r.refundTransferredAt=null;r.monthlyRetained=false;changed=true;
   notice(r.communityId,r.home,"Tu reserva del "+fmt(r.date)+" se ha anulado por no pagarse en el plazo indicado."+(r.billingMode==="monthly"?" La cuota se ha quitado de tu cuenta mensual.":""));
   notice(r.communityId,"admin","Reserva anulada por falta de pago en plazo: "+fmt(r.date)+" ("+r.home+"). Pasa al siguiente solicitante si lo hay.");
   promoteNext(r,now)}});
 // 2) Entrada en margen: adjudicar grupos en espera cuyo día ya está dentro del margen
 const done=new Set();
 [...S.reservations].filter(r=>r.status==="waiting_margin").forEach(r=>{if(done.has(r.id))return;
   const c=S.communities.find(x=>x.id===r.communityId);const z=c&&c.zones.find(x=>x.id===r.zoneId);
   if(!c||!z||z.type==="hourly"||daysUntil(r.date,now)>(c.priorityDays??14))return;
   if(c.managementMode==="manual"){const all=S.reservations.filter(x=>sameSlot(x,r)&&x.status==="waiting_margin");
     all.forEach(x=>{done.add(x.id);x.status="pending"});
     notice(c.id,"admin","Ya están dentro del margen de "+(c.priorityDays??14)+" días las solicitudes de "+r.zoneName+" el "+fmt(r.date)+": esperando tu confirmación manual en Gestionar / Pendientes, ordenadas según la norma de sala.");changed=true;return}
   const all=S.reservations.filter(x=>sameSlot(x,r)&&["waiting_margin","pending","standby"].includes(x.status));
   all.forEach(x=>done.add(x.id));adjudicateGroup(c,all,now);changed=true});
 if(processMonthlyAccountsLocal(now))changed=true;
 return changed}
function syncAdminCalendarLayout(){const on=role==="admin"&&!!currentId&&adminCalendarOpen;document.body.classList.toggle("admin-calendar",on);const tb=$("topbar");if(tb)document.documentElement.style.setProperty("--topbarH",tb.offsetHeight+"px")}
window.addEventListener("resize",syncAdminCalendarLayout);window.addEventListener("orientationchange",()=>setTimeout(syncAdminCalendarLayout,60));
function render(){processReservations();save();renderCache={pending:new Map(),use:new Map()};
 try{updateHeader();syncAdminCalendarLayout();
 if(!role)return home(); if(role==="admin"&&!adminInside){tab="pendientes";pendingFilter="all";if(!currentId&&S.communities.length){currentId=S.communities[0].id;selZone=comm()?.zones[0]?.id}if(!currentId)return adminHome()} if(role==="admin"&&!currentId)return adminHome(); return communityView()}
 finally{renderCache=null;saveNav()}}
function passHash(t){let h1=0xdeadbeef,h2=0x41c6ce57;for(let i=0;i<t.length;i++){const ch=t.charCodeAt(i);h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677)}h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);return(4294967296*(2097151&h2)+(h1>>>0)).toString(36)}
function inviteNeighbor(){return pendingInviteToken?S.neighbors.find(n=>n.inviteToken===pendingInviteToken):null}
function home(){const n=inviteNeighbor();
 if(pendingInviteToken){if(!n){$("app").innerHTML=`<section class="card"><div class="brandEntry">${brandLockup("invite-invalid")}</div><h1>Enlace no válido</h1><p>Pide a administración que te lo reenvíe.</p><button class="green" onclick="clearInvite()">Ir al inicio</button></section>`;return}
  const c=S.communities.find(x=>x.id===n.communityId);
  $("app").innerHTML=`<section class="card"><div class="brandEntry">${brandLockup("invite")}</div><h1>Acceso de vecino</h1><p><b>${esc(c?c.name:"Tu comunidad")}</b></p>  <label>Tu nombre</label><input id="iName" value="${esc(n.name||"")}" placeholder="Nombre y apellidos">
  <label>Vivienda</label><input id="iHome" value="${esc(n.home||"")}" placeholder="Portal, planta y puerta">
  <label>Móvil</label><input id="iMobile" type="tel" value="${esc(n.mobile||"")}" placeholder="600 000 000">
  <label>Correo</label><input id="iEmail" type="email" value="${esc(n.email||"")}" placeholder="tu@correo.es">
  <button class="green" onclick="acceptInvite()" ${liveUser&&p.email&&liveUser.email.toLowerCase()!==String(p.email).toLowerCase()?"disabled":""}>Entrar a mi comunidad</button>${legalLinksHtml()}</section>`;return}
 const first=!S.account;
 $("app").innerHTML=`<section class="card brandHero">${brandLockup("login")}<p class="introLine">Reservas de sala y pádel con las normas de tu comunidad, pagos y justificantes en un solo sitio. Para administradores y vecinos.</p></section>
 <section class="card"><h2>${first?"Crea tu cuenta de administrador":"Acceso administrador"}</h2>
 ${first?`<label>Tu nombre</label><input id="aName" placeholder="Nombre y apellidos">`:""}
 <label>Correo</label><input id="aEmail" type="email" value="${esc(S.account?.email||"")}" placeholder="tu@correo.es">
 <label>Contraseña</label><input id="aPass" type="password" placeholder="Tu contraseña">
 <button class="green" onclick="${first?"createAdmin()":"loginAdmin()"}">${first?"Crear cuenta":"Entrar"}</button><div class="legalLinks"><button type="button" onclick="forgotPassword()">He olvidado mi contraseña</button></div>
 </section>
 <section class="card"><h2>¿Eres vecino?</h2><p>Entra desde tu <b>enlace de invitación</b>. Si ya tienes cuenta y olvidaste la contraseña, escribe tu correo arriba y pulsa «He olvidado mi contraseña».</p></section>${legalLinksHtml()}`}
function clearInvite(){pendingInviteToken=null;liveInvitePreviewState="none";stripInviteParams();render()}
function acceptInvite(){const n=inviteNeighbor();if(!n)return toast("Este enlace ya no está activo");
 n.name=$("iName").value.trim();n.home=$("iHome").value.trim();n.mobile=$("iMobile").value.trim();n.email=$("iEmail").value.trim();
 if(!n.name||!n.home)return toast("Pon tu nombre y tu vivienda");n.status="joined";n.joinedAt=Date.now();
 role="neighbor";currentNeighborId=n.id;currentId=n.communityId;selZone=comm()?.zones[0]?.id;tab="calendario";pendingInviteToken=null;
 stripInviteParams();saveSession();render();toast("Ya estás dentro de tu comunidad")}
function createAdmin(){const name=$("aName").value.trim(),email=$("aEmail").value.trim().toLowerCase(),pass=$("aPass").value;
 if(!name||!email.includes("@")||pass.length<10)return toast("Pon nombre, correo válido y contraseña de al menos 10 caracteres");
 S.account={name,email,passHash:passHash(email+":"+pass)};role="admin";currentId=null;saveSession();render();toast("Cuenta creada")}
function loginAdmin(){const email=$("aEmail").value.trim().toLowerCase(),pass=$("aPass").value;
 if(!S.account||email!==S.account.email||passHash(email+":"+pass)!==S.account.passHash)return toast("Correo o contraseña incorrectos");
 role="admin";currentId=null;saveSession();render()}
function logout(){clearNav();role=null;currentId=null;currentNeighborId=null;adminInside=false;adminCalendarOpen=false;saveSession();render()}
function pendingCount(cid){const key=(cid||"all")+"|"+role+"|"+(currentNeighborId||"");
 if(renderCache&&renderCache.pending.has(key))return renderCache.pending.get(key);
 const n=S.reservations.filter(r=>!r._occ&&(!cid||r.communityId===cid)&&(role!=="neighbor"||r.neighborId===currentNeighborId)&&["waiting_margin","pending","standby","awaiting_payment"].includes(r.status)).length;
 if(renderCache)renderCache.pending.set(key,n);return n}
const urbanisationCountText=n=>n+(n===1?" urbanización":" urbanizaciones");
const reservationPendingText=n=>n+(n===1?" reserva pendiente":" reservas pendientes");
const pillPendingText=n=>n+(n===1?" pendiente":" pendientes");
const refundTotal=r=>Math.round(((+r.refundFee||0)+(+r.refundDeposit||0))*100)/100;
const refundPending=r=>r.status==="cancelled"&&refundTotal(r)>0&&!r.refundTransferredAt;
const refundDone=r=>r.status==="cancelled"&&refundTotal(r)>0&&!!r.refundTransferredAt;
function adminRefundAmounts(r,choice){
 if(r.billingMode==="monthly"){
  const a=accountById(r.monthlyAccountId);
  const fee=choice==="all"&&a?.status==="paid"?(+r.monthlyAmount||0):0;
  const deposit=r.paid&&choice!=="none"&&!r.depositReturned?(+r.deposit||0):0;
  return{fee,deposit,total:round2(fee+deposit),monthlyAccountStatus:a?.status||null}}
 if(!r.paid)return{fee:0,deposit:0,total:0};
 const fee=choice==="all"?(+r.fee||0):0;
 const deposit=choice!=="none"&&!r.depositReturned?(+r.deposit||0):0;
 return{fee,deposit,total:round2(fee+deposit)}}
function openReservationDetail(id){const r=S.reservations.find(x=>x.id===id);if(!r)return toast("Reserva no encontrada");
 const c=S.communities.find(x=>x.id===r.communityId);if(role==="admin"&&c&&currentId!==c.id){resetCommunityState(c.id);tab="pendientes"}
 const mine=role==="neighbor";
 $("modal").innerHTML=`<div class="modal" onclick="if(event.target===this)closeModal()"><div class="sheet"><div class="row"><h2 class="grow">Detalle de la reserva</h2><button class="soft headbtn" onclick="closeModal()">✕ Cerrar</button></div>
 <p class="muted">${role==="admin"?"Administrador":"Vecino"}${c?" · "+esc(c.name):""}</p>
 ${resCard(r,mine,role==="admin")}
 ${refundPending(r)?`<p class="muted"><b>Devolución pendiente:</b> la hace administración/comunidad por transferencia a la vivienda. Si no llega, reclámala a administración indicando esta reserva y el total ${money(refundTotal(r))}.</p>`:""}
 <button class="soft" onclick="closeModal()">Volver</button></div></div>`}
function openManage(id,cid){if(id&&S.reservations.some(r=>r.id===id))return openReservationDetail(id);openCommunity(cid||currentId)}
function updateHeader(){const h=$("appHeader");if(!h)return;const c=currentId?comm():null;const allComms=role==="admin"&&!adminInside;const shown=allComms?null:c;applyCommunityColor(shown);const z=c&&adminInside?zone():null;const nav=$("appTabs");const pend=pendingCount(role==="admin"?(adminInside?shown?.id:null):shown?.id);const urbNav=role==="admin"&&adminInside?urbanisationNavTargets():null;
 if(!c&&role!=="admin"){if(nav){nav.className="tabs";nav.innerHTML=""}h.innerHTML=`<div>${brandLockup("header-out")}</div>`;return}
 if(nav){const tabs=role==="admin"?(adminInside?[["pendientes","Gestionar / Pendientes"],["vecinos","Vecinos"],["dinero","Cuentas"],["ajustes","Ajustes"]]:[["pendientes","Gestionar / Pendientes"]]):[["calendario","Calendario"],["mis","Reservas"],["servicios","Servicios"],["tablon","Tablón"],["avisos","Avisos"]];
  nav.className="tabs show";nav.innerHTML=tabs.map(t=>`<button class="${tab===t[0]?"on":"soft"}" onclick="setTab('${t[0]}')">${t[1]==="Gestionar / Pendientes"?'<span class="hfull">Gestionar / Pendientes</span><span class="hshort">Gestión</span>'+(pend?' ('+pend+')':''):t[1]}</button>`).join("")}
 h.innerHTML=`<span class="brandMark" title="CommonNest ${APP_VERSION}">${logoI2("header")}</span>${role==="admin"&&adminInside?`<button class="soft headbtn" onclick="backToAll()">←<span class="hfull"> Todas</span></button>`:""}
 ${role==="admin"?`<div class="grow managingHead"><span class="commDot"></span>${urbNav?`<button type="button" class="urbNavBtn" onclick="switchCommunity(-1)" aria-label="Urbanización anterior: ${esc(urbNav.prev.name)}" title="Anterior: ${esc(urbNav.prev.name)}">‹</button>`:""}<div class="managingText"><div class="headtitle">Gestionando: ${allComms?"Todas":esc((shown||c)?.name||"Todas")}</div><div class="headsub"><span class="roleBadge">Administrador</span> ${allComms?urbanisationCountText(S.communities.length)+" · "+reservationPendingText(pend):(z?esc(zoneNameText(z.name)):"")+" · "+((shown||c)?.managementMode==="manual"?"Confirmación manual":"Gestión automática")}</div></div>${urbNav?`<button type="button" class="urbNavBtn" onclick="switchCommunity(1)" aria-label="Urbanización siguiente: ${esc(urbNav.next.name)}" title="Siguiente: ${esc(urbNav.next.name)}">›</button>`:""}</div>`:`<div class="grow" style="min-width:0"><div class="headtitle">${esc(c.name)}</div><div class="headsub"><span class="roleBadge">Vecino</span> ${z?esc(zoneNameText(z.name)):""} · ${c.managementMode==="manual"?"Confirmación manual":"Gestión automática"}</div></div>
 <button class="soft headbtn" onclick="setTab('mis')">Reservas${pend?" ("+pend+")":""}</button>`}
 <button class="soft headbtn" onclick="logout()">Salir</button>`}
function openRulesModal(){const c=comm();if(!c)return;
 $("rulesModal").innerHTML=`<div class="modal rulesModal" onclick="if(event.target===this)closeRulesModal()"><div class="sheet rulesSheet">
 <div class="row"><h2 class="grow">Normas de la comunidad</h2><button class="soft headbtn" onclick="closeRulesModal()">✕ Cerrar</button></div>
 <div class="rulesBody"><p class="rulesText">${esc(c.rules)}</p></div>
 <button class="green" style="margin-top:12px" onclick="closeRulesModal()">Cerrar</button></div></div>`}
function closeRulesModal(){$("rulesModal").innerHTML=""}
function requestStatusLabel(st){return {submitted:"Enviada",in_preparation:"En preparación",published:"Publicada"}[st]||st}
const foldText=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const commTag=c=>c?`<span class="commTag" style="--tagColor:${commColor(c).main}"><i></i>${esc(c.name)}</span>`:"";
function urbSorted(applySearch=true){const q=applySearch?foldText(urbSearch):"";const list=S.communities.filter(c=>!q||foldText(c.name).includes(q));
 const az=(a,b)=>a.name.localeCompare(b.name,"es",{sensitivity:"base"});
 if(urbSort==="az")list.sort(az);
 else if(urbSort==="antiguedad")list.sort((a,b)=>((a.createdAt||Infinity)-(b.createdAt||Infinity))||az(a,b));
 else list.sort((a,b)=>pendingCount(b.id)-pendingCount(a.id)||az(a,b));
 return list}
function urbListHtml(){const list=urbSorted();if(!list.length)return `<div class="urbNone">Sin resultados</div>`;
 return list.map(c=>{const col=commColor(c);return `<button type="button" class="urbPill" style="--urbMain:${col.main};--urbLight:${col.light};--urbDark:${col.dark};--urbHalo:${col.main}55" onclick="openCommunity('${c.id}')" aria-label="Entrar en ${esc(c.name)}"><span class="urbName">${esc(c.name)}</span><span class="urbSub">${pillPendingText(pendingCount(c.id))}</span></button>`}).join("")}
function urbSearchInput(el){urbSearch=el.value;const box=$("urbList");if(box)box.innerHTML=urbListHtml()}
function setUrbSort(v){urbSort=v;document.querySelectorAll(".urbOrder button").forEach(b=>{const on=b.dataset.sort===v;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on)});const box=$("urbList");if(box)box.innerHTML=urbListHtml()}
function urbanisationSidePanel(){
 const firms=requestContext?.firms||[],allReqs=requestContext?.requests||[];
 const reqs=allReqs.filter(r=>["submitted","in_preparation"].includes(r.status));
 const requestsHtml=`<details class="requestList"><summary>Mis solicitudes${reqs.length?" ("+reqs.length+")":""}</summary>${reqs.length?reqs.map(r=>`<div class="requestRow"><span><b>${esc(r.name)}</b>${r.firm_name?" · "+esc(r.firm_name):""}</span><span class="pill pending">${requestStatusLabel(r.status)}</span></div>`).join(""):'<div class="requestRow"><span class="muted">Sin solicitudes pendientes</span></div>'}</details>`;
 const foot=!requestAvailable?'<p class="urbRequestMsg">Solicitudes no disponibles todavía.</p>':!firms.length?'<p class="urbRequestMsg">Tu correo todavía no está vinculado a una administración.</p>':`<button type="button" class="urbRequest" onclick="openUrbanisationRequest()" aria-label="Solicitar nueva urbanización"><span class="mas" aria-hidden="true">+</span><span>Solicitar</span></button>`;
 const ord=[["pendientes","Pendientes"],["antiguedad","Antigüedad"],["az","A-Z"]];
 return `<section class="card urbPanel"><div class="urbPanelHead"><h2>Urbanizaciones</h2><span class="urbCount">${S.communities.length}</span></div>
 <div class="urbSearch"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><line x1="16.5" y1="16.5" x2="21" y2="21"></line></svg><input type="search" id="urbSearch" placeholder="Buscar urbanización" aria-label="Buscar urbanización" autocomplete="off" value="${esc(urbSearch)}" oninput="urbSearchInput(this)"></div>
 <div class="urbOrder" role="group" aria-label="Ordenar urbanizaciones">${ord.map(o=>`<button type="button" data-sort="${o[0]}" class="${urbSort===o[0]?"on":""}" aria-pressed="${urbSort===o[0]}" onclick="setUrbSort('${o[0]}')">${o[1]}</button>`).join("")}</div>
 <div class="urbList" id="urbList">${urbListHtml()}</div>${foot}${requestsHtml}</section>`}
function adminHome(){const pend=pendingCount(null);
$("app").innerHTML=`<div class="manageAll"><div class="manageMain"><section class="card"><h1>Todas</h1><p class="muted">${urbanisationCountText(S.communities.length)} · ${reservationPendingText(pend)}</p>${S.communities.length?"":'<p class="muted">Sin urbanizaciones publicadas todavía. Puedes solicitar la primera.</p>'}</section></div><aside class="manageSide" aria-label="Urbanizaciones">${urbanisationSidePanel()}</aside></div>${legalLinksHtml()}`}
function openUrbanisationRequest(){const firms=requestContext?.firms||[];
if(!LIVE)return toast("Entra como administrador para solicitar una urbanización");
if(!requestAvailable)return toast("Solicitar urbanización no está disponible ahora. Inténtalo más tarde.");
if(!firms.length)return toast("Tu correo no está vinculado a una administración. Contacta con CommonNest.");
$("modal").innerHTML=`<div class="modal"><div class="sheet"><h2>Solicitar nueva urbanización</h2>
${firms.length>1?`<label>Administración</label><select id="urFirm"><option value="">Elige administración…</option>${firms.map(f=>`<option value="${f.id}">${esc(f.name)}</option>`).join("")}</select>`:`<input id="urFirm" type="hidden" value="${firms[0].id}"><p><b>Administración:</b> ${esc(firms[0].name)}</p>`}
<label>Nombre de la urbanización</label><input id="urName" placeholder="Residencial…">
<label>Dirección</label><input id="urAddress" placeholder="Calle, número, localidad">
<div class="grid"><div><label>Persona de contacto</label><input id="urContactName" placeholder="Nombre"></div>
<div><label>Correo de contacto</label><input id="urContactEmail" type="email" value="${esc(S.account?.email||"")}" placeholder="administracion@…"></div>
<div><label>Teléfono</label><input id="urContactPhone" type="tel" placeholder="600 000 000"></div>
<div><label>Viviendas aprox.</label><input id="urHomes" type="number" min="0" placeholder="120"></div></div>
<label>Zonas que tiene</label><textarea id="urZones" rows="3" placeholder="Sala común, pista de pádel, piscina…"></textarea>
<label>Precios si los sabes</label><textarea id="urPrices" rows="3" placeholder="Sala 50 € + 100 € fianza; pádel 6 €/hora…"></textarea>
<label>Normas</label><textarea id="urRules" rows="8" placeholder="Pega aquí las normas de la urbanización"></textarea>
<label>Notas</label><textarea id="urNotes" rows="3" placeholder="Horarios, límites o cualquier cosa importante"></textarea>
<div class="row"><button class="soft grow" onclick="closeModal()">Cancelar</button><button class="green grow" onclick="submitUrbanisationRequest()">Enviar solicitud</button></div></div></div>`}
async function submitUrbanisationRequest(){const name=$("urName").value.trim(),zones=$("urZones").value.trim(),rules=$("urRules").value.trim();
if(!name)return toast("Pon el nombre de la urbanización");if(!zones)return toast("Di qué zonas tiene");if(!rules)return toast("Faltan las normas");
if(!$("urContactEmail").value.trim()&&!$("urContactPhone").value.trim())return toast("Deja un correo o un teléfono de contacto");
if(!$("urFirm").value)return toast("Elige la administración a la que llega la solicitud");
try{const reqId=await liveRpc("submit_urbanisation_request",{p_firm:$("urFirm").value,p_name:name,p_address:$("urAddress").value.trim(),
p_contact_name:$("urContactName").value.trim(),p_contact_email:$("urContactEmail").value.trim(),p_contact_phone:$("urContactPhone").value.trim(),
p_homes_approx:$("urHomes").value===""?null:+$("urHomes").value,p_zones_text:zones,p_prices_text:$("urPrices").value.trim(),
p_rules_text:rules,p_notes:$("urNotes").value.trim()});
if(!reqId)throw new Error("No se pudo confirmar la solicitud. No se ha enviado.");const firmName=(requestContext?.firms||[]).find(f=>f.id===$("urFirm").value)?.name||"tu administración";closeModal();await loadLive();const seen=(requestContext?.requests||[]).some(r=>r.id===reqId);toast(seen?("Solicitud enviada para "+firmName+". La verás en Mis solicitudes."):"Solicitud guardada, pero no se pudo verificar al recargar. Mira Mis solicitudes antes de reenviarla.")}catch(e){liveErr(e)}}
function dayChecks(id,sel){return `<div class="checks">${DAYS.map((d,i)=>`<label><input type="checkbox" class="${id}" value="${i}" ${sel.includes(i)?"checked":""}>${d.slice(0,3)}</label>`).join("")}</div>`}
const readDays=cls=>[...document.querySelectorAll("."+cls+":checked")].map(x=>+x.value);
function urbanisationNavTargets(){const list=urbSorted(false);if(list.length<2)return null;const i=list.findIndex(c=>c.id===currentId);if(i<0)return null;return{list,index:i,prev:list[(i-1+list.length)%list.length],next:list[(i+1)%list.length]}}
function resetCommunityState(id){currentId=id;selZone=comm()?.zones[0]?.id||null;pendingFilter=id;adminInside=true;monthOff=0;adminCalendarOpen=false;selStart=null;pendingTurn=null;pendingRange=null;accepted=false;extraSel={};importPreview=null;pendingProofReservationId=null;pendingMonthlyProofAccountId=null;const m=$("modal");if(m)m.innerHTML="";const rm=$("rulesModal");if(rm)rm.innerHTML=""}
function switchCommunity(dir){if(role!=="admin"||!adminInside)return;const nav=urbanisationNavTargets();if(!nav)return;const keepTab=["pendientes","vecinos","dinero","ajustes"].includes(tab)?tab:"pendientes";if(tab!=="ajustes")adminInternalView=null;const target=dir<0?nav.prev:nav.next;resetCommunityState(target.id);tab=keepTab;saveSession();render()}
function openCommunity(id){resetCommunityState(id);tab="pendientes";saveSession();render()}
function backToAll(){adminInside=false;pendingFilter="all";adminCalendarOpen=false;tab="pendientes";render()}
function openAdminInternal(t){if(role!=="admin"||!adminInside)return;tab="ajustes";settingsTab="gestion";adminInternalView=t;saveSession();render()}
function viewAdminInternal(){const back='<section class="card"><button class="soft" onclick="adminInternalView=null;render()">← Gestión interna</button> <span class="muted">Módulo de vecinos: aquí solo gestión y moderación.</span></section>';if(adminInternalView==="servicios")viewServices();else if(adminInternalView==="tablon")viewBoard();const v=$("view");if(v)v.insertAdjacentHTML("afterbegin",back)}
function setTab(t){adminCalendarOpen=false;if(t==="servicios"&&typeof svcCat!=="undefined")svcCat="Todas";window.scrollTo(0,0);if(role==="admin"&&(t==="servicios"||t==="tablon"))return openAdminInternal(t);if(t!=="ajustes")adminInternalView=null;if(role==="admin"&&!adminInside&&t!=="pendientes"){toast("Entra primero en una urbanización desde Gestionar");tab="pendientes";render();return}tab=(role==="admin"&&t==="calendario")?"pendientes":t;render()}
function communityView(){const c=comm();if(!c){role=null;return render()}const z=zone();selZone=z?.id;
 const tomorrow=S.reservations.filter(r=>!r._occ&&r.communityId===c.id&&r.date===addD(c.reminderDays??1)&&r.status==="confirmed");
  $("app").innerHTML=`
 ${role==="neighbor"?`<section class="card"><h2>Normas de la comunidad</h2>
 <button class="green" onclick="openRulesModal()">Ver normas de la comunidad</button>
</section>`:""}
 ${role==="neighbor"&&tomorrow.length?`<section class="card notice"><b>Recordatorio:</b> ${esc(renderTpl(c,"reminder",{nombre:"vecino/a",zona:tomorrow[0].zoneName,fecha:tomorrow[0].date,turno:tomorrow[0].turnLabel,cuota:tomorrow[0].fee,fianza:tomorrow[0].deposit}))}</section>`:""}
 <div id="view"></div>${legalLinksHtml()}`;
 if(role==="admin"&&adminCalendarOpen)viewCalendar();
 else if(tab==="pendientes")viewPending();
 else if(tab==="vecinos"&&adminInside)viewNeighbors();
 else if(tab==="dinero"&&adminInside)viewMoney();
 else if(tab==="ajustes"&&adminInside&&adminInternalView)viewAdminInternal();
 else if(tab==="ajustes"&&adminInside)viewSettings();
 else if(tab==="servicios"&&role==="neighbor")viewServices();
 else if(tab==="tablon"&&role==="neighbor")viewBoard();
 else if(tab==="mis")viewMine();
 else if(tab==="avisos")viewNotices();
 else viewCalendar()}
function dayHalfStates(c,z,date){const turns=zoneTurns(z);
 const am=turns[0]?turnState(c.id,z.id,date,turns[0].id):"blocked";const pm=turns[1]?turnState(c.id,z.id,date,turns[1].id):am;return[am,pm]}
function dayHourlyState(c,z,date){const ss=hourSlots(z).map(t=>rangeState(c,z,date,t.start,t.end));
 return ss.length&&ss.every(x=>x==="blocked")?"blocked":ss.some(x=>x==="free")?"free":ss.some(x=>x==="pending")?"pending":"reserved"}

function adminCalTurnOptions(c,z){
 return zoneTurns(z).map(t=>{
  const st=turnState(c.id,z.id,selDate,t.id);
  const r=S.reservations.find(r=>r.communityId===c.id&&r.zoneId===z.id&&r.date===selDate&&r.turnId===t.id&&ACTIVE.includes(r.status));
  const pb=priceBreakdown(c,z,selDate,t);
  return `<div class="adminCalOption"><b>${esc(t.label)}</b> <span class="pill ${st}">${stateLabel[st]}</span><p class="muted">${t.start}–${t.end}</p>
  ${r?`<p class="muted">${esc(r.name)} · ${esc(r.home)}</p>`:""}<p class="muted">${money(pb.fee)} · Fianza ${money(pb.deposit)}</p>
  ${r&&(["waiting_margin","pending","standby","awaiting_payment"].includes(r.status)||(r.status==="confirmed"&&r.date>=dk(new Date())))?`<button class="soft" onclick="openManage('${r.id}','${c.id}')">Gestionar</button>`:""}
  ${st!=="reserved"?`<button class="green" onclick="communityAct('${z.id}','${t.id}')">Acto común</button>`:""}
  ${st==="blocked"?`<button class="soft" onclick="unblock('${z.id}','${t.id}')">Quitar bloqueo</button>`:`<button class="soft" onclick="blockTurn('${z.id}','${t.id}')">Bloquear</button>`}
  </div>`}).join("")}
function adminCalHourBtn(c,z,t){
 const st=rangeState(c,z,selDate,t.start,t.end);
 const ex=extrasAt(z,selDate,t.start,t.end);
 const inSel=selStart&&toMin(t.start)>=toMin(selStart)&&toMin(t.start)<toMin(selStart)+selDuration;
 const end=toTime(toMin(t.start)+selDuration);
 const rangeFree=toMin(end)<=toMin(z.closeTime)&&rangeState(c,z,selDate,t.start,end)==="free";
 const pb=rangeFree?priceBreakdown(c,z,selDate,{start:t.start,end}):null;
 const dis=!rangeFree&&st!=="blocked";
 return `<button class="hourbtn ${st} ${isPastSlot(selDate,t.start)?"past":""} ${inSel?"sel":""}" ${dis?"disabled":""} title="${t.start}–${t.end}: ${isPastSlot(selDate,t.start)?"Pasado":stateLabel[st]}${ex.length?" · "+ex.map(extraLabel).join(", "):""}" onclick="clickHour('${t.start}')"><b>${t.start}</b><small>${stateLabel[st]}${st==="free"?(pb?" · "+(pb.fee===0?"Pista gratis":money(pb.fee)):" · No cabe"):""}${ex.length?" · "+ex.map(x=>esc(x.label)).join(", "):""}</small></button>`}
function adminCalHourlyOptions(c,z){
 const dayRes=S.reservations.filter(r=>r.communityId===c.id&&r.zoneId===z.id&&r.date===selDate&&ACTIVE.includes(r.status)).sort((a,b)=>String(a.start).localeCompare(String(b.start)));
 let selHtml="";
 if(selStart){const end=toTime(toMin(selStart)+selDuration);const pb=priceBreakdown(c,z,selDate,{start:selStart,end});
  selHtml=`<div class="adminCalOption"><b>Tramo ${selStart}–${end}</b><p class="muted">${durationLabel(selDuration)} · ${esc(priceText(pb,z.billingMode))}</p>
  <button class="green" onclick="communityActRange()">Acto común</button>
  <button class="amber" onclick="blockRange('${selStart}','${end}')">Bloquear tramo</button>
  <button class="soft" onclick="selStart=null;render()">Quitar selección</button></div>`}
 return `<p class="muted">Duración</p><div class="adminDurGrid">${z.durations.map(d=>`<button class="durbtn ${selDuration===d?"on":"soft"}" onclick="selDuration=${d};selStart=null;render()">${durationLabel(d)}</button>`).join("")}</div>
 <div class="adminHourGrid">${hourSlots(z).map(t=>adminCalHourBtn(c,z,t)).join("")}</div>
 ${selHtml}
 ${dayRes.length?`<h3>Reservas del día</h3>${dayRes.map(r=>`<div class="adminDayRes"><b>${esc(r.start||"")}–${esc(r.end||"")}</b> <span class="pill ${r.status==="confirmed"?"confirmed":"pending"}">${r.status==="confirmed"?"Confirmada":r.status==="awaiting_payment"?"Pendiente de pago":"Pendiente"}</span><br><span class="muted">${esc(r.name)} · ${esc(r.home)}</span>${r.date>=dk(new Date())?`<button class="soft" onclick="openManage('${r.id}','${c.id}')">Gestionar</button>`:""}</div>`).join("")}`:""}`}
function viewCalendar(){const c=comm(),z=zone();if(isPastDate(selDate)){selDate=dk(new Date());selStart=null}const base=new Date();base.setDate(1);base.setMonth(base.getMonth()+monthOff);
 const y=base.getFullYear(),m=base.getMonth(),first=(new Date(y,m,1).getDay()+6)%7,days=new Date(y,m+1,0).getDate();
 if(z.type==="hourly"&&!z.durations.includes(selDuration))selDuration=z.durations[0];
 let cells=["L","M","X","J","V","S","D"].map(d=>`<div class="dow">${d}</div>`).join("")+"<div></div>".repeat(first);
 for(let d=1;d<=days;d++){const date=dk(new Date(y,m,d));
  const past=isPastDate(date);
  if(z.type==="hourly"){const st=past?"blocked":dayHourlyState(c,z,date);
   const label=past?"Pasado":st==="free"?"Huecos":st==="pending"?"Pendiente":st==="reserved"?"Completo":"Bloqueado";
   cells+=`<button class="day ${st} ${past?"past":""} ${date===selDate&&!past?"sel":""} ${date===dk(new Date())?"today":""}" ${past?"disabled aria-disabled=\"true\"":""} title="${esc(zoneNameText(z.name))}: ${label}" ${past?"":`onclick="selDate='${date}';selStart=null;render()"`}><span class="dnum">${d}</span></button>`}
  else{const[am0,pm0]=dayHalfStates(c,z,date);const am=past?"blocked":am0,pm=past?"blocked":pm0;
   const label=past?"Pasado":am==="free"&&pm==="free"?"Libre":(am==="free"||pm==="free")?"Huecos":(am==="pending"||pm==="pending")?"Pendiente":"Completo";
   cells+=`<button class="day ${past?"past":""} ${date===selDate&&!past?"sel":""} ${date===dk(new Date())?"today":""}" ${past?"disabled aria-disabled=\"true\"":""} title="${past?"Día pasado":`Mañana: ${stateLabel[am]} · Tarde: ${stateLabel[pm]}`}" ${past?"":`onclick="selDate='${date}';render()"`}><span class="half am ${am}"></span><span class="half pm ${pm}"></span><span class="dnum">${d}</span></button>`}}
 const modeTxt=z.type==="hourly"?`hasta ${z.advanceDays??14} días antes${z.billingMode==="monthly"?" · cuota a cuenta mensual":" · pago por reserva"}`:`máx. ${c.advanceDays??30} días · margen ${c.priorityDays??14} días · pago ${c.paymentHours??48} h`;
 const extrasTxt=z.type==="hourly"&&(z.hourExtras||[]).length?` · Extras: ${z.hourExtras.map(x=>esc(x.label)+" "+x.start+"–"+x.end+" "+(x.type==="percent"?"+"+x.value+"%":"+"+money(x.value)+"/hora")).join(", ")}`:"";
 const priceInfo=`${z.type==="hourly"?`${effFee(c,z)===0?"Pista gratis"+((z.hourExtras||[]).length?" · solo se pagan los extras indicados":""):"Precio de pista "+money(effFee(c,z))+" por reserva"}${effDeposit(c,z)?" · Fianza "+money(effDeposit(c,z)):" · Sin fianza"}${extrasTxt}`:`Cuota ${money(effFee(c,z))} · Fianza ${money(effDeposit(c,z))}`} · ${modeTxt}`;
 const monthLabel=monthYearLabel(base);const monthBar=`<div class="monthbar"><button class="soft monthbtn" aria-label="Mes anterior" onclick="monthOff--;render()">‹</button><h2>${monthLabel}</h2><button class="soft monthbtn" aria-label="Mes siguiente" onclick="monthOff++;render()">›</button></div>`;
 const legend=`<span><i style="background:#bdf0cd"></i>Libre</span><span><i style="background:#ffe58a"></i>Pendiente</span><span><i style="background:#ffc4bb"></i>Reservado</span><span><i style="background:#d7dee5"></i>Bloqueado</span>${z.type==="hourly"?"":"<span class=\"hideMobile\">Diagonal: arriba mañana · abajo tarde</span>"}`;
 if(role==="admin"){
  const weeks=Math.ceil((first+days)/7);
  $("view").innerHTML=`<section class="card adminCalCard"><div class="adminCalLayout">
   <div class="adminCalMain">${monthBar}
    <div class="cal adminCal" style="--calRows:${weeks}">${cells}</div>
    <div class="adminCalLegend">${legend}</div>
   </div>
   <aside class="adminCalSide" aria-label="Opciones del día">
    <button class="soft bigCalClose" onclick="closeBigCalendar()">← Volver a Gestionar</button>
    <label>Zona</label><select onchange="selZone=this.value;selStart=null;render()">${c.zones.map(x=>`<option value="${x.id}" ${x.id===z.id?"selected":""}>${esc(zoneNameText(x.name))}${x.type==="hourly"?" · por horas":""}</option>`).join("")}</select>
    <h3>${new Date(selDate+"T12:00").toLocaleDateString("es-ES",{weekday:"short",day:"numeric",month:"short"})}</h3>
    ${z.type==="hourly"?`<p class="muted">${priceInfo}</p>`:""}
    ${z.type==="hourly"?adminCalHourlyOptions(c,z):adminCalTurnOptions(c,z)}
   </aside>
  </div></section>`;
  syncAdminCalendarLayout();return}
 $("view").innerHTML=`${debtBannerHtml(c)}<section class="card"><label>Zona</label><select onchange="selZone=this.value;selStart=null;render()">${c.zones.map(x=>`<option value="${x.id}" ${x.id===z.id?"selected":""}>${esc(zoneNameText(x.name))}${x.type==="hourly"?" · por horas":""}</option>`).join("")}</select>
 ${monthBar}
 <div class="cal">${cells}</div>
 <div class="legend">${legend}</div>
 <p class="calinfo">${priceInfo}</p></section>
 ${z.type==="hourly"?hourlySection(c,z):`<section class="card"><h2>${esc(zoneNameText(z.name))} · ${fmt(selDate)}</h2>${zoneTurns(z).map(t=>turnRow(c,z,t)).join("")}</section>`}`}
function hourlySection(c,z){const dayRes=S.reservations.filter(r=>r.communityId===c.id&&r.zoneId===z.id&&r.date===selDate&&ACTIVE.includes(r.status)).sort((a,b)=>String(a.start).localeCompare(String(b.start)));
 let selHtml="";
 if(selStart){const end=toTime(toMin(selStart)+selDuration);const pb=priceBreakdown(c,z,selDate,{start:selStart,end});
  const blockedNow=role==="neighbor"&&currentDebtStatus(c).blocked;
  selHtml=`<div class="breakdown" style="margin-top:14px"><h3>Tramo elegido: ${selStart}–${end} (${durationLabel(selDuration)})</h3>${priceBreakdownHtml(pb,z.billingMode,c.paymentHours??48)}
  ${z.billingMode==="monthly"&&pb.fee>0?`<p class="muted">Cuota a cuenta mensual.</p>`:""}
  <div class="row" style="margin-top:12px">${role==="neighbor"?(blockedNow?`<button class="green grow" disabled>Reservas bloqueadas por impago</button>`:`<button class="green grow" onclick="openReserveHourly()">Reservar ${selStart}–${end}</button>`):`<button class="green grow" onclick="communityActRange()">Acto común</button><button class="amber" onclick="blockRange('${selStart}','${end}')">Bloquear tramo</button>`}
  <button class="soft" onclick="selStart=null;render()">Quitar selección</button></div></div>`}
 return `<section class="card"><h2>${esc(zoneNameText(z.name))} · ${fmt(selDate)}</h2>
 <div class="row">${z.durations.map(d=>`<button class="durbtn ${selDuration===d?"on":"soft"}" onclick="selDuration=${d};selStart=null;render()">${durationLabel(d)}</button>`).join("")}</div>
 <div class="hourgrid" style="margin-top:12px">${hourSlots(z).map(t=>hourBtn(c,z,t)).join("")}</div>
 ${selHtml}
 ${dayRes.length?`<h3>Reservas de este día</h3>${dayRes.map(r=>role==="admin"?`<div class="card turn"><div><b>${esc(r.start||"")}–${esc(r.end||"")}</b> <span class="pill ${r.status==="confirmed"?"confirmed":"pending"}">${r.status==="confirmed"?"Confirmada":r.status==="awaiting_payment"?"Visto bueno · pendiente de pago":"Pendiente"}</span><br><span class="muted">${esc(r.name)} · ${esc(r.home)}</span></div>${r.date>=dk(new Date())?`<button class="soft" onclick="openManage('${r.id}','${c.id}')">Gestionar</button>`:""}</div>`:`<div class="card turn"><div><b>${esc(r.start||"")}–${esc(r.end||"")}</b> <span class="pill ${r.status==="confirmed"?"confirmed":"pending"}">${r.status==="confirmed"?"Confirmado":r.status==="awaiting_payment"?"Visto bueno · pendiente de pago":"Pendiente"}</span></div>${currentDebtStatus(c).blocked?`<span class="pill reserved">Bloqueado por impago</span>`:`<button class="amber" onclick="joinWaitRange('${r.start}','${r.end}')">Lista de espera</button>`}</div>`).join("")}`:""}
 </section>`}
function hourBtn(c,z,t){const st=rangeState(c,z,selDate,t.start,t.end);
 const ex=extrasAt(z,selDate,t.start,t.end);
 const inSel=selStart&&toMin(t.start)>=toMin(selStart)&&toMin(t.start)<toMin(selStart)+selDuration;
 const end=toTime(toMin(t.start)+selDuration);
 const rangeFree=toMin(end)<=toMin(z.closeTime)&&rangeState(c,z,selDate,t.start,end)==="free";
 const pb=rangeFree?priceBreakdown(c,z,selDate,{start:t.start,end}):null;
 const inner=`<b>${t.start}</b>${ex.map(x=>`<span class="extraTag">${esc(x.label)} ${x.type==="percent"?"+"+x.value+"%":"+"+money(x.value)+"/hora"}</span>`).join("")}<small>${stateLabel[st]}${st==="free"?(pb?" · "+durationLabel(selDuration)+": "+(pb.fee===0?"Pista gratis":money(pb.fee)):" · No cabe "+durationLabel(selDuration)):""}</small>`;
 const dis=!rangeFree&&!(role==="admin"&&st==="blocked");
 return `<button class="hourbtn ${st} ${isPastSlot(selDate,t.start)?"past":""} ${inSel?"sel":""}" ${dis?"disabled":""} title="${t.start}–${t.end}: ${isPastSlot(selDate,t.start)?"Pasado":stateLabel[st]}${ex.length?" · "+ex.map(extraLabel).join(", "):""}" onclick="clickHour('${t.start}')">${inner}</button>`}
function clickHour(start){const c=comm(),z=zone();if(isPastSlot(selDate,start))return toast("Esa hora ya ha pasado");const end=toTime(toMin(start)+selDuration);
 const slotSt=rangeState(c,z,selDate,start,toTime(toMin(start)+15));
 if(role==="admin"&&slotSt==="blocked")return unblockRange(start,toTime(toMin(start)+15));
 if(slotSt!=="free")return toast("Esa hora está "+stateLabel[slotSt].toLowerCase()+", no se puede pulsar");
 if(toMin(end)>toMin(z.closeTime))return toast("Ese tramo se sale del horario de la pista (cierra a las "+z.closeTime+")");
 if(rangeState(c,z,selDate,start,end)!=="free")return toast("Ese tramo de "+durationLabel(selDuration)+" pisa una reserva o un bloqueo. Elige otra hora o una duración menor.");
 selStart=start;render();return true}
function openReserveHourly(){const c=comm(),z=zone();const d=currentDebtStatus(c);
 if(d.blocked)return toast("No puedes reservar hasta ponerte al día: debes "+money(d.totalDue)+" de meses anteriores. "+d.reason);if(!z.durations.includes(selDuration))return toast("Esa duración no está permitida en esta pista");if(!selStart)return toast("Pulsa primero la hora de inicio");
 const end=toTime(toMin(selStart)+selDuration);
 if(rangeState(comm(),z,selDate,selStart,end)!=="free")return toast("Ese tramo ya no está libre");
 openReserveModal({id:"h-"+selStart+"-"+selDuration,label:selStart+"–"+end,start:selStart,end})}
function blockRange(start,end){const z=zone();const reason=prompt("Bloquear este turno/horario para que no se pueda reservar. Motivo del bloqueo:","Mantenimiento");if(reason===null)return;
 S.blocks.push({id:uid(),communityId:currentId,zoneId:z.id,date:selDate,turnId:null,start,end,reason});selStart=null;render();toast("Tramo bloqueado "+start+"–"+end)}
function unblockRange(start,end){const z=zone();
 S.blocks=S.blocks.filter(b=>{if(!(b.communityId===currentId&&b.zoneId===z.id&&b.date===selDate))return true;
  const[bs,be]=blockTimes(b,z);return !overlaps(toMin(start),toMin(end),bs,be)});
 render();toast("Bloqueo quitado")}
function communityActRange(){const c=comm(),z=zone();if(!selStart)return;const end=toTime(toMin(selStart)+selDuration);
 const title=prompt("Nombre del acto comunitario:","Acto comunitario");if(!title)return;
 S.reservations.filter(r=>r.communityId===c.id&&r.zoneId===z.id&&r.date===selDate&&["waiting_margin","pending","standby"].includes(r.status)&&overlaps(toMin(selStart),toMin(end),...resTimes(r,z))).forEach(r=>{r.status="rejected";notice(c.id,r.home,"Tu solicitud del "+fmt(selDate)+" no se confirma: ese horario queda para un acto comunitario, que tiene preferencia.")});
 S.reservations.push({id:uid(),communityId:c.id,zoneId:z.id,zoneName:z.name,date:selDate,turnId:"h-"+selStart+"-"+selDuration,turnLabel:selStart+"–"+end,start:selStart,end,name:title,home:"Comunidad",email:"",reason:title,eventType:"community",activityScope:"open",status:"confirmed",fee:0,deposit:0,paid:true,depositReturned:false,createdAt:Date.now()});
 selStart=null;render();toast("Acto comunitario registrado con preferencia")}
function joinWaitRange(start,end){const c=comm(),z=zone();const d=currentDebtStatus(c);
 if(d.blocked)return toast("No puedes reservar ni apuntarte a la lista de espera hasta ponerte al día: debes "+money(d.totalDue)+" de meses anteriores. "+d.reason);
 const home=currentNeighbor()?.home||prompt("Tu vivienda para la lista de espera:","");if(!home)return;
 const tid="h-"+start+"-"+(toMin(end)-toMin(start));
 if(S.waitlist.some(w=>w.communityId===c.id&&w.zoneId===z.id&&w.date===selDate&&w.turnId===tid&&w.home===home))return toast("Ya estás en la lista de espera");
 S.waitlist.push({id:uid(),communityId:c.id,zoneId:z.id,date:selDate,turnId:tid,start,end,home,createdAt:Date.now()});
 notice(c.id,home,"Estás en lista de espera para "+z.name+" el "+fmt(selDate)+" de "+start+" a "+end+".");render();toast("Apuntado a la lista de espera")}
function turnRow(c,z,t){const st=turnState(c.id,z.id,selDate,t.id);
 const r=S.reservations.find(r=>r.communityId===c.id&&r.zoneId===z.id&&r.date===selDate&&r.turnId===t.id&&ACTIVE.includes(r.status));
 const wait=S.waitlist.filter(w=>w.communityId===c.id&&w.zoneId===z.id&&w.date===selDate&&w.turnId===t.id).length;
 let action="";
 const pb=priceBreakdown(c,z,selDate,t);
 const canCompete=st==="pending"&&c.allocationMode==="priority";
 if(role==="neighbor")action=currentDebtStatus(c).blocked?`<span class="pill reserved">Bloqueado por impago</span>`:st==="free"?`<button class="green" onclick="openReserve('${t.id}')">Reservar</button>`:
   canCompete?`<div class="row"><button class="amber" onclick="openReserve('${t.id}')">Solicitar también</button><button class="soft" onclick="joinWait('${t.id}')">Lista de espera</button></div>`:
   st==="blocked"?`<span class="muted">No disponible</span>`:`<button class="amber" onclick="joinWait('${t.id}')">Lista de espera${wait?" ("+wait+")":""}</button>`;
 else action=`<div class="row">${r&&(["waiting_margin","pending","standby","awaiting_payment"].includes(r.status)||(r.status==="confirmed"&&r.date>=dk(new Date())))?`<button class="soft" onclick="openManage('${r.id}','${c.id}')">Gestionar</button>`:""}
   ${st!=="reserved"?`<button class="green" onclick="communityAct('${z.id}','${t.id}')">Acto común</button>`:""}
   ${st==="blocked"?`<button class="soft" onclick="unblock('${z.id}','${t.id}')">Quitar bloqueo</button>`:`<button class="soft" onclick="blockTurn('${z.id}','${t.id}')">Bloquear</button>`}</div>`;
 return `<div class="card turn"><div><b style="font-size:20px">${esc(t.label)}</b><br>${t.start}–${t.end} <span class="pill ${st}">${stateLabel[st]}</span>
 ${role==="admin"&&r?`<br><span class="muted">${esc(r.name)} · ${esc(r.home)}</span>`:""}<br><span class="muted">${esc(priceText(pb,z.billingMode))}</span></div>${action}</div>`}
function openReserve(tid){const t=zoneTurns(zone()).find(x=>x.id===tid);if(t)openReserveModal(t)}
function openReserveModal(t){const c=comm(),z=zone();const d=currentDebtStatus(c);
 if(d.blocked)return toast("No puedes reservar hasta ponerte al día: debes "+money(d.totalDue)+" de meses anteriores. "+d.reason);
 pendingTurn=t.id;pendingRange=t;accepted=false;const pb=priceBreakdown(c,z,selDate,t);
 $("modal").innerHTML=`<div class="modal"><div class="sheet"><h2>Reservar ${esc(zoneNameText(z.name))}</h2><p>${fmt(selDate)} · ${esc(t.label)} ${t.start}–${t.end}</p>
 <label>Tu nombre</label><input id="rName" value="${esc(currentNeighbor()?.name||"")}" placeholder="Nombre y apellidos"><label>Vivienda</label><input id="rHome" value="${esc(currentNeighbor()?.home||"")}" placeholder="Portal, planta y puerta">
 <label>Correo</label><input id="rEmail" type="email" value="${esc(currentNeighbor()?.email||"")}" placeholder="tu@correo.es"><label>Motivo</label><input id="rReason" placeholder="Cumpleaños, reunión…">
 ${z.type==="hourly"?"": `<label>Tipo de acto</label><select id="rEventType"><option value="particular">Acto particular</option>
 <option value="fixed">Acto con fecha fija (bautizo / comunión / evento señalado)</option>
 </select>
`}
 ${z.allowGuests?`<label>Invitados de fuera</label><input id="rGuests" type="number" min="0" value="0" oninput="updatePriceBox()">`:""}
 <div class="breakdown" id="priceBox">${priceBreakdownHtml(pb,z.billingMode,c.paymentHours??48)}</div>
 <p class="muted">El acceso a la app es solo para reservar: no abre cerraduras. ${z.type==="hourly"?`Primero que solicita · Máx. ${z.advanceDays??14} días`:`Máx. ${c.advanceDays??30} días · Margen ${c.priorityDays??14} días · Pago ${(c.paymentHours??48)} h`}${z.billingMode==="monthly"?` · Cuota a cuenta mensual${pb.deposit?" · Fianza en "+(c.paymentHours??48)+" h":""}`:""}${c.iban&&(z.billingMode!=="monthly"||pb.deposit)?`<br>IBAN <b>${esc(c.iban)}</b> · ${esc(c.paymentConcept||"Reserva zona común")}`:""}</p>
 <div class="accept" id="acceptRow"><input type="checkbox" id="acceptCheck" onchange="toggleAccept(event)"><label for="acceptCheck">Acepto las</label><button type="button" class="linkBtn" onclick="showRules(event)">normas de la comunidad</button><span aria-hidden="true">.</span></div>
 <div id="rulesBox"></div><p class="muted">${esc(c.privacy)}</p>
 <div class="row" style="margin-top:14px"><button class="green grow" id="reserveBtn" disabled onclick="confirmReserve()">Solicitar reserva</button><button class="soft" onclick="closeModal()">Cancelar</button></div>
 </div></div>`}
function updatePriceBox(){const c=comm(),z=zone();const g=$("rGuests")?+$("rGuests").value||0:0;$("priceBox").innerHTML=priceBreakdownHtml(priceBreakdown(c,z,selDate,pendingRange,g),z.billingMode,c.paymentHours??48)}
function toggleAccept(e){accepted=!!(e&&e.target&&e.target.checked);$("acceptRow").classList.toggle("on",accepted);$("reserveBtn").disabled=!accepted}
function showRules(e){e.stopPropagation();openRulesModal()}
function closeModal(){$("modal").innerHTML=""}
function confirmReserve(){const c=comm(),z=zone(),name=$("rName").value.trim();
 const home=role==="neighbor"&&currentNeighbor()?.home?currentNeighbor().home:$("rHome").value.trim();
 if(!name||!home)return toast("Pon tu nombre y vivienda");
 const debt=debtStatus(c,home);
 if(debt.blocked)return toast("No puedes reservar hasta ponerte al día: debes "+money(debt.totalDue)+" de meses anteriores. "+debt.reason);
 if(selDate<dk(new Date()))return toast("Esa fecha ya ha pasado");
 if(!dayAllowed(c,z,selDate))return toast("Ese día no es reservable en esta zona");
 if(selDate<addD(c.minAdvanceDays||0))return toast("Hay que reservar con al menos "+c.minAdvanceDays+((+c.minAdvanceDays)===1?" día":" días")+" de antelación");
 const eventType=$("rEventType")?$("rEventType").value:"particular";
  if(eventType==="community")return toast("Un vecino no puede solicitar un acto comunitario: solo lo programa el administrador.");
 const diffDays=daysUntil(selDate);
 const maxAdvance=z.type==="hourly"?(z.advanceDays??14):(c.advanceDays??30);
 if((z.type==="hourly"||eventType!=="fixed")&&diffDays>maxAdvance)return toast("Este tipo de acto no se puede reservar con más de "+maxAdvance+" días de antelación ("+diffDays+" días). Solo está permitido si eliges \"Acto con fecha fija (Bautizo / Comunión / Evento señalado)\".");
 if(c.allocationMode==="limit"&&z.type!=="hourly"&&annualCount(c.id,home,selDate.slice(0,4))>=c.annualLimit)return toast("Has llegado al límite de "+c.annualLimit+" reservas de sala este año");
  const turnObj=pendingRange;
  if(z.type==="hourly"&&!z.durations.includes(toMin(turnObj.end)-toMin(turnObj.start)))return toast("Esa duración no está permitida en esta pista según las normas de la comunidad");
  const stNow=rangeState(c,z,selDate,turnObj.start,turnObj.end);
 const competing=z.type==="turns"&&stNow==="pending"&&c.allocationMode==="priority";
 if(stNow!=="free"&&!competing)return toast(z.type==="hourly"?"Ese tramo ya no está libre: pisa una reserva o un bloqueo":"Ese turno ya no está libre");
 if(z.type==="hourly"&&z.maxWeekly>0){const wk=S.reservations.filter(r=>r.communityId===c.id&&r.zoneId===z.id&&r.home===home&&ACTIVE.includes(r.status)&&Math.abs(new Date(r.date)-new Date(selDate))<7*86400000).length;
  if(wk>=z.maxWeekly)return toast("Máximo "+z.maxWeekly+" reservas por semana en esta pista")}
 if(c.oneTurnPerDay&&z.type==="turns"&&S.reservations.some(r=>r.communityId===c.id&&r.zoneId===z.id&&r.date===selDate&&r.home===home&&r.turnId!==pendingTurn&&ACTIVE.includes(r.status)))
  return toast("Solo se puede reservar un turno al día en esta zona (ya tienes el otro turno de esta fecha).");
 const guests=$("rGuests")?+$("rGuests").value||0:0;const pb=priceBreakdown(c,z,selDate,turnObj,guests);
 const useMargin=z.type!=="hourly";
 const inMargin=diffDays<=(c.priorityDays??14);
 let status;
 if(useMargin&&!inMargin)status="waiting_margin";
 else if(c.managementMode==="manual")status="pending";
 else if(competing)status="pending";
 else status="pending"; // se adjudica justo debajo según sala/pista
 const r={id:uid(),neighborId:role==="neighbor"?currentNeighborId:null,communityId:c.id,zoneId:z.id,zoneName:z.name,date:selDate,turnId:pendingTurn,turnLabel:turnObj?.label||"",start:turnObj?.start||"",end:turnObj?.end||"",name,home,email:$("rEmail").value.trim(),reason:$("rReason").value.trim(),guests,eventType,activityScope:"private",status,fee:pb.fee,deposit:pb.deposit,billingMode:z.type==="hourly"?(z.billingMode||"monthly"):"upfront",monthlyAccountId:null,monthlyAmount:z.type==="hourly"&&z.billingMode==="monthly"?pb.fee:0,monthlyRetained:false,monthlyPaidAt:null,priceDetail:pb,paid:(pb.fee+pb.deposit)===0,paymentDeadline:null,depositReturned:false,createdAt:Date.now()};
 S.reservations.push(r);
 let msg;
 if(status==="waiting_margin"){msg="Solicitud registrada en espera de margen. Se confirmará al entrar en los "+(c.priorityDays??14)+" días antes de la fecha"+(r.billingMode==="monthly"?"; entonces la cuota se sumará a tu cuenta mensual.":"; entonces tendrás "+(c.paymentHours??48)+" horas para pagar.");
  notice(c.id,"admin","Nueva solicitud en espera de margen: "+z.name+" el "+fmt(selDate)+" ("+home+"). Fuera del margen de "+(c.priorityDays??14)+" días: se esperará a entrar en ese margen para "+(r.billingMode==="monthly"?"sumarla a la cuenta mensual.":"abrir el plazo de "+(c.paymentHours??48)+" horas de pago."));
  notice(c.id,home,"Tu solicitud de "+z.name+" el "+fmt(selDate)+" está en espera de margen. Se confirmará al entrar en los "+(c.priorityDays??14)+" días antes de la fecha. Todavía no tienes que pagar nada.")}
 else if(c.managementMode==="manual"){msg="Solicitud enviada. Queda pendiente de confirmación manual del administrador.";
  notice(c.id,"admin","Nueva solicitud pendiente: "+z.name+" el "+fmt(selDate)+" ("+home+").")}
 else{const group=S.reservations.filter(x=>sameSlot(x,r)&&["waiting_margin","pending","standby"].includes(x.status));
  const winner=adjudicateGroup(c,group);
  msg=winner&&winner.id===r.id?(r.status==="confirmed"?(r.billingMode==="monthly"&&r.fee>0?"Reserva confirmada. "+money(r.fee)+" se suman a tu cuenta mensual; no pagues esta reserva suelta.":"Reserva confirmada"):"Visto bueno: tienes "+(c.paymentHours??48)+" horas para pagar "+(r.billingMode==="monthly"?"la fianza; la cuota va a tu cuenta mensual.":"")+" Revisa tus avisos."):z.type==="hourly"?"Solicitud registrada en espera: el tramo se adjudicó a quien lo solicitó primero.":"Solicitud registrada en espera: el turno se adjudicó según la norma de sala. Si no paga en plazo, pasará al siguiente."}
 closeModal();selStart=null;tab="mis";render();toast(msg)}
function communityAct(zid,tid){const c=comm(),z=c.zones.find(x=>x.id===zid),t=zoneTurns(z).find(x=>x.id===tid);
 const title=prompt("Nombre del acto comunitario:","Acto comunitario");if(!title)return;
 S.reservations.filter(r=>r.communityId===c.id&&r.zoneId===zid&&r.date===selDate&&r.turnId===tid&&["waiting_margin","pending","standby"].includes(r.status)).forEach(r=>{r.status="rejected";notice(c.id,r.home,"Tu solicitud del "+fmt(selDate)+" no se confirma: ese turno queda para un acto comunitario, que tiene preferencia.")});
 S.reservations.push({id:uid(),communityId:c.id,zoneId:zid,zoneName:z.name,date:selDate,turnId:tid,turnLabel:t.label,start:t.start,end:t.end,name:title,home:"Comunidad",email:"",reason:title,eventType:"community",activityScope:"open",status:"confirmed",fee:0,deposit:0,paid:true,depositReturned:false,createdAt:Date.now()});
 render();toast("Acto comunitario registrado con preferencia")}
function joinWait(tid){const c=comm(),z=zone();const d=currentDebtStatus(c);
 if(d.blocked)return toast("No puedes reservar ni apuntarte a la lista de espera hasta ponerte al día: debes "+money(d.totalDue)+" de meses anteriores. "+d.reason);
 const home=currentNeighbor()?.home||prompt("Tu vivienda para la lista de espera:","");if(!home)return;
 if(S.waitlist.some(w=>w.communityId===c.id&&w.zoneId===z.id&&w.date===selDate&&w.turnId===tid&&w.home===home))return toast("Ya estás en la lista de espera");
 S.waitlist.push({id:uid(),communityId:c.id,zoneId:z.id,date:selDate,turnId:tid,home,createdAt:Date.now()});
 notice(c.id,home,"Estás en lista de espera para "+z.name+" el "+fmt(selDate)+".");render();toast("Apuntado a la lista de espera")}
function freeWaitlist(r){const w=S.waitlist.filter(x=>x.communityId===r.communityId&&x.zoneId===r.zoneId&&x.date===r.date&&(x.turnId===r.turnId||(x.start&&r.start&&overlaps(toMin(x.start),toMin(x.end),toMin(r.start),toMin(r.end))))).sort((a,b)=>a.createdAt-b.createdAt)[0];
 if(w){const c=S.communities.find(x=>x.id===r.communityId);notice(r.communityId,w.home,renderTpl(c,"waitlist",{nombre:w.home,zona:r.zoneName,fecha:r.date,turno:r.turnLabel,cuota:r.fee,fianza:r.deposit}))}}
function revokeReservation(id){const r=S.reservations.find(x=>x.id===id);if(!r||!["pending","waiting_margin","standby"].includes(r.status))return;
 if(!confirm("¿Revocar tu solicitud de "+zoneNameText(r.zoneName)+" el "+fmt(r.date)+" ("+r.turnLabel+")? Todavía no está confirmada, no se te cobra nada."))return;
 r.status="cancelled";r.revoked=true;r.refundFee=0;r.refundDeposit=0;r.refundTransferredAt=null;notice(r.communityId,"admin","Solicitud revocada: "+fmt(r.date)+" ("+r.home+").");promoteNext(r);render();toast("Solicitud revocada")}
function openAdminCancel(id){const r=S.reservations.find(x=>x.id===id);if(!r)return;const c=S.communities.find(x=>x.id===r.communityId);
  const all=adminRefundAmounts(r,"all"),dep=adminRefundAmounts(r,"deposit");
  const refundHtml=r.billingMode==="monthly"&&(+r.monthlyAmount||0)>0?`<p class="muted"><b>Cuenta mensual:</b> ${money(r.monthlyAmount)}</p>
  <label><input type="radio" name="admRefund" value="all" checked style="width:auto"> Devolver todo: quitar la cuota de la cuenta mensual${(+r.deposit||0)>0?" y devolver la fianza "+money(dep.deposit):""}</label><br>
  <label><input type="radio" name="admRefund" value="deposit" style="width:auto"> Mantener la cuota en la cuenta mensual${(+r.deposit||0)>0?" y devolver solo la fianza: "+money(dep.deposit):""}</label><br>
  <label><input type="radio" name="admRefund" value="none" style="width:auto"> No devolver nada: cuota y fianza se mantienen</label>`
   :!r.paid?`<p class="muted"><b>Sin pagar</b> · Sin devolución</p>`
   :all.total<=0?`<p class="muted"><b>Sin importe a devolver</b></p>`
   :`<p class="muted"><b>Pagada</b> · Devolución en Cuentas</p>
  <label><input type="radio" name="admRefund" value="all" checked style="width:auto"> Devolver todo: cuota ${money(all.fee)} y fianza ${money(all.deposit)} · Total ${money(all.total)}</label><br>
  <label><input type="radio" name="admRefund" value="deposit" style="width:auto"> Devolver solo la fianza: ${money(dep.deposit)}${r.depositReturned?" (ya consta devuelta)":""}</label><br>
  <label><input type="radio" name="admRefund" value="none" style="width:auto"> No devolver nada</label>`;
  $("modal").innerHTML=`<div class="modal"><div class="sheet"><h2>Cancelar reserva (administrador)</h2>
  <p><b>${esc(zoneNameText(r.zoneName))}</b> · ${fmt(r.date)} · ${esc(r.turnLabel)}<br><span class="muted">${esc(r.name)} · ${esc(r.home)} · Cuota ${money(r.fee)} · Fianza ${money(r.deposit)}${r.paid?" · Pagado":" · Sin pagar todavía"}${r.depositReturned?" · Fianza ya devuelta":""}</span></p>
  ${refundHtml}
  <label>Motivo (opcional)</label><input id="admCancelReason" placeholder="Razón importante, acuerdo con el vecino…">
  <div class="row"><button class="dangerSoft grow" onclick="doAdminCancel('${r.id}')">Cancelar reserva</button><button class="soft" onclick="closeModal()">Volver</button></div></div></div>`}
function doAdminCancel(id){const r=S.reservations.find(x=>x.id===id);if(!r)return;
  const choice=document.querySelector('input[name="admRefund"]:checked')?.value||"all";
  const reason=$("admCancelReason")?$("admCancelReason").value.trim():"";
  const amounts=adminRefundAmounts(r,choice);
  if(r.billingMode==="monthly")adjustMonthlyCancellationLocal(r,choice!=="all");
  r.status="cancelled";r.cancelledBy="admin";r.cancelledAt=Date.now();r.refundChoice=choice;
  r.refundFee=amounts.fee;r.refundDeposit=amounts.deposit;r.refundTransferredAt=null;
  r.cancelReason="Cancelada por el administrador"+(reason?": "+reason:"")+". Devolución elegida: "+(choice==="all"?"todo":choice==="deposit"?"solo la fianza":"nada")+".";
  const refundTxt=amounts.total>0?"Se te devolverá cuota "+money(amounts.fee)+" y fianza "+money(amounts.deposit)+" (total "+money(amounts.total)+") por transferencia."
    :r.billingMode==="monthly"&&choice==="all"?"La cuota se ha quitado de tu cuenta mensual o reducido del importe debido."
    :r.billingMode==="monthly"?"La cuota se mantiene en tu cuenta mensual."
    :r.paid?"No se devuelve ningún importe.":"No consta pago, así que no hay devolución.";
  if(r.eventType!=="community")notice(r.communityId,r.home,"Tu reserva de "+r.zoneName+" el "+fmt(r.date)+" ha sido cancelada por el administrador"+(reason?" ("+reason+")":"")+". "+refundTxt);
  notice(r.communityId,"admin","Reserva cancelada manualmente: "+fmt(r.date)+" ("+r.home+"). "+(amounts.total>0?"Devolución pendiente en Cuentas > Devoluciones pendientes: cuota "+money(amounts.fee)+" y fianza "+money(amounts.deposit)+" (total "+money(amounts.total)+").":refundTxt));
  closeModal();promoteNext(r);render();toast(amounts.total>0?"Reserva cancelada. Devolución de "+money(amounts.total)+" registrada en Cuentas > Devoluciones pendientes":"Reserva cancelada. "+refundTxt);return r}
function cancelReservation(id){const r=S.reservations.find(x=>x.id===id);if(!r)return;const c=S.communities.find(x=>x.id===r.communityId);
  if(role==="admin")return openAdminCancel(id);
 if(["pending","waiting_margin","standby"].includes(r.status)&&role==="neighbor")return revokeReservation(id);
 const rf=refundCalc(c,r);
 const monthly=r.billingMode==="monthly";
 const msg=monthly
  ?(rf.full?`La cuota ${money(r.fee)} se quita de tu cuenta mensual${r.paid&&r.deposit?` y se devuelve la fianza ${money(rf.deposit)}`:""}.`
    :`Faltan ${Math.max(0,Math.floor(rf.days))} días y la norma pide ${c.cancellationDays} días de antelación: la cuota ${money(r.fee)} se mantiene en tu cuenta mensual${r.paid&&r.deposit?`, pero se devuelve la fianza ${money(rf.deposit)}`:""}.`)
  :r.status==="awaiting_payment"&&!r.paid?"Todavía no has pagado: se anula sin coste y el turno pasa al siguiente solicitante.":rf.full?`Se te devuelve todo: cuota ${money(rf.fee)} y fianza ${money(rf.deposit)}.`
  :`Faltan ${Math.max(0,Math.floor(rf.days))} días y la norma pide ${c.cancellationDays} días de antelación: se devuelve la fianza ${money(rf.deposit)}, pero NO la cuota ${money(r.fee)}.`;
 if(!confirm("¿Anular la reserva de "+zoneNameText(r.zoneName)+" el "+fmt(r.date)+" ("+r.turnLabel+")?\n"+msg))return;
 const wasActive=ACTIVE.includes(r.status);
 let monthlyRefund=0;
 if(monthly)monthlyRefund=adjustMonthlyCancellationLocal(r,!rf.full).refundFee;
 r.status="cancelled";r.cancelledBy="neighbor";r.cancelledAt=Date.now();
 r.refundFee=monthly?monthlyRefund:(r.paid?rf.fee:0);
 r.refundDeposit=r.paid&&!r.depositReturned?rf.deposit:0;r.refundTransferredAt=null;
 r.refundChoice=monthly?(rf.full?"all":r.refundDeposit>0?"deposit":"none"):(r.refundFee>0?"all":r.refundDeposit>0?"deposit":"none");
 notice(r.communityId,"admin","Reserva anulada: "+fmt(r.date)+" ("+r.home+"). "+(refundTotal(r)>0?"Devolución pendiente en Cuentas > Devoluciones pendientes: cuota "+money(r.refundFee)+" y fianza "+money(r.refundDeposit)+" (total "+money(refundTotal(r))+").":monthly?(rf.full?"La cuota se ha quitado de la cuenta mensual o reducido del importe debido.":"La cuota se mantiene en la cuenta mensual por anulación fuera de plazo."):"Sin devolución: no consta pago o no corresponde devolver."));
 if(wasActive)promoteNext(r);render();toast("Reserva anulada. "+msg)}
function viewMine(){const c=comm();const me=currentNeighbor();const list=S.reservations.filter(r=>r.communityId===c.id&&(role!=="neighbor"||r.neighborId===currentNeighborId||(me&&r.home===me.home))).sort((a,b)=>a.date.localeCompare(b.date));
 const yr=String(new Date().getFullYear());const homes=[...new Set(list.map(r=>r.home))];
 const counter=homes.map(h=>`<p>${esc(h)}: <b>${annualCount(c.id,h,yr)}</b> reservas de sala en ${yr}${c.allocationMode==="limit"?` de ${c.annualLimit}`:" · prioridad de sala, sin máximo"}</p>`).join("");
 $("view").innerHTML=`${role==="neighbor"?monthlyMineHtml(c,me):""}<section class="card"><h2>Mis reservas</h2>${counter}${list.length?list.map(r=>resCard(r,true)).join(""):'<p class="muted">Todavía no tienes reservas.</p>'}</section>`}
function resCard(r,mine=false,showAdminActions=true,proofMode=null){const c=S.communities.find(x=>x.id===r.communityId);
 const st=r.status==="confirmed"?"confirmed":r.status==="awaiting_payment"?((r.paymentDeadline||0)-Date.now()<24*3600000?"reserved":"pending"):["waiting_margin","pending","standby"].includes(r.status)?"pending":"blocked";
 const label={confirmed:"Confirmada",awaiting_payment:"Visto bueno · pendiente de pago",waiting_margin:"En espera de margen",pending:"Pendiente",standby:"En espera (adjudicada a otra vivienda)",cancelled:"Anulada",rejected:"Rechazada"}[r.status]||r.status;
 const extra=r.status==="waiting_margin"&&c?`<br><b>Confirmación a ${c.priorityDays??14} días de la fecha · Sin pago aún</b>`
  :r.status==="awaiting_payment"&&r.billingMode==="monthly"?`<br><b>Fianza ${money(r.deposit)} hasta ${fmtDateTime(r.paymentDeadline||Date.now())}</b>${c&&c.iban?` · IBAN ${esc(c.iban)} · Fianza ${esc(zoneNameText(r.zoneName))} ${r.date}`:""} · Cuota a cuenta mensual`
  :r.status==="awaiting_payment"?`<br><b>Pago ${money((+r.fee||0)+(+r.deposit||0))} hasta ${fmtDateTime(r.paymentDeadline||Date.now())}</b>${c&&c.iban?` · IBAN ${esc(c.iban)} · ${esc(c.paymentConcept||"Reserva zona común")} ${r.date}`:""}`
  :r.status==="standby"?`<br>En espera si no paga la vivienda adjudicada.`
  :r.status==="cancelled"&&r.cancelReason?`<br>${esc(r.cancelReason)}`:"";
 return `<div class="card ${r.status==="confirmed"?"confirmedCard":""}">${role==="admin"&&!adminInside&&c?commTag(c)+" · ":""}<b>${esc(zoneNameText(r.zoneName||"Zona"))}</b> · <b>${fmt(r.date)}</b> · <b>${esc(r.turnLabel)}</b> <span class="pill ${st}">${label}</span>
 <br><span class="muted"><b>${esc(r.name)}</b> · <b>${esc(r.home)}</b>${reservationUseText(c,r)}${r.reason?" · "+esc(r.reason):""}${r.eventType==="fixed"?" · ★ Acto con fecha fija":r.eventType==="community"?" · Acto comunitario (preferencia)":""}${r.billingMode==="monthly"&&r.status==="confirmed"?" · "+esc(monthlyStatusText(r))+(r.deposit?(r.paid?" · Fianza pagada ✓":" · Fianza pendiente"):""):r.status==="confirmed"&&(r.fee+r.deposit)>0?(r.paid?" · Pagado ✓":" · Pendiente de pago"):""} · <b>${r.priceDetail?esc(priceText(r.priceDetail,r.billingMode)):`Cuota ${money(r.fee)} · Fianza ${money(r.deposit)}`}</b> ${r.depositReturned?"(fianza devuelta)":""}${refundPending(r)?` · <b>Devolución pendiente: cuota ${money(r.refundFee)} y fianza ${money(r.refundDeposit)} · Total ${money(refundTotal(r))}</b> · La devuelve administración/comunidad por transferencia; si no llega, reclámala a administración con esta reserva`:refundDone(r)?` · Devolución hecha el ${new Date(r.refundTransferredAt).toLocaleDateString("es-ES")}: cuota ${money(r.refundFee)} y fianza ${money(r.refundDeposit)} · Total ${money(refundTotal(r))}`:""}</span>${extra}
 ${proofBlock(r,proofMode===null?(mine||showAdminActions):proofMode)}
 <div class="row" style="margin-top:10px">${mine&&["pending","waiting_margin","standby"].includes(r.status)?`<button class="dangerSoft" onclick="revokeReservation('${r.id}')">Revocar solicitud</button>`:""}${mine&&["confirmed","awaiting_payment"].includes(r.status)?`<button class="dangerSoft" onclick="cancelReservation('${r.id}')">Anular reserva</button>`:""}
 ${role==="admin"&&showAdminActions?adminResActions(r):""}</div></div>`}
function adminResActions(r){const c=S.communities.find(x=>x.id===r.communityId);
 return `${["waiting_margin","pending","standby"].includes(r.status)?`<button class="green" onclick="decide('${r.id}','confirmed')">${r.billingMode==="monthly"&&!(+r.deposit)?"Confirmar y sumar al mes":"Visto bueno "+(c?.paymentHours??48)+"h"}</button><button class="dangerSoft" onclick="decide('${r.id}','rejected')">No autorizar</button>`:""}
 ${ACTIVE.includes(r.status)?`<button class="dangerSoft" onclick="openAdminCancel('${r.id}')">Cancelar reserva</button>`:""}
 ${r.billingMode==="monthly"?(+r.deposit)>0&&["awaiting_payment","confirmed"].includes(r.status)?`<button class="soft" onclick="togglePaid('${r.id}')">${r.paid?"Desmarcar fianza":"Confirmar fianza"}</button>`:"":(r.fee+r.deposit)>0&&["awaiting_payment","confirmed"].includes(r.status)?`<button class="soft" onclick="togglePaid('${r.id}')">${r.paid?"Desmarcar pago":"Confirmar pago"}</button>`:""}
 ${r.paymentProof?.status==="uploaded"&&r.status==="awaiting_payment"&&!r.paid?`<button class="dangerSoft" onclick="rejectPaymentProof('${r.id}')">No válido, pedir otro</button>`:""}
 ${(+r.deposit||0)>0&&r.paid&&ACTIVE.includes(r.status)?`<button class="soft" onclick="toggleDeposit('${r.id}')">${r.depositReturned?"Fianza devuelta ✓":"Marcar fianza devuelta"}</button>`:""}
 ${r.email&&r.status==="awaiting_payment"&&!r.paid&&r.billingMode!=="monthly"?`<a class="btn soft" href="mailto:${esc(r.email)}?subject=${encodeURIComponent("Solicitud de pago ("+(c?.paymentHours??48)+"h) - "+(c?.paymentConcept||"Reserva")+" "+fmt(r.date))}&body=${encodeURIComponent(c?renderTpl(c,"paymentRequest",tplVars(r)):"")}">Correo solicitud de pago ${c?.paymentHours??48}h</a>`:""}`}
function decide(id,status){const r=S.reservations.find(x=>x.id===id),c=S.communities.find(x=>x.id===r.communityId);
 if(status==="confirmed"){S.reservations.filter(x=>x.id!==r.id&&sameSlot(x,r)&&["waiting_margin","pending","standby"].includes(x.status)).forEach(x=>{x.status="standby";notice(x.communityId,x.home,"Tu solicitud del "+fmt(x.date)+" queda en espera: el turno se ha adjudicado a otra vivienda. Si no paga en plazo, pasará al siguiente.")});
  giveApproval(r);render();toast(r.status==="confirmed"?(r.billingMode==="monthly"&&r.fee>0?"Reserva confirmada y sumada a la cuenta mensual":"Reserva confirmada"):"Visto bueno dado: pago en "+(c.paymentHours??48)+" horas");return}
 r.status="rejected";notice(r.communityId,r.home,renderTpl(c,"rejected",tplVars(r)));promoteNext(r);render();toast("No autorizado")}
function togglePaid(id){const r=S.reservations.find(x=>x.id===id),c=S.communities.find(x=>x.id===r.communityId);
 if(r.billingMode==="monthly"&&!(+r.deposit))return toast("La cuota va a la cuenta mensual: confírmala en Cuentas, apartado Cuentas mensuales");
 r.paid=!r.paid;r.paidAt=r.paid?Date.now():null;
 if(r.paid&&r.status==="awaiting_payment"){r.status="confirmed";r.paymentDeadline=null;if(r.paymentProof){r.paymentProof.status="accepted";r.paymentProof.reviewNote="";r.paymentProof.reviewedAt=Date.now()}
  notice(r.communityId,r.home,r.billingMode==="monthly"?"Fianza confirmada. Tu reserva del "+fmt(r.date)+" está confirmada; la cuota sigue en tu cuenta mensual.":renderTpl(c,"confirmed",tplVars(r)))}
 else if(!r.paid&&r.status==="confirmed"&&(+r.fee||0)+(+r.deposit||0)>0){r.status="awaiting_payment";r.paymentDeadline=Date.now()+(c.paymentHours??48)*3600000;if(r.paymentProof&&r.paymentProof.status==="accepted"){r.paymentProof.status="uploaded";r.paymentProof.reviewedAt=null}}
 render();toast(r.paid?(r.billingMode==="monthly"?"Fianza confirmada: reserva confirmada":"Pago confirmado: reserva confirmada"):(r.billingMode==="monthly"?"Fianza desmarcada":"Pago desmarcado"))}
function toggleDeposit(id){const r=S.reservations.find(x=>x.id===id);r.depositReturned=!r.depositReturned;render()}
function markRefundTransferred(id,done=true){const r=S.reservations.find(x=>x.id===id);if(!r||refundTotal(r)<=0)return;
 if(done&&!confirm("¿Marcar como hecha la transferencia de "+money(refundTotal(r))+" a "+(r.name||r.home)+"?\nCuota "+money(r.refundFee)+" · Fianza "+money(r.refundDeposit)))return;
 r.refundTransferredAt=done?Date.now():null;
 if((+r.refundDeposit||0)>0)r.depositReturned=!!done;
 if(done&&r.eventType!=="community")notice(r.communityId,r.home,"Devolución realizada de tu reserva de "+r.zoneName+" el "+fmt(r.date)+": cuota "+money(r.refundFee)+" y fianza "+money(r.refundDeposit)+" (total "+money(refundTotal(r))+").");
 render();toast(done?"Transferencia de devolución marcada como hecha":"Devolución vuelta a pendientes")}
/* --- Justificante de pago (v4.8) ---
   Foto/PDF privado adjunto a la reserva. Subirlo NO confirma el
   pago: lo revisa el administrador y confirma o lo marca no válido.
   En vivo vive en Supabase Storage privado con URL firmada temporal;
   en datos de este dispositivo se guarda una copia pequeña local. */
const PROOF_BUCKET="payment-proofs";
const PROOF_MAX_BYTES=10*1024*1024;
const PROOF_LOCAL_MAX_BYTES=2500000;
const PROOF_TYPES={pdf:"application/pdf",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",heic:"image/heic",heif:"image/heif"};
let pendingProofReservationId=null,paymentProofsAvailable=true;
const proofAmount=r=>r.billingMode==="monthly"?(+r.deposit||0):(+r.fee||0)+(+r.deposit||0);
const proofStatusLabel=p=>!p?"Sin justificante":p.status==="accepted"?"Justificante aceptado ✓":p.status==="rejected"?"Justificante no válido":"Justificante subido · pendiente de revisar";
const proofSize=n=>{n=+n||0;return n>=1048576?(n/1048576).toLocaleString("es-ES",{maximumFractionDigits:1})+" MB":Math.max(1,Math.round(n/1024))+" KB"};
async function validatePaymentProofSignature(file,ext){
 const b=new Uint8Array(await file.slice(0,16).arrayBuffer());
 const ascii=(a,z)=>String.fromCharCode(...b.slice(a,z));
 const hex=[...b].map(x=>x.toString(16).padStart(2,"0")).join("");
 let ok=false;
 if(ext==="pdf")ok=ascii(0,5)==="%PDF-";
 else if(ext==="jpg"||ext==="jpeg")ok=hex.startsWith("ffd8ff");
 else if(ext==="png")ok=hex.startsWith("89504e470d0a1a0a");
 else if(ext==="webp")ok=ascii(0,4)==="RIFF"&&ascii(8,12)==="WEBP";
 else if(ext==="heic"||ext==="heif")ok=ascii(4,8)==="ftyp"&&/heic|heix|hevc|mif1|mif2|heim|heis|avif/.test(ascii(8,12));
 if(!ok)throw new Error("Ese archivo no es de verdad una foto o un PDF. Sube el original, sin renombrar");
}
function validatePaymentProofFile(file){
 if(!file)throw new Error("Elige una foto o un PDF del justificante");
 if(!file.size)throw new Error("Ese archivo está vacío");
 if(file.size>PROOF_MAX_BYTES)throw new Error("El justificante supera 10 MB. Haz una foto más ligera o un PDF más pequeño");
 const ext=String(file.name||"").split(".").pop().toLowerCase();
 const mime=PROOF_TYPES[ext];
 if(!mime)throw new Error("Solo se admite foto JPG, PNG, WEBP, HEIC/HEIF o PDF");
 const given=String(file.type||"").toLowerCase();
 if(given&&given!=="application/octet-stream"&&given!==mime&&!(ext==="jpg"&&given==="image/jpg"))
  throw new Error("El tipo de archivo no coincide con su extensión. Sube la foto o el PDF original");
 return{ext,mime};
}
function canUploadProof(r){
 if(!r||proofAmount(r)<=0)return false;
 if(role==="admin")return["awaiting_payment","confirmed"].includes(r.status);
 return role==="neighbor"&&r.status==="awaiting_payment"&&!r.paid;
}
function canDeleteProof(r){
 if(!r||!r.paymentProof)return false;
 if(role==="admin")return true;
 return role==="neighbor"&&r.status==="awaiting_payment"&&!r.paid&&r.paymentProof.status!=="accepted";
}
function proofBlock(r,interactive=true){
 if(!r||proofAmount(r)<=0)return"";
 const p=r.paymentProof||null;
 if(interactive==="view"){
  if(!["awaiting_payment","confirmed","cancelled"].includes(r.status))return"";
  const meta=p?`<br><span class="muted">${esc(p.fileName||"Justificante")} · ${proofSize(p.sizeBytes)} · Subido el ${fmtDateTime(p.uploadedAt||Date.now())}</span>`:"";
  const buttons=p?`<div class="row" style="margin-top:8px"><button class="soft" onclick="openPaymentProof('${r.id}',false)">Ver justificante</button><button class="soft" onclick="openPaymentProof('${r.id}',true)">Descargar</button></div>`:"";
  return `<div class="proofBox"><p><span class="pill ${p?.status==="accepted"?"confirmed":p?.status==="rejected"?"reserved":"pending"}">${proofStatusLabel(p)}</span></p>${meta}${buttons}</div>`;
 }
 if(!interactive)return"";
 if(!p&&!["awaiting_payment","confirmed"].includes(r.status))return"";
 const unavailable=LIVE&&!paymentProofsAvailable;
 const meta=p?`<br><span class="muted">${esc(p.fileName||"Justificante")} · ${proofSize(p.sizeBytes)} · Subido el ${fmtDateTime(p.uploadedAt||Date.now())}${p.uploadedByRole==="admin"?" por administración":" por el vecino"}${p.status==="rejected"&&p.reviewNote?"<br>Motivo: "+esc(p.reviewNote):""}</span>`:"";
 const warning=canUploadProof(r)?`<p class="muted">${r.billingMode==="monthly"?"Solo <b>fianza</b>. ":""}Recibo, no extracto · Foto/PDF máx. 10 MB · No confirma el pago hasta revisarlo.</p>`:"";
 const migration=unavailable?`<p class="muted"><b>Justificantes no disponibles todavía.</b> Contacta con CommonNest.</p>`:"";
 const buttons=[
  canUploadProof(r)?`<button class="soft" onclick="choosePaymentProof('${r.id}')">${p?"Reemplazar justificante":role==="admin"?"Adjuntar justificante":"Subir justificante"}</button>`:"",
  p?`<button class="soft" onclick="openPaymentProof('${r.id}',false)">Ver justificante</button>`:"",
  p?`<button class="soft" onclick="openPaymentProof('${r.id}',true)">Descargar</button>`:"",
  canDeleteProof(r)?`<button class="dangerSoft" onclick="deletePaymentProof('${r.id}')">Borrar justificante</button>`:""
 ].join("");
 return `<div class="proofBox"><p><span class="pill ${p?.status==="accepted"?"confirmed":p?.status==="rejected"?"reserved":"pending"}">${proofStatusLabel(p)}</span></p>${meta}${warning}${migration}${buttons?`<div class="row" style="margin-top:8px">${buttons}</div>`:""}</div>`;
}
function choosePaymentProof(id){
 const r=S.reservations.find(x=>x.id===id);
 if(!canUploadProof(r))return toast("Este justificante ya no se puede subir o reemplazar desde aquí");
 if(LIVE&&!paymentProofsAvailable)return toast("Los justificantes no están disponibles todavía");
 pendingProofReservationId=id;
 const input=$("proofFile");if(!input)return toast("No se pudo abrir el selector de archivos");
 input.value="";input.click();
}
function proofFileChosen(input){
 const file=input.files&&input.files[0],id=pendingProofReservationId,accountId=pendingMonthlyProofAccountId;
 pendingProofReservationId=null;pendingMonthlyProofAccountId=null;input.value="";
 if(file&&accountId)uploadMonthlyProof(accountId,file);
 else if(file&&id)uploadPaymentProof(id,file);
}
function proofErrorText(e){
 const m=(e&&e.message)||String(e||"Error");
 if(/monthly_account|home_debt|billing_mode|debt_block|monthly_due/i.test(m))
  return "No se ha podido completar. Inténtalo otra vez.";
 if(/payment-proofs|payment_proofs|register_payment_proof|bucket not found|row-level security|violates row-level/i.test(m))
  return "No se ha podido completar. Inténtalo otra vez.";
 return m;
}
const fileToDataUrl=file=>new Promise((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(fr.result);fr.onerror=()=>reject(new Error("No se pudo leer el archivo"));fr.readAsDataURL(file)});
async function uploadPaymentProof(id,file){
 const r=S.reservations.find(x=>x.id===id);
 if(!canUploadProof(r))return toast("Este justificante ya no se puede subir o reemplazar desde aquí");
 let checked;
 try{checked=validatePaymentProofFile(file);await validatePaymentProofSignature(file,checked.ext)}catch(e){return toast(e.message)}
 if(LIVE){
  if(liveBusy)return;liveBusy=true;
  const path=r.communityId+"/"+r.id+"/"+crypto.randomUUID()+"."+checked.ext;
  let registered=false;
  try{
   toast("Subiendo justificante privado…");
   const{error:upErr}=await sb.storage.from(PROOF_BUCKET)
    .upload(path,file,{contentType:checked.mime,upsert:false,cacheControl:"3600"});
   if(upErr)throw upErr;
   const rows=await liveRpc("register_payment_proof",{p_reservation:id,p_storage_path:path,
    p_file_name:file.name,p_mime_type:checked.mime,p_size_bytes:file.size});
   registered=true;
   const row=Array.isArray(rows)?rows[0]:rows;
   if(row?.old_storage_path&&row.old_storage_path!==path){
    const{error:delErr}=await sb.storage.from(PROOF_BUCKET).remove([row.old_storage_path]);
    if(delErr)console.warn("[CommonNest] No se pudo borrar el justificante anterior",delErr);
   }
   await loadLive();
   toast(row?.status==="accepted"?"Justificante adjuntado y aceptado":"Justificante subido. Falta que administración lo revise; el pago aún no está confirmado");
  }catch(e){
   if(!registered){try{await sb.storage.from(PROOF_BUCKET).remove([path])}catch(_){}}
   toast(proofErrorText(e));console.error("[CommonNest]",e);
   try{await loadLive()}catch(_){}
  }finally{liveBusy=false}
  return;
 }
 try{
  if(file.size>PROOF_LOCAL_MAX_BYTES)throw new Error("En datos de este dispositivo el justificante debe pesar menos de 2,5 MB");
  const dataUrl=await fileToDataUrl(file);
  const accepted=role==="admin"&&r.paid&&r.status==="confirmed";
  r.paymentProof={fileName:file.name,mimeType:checked.mime,sizeBytes:file.size,
   status:accepted?"accepted":"uploaded",uploadedAt:Date.now(),uploadedByRole:role,
   reviewNote:"",reviewedAt:accepted?Date.now():null,dataUrl};
  if(role==="neighbor")notice(r.communityId,"admin","Justificante subido para "+r.zoneName+" el "+fmt(r.date)+" ("+r.home+"). Revísalo en Gestionar / Pendientes: subirlo no confirma el pago automáticamente.");
  else if(r.eventType!=="community")notice(r.communityId,r.home,"Administración ha adjuntado el justificante de tu reserva de "+r.zoneName+" el "+fmt(r.date)+".");
  render();toast(accepted?"Justificante adjuntado y aceptado":"Justificante subido. Falta revisión de administración");
 }catch(e){toast(e.message)}
}
async function openPaymentProof(id,download=false){
 const r=S.reservations.find(x=>x.id===id),p=r?.paymentProof;
 if(!p)return toast("Esta reserva no tiene justificante");
 const popup=!download?window.open("about:blank","_blank"):null;
 try{
  let url;
  if(LIVE){
   const{data,error}=await sb.storage.from(PROOF_BUCKET)
    .createSignedUrl(p.storagePath,300,download?{download:p.fileName||"justificante"}:undefined);
   if(error)throw error;url=data.signedUrl;
  }else{
   if(!p.dataUrl)throw new Error("El archivo local ya no está disponible en este dispositivo");
   url=URL.createObjectURL(await(await fetch(p.dataUrl)).blob());
   setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  if(download){
   const a=document.createElement("a");a.href=url;a.download=p.fileName||"justificante";
   document.body.appendChild(a);a.click();a.remove();
  }else if(popup){popup.opener=null;popup.location.href=url}
  else window.open(url,"_blank","noopener");
 }catch(e){if(popup)popup.close();toast(proofErrorText(e));console.error("[CommonNest]",e)}
}
async function deletePaymentProof(id){
 const r=S.reservations.find(x=>x.id===id);
 if(!canDeleteProof(r))return toast("Este justificante no se puede borrar desde aquí");
 if(!confirm("¿Borrar el justificante de esta reserva? Se eliminará el archivo privado y quedará sin justificante."))return;
 if(LIVE){
  if(liveBusy)return;liveBusy=true;
  try{
   const rows=await liveRpc("delete_payment_proof",{p_reservation:id});
   const row=Array.isArray(rows)?rows[0]:rows;
   let warning="";
   if(row?.old_storage_path){
    const{error}=await sb.storage.from(PROOF_BUCKET).remove([row.old_storage_path]);
    if(error)warning=" El archivo privado no se pudo eliminar del almacén; avisa para revisarlo.";
   }
   await loadLive();toast("Justificante borrado."+warning);
  }catch(e){toast(proofErrorText(e));console.error("[CommonNest]",e);try{await loadLive()}catch(_){}}
  finally{liveBusy=false}
  return;
 }
 r.paymentProof=null;
 if(role==="neighbor")notice(r.communityId,"admin","El vecino ha borrado el justificante de "+r.zoneName+" el "+fmt(r.date)+" ("+r.home+").");
 else if(r.eventType!=="community")notice(r.communityId,r.home,"Administración ha borrado el justificante adjunto a tu reserva de "+r.zoneName+" el "+fmt(r.date)+".");
 render();toast("Justificante borrado");
}
async function rejectPaymentProof(id){
 const r=S.reservations.find(x=>x.id===id);
 if(role!=="admin"||!r?.paymentProof||r.paymentProof.status!=="uploaded"||r.status!=="awaiting_payment"||r.paid)
  return toast("Este justificante no está pendiente de revisión");
 const reason=prompt("Motivo para pedir otro justificante:","No se ve claro el importe o el concepto");
 if(reason===null)return;
 const note=reason.trim()||"No se ve claro el importe o el concepto";
 if(LIVE){
  await liveAction(()=>liveRpc("reject_payment_proof",{p_reservation:id,p_reason:note}),
   "Justificante marcado no válido. Se ha avisado al vecino para que suba otro");
  return;
 }
 r.paymentProof.status="rejected";r.paymentProof.reviewNote=note;r.paymentProof.reviewedAt=Date.now();
 if(r.eventType!=="community")notice(r.communityId,r.home,"El justificante de tu reserva de "+r.zoneName+" el "+fmt(r.date)+" no es válido: "+note+". Sube otro recibo desde Mis reservas. El plazo de pago no cambia.");
 render();toast("Justificante marcado no válido. Se ha avisado al vecino");
}

function adjudicationDate(c,r){const d=new Date(r.date+"T12:00");d.setDate(d.getDate()-(c.priorityDays??14));return dk(d)}
function countdownText(deadline,now=Date.now()){if(!deadline)return"";const ms=deadline-now;
 if(ms<=0)return"plazo vencido";const h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000);
 return h>=24?Math.floor(h/24)+(Math.floor(h/24)===1?" día y ":" días y ")+(h%24)+" h":h+" h "+m+" min"}
function pendingInfo(c,r,now=Date.now()){
 const adj=adjudicationDate(c,r);const daysAdj=daysUntil(adj,now);
 let sem="green",semTxt="En espera",action=adj,actionTxt="";
 if(r.status==="awaiting_payment"){action=dk(r.paymentDeadline||now);
   const left=(r.paymentDeadline||now)-now;
   sem=left<24*3600000?"red":left<72*3600000?"yellow":"green";
   semTxt=r.paymentProof?.status==="uploaded"?(sem==="red"?"Decide hoy: justificante por revisar":"Justificante por revisar"):sem==="red"?"Decide hoy: pago a punto de caducar":"Esperando pago";
   actionTxt="Pago "+(r.billingMode==="monthly"?"fianza "+money(r.deposit):money((+r.fee||0)+(+r.deposit||0)))+" hasta "+fmtDateTime(r.paymentDeadline||now)+" · Queda "+countdownText(r.paymentDeadline,now)+(r.paymentProof?.status==="uploaded"?" · Justificante por revisar":r.paymentProof?.status==="rejected"?" · Justificante no válido":" · Sin justificante")}
 else if(r.status==="waiting_margin"){sem="yellow";semTxt=daysAdj<=1?"Entra en margen ya":"En espera de margen";
   actionTxt="Adjudicación "+fmt(adj)+" · Margen "+(c.priorityDays??14)+" días"}
 else if(r.status==="pending"){action=dk(now);sem="red";semTxt="Decide hoy";
   actionTxt=r.billingMode==="monthly"&&!(+r.deposit)?"Confirmar suma la cuota al mes."
    :c.managementMode==="manual"?"Confirmación manual · Pago "+(c.paymentHours??48)+" h tras visto bueno.":"Pago "+(c.paymentHours??48)+" h tras visto bueno."}
 else if(r.status==="standby"){action=r.date;sem="yellow";semTxt="En espera tras el adjudicado";
   actionTxt="En espera · Plazo adjudicado "+(c.paymentHours??48)+" h"}
 return{sem,semTxt,action,actionTxt,adj}}
function pendingCard(r,conflict,proposed){const c=S.communities.find(x=>x.id===r.communityId);const info=pendingInfo(c,r);
 const yr=r.date.slice(0,4);
 return `<div class="card ${info.sem==="red"?"urgent":""} ${conflict?"conflict":""}">
 <p><span class="sem ${info.sem}"></span><b>${info.semTxt}</b> · ${commTag(c)} · ${esc(zoneNameText(r.zoneName))}</p>
 <p><b>${fmt(r.date)}</b> · <b>${esc(r.turnLabel)}</b><br><span class="muted"><b>${esc(r.name)}</b> · <b>${esc(r.home)}</b>${reservationUseText(c,r)}${r.reason?" · "+esc(r.reason):""}${r.eventType==="fixed"?" · ★ Acto con fecha fija":""}</span></p>
 <p>Solicitud hecha el ${fmtDateTime(r.createdAt)}.<br>${r.status==="awaiting_payment"?`<b>${esc(info.actionTxt)}</b>`:esc(info.actionTxt)}</p>
 ${conflict?`<p><span class="pill pending">Varias solicitudes para el mismo turno</span> <b>${esc(r.home)}</b> lleva <b>${annualCount(c.id,r.home,yr)}</b> reservas de sala confirmadas este año${proposed?" · <b>Propuesta: adjudicar a esta vivienda</b>":""}</p>`:""}
 <p class="muted"><b>${r.priceDetail?esc(priceText(r.priceDetail,r.billingMode)):"Cuota "+money(r.fee)+" · Fianza "+money(r.deposit)}</b>${r.billingMode==="monthly"?" · "+esc(monthlyStatusText(r)):""}${r.paid?" · Pagado ✓":""}</p>
 ${r.status==="awaiting_payment"?proofBlock(r,true):""}
 <div class="row">${adminResActions(r)}</div></div>`}

function openBigCalendar(){adminCalendarOpen=true;tab="pendientes";render()}
function closeBigCalendar(){adminCalendarOpen=false;tab="pendientes";render()}
function miniCalendarCard(c){
 if(!c||!c.zones.length)return"";
 const z=c.zones.find(x=>x.id===selZone)||c.zones[0];selZone=z.id;
 const base=new Date();base.setDate(1);base.setMonth(base.getMonth()+monthOff);
 const y=base.getFullYear(),m=base.getMonth(),first=(new Date(y,m,1).getDay()+6)%7,days=new Date(y,m+1,0).getDate();
 let cells=["L","M","X","J","V","S","D"].map(d=>`<span class="miniCalDow">${d}</span>`).join("")+"<span></span>".repeat(first);
 for(let d=1;d<=days;d++){const date=dk(new Date(y,m,d));
  const past=isPastDate(date);
  if(z.type==="hourly"){const st=past?"blocked":dayHourlyState(c,z,date);
   cells+=`<span class="miniCalDay ${st} ${past?"past":""} ${date===selDate&&!past?"sel":""} ${date===dk(new Date())?"today":""}"><span class="dnum">${d}</span></span>`}
  else{const[am0,pm0]=dayHalfStates(c,z,date);const am=past?"blocked":am0,pm=past?"blocked":pm0;
   cells+=`<span class="miniCalDay ${past?"past":""} ${date===selDate&&!past?"sel":""} ${date===dk(new Date())?"today":""}"><span class="half am ${am}"></span><span class="half pm ${pm}"></span><span class="dnum">${d}</span></span>`}}
 const monthLabel=monthYearLabel(base);
 return `<aside class="card miniCalCard" aria-label="Miniatura del calendario"><div class="miniCalTop"><h2>Calendario</h2><span class="miniCalHint">Pulsa para ampliar</span></div>
  <select class="miniCalZone" aria-label="Zona del calendario" onchange="selZone=this.value;selStart=null;render()">${c.zones.map(x=>`<option value="${x.id}" ${x.id===z.id?"selected":""}>${esc(zoneNameText(x.name))}${x.type==="hourly"?" · por horas":""}</option>`).join("")}</select>
  <button type="button" class="miniCalBtn" onclick="openBigCalendar()" aria-label="Ampliar calendario de ${esc(c.name)}, ${esc(zoneNameText(z.name))}">
   <span class="miniCalMonth"><b>${esc(monthLabel)}</b><span>${esc(c.name)} · ${esc(zoneNameText(z.name))}</span></span>
   <span class="miniCalGrid">${cells}</span>
   <span class="miniCalLegend"><span><i style="background:#bdf0cd"></i>Libre</span><span><i style="background:#ffe58a"></i>Pendiente</span><span><i style="background:#ffc4bb"></i>Reservado</span><span><i style="background:#d7dee5"></i>Bloqueado</span>${z.type==="hourly"?"":"<span>Diagonal: mañana / tarde</span>"}</span>
  </button></aside>`}
function viewPending(){processReservations();
 const cur=comm();
 const scopeId=adminInside?currentId:"all";pendingFilter=scopeId;
 let list=S.reservations.filter(r=>!r._occ&&(scopeId==="all"||r.communityId===scopeId)&&["waiting_margin","pending","standby","awaiting_payment"].includes(r.status));
 const confirmed=S.reservations.filter(r=>!r._occ&&(scopeId==="all"||r.communityId===scopeId)&&r.status==="confirmed"&&r.date>=dk(new Date()))
  .sort((a,b)=>a.date.localeCompare(b.date)||String(a.start||a.turnLabel||"").localeCompare(String(b.start||b.turnLabel||""))||a.createdAt-b.createdAt);
 const groups={};list.filter(r=>["waiting_margin","pending","standby"].includes(r.status)).forEach(r=>{const k=r.communityId+"|"+r.zoneId+"|"+r.date+"|"+(r.start||r.turnId);(groups[k]=groups[k]||[]).push(r)});
 const conflictIds=new Set(),proposed=new Set();
 Object.values(groups).filter(g=>g.length>1).forEach(g=>{const c=S.communities.find(x=>x.id===g[0].communityId);const sorted=sortCandidates(c,g);sorted.forEach(r=>conflictIds.add(r.id));proposed.add(sorted[0].id)});
 const semRank={red:0,yellow:1,green:2};
 const expiry=r=>r.status==="awaiting_payment"&&r.paymentDeadline?r.paymentDeadline:Date.parse(pendingInfo(S.communities.find(x=>x.id===r.communityId),r).action+"T12:00");
 list.sort((a,b)=>a.date.localeCompare(b.date)||expiry(a)-expiry(b)||semRank[pendingInfo(S.communities.find(x=>x.id===a.communityId),a).sem]-semRank[pendingInfo(S.communities.find(x=>x.id===b.communityId),b).sem]||a.createdAt-b.createdAt);
 const waits=S.waitlist.filter(w=>scopeId==="all"||w.communityId===scopeId).sort((a,b)=>a.date.localeCompare(b.date)||a.createdAt-b.createdAt);
 const counts={red:0,yellow:0,green:0};list.forEach(r=>counts[pendingInfo(S.communities.find(x=>x.id===r.communityId),r).sem]++);
 const pendingSections=`<section class="card"><h2>Por decidir</h2>
 <p><span class="sem red"></span>Decide hoy / pago caducando: <b>${counts.red}</b> · <span class="sem yellow"></span>Pendiente / en espera: <b>${counts.yellow}</b> · <span class="sem green"></span>En orden: <b>${counts.green}</b></p>
 ${list.length?list.map(r=>pendingCard(r,conflictIds.has(r.id),proposed.has(r.id))).join(""):'<p class="muted">Nada por decidir.</p>'}
 </section>
 <section class="card"><h2>Confirmadas próximas</h2>
 ${confirmed.length?confirmed.map(r=>resCard(r)).join(""):'<p class="muted">Sin confirmadas próximas.</p>'}
 </section>
 <section class="card"><h2>Lista de espera</h2>${waits.length?waits.map(w=>{const c=S.communities.find(x=>x.id===w.communityId);return `<p>${commTag(c)} · ${fmt(w.date)} · ${esc(w.home)}</p>`}).join(""):'<p class="muted">Nadie en espera.</p>'}</section>`;
 const enterSection=adminInside?"":urbanisationSidePanel();
 const summarySection=`<section class="card"><h2>Gestionar / Pendientes</h2><p><b>Por decidir: ${list.length}</b> · Confirmadas próximas: ${confirmed.length}</p></section>`;
 if(adminInside)$("view").innerHTML=`<div class="manageInside"><div class="manageInsideMain">${summarySection}<div class="managePendingStack">${pendingSections}</div></div><aside class="manageInsideSide" aria-label="Calendario">${miniCalendarCard(cur)}</aside></div>`;
 else $("view").innerHTML=`<div class="manageAll"><div class="manageMain">${summarySection}${pendingSections}</div><aside class="manageSide" aria-label="Urbanizaciones">${enterSection}</aside></div>`}
function blockTurn(zid,tid){const reason=prompt("Bloquear este turno/horario para que no se pueda reservar. Motivo del bloqueo:","Mantenimiento");if(reason===null)return;
 S.blocks.push({id:uid(),communityId:currentId,zoneId:zid,date:selDate,turnId:tid,reason});render();toast("Turno bloqueado")}
function unblock(zid,tid){S.blocks=S.blocks.filter(b=>!(b.communityId===currentId&&b.zoneId===zid&&b.date===selDate&&(!b.turnId||b.turnId===tid)));render();toast("Bloqueo quitado")}
function viewNotices(){const me=currentNeighbor();const list=S.notices.filter(n=>n.communityId===currentId&&(role==="admin"?n.to==="admin":me&&(n.to===me.home||n.to==="__mine__")));
 $("view").innerHTML=`<section class="card"><h2>Avisos</h2>${list.length?list.map(n=>`<div class="card notice">${esc(n.text)}<br><small class="muted">${fmtDateTime(n.createdAt)}</small></div>`).join(""):'<p class="muted">Sin avisos.</p>'}
</section>`}
function inviteLinkFor(n){return location.href.split(/[?#]/)[0]+"?invitacion="+encodeURIComponent(n.inviteToken)}
function inviteMessage(n,c){return "Hola"+(n.name?" "+n.name:"")+", ya puedes reservar las zonas comunes de "+c.name+" en CommonNest. Abre tu enlace personal y entra directamente:\n"+inviteLinkFor(n)+"\nEs tu enlace personal de un solo uso, no lo compartas."}
async function copyNeighborInvite(id){const n=S.neighbors.find(x=>x.id===id);try{await navigator.clipboard.writeText(inviteLinkFor(n));toast("Enlace de invitación copiado")}catch(e){prompt("Copia el enlace de invitación:",inviteLinkFor(n))}}
function filterNeighborCards(q){const norm=x=>String(x||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");const needle=norm(q).trim();let shown=0;document.querySelectorAll(".neighborCard").forEach(card=>{const ok=!needle||norm(card.dataset.search).includes(needle);card.hidden=!ok;if(ok)shown++});const count=$("neighborSearchCount");if(count)count.textContent=shown+(shown===1?" vecino":" vecinos");const empty=$("neighborSearchEmpty");if(empty)empty.hidden=shown!==0}
function viewNeighbors(){const c=comm();const list=S.neighbors.filter(n=>n.communityId===c.id);
 const inside=list.filter(n=>n.status==="joined").length;
 const seenHomes=new Set();
 $("view").innerHTML=`<section class="card"><h2>Vecinos de ${esc(c.name)} (${inside} dentro · ${list.length-inside} invitados sin entrar)</h2><div class="neighborSearch"><input type="search" placeholder="Buscar por nombre, vivienda o correo" aria-label="Buscar vecinos" oninput="filterNeighborCards(this.value)"><span id="neighborSearchCount">${list.length} vecinos</span></div><p id="neighborSearchEmpty" class="muted" hidden>Sin vecinos para esa búsqueda.</p> ${list.length?list.map(n=>{const hk=homeKey(n.home);const firstHome=!seenHomes.has(hk);seenHomes.add(hk);
  const d=n.home?debtStatus(c,n.home):{blocked:false,totalDue:0,manual:false,automatic:false,reason:""};
  return `<div class="card turn neighborCard" data-search="${esc((n.name||"")+" "+(n.home||"")+" "+(n.email||""))}"><div><b>${esc(n.name||"Sin nombre")}</b> <span class="pill ${n.status==="joined"?"free":"pending"}">${n.status==="joined"?"Dentro":"Invitado, sin entrar"}</span>${d.blocked?` <span class="pill reserved">Bloqueado por impago · debe ${money(d.totalDue)}</span>`:d.totalDue>0?` <span class="pill pending">Debe ${money(d.totalDue)} de meses anteriores</span>`:""}<br><span class="muted"><b>${esc(n.home)}</b>${firstHome?homeUseCountsHtml(c,n.home):""}${n.email?`<details><summary>Ver correo</summary>${esc(n.email)}</details>`:""}${d.blocked?"<br>Motivo: "+esc(d.reason)+(d.automatic&&!d.manual?" (bloqueo automático)":""):""}</span></div>
 ${n.inviteEmailSentAt?`<br><span class="sentTag">✓ Invitación enviada por correo el ${fmtDateTime(n.inviteEmailSentAt)}</span>`:""}
 <div class="row">${n.status!=="joined"&&n.email?`<button class="green" onclick="sendInviteEmail('${n.id}')">Enviar invitación</button>`:""}
 <button class="soft" onclick="copyNeighborInvite('${n.id}')">Copiar enlace</button>
 <button class="soft" onclick="sendNeighborInvite('${n.id}','wa')">WhatsApp</button>
 ${firstHome&&n.home&&c.debtBlockMode!=="off"?(d.manual?`<button class="green" onclick="setHomeDebtBlock('${c.id}','${esc(n.home).replace(/'/g,"\\'")}',false)">Desbloquear reservas</button>`:`<button class="dangerSoft" onclick="setHomeDebtBlock('${c.id}','${esc(n.home).replace(/'/g,"\\'")}',true)">Bloquear por impago</button>`):""}
 <button class="dangerSoft" onclick="deleteNeighbor('${n.id}')">Borrar datos</button></div></div>`}).join(""):'<p class="muted">Sin vecinos dados de alta.</p>'}
 ${list.some(n=>n.status!=="joined"&&n.email)?`<div class="row"><button class="green" onclick="sendAllInviteEmails()">Enviar invitaciones pendientes</button></div>`:""}</section>
 <section class="card"><h2>Alta masiva de vecinos</h2>
 <p class="muted">Correos por línea/comas o Excel/CSV/Word · Vista previa antes de importar</p>
 <label>Pegar correos o lista de vecinos</label><textarea id="bulkText" rows="6" placeholder="maria@correo.es&#10;Juan Pérez, Portal 1, 2º B, juan@correo.es"></textarea>
 <label>O subir archivo Excel, CSV, Word o texto</label><input id="bulkFile" type="file" accept=".csv,.txt,.xlsx,.xls,.docx,.doc">
 <div class="row"><button class="green" onclick="previewBulkText()">Ver vista previa de lo pegado</button><button class="soft" onclick="previewBulkFile()">Leer archivo y ver vista previa</button></div>
 <div id="importBox">${importPreview?importPreviewHtml():""}</div></section>
 <section class="card"><h2>Añadir un vecino</h2><label>Nombre</label><input id="nName"><label>Vivienda</label><input id="nHome"><label>Correo</label><input id="nEmail">
 <button class="green" onclick="addNeighbor()">Añadir vecino</button></section>`}
const EMAIL_RE=/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
function parseNeighborLine(line){const m=line.match(EMAIL_RE);if(!m)return null;const email=m[0].toLowerCase();
 let rest=line.replace(m[0]," ").replace(/[;,|]/g,",");
 const parts=rest.split(",").map(x=>x.trim()).filter(Boolean);
 let name="",home="";
 const homeParts=parts.filter(x=>/(portal|planta|puerta|bajo|ático|atico|escalera|bloque|vivienda|piso|\d+\s*[ºª]|\b\d+[a-z]\b)/i.test(x));
 const nameParts=parts.filter(x=>!homeParts.includes(x)&&/[a-záéíóúñ]{2,}/i.test(x)&&!/@/.test(x));
 name=nameParts.join(" ").trim();home=homeParts.join(" · ").trim();
 return{email,name,home,doubtful:!name||!home,raw:line.trim()}}
function parseNeighborText(text){const rows=[];
 String(text||"").split(/\r?\n/).forEach(line=>{if(!line.trim())return;
  const emails=line.match(new RegExp(EMAIL_RE.source,"gi"))||[];
  if(emails.length>1&&!/[a-záéíóúñ]{3,}\s+[a-záéíóúñ]{3,}/i.test(line.replace(new RegExp(EMAIL_RE.source,"gi"),""))){
    emails.forEach(e=>rows.push({email:e.toLowerCase(),name:"",home:"",doubtful:true,raw:e}));return}
  const r=parseNeighborLine(line);if(r)rows.push(r);else rows.push({email:"",name:"",home:"",doubtful:true,error:"Sin correo válido",raw:line.trim()})});
 return rows}
function rowsToNeighbors(rows){ // rows: array of cell arrays (Excel/CSV)
 const head=rows[0]?.map(x=>String(x||"").toLowerCase())||[];
 const idx=keys=>head.findIndex(h=>keys.some(k=>h.includes(k)));
 const iEmail=idx(["correo","email","e-mail","mail"]),iName=idx(["nombre","propietario","vecino","titular"]),
 iPortal=idx(["portal","bloque","escalera"]),iFloor=idx(["planta","piso"]),iDoor=idx(["puerta","letra"]),iHome=idx(["vivienda","domicilio","dirección","direccion"]);
 if(iEmail<0)return parseNeighborText(rows.map(r=>r.join(", ")).join("\n"));
 return rows.slice(1).filter(r=>r.some(x=>String(x||"").trim())).map(r=>{
  const email=String(r[iEmail]||"").trim().toLowerCase();
  const home=iHome>=0?String(r[iHome]||"").trim():[iPortal>=0?("Portal "+r[iPortal]):"",iFloor>=0?String(r[iFloor]):"",iDoor>=0?String(r[iDoor]):""].filter(x=>x&&!/undefined/.test(x)).join(" · ");
  const name=iName>=0?String(r[iName]||"").trim():"";
  return{email:EMAIL_RE.test(email)?email:"",name,home,doubtful:!name||!home,error:EMAIL_RE.test(email)?"":"Sin correo válido",raw:r.join(", ")}})}
function buildImportPreview(rows){const c=comm();const existing=new Map(S.neighbors.filter(n=>n.communityId===c.id&&n.email).map(n=>[n.email.toLowerCase(),n]));
 const seen=new Set();
 importPreview=rows.map(r=>{let status="new";
  if(!r.email)status="error";else if(seen.has(r.email))status="duplicate";else if(existing.has(r.email))status="update";
  if(r.email)seen.add(r.email);return{...r,status}});
 render()}
function importPreviewHtml(){const counts={new:0,update:0,duplicate:0,error:0};importPreview.forEach(r=>counts[r.status]++);
 const label={new:"Nuevo",update:"Ya existe: se actualiza",duplicate:"Duplicado en la lista",error:"Error"};
 return `<h3>Vista previa: ${counts.new} nuevos · ${counts.update} a actualizar · ${counts.duplicate} duplicados · ${counts.error} errores</h3>
 <div class="tablewrap"><table><tr><th>Correo</th><th>Nombre</th><th>Vivienda</th><th>Estado</th></tr>
 ${importPreview.map(r=>`<tr><td>${esc(r.email||r.raw)}</td><td>${esc(r.name||"—")}</td><td>${esc(r.home||"—")}</td><td><span class="pill ${r.status==="new"?"free":r.status==="error"?"reserved":"pending"}">${label[r.status]}</span>${r.doubtful&&r.status!=="error"?' <span class="muted">revisar: falta nombre o vivienda</span>':""}${r.error?' <span class="muted">'+esc(r.error)+"</span>":""}</td></tr>`).join("")}</table></div>
 <div class="row" style="margin-top:12px"><button class="green" onclick="confirmImport()">Confirmar importación e invitar a todos</button><button class="soft" onclick="importPreview=null;render()">Cancelar</button></div>
`}
function previewBulkText(){const rows=parseNeighborText($("bulkText").value);if(!rows.length)return toast("Pega primero la lista de correos");buildImportPreview(rows)}
function loadScript(src){return new Promise((res,rej)=>{const sc=document.createElement("script");sc.src=src;sc.onload=res;sc.onerror=rej;document.head.appendChild(sc)})}
async function previewBulkFile(){const f=$("bulkFile").files[0];if(!f)return toast("Elige primero el archivo");
 try{
  if(/\.csv$|\.txt$/i.test(f.name)){const text=await f.text();buildImportPreview(/\.csv$/i.test(f.name)?rowsToNeighbors(text.split(/\r?\n/).map(l=>l.split(/[;,]/))):parseNeighborText(text));return}
  if(/\.xlsx$|\.xls$/i.test(f.name)){await loadScript("https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js");
   const wb=XLSX.read(await f.arrayBuffer());const ws=wb.Sheets[wb.SheetNames[0]];
   buildImportPreview(rowsToNeighbors(XLSX.utils.sheet_to_json(ws,{header:1,defval:""})));return}
  if(/\.docx$/i.test(f.name)){await loadScript("https://unpkg.com/mammoth@1.8.0/mammoth.browser.min.js");
   const out=await mammoth.extractRawText({arrayBuffer:await f.arrayBuffer()});buildImportPreview(parseNeighborText(out.value));return}
  toast("Ese formato no se puede leer aquí. Guarda el archivo como CSV o pega los correos en la caja de arriba.");
 }catch(e){toast("No se pudo leer el archivo. Guárdalo como CSV o pega los correos en la caja de arriba.")}}
function confirmImport(){const c=comm();let added=0,updated=0;
 importPreview.forEach(r=>{if(r.status==="error"||r.status==="duplicate")return;
  const ex=S.neighbors.find(n=>n.communityId===c.id&&n.email&&n.email.toLowerCase()===r.email);
  if(ex){if(r.name)ex.name=r.name;if(r.home)ex.home=r.home;updated++}
  else{S.neighbors.push({id:uid(),communityId:c.id,name:r.name,home:r.home,email:r.email,mobile:r.mobile||"",inviteToken:uid()+uid(),status:"invited",invitedAt:Date.now()});added++}});
 importPreview=null;notice(c.id,"admin",`Alta masiva: ${added} vecinos invitados y ${updated} actualizados.`);
 render();toast(`Importados ${added} nuevos y ${updated} actualizados. Invitaciones listas para enviar.`)}
function addNeighbor(){const name=$("nName").value.trim(),home=$("nHome").value.trim();if(!name||!home)return toast("Pon nombre y vivienda");
 S.neighbors.push({id:uid(),communityId:currentId,name,home,email:$("nEmail").value.trim(),mobile:"",inviteToken:uid()+uid(),status:"invited",invitedAt:Date.now()});render();toast("Vecino añadido. Envíale su enlace personal")}
function deleteNeighbor(id){const n=S.neighbors.find(x=>x.id===id);if(!confirm("¿Borrar los datos de "+(n.name||n.email)+" ("+(n.home||"sin vivienda")+")? Perderá el acceso y sus reservas quedarán anonimizadas como «Vecino eliminado». Esta acción no se puede deshacer."))return;
 S.neighbors=S.neighbors.filter(x=>x.id!==id);S.waitlist=S.waitlist.filter(w=>!(w.communityId===currentId&&w.home===n.home));
 S.reservations.forEach(r=>{if(r.communityId===currentId&&r.home===n.home){r.name="Vecino eliminado";r.email="";r.paymentProof=null}});render();toast("Datos borrados")}
