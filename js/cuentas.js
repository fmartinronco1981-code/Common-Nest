"use strict";
/* CommonNest cuentas.js — Cuenta mensual, deuda y justificantes mensuales. Orden de carga obligatorio: ver index.html. */
function accountById(id){return (S.monthlyAccounts||[]).find(a=>a.id===id)||null}
function accountItems(a){return S.reservations.filter(r=>r.monthlyAccountId===a.id&&
 (["confirmed","awaiting_payment"].includes(r.status)||(r.status==="cancelled"&&r.monthlyRetained)))}
function accountTotal(a){return round2(accountItems(a).filter(r=>!r.monthlyPaidAt)
 .reduce((sum,r)=>sum+(+r.monthlyAmount||0),0))}
function accountAmountDue(a){return a.status==="open"?accountTotal(a):round2(a.amountDue)}
function ensureMonthlyAccountLocal(r){
 if(!r||r.billingMode!=="monthly"||(+r.monthlyAmount||0)<=0)return null;
 const existing=accountById(r.monthlyAccountId);
 if(existing)return existing;
 const period=periodOf(r.date),hk=homeKey(r.home);
 let a=(S.monthlyAccounts||[]).find(x=>x.communityId===r.communityId&&x.homeKey===hk&&x.period===period&&x.status==="open");
 if(!a){const no=Math.max(0,...(S.monthlyAccounts||[]).filter(x=>x.communityId===r.communityId&&x.homeKey===hk&&x.period===period).map(x=>+x.accountNo||1))+1;
  a={id:uid(),communityId:r.communityId,home:r.home,homeKey:hk,ownerNeighborId:r.neighborId||null,
   period,accountNo:no,status:"open",totalAmount:0,amountDue:0,closedAt:null,dueAt:null,
   paidAt:null,paidBy:null,paymentProof:null,createdAt:Date.now()};
  S.monthlyAccounts.push(a)}
 r.monthlyAccountId=a.id;return a}
function adjustMonthlyCancellationLocal(r,feeRetained){
 if(!r||r.billingMode!=="monthly"||(+r.monthlyAmount||0)<=0)return{refundFee:0,accountStatus:null};
 if(!r.monthlyAccountId&&["confirmed","awaiting_payment"].includes(r.status))ensureMonthlyAccountLocal(r);
 const a=accountById(r.monthlyAccountId);
 if(!a){r.monthlyRetained=false;return{refundFee:0,accountStatus:null}}
 r.monthlyRetained=!!feeRetained;
 if(a.status==="paid")return{refundFee:feeRetained?0:round2(r.monthlyAmount),accountStatus:"paid"};
 if(a.status==="closed"&&!feeRetained)a.amountDue=Math.max(0,round2(a.amountDue-(+r.monthlyAmount||0)));
 return{refundFee:0,accountStatus:a.status}}
function monthlyDueDate(c,period){const d=new Date(period+"T12:00");d.setMonth(d.getMonth()+1);
 d.setDate(d.getDate()+(c.monthlyDueDays??7));return dk(d)}
function closeMonthlyAccountLocal(a,now=Date.now()){
 if(!a||a.status!=="open")return a;
 const c=S.communities.find(x=>x.id===a.communityId);if(!c)return a;
 const total=accountTotal(a);a.totalAmount=total;a.amountDue=total;
 a.closedAt=now;a.dueAt=monthlyDueDate(c,a.period);
 if(total<=0){a.status="paid";a.totalAmount=0;a.amountDue=0;a.paidAt=now;return a}
 a.status="closed";
 notice(c.id,a.home,"Cuenta mensual cerrada de "+periodLabel(a.period)+" en "+c.name+": debes "+money(total)+
  " por las reservas por horas de tu vivienda ("+a.home+"). Fecha de pago: "+fmt(a.dueAt)+
  (c.iban?". Transferencia al IBAN "+c.iban+", concepto: Cuenta mensual "+periodLabel(a.period)+" "+a.home:"")+
  ". Sube el justificante del total desde Mis reservas.");
 notice(c.id,"admin","Cuenta mensual cerrada de "+periodLabel(a.period)+" para "+a.home+": "+money(total)+
  " pendientes, vencimiento "+fmt(a.dueAt)+". Está en Cuentas, apartado Cuentas mensuales.");
 return a}
function processMonthlyAccountsLocal(now=Date.now()){
 const current=periodOf(dk(now));let changed=false;
 [...(S.monthlyAccounts||[])].forEach(a=>{if(a.status==="open"&&a.period<current){
  closeMonthlyAccountLocal(a,now);changed=true}});
 return changed}
function debtStatus(c,home,now=Date.now()){
 if(!c||!home)return{blocked:false,totalDue:0,manual:false,automatic:false,reason:"",accounts:[]};
 const hk=homeKey(home),current=periodOf(dk(now));
 const accounts=(S.monthlyAccounts||[]).filter(a=>a.communityId===c.id&&a.homeKey===hk&&
  a.status==="closed"&&accountAmountDue(a)>0&&a.period<current);
 const totalDue=round2(accounts.reduce((sum,a)=>sum+accountAmountDue(a),0));
 const manualRec=(S.debtBlocks||[]).find(b=>b.communityId===c.id&&b.homeKey===hk&&b.blocked);
 const manual=!!manualRec&&c.debtBlockMode!=="off";
 let automatic=false;
 if(c.debtBlockMode==="auto"&&totalDue>0){
  const grace=c.debtBlockAfterDays??0,threshold=+c.debtBlockAmount||0;
  const overdue=accounts.filter(a=>a.dueAt&&daysUntil(a.dueAt,now)<-grace);
  const overdueTotal=round2(overdue.reduce((sum,a)=>sum+accountAmountDue(a),0));
  automatic=overdue.length>0&&(threshold<=0?overdueTotal>0:totalDue>threshold)}
 const blocked=manual||automatic;
 const reason=blocked?(manualRec?.reason||"Impago de meses anteriores"):"";
 return{blocked,totalDue,manual,automatic,reason,accounts}}
function currentDebtStatus(c){const me=currentNeighbor();
 return role==="neighbor"&&me?debtStatus(c,me.home):{blocked:false,totalDue:0,reason:""}}
function debtBannerHtml(c){const d=currentDebtStatus(c);if(!d.blocked)return"";
 return `<section class="card urgent"><h2>No puedes reservar hasta ponerte al día</h2>
 <p>Debes <b>${money(d.totalDue)}</b> de meses anteriores.</p>
 <p class="muted">Motivo: ${esc(d.reason||"Impago de meses anteriores")} · Paga en Reservas y sube el justificante.</p>
 <button class="green" onclick="setTab('mis')">Ver mi cuenta y pagar</button></section>`}
function monthlyStatusText(r){
 if(r.billingMode!=="monthly"||(+r.monthlyAmount||0)<=0)return"";
 const a=accountById(r.monthlyAccountId);
 if(r.monthlyPaidAt||a?.status==="paid")return"Cuota mensual pagada ✓";
 if(a?.status==="closed")return"En cuenta mensual cerrada de "+periodLabel(a.period)+": total a pagar "+money(accountAmountDue(a));
 if(a)return"Sumado a tu cuenta mensual de "+periodLabel(a.period)+" (acumulado: "+money(accountTotal(a))+")";
 return"Se sumará a tu cuenta mensual de "+periodLabel(periodOf(r.date))}
function canUploadMonthlyProof(a){
 if(!a||accountAmountDue(a)<=0)return false;
 if(role==="admin")return["closed","paid"].includes(a.status);
 return role==="neighbor"&&a.status==="closed"}
function monthlyProofBlock(a){
 const p=a.paymentProof||null;
 if(!p&&!canUploadMonthlyProof(a))return"";
 const meta=p?`<br><span class="muted">${esc(p.fileName||"Justificante")} · ${proofSize(p.sizeBytes)} · Subido el ${fmtDateTime(p.uploadedAt||Date.now())}${p.uploadedByRole==="admin"?" por administración":" por el vecino"}${p.status==="rejected"&&p.reviewNote?"<br>Motivo: "+esc(p.reviewNote):""}</span>`:"";
 const warning=canUploadMonthlyProof(a)?`<p class="muted"><b>Total del mes</b> · Foto/PDF máx. 10 MB · No confirma el pago hasta revisarlo.</p>`:"";
 const migration=LIVE&&!monthlyAvailable?`<p class="muted"><b>Cuenta mensual no disponible todavía.</b> Contacta con CommonNest.</p>`:"";
 const buttons=[
  canUploadMonthlyProof(a)?`<button class="soft" onclick="chooseMonthlyProof('${a.id}')">${p?"Reemplazar justificante del total":role==="admin"?"Adjuntar justificante del total":"Subir justificante del total"}</button>`:"",
  p?`<button class="soft" onclick="openMonthlyProof('${a.id}',false)">Ver justificante</button>`:"",
  p?`<button class="soft" onclick="openMonthlyProof('${a.id}',true)">Descargar</button>`:"",
  p&&(role==="admin"||(a.status==="closed"&&p.status!=="accepted"))?`<button class="dangerSoft" onclick="deleteMonthlyProof('${a.id}')">Borrar justificante</button>`:""
 ].join("");
 return `<div class="proofBox"><p><span class="pill ${p?.status==="accepted"?"confirmed":p?.status==="rejected"?"reserved":"pending"}">${proofStatusLabel(p)}</span></p>${meta}${warning}${migration}${buttons?`<div class="row" style="margin-top:8px">${buttons}</div>`:""}</div>`}
function monthlyAccountCard(a,admin=false){
 const c=S.communities.find(x=>x.id===a.communityId);
 const due=accountAmountDue(a);
 const label=a.status==="open"?"Acumulando este mes":a.status==="closed"?"Cerrada · pendiente de pago":"Pagada ✓";
 const pill=a.status==="paid"?"confirmed":a.status==="closed"?(a.dueAt&&a.dueAt<dk(new Date())?"reserved":"pending"):"pending";
 const items=accountItems(a).sort((x,y)=>x.date.localeCompare(y.date)||String(x.start).localeCompare(String(y.start)));
 const itemHtml=items.length?`<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:800">Reservas que suman (${items.length})</summary>${
  items.map(r=>`<p class="muted">${fmt(r.date)} · ${esc(zoneNameText(r.zoneName))} ${esc(r.turnLabel)} · <b>${money(r.monthlyAmount)}</b>${r.status==="cancelled"?" · anulada fuera de plazo, cuota retenida":""}${r.monthlyPaidAt?" · pagada":""}</p>`).join("")}</details>`:"";
 const actions=[];
 if(admin&&a.status==="open")actions.push(`<button class="amber" onclick="closeMonthlyAccount('${a.id}')">Cerrar cuenta del mes</button>`);
 if(admin&&a.status==="closed")actions.push(`<button class="green" onclick="setMonthlyAccountPayment('${a.id}',true)">Confirmar pago del total</button>`);
 if(admin&&a.status==="paid"&&due>0)actions.push(`<button class="soft" onclick="setMonthlyAccountPayment('${a.id}',false)">Desmarcar pago</button>`);
 if(admin&&a.paymentProof?.status==="uploaded"&&a.status==="closed")actions.push(`<button class="dangerSoft" onclick="rejectMonthlyProof('${a.id}')">No válido, pedir otro</button>`);
 return `<div class="card ${a.status==="paid"?"confirmedCard":""}">
 <b>${esc(a.home)}</b> · ${periodName(a.period)}${a.accountNo>1?" · cuenta complementaria "+a.accountNo:""} <span class="pill ${pill}">${label}</span>
 <p>${a.status==="open"?"Acumulado hasta ahora":"Total del mes"}: <b>${money(due)}</b>${
  a.status==="closed"&&a.dueAt?`<br><span class="muted">Fecha de pago: ${fmt(a.dueAt)}${c?.iban?` · IBAN <b>${esc(c.iban)}</b> · Concepto: Cuenta mensual ${periodLabel(a.period)} ${esc(a.home)}`:""}</span>`:""}${
  a.status==="paid"&&a.paidAt?`<br><span class="muted">Pagada el ${new Date(a.paidAt).toLocaleDateString("es-ES")}</span>`:""}</p>
 ${itemHtml}${monthlyProofBlock(a)}
 ${actions.length?`<div class="row" style="margin-top:10px">${actions.join("")}</div>`:""}</div>`}
function monthlyMineHtml(c,me){
 if(!me)return"";
 const hk=homeKey(me.home);
 const accounts=(S.monthlyAccounts||[]).filter(a=>a.communityId===c.id&&a.homeKey===hk)
  .sort((a,b)=>b.period.localeCompare(a.period)||b.accountNo-a.accountNo);
 const d=debtStatus(c,me.home);
 const current=accounts.filter(a=>a.status==="open");
 const closed=accounts.filter(a=>a.status==="closed");
 const paid=accounts.filter(a=>a.status==="paid");
 if(!accounts.length&&!d.blocked)return"";
 return `<section class="card"><h2>Mi cuenta mensual de pistas</h2>
 ${d.blocked?`<p><span class="pill reserved">Reservas bloqueadas por impago</span></p><p>Debes <b>${money(d.totalDue)}</b> de meses anteriores. Motivo: ${esc(d.reason)}.</p>`:""}
 ${current.map(a=>monthlyAccountCard(a)).join("")}
 ${closed.map(a=>monthlyAccountCard(a)).join("")}
 ${paid.length?`<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:800">Meses pagados (${paid.length})</summary>${paid.map(a=>monthlyAccountCard(a)).join("")}</details>`:""}
 </section>`}
function closeMonthlyAccount(id){
 const a=accountById(id);if(!a||a.status!=="open")return;
 if(!confirm("¿Cerrar la cuenta mensual de "+a.home+" ("+periodName(a.period)+") por "+money(accountTotal(a))+"?\nSe pedirá el total al vecino y ya no se sumarán más reservas a esta cuenta."))return;
 closeMonthlyAccountLocal(a);render();toast("Cuenta mensual cerrada: "+money(accountAmountDue(a))+" pendientes")}
function closeEndedMonthlyAccounts(){
 const c=comm();const current=periodOf(dk(new Date()));
 const list=(S.monthlyAccounts||[]).filter(a=>a.communityId===c.id&&a.status==="open"&&a.period<current);
 if(!list.length)return toast("No hay cuentas de meses terminados por cerrar");
 if(!confirm("¿Cerrar "+list.length+" cuenta(s) mensual(es) de meses terminados? Se avisará a cada vivienda del total a pagar."))return;
 list.forEach(a=>closeMonthlyAccountLocal(a));render();toast(list.length+" cuenta(s) mensual(es) cerrada(s)")}
function setMonthlyAccountPayment(id,paid){
 const a=accountById(id);if(!a)return;
 const c=S.communities.find(x=>x.id===a.communityId);
 if(paid){
  if(a.status!=="closed")return toast("Primero hay que cerrar la cuenta mensual");
  if(!confirm("¿Confirmar que "+a.home+" ha pagado el total de "+periodName(a.period)+": "+money(accountAmountDue(a))+"?"))return;
  a.status="paid";a.paidAt=Date.now();
  accountItems(a).forEach(r=>r.monthlyPaidAt=Date.now());
  if(a.paymentProof){a.paymentProof.status="accepted";a.paymentProof.reviewNote="";a.paymentProof.reviewedAt=Date.now()}
  notice(c.id,a.home,"Pago confirmado de tu cuenta mensual de "+periodLabel(a.period)+" en "+c.name+": "+money(accountAmountDue(a))+". Gracias.");
  const remaining=(S.monthlyAccounts||[]).some(x=>x.communityId===c.id&&x.homeKey===a.homeKey&&x.status==="closed"&&accountAmountDue(x)>0);
  if(!remaining){const rec=(S.debtBlocks||[]).find(b=>b.communityId===c.id&&b.homeKey===a.homeKey&&b.blocked);
   if(rec){rec.blocked=false;rec.reason="";notice(c.id,a.home,"Ya estás al día con los pagos en "+c.name+": se ha levantado el bloqueo para reservar.")}}
  render();toast("Pago del total confirmado");return}
 if(a.status!=="paid"||accountAmountDue(a)<=0)return toast("Esta cuenta no tiene un pago confirmado que desmarcar");
 if(!confirm("¿Desmarcar el pago de "+a.home+" ("+periodName(a.period)+")? Volverán a constar "+money(accountAmountDue(a))+" pendientes."))return;
 a.status="closed";a.paidAt=null;accountItems(a).forEach(r=>r.monthlyPaidAt=null);
 if(a.paymentProof?.status==="accepted"){a.paymentProof.status="uploaded";a.paymentProof.reviewedAt=null}
 notice(c.id,a.home,"Administración ha desmarcado el pago de tu cuenta mensual de "+periodLabel(a.period)+" en "+c.name+": vuelven a constar "+money(accountAmountDue(a))+" pendientes.");
 render();toast("Pago desmarcado")}
function setHomeDebtBlock(cid,home,blocked){
 const c=S.communities.find(x=>x.id===cid);if(!c)return;
 const hk=homeKey(home);let rec=(S.debtBlocks||[]).find(b=>b.communityId===cid&&b.homeKey===hk);
 if(blocked){
  const d=debtStatus(c,home);
  const reason=prompt("Motivo del bloqueo para "+home+":","Impago de meses anteriores");
  if(reason===null)return;
  if(!confirm("¿Bloquear las reservas de "+home+" hasta que se ponga al día? No podrá hacer reservas nuevas.\nDebe "+money(d.totalDue)+" de meses anteriores."))return;
  if(!rec){rec={id:uid(),communityId:cid,home,homeKey:hk};S.debtBlocks.push(rec)}
  rec.blocked=true;rec.reason=reason.trim()||"Bloqueo manual de administración por impago";rec.blockedAt=Date.now();
  notice(cid,home,"No puedes reservar hasta ponerte al día con los pagos. Debes "+money(d.totalDue)+" de meses anteriores. Motivo: "+rec.reason+".");
  render();toast("Reservas bloqueadas para "+home);return}
 if(!confirm("¿Levantar el bloqueo de reservas de "+home+"?"))return;
 if(rec){rec.blocked=false;rec.reason=""}
 notice(cid,home,"Se ha levantado el bloqueo para reservar de tu vivienda. Ya puedes reservar.");
 render();toast("Bloqueo levantado para "+home)}
function chooseMonthlyProof(id){
 const a=accountById(id);
 if(!canUploadMonthlyProof(a))return toast("Este justificante ya no se puede subir o reemplazar desde aquí");
 if(LIVE&&!monthlyAvailable)return toast("La cuenta mensual no está disponible todavía");
 pendingMonthlyProofAccountId=id;
 const input=$("proofFile");if(!input)return toast("No se pudo abrir el selector de archivos");
 input.value="";input.click()}
async function uploadMonthlyProof(id,file){
 const a=accountById(id);
 if(!canUploadMonthlyProof(a))return toast("Este justificante ya no se puede subir o reemplazar desde aquí");
 let checked;try{checked=validatePaymentProofFile(file);await validatePaymentProofSignature(file,checked.ext)}catch(e){return toast(e.message)}
 if(LIVE){
  if(liveBusy)return;liveBusy=true;
  const path=a.communityId+"/"+a.id+"/"+crypto.randomUUID()+"."+checked.ext;
  let registered=false;
  try{toast("Subiendo justificante privado del total…");
   const{error:upErr}=await sb.storage.from(PROOF_BUCKET).upload(path,file,{contentType:checked.mime,upsert:false,cacheControl:"3600"});
   if(upErr)throw upErr;
   const rows=await liveRpc("register_monthly_account_proof",{p_account:id,p_storage_path:path,
    p_file_name:file.name,p_mime_type:checked.mime,p_size_bytes:file.size});
   registered=true;const row=Array.isArray(rows)?rows[0]:rows;
   if(row?.old_storage_path&&row.old_storage_path!==path){
    const{error:delErr}=await sb.storage.from(PROOF_BUCKET).remove([row.old_storage_path]);
    if(delErr)console.warn("[CommonNest] No se pudo borrar el justificante mensual anterior",delErr)}
   await loadLive();
   toast(row?.status==="accepted"?"Justificante del total adjuntado y aceptado":"Justificante del total subido. Falta que administración lo revise; el pago aún no está confirmado");
  }catch(e){if(!registered){try{await sb.storage.from(PROOF_BUCKET).remove([path])}catch(_){}}
   toast(proofErrorText(e));console.error("[CommonNest]",e);try{await loadLive()}catch(_){}}
  finally{liveBusy=false}
  return}
 try{
  if(file.size>PROOF_LOCAL_MAX_BYTES)throw new Error("En datos de este dispositivo el justificante debe pesar menos de 2,5 MB");
  const dataUrl=await fileToDataUrl(file);
  const accepted=role==="admin"&&a.status==="paid";
  a.paymentProof={fileName:file.name,mimeType:checked.mime,sizeBytes:file.size,
   status:accepted?"accepted":"uploaded",uploadedAt:Date.now(),uploadedByRole:role,
   reviewNote:"",reviewedAt:accepted?Date.now():null,dataUrl};
  if(role==="neighbor")notice(a.communityId,"admin","Justificante subido de la cuenta mensual de "+periodLabel(a.period)+" ("+a.home+", "+money(accountAmountDue(a))+"). Revísalo en Cuentas, apartado Cuentas mensuales: subirlo no confirma el pago automáticamente.");
  else notice(a.communityId,a.home,"Administración ha adjuntado el justificante de tu cuenta mensual de "+periodLabel(a.period)+".");
  render();toast(accepted?"Justificante del total adjuntado y aceptado":"Justificante del total subido. Falta revisión de administración");
 }catch(e){toast(e.message)}}
async function openMonthlyProof(id,download=false){
 const a=accountById(id),p=a?.paymentProof;
 if(!p)return toast("Esta cuenta no tiene justificante");
 const popup=!download?window.open("about:blank","_blank"):null;
 try{let url;
  if(LIVE){const{data,error}=await sb.storage.from(PROOF_BUCKET)
    .createSignedUrl(p.storagePath,300,download?{download:p.fileName||"justificante"}:undefined);
   if(error)throw error;url=data.signedUrl}
  else{if(!p.dataUrl)throw new Error("El archivo local ya no está disponible en este dispositivo");
   url=URL.createObjectURL(await(await fetch(p.dataUrl)).blob());
   setTimeout(()=>URL.revokeObjectURL(url),60000)}
  if(download){const el=document.createElement("a");el.href=url;el.download=p.fileName||"justificante";
   document.body.appendChild(el);el.click();el.remove()}
  else if(popup){popup.opener=null;popup.location.href=url}
  else window.open(url,"_blank","noopener");
 }catch(e){if(popup)popup.close();toast(proofErrorText(e));console.error("[CommonNest]",e)}}
async function deleteMonthlyProof(id){
 const a=accountById(id);if(!a?.paymentProof)return toast("Esta cuenta no tiene justificante");
 if(!confirm("¿Borrar el justificante del total de esta cuenta mensual?"))return;
 if(LIVE){if(liveBusy)return;liveBusy=true;
  try{const rows=await liveRpc("delete_monthly_account_proof",{p_account:id});
   const row=Array.isArray(rows)?rows[0]:rows;let warning="";
   if(row?.old_storage_path){const{error}=await sb.storage.from(PROOF_BUCKET).remove([row.old_storage_path]);
    if(error)warning=" El archivo privado no se pudo eliminar del almacén; avisa para revisarlo."}
   await loadLive();toast("Justificante del total borrado."+warning);
  }catch(e){toast(proofErrorText(e));console.error("[CommonNest]",e);try{await loadLive()}catch(_){}}
  finally{liveBusy=false}
  return}
 a.paymentProof=null;
 if(role==="neighbor")notice(a.communityId,"admin","El vecino ha borrado el justificante de la cuenta mensual de "+periodLabel(a.period)+" ("+a.home+").");
 else notice(a.communityId,a.home,"Administración ha borrado el justificante de tu cuenta mensual de "+periodLabel(a.period)+".");
 render();toast("Justificante del total borrado")}
async function rejectMonthlyProof(id){
 const a=accountById(id);
 if(role!=="admin"||!a?.paymentProof||a.paymentProof.status!=="uploaded"||a.status!=="closed")
  return toast("Este justificante no está pendiente de revisión");
 const reason=prompt("Motivo para pedir otro justificante:","No se ve claro el importe o el concepto");
 if(reason===null)return;
 const note=reason.trim()||"No se ve claro el importe o el concepto";
 if(LIVE){await liveAction(()=>liveRpc("reject_monthly_account_proof",{p_account:id,p_reason:note}),
   "Justificante marcado no válido. Se ha avisado al vecino para que suba otro");return}
 a.paymentProof.status="rejected";a.paymentProof.reviewNote=note;a.paymentProof.reviewedAt=Date.now();
 notice(a.communityId,a.home,"El justificante de tu cuenta mensual de "+periodLabel(a.period)+" no es válido: "+note+". Sube otro recibo desde Mis reservas.");
 render();toast("Justificante marcado no válido. Se ha avisado al vecino")}
