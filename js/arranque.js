"use strict";
/* CommonNest arranque.js — Entrada en vivo, invitaciones, correo, arranque y accesibilidad. Orden de carga obligatorio: ver index.html. */

/* --- Entrada en vivo --- */
const _home=home,_createAdmin=createAdmin,_loginAdmin=loginAdmin,_logout=logout,_acceptInvite=acceptInvite;
home=function(){
 if(!LIVE)return _home();
 if(pendingAdminToken){
  const p=liveAdminPreview;
  if(!p){$("app").innerHTML=inviteStateHtml("admin");return}
  const mismatch=liveUser&&liveUser.email.toLowerCase()!==String(p.email||"").toLowerCase();
  $("app").innerHTML=`<section class="card"><div class="brandEntry">${brandLockup("admin-invite")}</div><h1>Acceso de administrador</h1>
  <p><b>${esc(p.firm_name||"Tu administración")}</b></p>
  ${mismatch?`<p class="muted">Hay otra sesión abierta (${esc(liveUser.email)}).</p><button class="soft" onclick="logout()">Salir y usar el correo invitado</button>`:""}
  <label>Tu nombre</label><input id="admName" value="${esc(p.full_name||"")}" placeholder="Nombre y apellidos">
  <label>Correo</label><input id="admEmail" type="email" value="${esc(p.email||"")}" disabled>
  ${liveUser&&!mismatch?"":`<label>Contraseña</label><input id="admPass" type="password" placeholder="Créala ahora o usa la de tu cuenta">`}
  <button class="green" onclick="acceptAdminInvite()" ${mismatch?"disabled":""}>${liveUser?"Entrar":"Crear contraseña y entrar"}</button>${legalLinksHtml()}</section>`;return}
 if(pendingInviteToken){
  const p=liveInvitePreview;
  if(!p){$("app").innerHTML=inviteStateHtml("vecino");return}
  $("app").innerHTML=`<section class="card"><div class="brandEntry">${brandLockup("invite-live")}</div><h1>Acceso de vecino</h1><p><b>${esc(p.community_name||"Tu comunidad")}</b></p>
  <p class="muted">Enlace personal de un solo uso.</p>
  ${liveUser&&p.email&&liveUser.email.toLowerCase()!==String(p.email).toLowerCase()?`<p class="muted">Hay otra sesión abierta (<b>${esc(liveUser.email||"")}</b>) y esta invitación es para <b>${esc(p.email)}</b>.</p><button class="soft" onclick="logout()">Salir y usar el correo invitado</button>`:liveUser?`<p class="muted">Sesión: <b>${esc(liveUser.email||"")}</b></p><button class="soft" onclick="logout()">Salir y usar otro correo</button>`:""}
  <label>Tu nombre</label><input id="iName" value="${esc(p.full_name||"")}" placeholder="Nombre y apellidos">
  <label>Vivienda</label><input id="iHome" value="${esc(p.home||"")}" placeholder="Portal, planta y puerta">
  <label>Móvil</label><input id="iMobile" type="tel" value="${esc(p.mobile||"")}" placeholder="600 000 000">
  <label>Correo</label><input id="iEmail" type="email" value="${esc(p.email||liveUser?.email||"")}" placeholder="tu@correo.es" ${liveUser?"disabled":""}>
  ${liveUser?"":`<label>Contraseña</label><input id="iPass" type="password" placeholder="La de tu cuenta; si es nueva, al menos 10 caracteres" autocomplete="current-password">`}
  <button class="green" onclick="acceptInvite()">Entrar a mi comunidad</button>${legalLinksHtml()}</section>`;return}
 $("app").innerHTML=`<section class="card brandHero">${brandLockup("login")}<p class="introLine">Reservas de sala y pádel con las normas de tu comunidad, pagos y justificantes en un solo sitio. Para administradores y vecinos.</p></section>
 <section class="card"><h2>Acceso administrador</h2>

 <label>Correo</label><input id="aEmail" type="email" placeholder="tu@correo.es">
 <label>Contraseña</label><input id="aPass" type="password" placeholder="Tu contraseña">
 <button class="green" onclick="loginAdmin()">Entrar</button><p class="accessNote">El acceso de administrador y vecino es por invitación.</p><div class="legalLinks"><button type="button" onclick="forgotPassword()">He olvidado mi contraseña</button></div>
 </section>
 <section class="card"><h2>¿Eres vecino?</h2><p>Entra desde tu <b>enlace de invitación</b>. Si ya tienes cuenta y olvidaste la contraseña, escribe tu correo arriba y pulsa «He olvidado mi contraseña».</p><button class="amber" onclick="enterNeighborDemo()">Entrar como vecino (temporal)</button><p class="muted">PRUEBA local: datos de ejemplo, sin contraseña y sin tocar datos reales.</p></section>${legalLinksHtml()}`;
};

/* ============================================================
   TEMPORAL PRUEBA — QUITAR ANTES DE MERGE A MAIN
   Botón «Entrar como vecino (temporal)»: demo 100% local.
   No usa Supabase, no guarda sesión y Salir vuelve al login.
   Para retirarlo: borrar este bloque y el botón en home().
   ============================================================ */
let neighborDemo=false,_demoBackup=null;
const _demoRender=render,_demoLogout=logout,_demoLoadLive=loadLive,_demoSaveSession=saveSession;
function demoToast(){toast("Modo PRUEBA: esto no se guarda ni toca datos reales")}
function enterNeighborDemo(){
 _demoBackup={S,role,currentId,currentNeighborId,tab,svcBoard,boardData};
 neighborDemo=true;
 const cid="demo-prueba",nid="demo-vecino";
 S=normalize({account:null,communities:[{id:cid,name:"Urbanización de prueba",color:"blue",managementMode:"auto",rules:"Normas de ejemplo para probar el portal de vecino.",zones:[
  {id:"demo-sala",name:"Sala común",type:"turns",fee:50,deposit:100,turns:[{id:"demo-manana",label:"Mañana",start:"10:00",end:"16:30"},{id:"demo-tarde",label:"Tarde",start:"17:30",end:"22:00"}]},
  {id:"demo-padel",name:"Pista pádel",type:"hourly",fee:4,deposit:0,openTime:"09:00",closeTime:"22:00",durationMin:90,durations:[60,90],billingMode:"monthly",turns:[]}]}],
 neighbors:[{id:nid,communityId:cid,name:"Vecino de prueba",home:"Portal 1 · 1º A",email:"",status:"joined"}],
 reservations:[],waitlist:[],blocks:[],notices:[{id:"demo-aviso",communityId:cid,to:"__mine__",text:"Aviso de ejemplo del modo PRUEBA.",read:false,createdAt:Date.now()}],
 monthlyAccounts:[],debtBlocks:[],serviceProviders:[],serviceContacts:[],serviceReviews:[],serviceMonths:[],boardAds:[]});
 svcBoard={communityId:cid,loading:false,data:{providers:[
  {id:"demo-fontanero",communityId:cid,name:"Fontanería Ejemplo",category:"Fontanería",phone:"600 000 001",whatsapp:"600000001",zone:"Barrio",note:"Profesional de ejemplo para ver la tarjeta.",fee:10,status:"active"},
  {id:"demo-pintor",communityId:cid,name:"Pintura Ejemplo",category:"Pintura",phone:"600 000 002",whatsapp:"600000002",zone:"Barrio",note:"Otro ejemplo local, sin datos reales.",fee:10,status:"active"},
  {id:"demo-empleada-1",communityId:cid,name:"María (ejemplo)",category:"Empleadas de hogar",phone:"600 000 011",whatsapp:"600000011",zone:"Barrio",note:"Limpieza y plancha · Lunes a viernes por las mañanas · Perfil de ejemplo, sin datos reales.",fee:0,status:"active"},
  {id:"demo-empleada-2",communityId:cid,name:"Carmen (ejemplo)",category:"Empleadas de hogar",phone:"600 000 012",whatsapp:"600000012",zone:"Barrio",note:"Cocina y cuidado de niños · Tardes · Perfil de ejemplo, sin datos reales.",fee:0,status:"active"},
  {id:"demo-empleada-3",communityId:cid,name:"Lucía (ejemplo)",category:"Empleadas de hogar",phone:"600 000 013",whatsapp:"600000013",zone:"Barrio",note:"Cuidado de mayores, interna o por horas · Perfil de ejemplo, sin datos reales.",fee:0,status:"active"}],
 reviews:[{id:"demo-review-empleada",contactId:"demo-contact-empleada",providerId:"demo-empleada-1",name:"Vecina de ejemplo",home:"Portal 2",rating:5,text:"Valoración de ejemplo.",status:"visible",createdAt:Date.now()},{id:"demo-review",contactId:"demo-contact",providerId:"demo-fontanero",name:"Vecina de ejemplo",home:"Portal 2",rating:5,text:"Valoración de ejemplo.",status:"visible",createdAt:Date.now()}],contacts:[],months:[]}};
 boardData={communityId:cid,loading:false,data:{manager:false,me:nid,ads:[
  {id:"demo-ad1",communityId:cid,authorId:"demo-otro",name:"Vecino de ejemplo",home:"Portal 3",kind:"vendo",category:"Mobiliario",title:"Mesa de ejemplo",description:"Anuncio local para probar el tablón.",price:40,phone:"600 000 003",whatsapp:"600000003",status:"active",expiresAt:Date.now()+30*86400000,createdAt:Date.now()},
  {id:"demo-ad2",communityId:cid,authorId:nid,name:"Vecino de prueba",home:"Portal 1 · 1º A",kind:"busco",category:"Garaje",title:"Busco plaza de garaje (ejemplo)",description:"Publicado en modo PRUEBA, no se guarda.",price:null,phone:"",whatsapp:"",status:"active",expiresAt:Date.now()+30*86400000,createdAt:Date.now()}]}};
 role="neighbor";currentId=cid;currentNeighborId=nid;adminInside=false;adminInternalView=null;selZone="demo-sala";tab="servicios";
 render();toast("PRUEBA local de vecino: Servicios y Tablón con datos de ejemplo");
}
function exitNeighborDemo(){
 neighborDemo=false;
 if(_demoBackup){S=_demoBackup.S;svcBoard=_demoBackup.svcBoard;boardData=_demoBackup.boardData;_demoBackup=null}
 role=null;currentId=null;currentNeighborId=null;adminInside=false;adminInternalView=null;tab="pendientes";render();
}
render=function(){_demoRender();if(neighborDemo){const app=$("app");if(app)app.insertAdjacentHTML("afterbegin",'<section class="card notice"><b>PRUEBA TEMPORAL</b> · Portal de vecino con datos de ejemplo locales. Nada se guarda ni toca datos reales. Pulsa <b>Salir</b> para volver al login.</section>')}};
logout=function(){if(neighborDemo)return exitNeighborDemo();return _demoLogout()};
loadLive=async function(){if(neighborDemo)return;return _demoLoadLive()};
saveSession=function(){if(neighborDemo)return;return _demoSaveSession()};
const _demoLiveErr=liveErr;
liveErr=function(e){if(neighborDemo){console.info("[CommonNest] PRUEBA temporal: error en vivo ignorado",e);return}return _demoLiveErr(e)};
["contactService","submitServiceReview","contactBoardAd","saveBoardAd","setBoardStatus","renewBoardAd","editBoardAd","saveBoardAlert","deleteBoardAlert","openBoardChat","loadBoardChat","sendBoardChat"].forEach(fn=>{
 const orig=window[fn];if(typeof orig==="function")window[fn]=function(){if(neighborDemo)return demoToast();return orig.apply(this,arguments)};
});
/* FIN TEMPORAL PRUEBA — QUITAR ANTES DE MERGE */

createAdmin=async function(){
 if(!LIVE)return _createAdmin();
 const name=$("aName").value.trim(),email=$("aEmail").value.trim().toLowerCase(),pass=$("aPass").value;
 if(!name||!email.includes("@")||pass.length<10)return toast("Pon nombre, correo válido y contraseña de al menos 10 caracteres");
 try{const{data,error}=await sb.auth.signUp({email,password:pass,options:{data:{full_name:name}}});
  if(error)throw error;
  if(!data.session){toast("Cuenta creada. Revisa tu correo para confirmarla y después entra aquí.");return}
  liveUser=data.session.user;navReady=false;
  await sb.from("profiles").upsert({id:liveUser.id,email,full_name:name});
  await loadLive();toast("Cuenta creada");
 }catch(e){liveErr(e)}
};
loginAdmin=async function(){
 if(!LIVE)return _loginAdmin();
 const email=$("aEmail").value.trim().toLowerCase(),pass=$("aPass").value;
 try{const{data,error}=await sb.auth.signInWithPassword({email,password:pass});
  if(error)throw error;liveUser=data.user;navReady=false;await loadLive();
 }catch(e){toast("Correo o contraseña incorrectos")}
};
logout=async function(){
 if(!LIVE)return _logout();
 const owner=liveUser?.id;try{await sb.auth.signOut()}catch(e){}
 clearNav(owner);navReady=false;liveUser=null;role=null;currentId=null;currentNeighborId=null;adminInside=false;S=normalize(emptyState());render();
 if(pendingInviteToken||pendingAdminToken)reloadInvitePreview();
};
async function signInOrCreateForInvite(email,pass,name){
 let{data,error}=await sb.auth.signInWithPassword({email,password:pass});
 if(!error&&data.session)return data;
 if(pass.length<10)throw new Error("Correo o contraseña incorrectos. Si todavía no tienes cuenta, crea una contraseña de al menos 10 caracteres.");
 ({data,error}=await sb.auth.signUp({email,password:pass,options:{data:{full_name:name}}}));
 if(error&&/already|registered|exists/i.test(error.message))throw new Error("Correo o contraseña incorrectos.");
 if(!error&&data.user&&Array.isArray(data.user.identities)&&!data.user.identities.length)throw new Error("Correo o contraseña incorrectos.");
 if(error)throw error;
 return data;
}
acceptInvite=async function(){
 if(!LIVE)return _acceptInvite();
 const name=$("iName").value.trim(),homeV=$("iHome").value.trim(),mobile=$("iMobile").value.trim();
 if(!name||!homeV)return toast("Pon tu nombre y tu vivienda");
 if(liveUser&&liveInvitePreview?.email&&liveUser.email.toLowerCase()!==liveInvitePreview.email.toLowerCase())
  return toast("Hay otra sesión abierta ("+liveUser.email+"). Pulsa Salir y abre tu enlace otra vez.");
 try{
  if(!liveUser){
   const email=$("iEmail").value.trim().toLowerCase(),pass=$("iPass").value;
   if(!email.includes("@")||!pass)return toast("Pon tu correo y tu contraseña");
   const data=await signInOrCreateForInvite(email,pass,name);
   if(!data.session){toast("Revisa tu correo para confirmar la cuenta y abre este enlace otra vez.");return}
   liveUser=data.session.user;
  }
  await liveRpc("accept_neighbor_invite",{p_token:pendingInviteToken,p_name:name,p_home:homeV,p_mobile:mobile});
  pendingInviteToken=null;liveInvitePreview=null;liveInvitePreviewState="none";
  stripInviteParams();
  tab="calendario";skipNavRestore=true;await loadLive();toast("Ya estás dentro de tu comunidad");
 }catch(e){liveErr(e)}
};

function clearAdminInvite(){pendingAdminToken=null;liveAdminPreview=null;liveAdminPreviewState="none";liveAdminPreviewState="none";stripInviteParams();render()}
async function acceptAdminInvite(){
 if(!pendingAdminToken||!liveAdminPreview)return toast("Este enlace ya no está activo");
 const name=$("admName").value.trim(),email=String(liveAdminPreview.email||"").trim().toLowerCase();
 if(!name)return toast("Pon tu nombre");
 if(liveUser&&liveUser.email.toLowerCase()!==email)return toast("Sal de la sesión actual y abre tu enlace otra vez");
 try{
  if(!liveUser){
   const pass=$("admPass").value;
   if(!pass)return toast("Pon tu contraseña");
   const data=await signInOrCreateForInvite(email,pass,name);
   if(!data.session){toast("Revisa tu correo para confirmar la cuenta y abre este enlace otra vez.");return}
   liveUser=data.session.user;
  }
  await liveRpc("accept_admin_invite",{p_token:pendingAdminToken,p_full_name:name});
  pendingAdminToken=null;liveAdminPreview=null;
  stripInviteParams();
  adminInside=false;tab="pendientes";skipNavRestore=true;await loadLive();toast("Ya estás dentro de tu administración");
 }catch(e){liveErr(e)}
}
/* --- Reservas en vivo: manda el servidor --- */
const _confirmReserve=confirmReserve,_decide=decide,_togglePaid=togglePaid,_toggleDeposit=toggleDeposit,
 _revoke=revokeReservation,_cancel=cancelReservation,_doAdminCancel=doAdminCancel,_markRefund=markRefundTransferred,
 _communityAct=communityAct,_communityActRange=communityActRange,_joinWait=joinWait,_joinWaitRange=joinWaitRange;
confirmReserve=function(){
 if(!LIVE)return _confirmReserve();
 const c=comm(),z=zone(),name=$("rName").value.trim();
 const homeV=currentNeighbor()?.home||$("rHome").value.trim();
 if(!name||!homeV)return toast("Pon tu nombre y vivienda");
 const debt=debtStatus(c,homeV);
 if(debt.blocked)return toast("No puedes reservar hasta ponerte al día: debes "+money(debt.totalDue)+" de meses anteriores. "+debt.reason);
 const eventType=$("rEventType")?$("rEventType").value:"particular";
 const guests=$("rGuests")?+$("rGuests").value||0:0;
 const hourly=z.type==="hourly";
 liveAction(async()=>{
  const payload={p_zone:z.id,p_turn:hourly?null:pendingTurn,p_date:selDate,
   p_name:name,p_home:homeV,p_reason:$("rReason").value.trim(),
   p_start_time:hourly?pendingRange.start:null,p_guests:guests,
   p_duration_minutes:hourly?selDuration:null,p_event_type:eventType};
  const sig=JSON.stringify(payload);
  let idem=null;try{idem=JSON.parse(sessionStorage.getItem("cnReserveIdem")||"null")}catch(_){}
  if(!idem||idem.sig!==sig){idem={sig,key:crypto.randomUUID()};try{sessionStorage.setItem("cnReserveIdem",JSON.stringify(idem))}catch(_){}}
  await liveRpc("create_reservation_idempotent",{p_key:idem.key,...payload});
  try{sessionStorage.removeItem("cnReserveIdem")}catch(_){}
  closeModal();selStart=null;tab="mis";
 },z.billingMode==="monthly"?"Solicitud registrada. Si se confirma, la cuota se sumará a tu cuenta mensual.":"Solicitud registrada. Revisa su estado en Reservas y tus avisos.");
};
decide=function(id,status){
 if(!LIVE)return _decide(id,status);
 liveAction(()=>liveRpc("adjudicate_reservation",{p_reservation:id,p_approve:status==="confirmed"}),
  status==="confirmed"?"Visto bueno dado":"No autorizado");
};
togglePaid=function(id){
 if(!LIVE)return _togglePaid(id);
 const r=S.reservations.find(x=>x.id===id);
  liveAction(()=>liveRpc("set_reservation_payment_expected",{p_reservation:id,p_expected_paid:!!r.paid,p_paid:!r.paid}),
  r.billingMode==="monthly"?(r.paid?"Fianza desmarcada":"Fianza confirmada: reserva confirmada")
   :(r.paid?"Pago desmarcado":"Pago confirmado: reserva confirmada"));
};
toggleDeposit=function(id){
 if(!LIVE)return _toggleDeposit(id);
 const r=S.reservations.find(x=>x.id===id);
 liveAction(()=>liveRpc("set_deposit_returned_expected",{p_reservation:id,p_expected:!!r.depositReturned,p_returned:!r.depositReturned}));
};
revokeReservation=function(id){
 if(!LIVE)return _revoke(id);
 if(!confirm("¿Revocar tu solicitud? Todavía no está confirmada, no se te cobra nada."))return;
 liveAction(()=>liveRpc("cancel_reservation",{p_reservation:id}),"Solicitud revocada");
};
cancelReservation=function(id){
 if(!LIVE)return _cancel(id);
 if(role==="admin")return openAdminCancel(id);
 const r=S.reservations.find(x=>x.id===id);
 if(r&&["pending","waiting_margin","standby"].includes(r.status))return revokeReservation(id);
 const c=S.communities.find(x=>x.id===r.communityId);
 const rf=c?refundCalc(c,r):{full:true};
 const msg=r.billingMode==="monthly"
  ?(rf.full?"La cuota "+money(r.fee)+" se quita de tu cuenta mensual"+(r.paid&&r.deposit?" y se devuelve la fianza "+money(r.deposit):"")+"."
    :"La cuota "+money(r.fee)+" se mantiene en tu cuenta mensual por anulación fuera de plazo"+(r.paid&&r.deposit?"; se devuelve la fianza "+money(r.deposit):"")+".")
  :"Se aplicará la norma de devolución de tu comunidad.";
 if(!confirm("¿Anular esta reserva? "+msg))return;
 liveAction(()=>liveRpc("cancel_reservation",{p_reservation:id}),"Reserva anulada");
};
doAdminCancel=async function(id){
 if(!LIVE)return _doAdminCancel(id);
 const choice=document.querySelector('input[name="admRefund"]:checked')?.value||"all";
 const reason=$("admCancelReason")?$("admCancelReason").value.trim():"";
 closeModal();
 let ok=false,msg="Reserva cancelada por el administrador";
 await liveAction(async()=>{
  const rows=await liveRpc("admin_cancel_reservation",{p_reservation:id,p_refund_choice:choice,p_reason:reason});
  const row=Array.isArray(rows)?rows[0]:rows;
  const total=row?Math.round(((+row.refund_fee||0)+(+row.refund_deposit||0))*100)/100:0;
  msg=total>0?"Reserva cancelada. Devolución de "+money(total)+" registrada en Cuentas > Devoluciones pendientes":"Reserva cancelada. Sin devolución pendiente";
  ok=true;
 });
 if(ok)toast(msg);
};
markRefundTransferred=function(id,done=true){
 if(!LIVE)return _markRefund(id,done);
 const r=S.reservations.find(x=>x.id===id);if(!r||refundTotal(r)<=0)return;
 if(done&&!confirm("¿Marcar como hecha la transferencia de "+money(refundTotal(r))+" a "+(r.name||r.home)+"?\nCuota "+money(r.refundFee)+" · Fianza "+money(r.refundDeposit)))return;
 liveAction(()=>liveRpc("mark_refund_transferred",{p_reservation:id,p_done:done}),
  done?"Transferencia de devolución marcada como hecha":"Devolución vuelta a pendientes");
};
communityAct=function(zid,tid){
 if(!LIVE)return _communityAct(zid,tid);
 const title=prompt("Nombre del acto comunitario:","Acto comunitario");if(!title)return;
 liveAction(()=>liveRpc("create_community_act",{p_zone:zid,p_turn:tid,p_date:selDate,p_title:title}),
  "Acto comunitario registrado con preferencia");
};
communityActRange=function(){
 if(!LIVE)return _communityActRange();
 const z=zone();if(!selStart)return;
 const title=prompt("Nombre del acto comunitario:","Acto comunitario");if(!title)return;
 const start=selStart,dur=selDuration;selStart=null;
 liveAction(()=>liveRpc("create_community_act",{p_zone:z.id,p_turn:null,p_date:selDate,p_title:title,
  p_start_time:start,p_duration_minutes:dur}),"Acto comunitario registrado con preferencia");
};
async function liveJoinWait(tid,start,end){
 const c=comm(),z=zone();const d=currentDebtStatus(c);
 if(d.blocked)return toast("No puedes reservar ni apuntarte a la lista de espera hasta ponerte al día: debes "+money(d.totalDue)+" de meses anteriores. "+d.reason);
 const homeV=currentNeighbor()?.home||prompt("Tu vivienda para la lista de espera:","");
 if(!homeV)return;
 liveAction(async()=>{const{error}=await sb.from("waitlist").insert({community_id:currentId,zone_id:z.id,
   turn_id:tid,user_id:liveUser.id,home:homeV,date:selDate,start_time:start||null,end_time:end||null});
   if(error)throw error},"Apuntado a la lista de espera");
}
joinWait=function(tid){if(!LIVE)return _joinWait(tid);liveJoinWait(tid,null,null)};
joinWaitRange=function(start,end){if(!LIVE)return _joinWaitRange(start,end);liveJoinWait(null,start,end)};

/* --- Cuenta mensual y bloqueo en vivo: manda el servidor --- */
const _closeMonthlyAccount=closeMonthlyAccount,_closeEndedMonthlyAccounts=closeEndedMonthlyAccounts,
 _setMonthlyAccountPayment=setMonthlyAccountPayment,_setHomeDebtBlock=setHomeDebtBlock;
closeMonthlyAccount=function(id){
 if(!LIVE)return _closeMonthlyAccount(id);
 const a=accountById(id);if(!a||a.status!=="open")return;
 if(!confirm("¿Cerrar la cuenta mensual de "+a.home+" ("+periodName(a.period)+") por "+money(accountTotal(a))+"?\nSe pedirá el total al vecino y ya no se sumarán más reservas a esta cuenta."))return;
 liveAction(()=>liveRpc("close_monthly_account",{p_account:id}),"Cuenta mensual cerrada");
};
closeEndedMonthlyAccounts=function(){
 if(!LIVE)return _closeEndedMonthlyAccounts();
 const c=comm();const current=periodOf(dk(new Date()));
 const n=(S.monthlyAccounts||[]).filter(a=>a.communityId===c.id&&a.status==="open"&&a.period<current).length;
 if(!n)return toast("No hay cuentas de meses terminados por cerrar");
 if(!confirm("¿Cerrar "+n+" cuenta(s) mensual(es) de meses terminados? Se avisará a cada vivienda del total a pagar."))return;
 liveAction(()=>liveRpc("close_monthly_accounts",{p_community:c.id,p_period:null}),
  "Cuentas de meses terminados cerradas");
};
setMonthlyAccountPayment=function(id,paid){
 if(!LIVE)return _setMonthlyAccountPayment(id,paid);
 const a=accountById(id);if(!a)return;
 if(paid&&a.status!=="closed")return toast("Primero hay que cerrar la cuenta mensual");
 if(!paid&&(a.status!=="paid"||accountAmountDue(a)<=0))return toast("Esta cuenta no tiene un pago confirmado que desmarcar");
 if(!confirm(paid?"¿Confirmar que "+a.home+" ha pagado el total de "+periodName(a.period)+": "+money(accountAmountDue(a))+"?"
   :"¿Desmarcar el pago de "+a.home+" ("+periodName(a.period)+")? Volverán a constar "+money(accountAmountDue(a))+" pendientes."))return;
 liveAction(()=>liveRpc("set_monthly_account_payment",{p_account:id,p_paid:paid}),
  paid?"Pago del total confirmado":"Pago desmarcado");
};
setHomeDebtBlock=function(cid,home,blocked){
 if(!LIVE)return _setHomeDebtBlock(cid,home,blocked);
 const c=S.communities.find(x=>x.id===cid);if(!c)return;
 let reason="";
 if(blocked){
  const d=debtStatus(c,home);
  reason=prompt("Motivo del bloqueo para "+home+":","Impago de meses anteriores");
  if(reason===null)return;
  if(!confirm("¿Bloquear las reservas de "+home+" hasta que se ponga al día? No podrá hacer reservas nuevas.\nDebe "+money(d.totalDue)+" de meses anteriores."))return;
 }else if(!confirm("¿Levantar el bloqueo de reservas de "+home+"?"))return;
 liveAction(()=>liveRpc("set_home_debt_block",{p_community:cid,p_home:home,p_blocked:blocked,p_reason:reason||""}),
  blocked?"Reservas bloqueadas para "+home:"Bloqueo levantado para "+home);
};

/* --- Invitaciones en vivo: enlace personal de un uso --- */
async function freshInviteLink(n){
 const token=await liveRpc("create_neighbor_invite",{p_member:n.id});
 if(!token||typeof token!=="string")throw new Error("No se pudo crear el enlace de invitación. Inténtalo otra vez.");
 n.inviteToken=token;return inviteLinkFor(n);
}
const _copyInvite=copyNeighborInvite,_deleteNeighbor=deleteNeighbor;
copyNeighborInvite=async function(id){
 if(!LIVE)return _copyInvite(id);
 const n=S.neighbors.find(x=>x.id===id);
 try{const link=await freshInviteLink(n);
  try{await navigator.clipboard.writeText(link);toast("Enlace de invitación copiado")}
  catch(e){prompt("Copia el enlace de invitación:",link)}
 }catch(e){liveErr(e)}
};
/* WhatsApp: nunca navegar fuera de CommonNest ni abrir pestañas en blanco.
   Primero se crea el enlace nuevo y después se enseña un botón real para
   pulsar: así el navegador no bloquea la apertura tras la espera y en el
   móvil se abre la app de WhatsApp. */
let pendingInviteShare=null;
function normalizeWhatsAppPhone(raw){
 let d=String(raw||"").replace(/[^0-9+]/g,"");
 if(d.startsWith("+"))d=d.slice(1);
 if(d.startsWith("00"))d=d.slice(2);
 d=d.replace(/[^0-9]/g,"");
 if(/^[67][0-9]{8}$/.test(d))return "34"+d;
 if(/^34[67][0-9]{8}$/.test(d))return d;
 if(d.length===9)return "";
 if(/^[1-9][0-9]{7,14}$/.test(d)&&!d.startsWith("34"))return d;
 return "";
}
function whatsappInviteUrl(n,msg){
 const phone=normalizeWhatsAppPhone(n&&n.mobile);
 return phone
  ? "https://api.whatsapp.com/send?phone="+phone+"&text="+encodeURIComponent(msg)
  : "https://wa.me/?text="+encodeURIComponent(msg);
}
async function copyInviteMessage(){
 if(!pendingInviteShare)return;
 try{await navigator.clipboard.writeText(pendingInviteShare.msg);toast("Mensaje copiado: pégalo en WhatsApp")}
 catch(e){prompt("Copia el mensaje completo:",pendingInviteShare.msg)}
}
async function shareInviteMessage(){
 if(!pendingInviteShare)return;
 if(navigator.share){
  try{await navigator.share({text:pendingInviteShare.msg});return}
  catch(e){if(e&&e.name==="AbortError")return}
 }
 copyInviteMessage();
}
function showWhatsAppInvite(n,c,msg){
 const phone=normalizeWhatsAppPhone(n.mobile);
 const url=whatsappInviteUrl(n,msg);
 pendingInviteShare={msg,url};
 $("modal").innerHTML=`<div class="modal" onclick="if(event.target===this)closeModal()"><div class="sheet">
  <div class="row"><h2 class="grow">Invitar por WhatsApp</h2><button class="soft headbtn" onclick="closeModal()">✕ Cerrar</button></div>
  <p>${phone?"Pulsa el botón y WhatsApp se abrirá con el mensaje listo para enviar a <b>"+esc(n.name||n.home||"este vecino")+"</b>.":"Este vecino no tiene un móvil válido guardado. Comparte o copia el mensaje completo y elige tú el contacto en WhatsApp."}</p>
  <label>Mensaje preparado</label>
  <textarea id="waInviteText" rows="5" readonly>${esc(msg)}</textarea>
  <div class="row">
   <a class="btn green" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${phone?"Abrir WhatsApp":"Abrir WhatsApp y elegir contacto"}</a>
   <button class="soft" onclick="shareInviteMessage()">Compartir</button>
   <button class="soft" onclick="copyInviteMessage()">Copiar mensaje</button>
  </div>
  <p class="muted">CommonNest queda abierto en esta pestaña. El enlace es nuevo: el anterior ya no vale.</p>
 </div></div>`;
}
async function sendNeighborInvite(id,channel){
 const n=S.neighbors.find(x=>x.id===id),c=comm();
 if(!n||!c){toast("No se ha encontrado ese vecino. Recarga la página e inténtalo otra vez.");return}
 if(!LIVE){const msg=inviteMessage(n,c);
  if(channel==="mail")location.href="mailto:"+n.email+"?subject="+encodeURIComponent("Tu enlace para reservar en "+c.name)+"&body="+encodeURIComponent(msg);
  else showWhatsAppInvite(n,c,msg);
  return}
 try{await freshInviteLink(n);const msg=inviteMessage(n,c);
  if(channel==="mail"){location.href="mailto:"+n.email+"?subject="+encodeURIComponent("Tu enlace para reservar en "+c.name)+"&body="+encodeURIComponent(msg);
   toast("Enlace nuevo preparado: el anterior ya no vale")}
  else showWhatsAppInvite(n,c,msg);
 }catch(e){liveErr(e)}
}
deleteNeighbor=function(id){
 if(!LIVE)return _deleteNeighbor(id);
 const n=S.neighbors.find(x=>x.id===id);
 if(!confirm("¿Borrar los datos de "+(n.name||n.email)+"? Sus reservas quedarán anonimizadas."))return;
 liveAction(async()=>{
  const own=S.reservations.filter(r=>r.communityId===currentId&&r.home===n.home&&r.paymentProof);
  for(const r of own){
   const rows=await liveRpc("delete_payment_proof",{p_reservation:r.id});
   const row=Array.isArray(rows)?rows[0]:rows;
   if(row?.old_storage_path){
    const{error:proofErr}=await sb.storage.from(PROOF_BUCKET).remove([row.old_storage_path]);
    if(proofErr)throw proofErr;
   }
  }
  const{error:e1}=await sb.from("reservations").update({neighbor_name:"Vecino eliminado",email:""})
    .eq("community_id",currentId).eq("home",n.home);if(e1)throw e1;
  const{error:e2}=await sb.from("community_members").delete().eq("id",id);if(e2)throw e2;
 },"Datos borrados");
};

/* --- Resto de cambios del administrador: se guardan en el servidor --- */
["saveSettings","saveZone","addZone","deleteZone","addTurn","deleteTurn",
 "applyHourExtra","removeHourExtra","addNeighbor","confirmImport","saveSub","setCommunityColor",
 "blockDay","blockTurn","unblock","blockRange","unblockRange","clickExtraHour"]
.forEach(name=>{const orig=window[name];if(typeof orig!=="function")return;
 window[name]=async function(...args){
  if(!LIVE)return orig(...args);
  const before=JSON.stringify(S);
  const r=orig(...args);
  if(JSON.stringify(S)===before)return r;
  try{await syncAll();await loadLive()}
  catch(e){liveErr(e);try{await loadLive()}catch(_){}}
  return r;
 }});


/* --- Correo automático (v4.10): invitaciones y avisos ---
   La app solo pide el envío; la clave del servicio de correo vive
   como secreto en el servidor, nunca en esta app ni en pantalla.
   Si el correo automático aún no está activado, se ofrece el
   envío manual de siempre (copiar enlace / WhatsApp). */
let lastEmailFlush=0;
async function emailAccessToken(forceRefresh=false){
 let{data}=await sb.auth.getSession();
 let session=data?.session||null;
 const exp=session?.expires_at?session.expires_at*1000:0;
 if(forceRefresh||!session||exp<Date.now()+60000){
  try{
   const r=await sb.auth.refreshSession();
   if(r.data?.session)session=r.data.session;
   else if(!session||exp<Date.now())session=null;
  }catch(e){if(!session||exp<Date.now())session=null}
 }
 return session?.access_token||"";
}
async function callEmailFunction(body,retried=false){
 // Llamada directa distinguiendo puerta (Verify JWT) de error
 // interno de la función, con refresco de sesión y un reintento.
 const token=await emailAccessToken(false);
 if(!token)throw new Error("Tu sesión ha caducado: sal y vuelve a entrar como administrador");
 let res;
 try{
  res=await fetch(liveUrl()+"/functions/v1/enviar-correos",{
   method:"POST",
   headers:{"Content-Type":"application/json","apikey":APP_CONFIG.publicKey,"Authorization":"Bearer "+token,"x-client-info":"commonnest-web"},
   body:JSON.stringify(body)});
 }catch(e){throw new Error("No se pudo contactar con la función de correo (revisa tu conexión)")}
 let data=null;try{data=await res.json()}catch(e){}
 if(res.ok&&!(data&&data.ok===false))return data;
 const detail=(data&&data.error)||"",code=(data&&data.code)||"";
 if(res.status===401&&code==="auth"){
  if(!retried){
   const fresh=await emailAccessToken(true);
   if(fresh&&fresh!==token)return callEmailFunction(body,true);
  }
  throw new Error("Tu sesión ha caducado: sal y vuelve a entrar como administrador");
 }
 if(res.status===401)throw new Error("No se pudo enviar el correo. Sal y vuelve a entrar; si sigue, copia el enlace y envíalo por WhatsApp.");
 if(res.status===404)throw new Error("El correo automático no está disponible. Copia el enlace y envíalo por WhatsApp.");
 if(res.status===501)throw new Error("El correo automático no está disponible. Copia el enlace y envíalo por WhatsApp.");
 throw new Error("No se pudo enviar el correo. Copia el enlace y envíalo por WhatsApp.");
}
async function flushEmails(){
 if(!LIVE||!liveUser)return;
 const now=Date.now();if(now-lastEmailFlush<60000)return;lastEmailFlush=now;
 try{await callEmailFunction({action:"flush"})}
 catch(e){console.info("[CommonNest] Correo:",e.message)}
}
async function sendInviteEmail(id){
 const n=S.neighbors.find(x=>x.id===id),c=comm();
 if(!n||!n.email)return toast("Este vecino no tiene correo: copia su enlace y envíalo por WhatsApp");
 if(!LIVE){location.href="mailto:"+n.email+"?subject="+encodeURIComponent("Tu enlace para reservar en "+c.name)+"&body="+encodeURIComponent(inviteMessage(n,c));return}
 toast("Enviando invitación a "+n.email+"…");
 try{
  await callEmailFunction({action:"invite",member_id:id,app_url:location.href.split(/[?#]/)[0]});
  toast("Invitación enviada a "+n.email);
  await loadLive();
 }catch(e){
  console.warn(e);
  toast(friendlyError(e,"No se envió el correo. Copia el enlace y envíalo por WhatsApp."));
 }
}
async function sendAllInviteEmails(){
 const c=comm();
 const pending=S.neighbors.filter(n=>n.communityId===c.id&&n.status!=="joined"&&n.email);
 if(!pending.length)return toast("No hay invitaciones pendientes con correo");
 if(!confirm("Enviar la invitación por correo a "+pending.length+" vecino(s)?"))return;
 let ok=0,lastErr="";
 for(const n of pending){
  try{await callEmailFunction({action:"invite",member_id:n.id,app_url:location.href.split(/[?#]/)[0]});ok++}
  catch(e){console.warn(e);lastErr=e.message}
 }
 toast(ok?("Invitaciones enviadas: "+ok+" de "+pending.length):("No se envió ninguna: "+lastErr));
 if(ok)await loadLive();
}

/* Refresco al volver a la pestaña: no trabajar con datos obsoletos */
let lastLiveRefresh=Date.now();
document.addEventListener("visibilitychange",()=>{
 if(document.visibilityState!=="visible"||!LIVE||!liveUser||liveBusy)return;
 if(Date.now()-lastLiveRefresh<30000)return;
 if(document.querySelector("#modal .modal, #rulesModal .modal"))return;
 lastLiveRefresh=Date.now();loadLive().catch(()=>{});
});
window.addEventListener("focus",()=>document.dispatchEvent(new Event("visibilitychange")));
/* --- Arranque --- */
function inviteStateHtml(kind){
 const admin=kind==="admin";
 const state=admin?liveAdminPreviewState:liveInvitePreviewState;
 if(state==="loading")return `<section class="card"><div class="brandEntry">${brandLockup(admin?"admin-invite":"invite-live")}</div><h1>Abriendo tu invitación…</h1><p class="muted">Un momento, estamos comprobando tu enlace personal.</p></section>`;
 if(state==="error")return `<section class="card"><div class="brandEntry">${brandLockup(admin?"admin-invite":"invite-live")}</div><h1>No se ha podido comprobar tu invitación</h1><p>Puede ser un fallo de conexión. Tu enlace sigue guardado: pulsa Reintentar y no tendrás que pedir otro.</p><button class="green" onclick="reloadInvitePreview()">Reintentar</button><button class="soft" onclick="${admin?"clearAdminInvite()":"clearInvite()"}">Ir al inicio</button></section>`;
 return `<section class="card"><div class="brandEntry">${brandLockup(admin?"admin-invalid":"invite-invalid")}</div><h1>Enlace no válido o ya usado</h1><p>Este enlace de invitación ya no está activo. Pide a ${admin?"CommonNest":"administración"} que te lo reenvíe.</p><button class="green" onclick="${admin?"clearAdminInvite()":"clearInvite()"}">Ir al inicio</button></section>`;
}
async function reloadInvitePreview(){
 if(pendingAdminToken){
  liveAdminPreviewState="loading";S=normalize(emptyState());render();
  try{const rows=await liveRpc("admin_invite_preview",{p_token:pendingAdminToken});
   liveAdminPreview=Array.isArray(rows)?rows[0]||null:rows;
   liveAdminPreviewState=liveAdminPreview?"ok":"invalid";
  }catch(e){liveAdminPreview=null;liveAdminPreviewState="error";console.error("[CommonNest]",e)}
  render();return;
 }
 if(pendingInviteToken){
  liveInvitePreviewState="loading";S=normalize(emptyState());render();
  try{const rows=await liveRpc("invite_preview",{p_token:pendingInviteToken});
   liveInvitePreview=Array.isArray(rows)?rows[0]||null:rows;
   liveInvitePreviewState=liveInvitePreview?"ok":"invalid";
  }catch(e){liveInvitePreview=null;liveInvitePreviewState="error";console.error("[CommonNest]",e)}
  render();
 }
}
async function boot(){
 if(!LIVE){restoreSession();if(currentId)selZone=comm()?.zones[0]?.id;render();return}
 normalizeInviteUrl();
 if(pendingInviteToken||pendingAdminToken){S=normalize(emptyState());render()}
 try{
  if(!window.supabase)throw new Error("No se pudo cargar la conexión. Revisa tu conexión a internet y recarga.");
  sb=window.supabase.createClient(liveUrl(),APP_CONFIG.publicKey,
   {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const{data}=await sb.auth.getSession();
  liveUser=data.session?.user||null;
  passwordRecovery=/type=recovery/.test(location.hash||"");
  if(passwordRecovery&&liveUser){S=normalize(emptyState());renderPasswordRecovery();return}
  if(passwordRecovery&&!liveUser){S=normalize(emptyState());render();toast("El enlace de recuperación no es válido o ha caducado. Pide otro desde «He olvidado mi contraseña».");return}
  if(pendingAdminToken||pendingInviteToken){await reloadInvitePreview();return}
  if(liveUser)await loadLive();
  else{S=normalize(emptyState());render()}
 }catch(e){
  if(pendingAdminToken||pendingInviteToken){
   if(pendingAdminToken)liveAdminPreviewState="error";else liveInvitePreviewState="error";
   S=normalize(emptyState());render();return;
  }
  liveErr(e);S=normalize(emptyState());render()}
}
boot();

/* --- Fase 2: accesibilidad (etiquetas, modales, calendario, foco) --- */
(function(){
 let lastFocus=null,uidN=0;
 const FOCUSABLE='a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
 function autoComplete(el){
  if(el.getAttribute('autocomplete'))return;
  const id=(el.id||'').toLowerCase(),type=(el.type||'').toLowerCase(),ph=(el.placeholder||'').toLowerCase();
  let v='';
  if(type==='email'||/email|correo/.test(id))v='email';
  else if(type==='password')v=/newpass|ipass|admpass|apass/.test(id)&&!/login/.test(document.body.textContent.slice(0,0))?(id==='apass'?'current-password':'new-password'):'current-password';
  else if(type==='tel'||/mobile|movil|phone|telefono/.test(id))v='tel';
  else if(/name|nombre/.test(id))v='name';
  else if(/iban/.test(id))v='off';
  else if(/home|vivienda|piso/.test(id))v='street-address';
  if(v)el.setAttribute('autocomplete',v);
 }
 function enhanceLabels(root){
  (root||document).querySelectorAll('label').forEach(lb=>{
   if(lb.htmlFor)return;
   let el=lb.querySelector('input,select,textarea');
   if(!el){const n=lb.nextElementSibling;if(n){el=/INPUT|SELECT|TEXTAREA/.test(n.tagName)?n:(n.querySelector?n.querySelector('input,select,textarea'):null)}}
   if(el){if(!el.id)el.id='fld-'+(++uidN);lb.htmlFor=el.id}
  });
  (root||document).querySelectorAll('input,select,textarea').forEach(el=>{
   autoComplete(el);
   if(el.type==='hidden'||el.type==='checkbox'||el.type==='radio'||el.type==='file')return;
   if(!el.id)el.id='fld-'+(++uidN);
   if(!document.querySelector('label[for="'+CSS.escape(el.id)+'"]')&&!el.getAttribute('aria-label')&&!el.closest('label')){
    const t=el.placeholder||el.name||el.id;el.setAttribute('aria-label',t);
   }
  });
 }
 function stateText(el){
  const c=el.className||'',t=(el.getAttribute('title')||'').trim();
  if(t)return t;
  if(/\bfree\b/.test(c))return 'libre';
  if(/\bpending\b/.test(c))return 'pendiente';
  if(/\breserved\b/.test(c))return 'reservado';
  if(/\bblocked\b/.test(c))return 'bloqueado';
  if(/\bpast\b/.test(c))return 'pasado';
  return '';
 }
 function enhanceCalendar(root){
  (root||document).querySelectorAll('.day,.miniCalDay,.hourbtn').forEach(el=>{
   if(el.getAttribute('aria-label'))return;
   const txt=(el.textContent||'').replace(/\s+/g,' ').trim(),st=stateText(el);
   if(txt)el.setAttribute('aria-label',txt+(st?', '+st:''));
   if(el.disabled)el.setAttribute('aria-disabled','true');
  });
  (root||document).querySelectorAll('button').forEach(el=>{
   if(!el.getAttribute('aria-label')&&!(el.textContent||'').trim()&&el.title)el.setAttribute('aria-label',el.title);
  });
 }
 function enhanceModal(box){
  if(!box||!box.innerHTML.trim())return;
  const sheet=box.querySelector('.sheet')||box.firstElementChild;
  if(!sheet||sheet.dataset.a11y)return;
  sheet.dataset.a11y='1';
  sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');
  const h=sheet.querySelector('h1,h2,h3');
  if(h){if(!h.id)h.id='dlg-title-'+(++uidN);sheet.setAttribute('aria-labelledby',h.id);h.setAttribute('tabindex','-1')}
  if(!lastFocus||!document.contains(lastFocus))lastFocus=document.activeElement;
  enhanceLabels(sheet);enhanceCalendar(sheet);
  const first=sheet.querySelector('input:not([type=hidden]),select,textarea')||h||sheet.querySelector(FOCUSABLE);
  setTimeout(()=>{try{first&&first.focus({preventScroll:true})}catch(e){first&&first.focus()}},30);
 }
 function closeBox(box){
  if(!box||!box.innerHTML.trim())return false;
  box.innerHTML='';
  if(lastFocus&&document.contains(lastFocus)){try{lastFocus.focus({preventScroll:true})}catch(e){lastFocus.focus()}}
  lastFocus=null;return true;
 }
 document.addEventListener('keydown',e=>{
  const open=['modal','rulesModal'].map(id=>document.getElementById(id)).filter(b=>b&&b.innerHTML.trim());
  if(!open.length)return;
  const box=open[open.length-1];
  if(e.key==='Escape'){e.preventDefault();closeBox(box);return}
  if(e.key!=='Tab')return;
  const sheet=box.querySelector('.sheet')||box;
  const items=[...sheet.querySelectorAll(FOCUSABLE)].filter(el=>el.offsetParent!==null||el===document.activeElement);
  if(!items.length)return;
  const first=items[0],last=items[items.length-1];
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
 },true);
 document.addEventListener('focusin',e=>{
  const inModal=e.target.closest&&e.target.closest('#modal,#rulesModal');
  if(!inModal&&e.target!==document.body)lastFocus=e.target;
 },true);
 // Restaurar foco tras re-render si el elemento enfocado desaparece
 let focusKey=null;
 document.addEventListener('focusin',e=>{const el=e.target;focusKey=el.id?('#'+el.id):null},true);
 try{const _cm=closeModal;closeModal=function(){const b=document.getElementById('modal');if(b&&b.innerHTML.trim()){closeBox(b)}else _cm()}}catch(e){}
 try{const _crm=closeRulesModal;closeRulesModal=function(){const b=document.getElementById('rulesModal');if(b&&b.innerHTML.trim()){closeBox(b)}else _crm()}}catch(e){}
 const obs=new MutationObserver(()=>{
  enhanceLabels(document);enhanceCalendar(document);
  ['modal','rulesModal'].forEach(id=>enhanceModal(document.getElementById(id)));
  if(focusKey&&document.activeElement===document.body&&!document.querySelector('#modal .sheet,#rulesModal .sheet')){
   const el=document.querySelector(focusKey);if(el&&el.offsetParent!==null){/* no robar foco tras render completo salvo que siga existiendo el mismo control */try{el.focus({preventScroll:true})}catch(e){}}
  }
 });
 obs.observe(document.body,{childList:true,subtree:true});
 enhanceLabels(document);enhanceCalendar(document);
})();
