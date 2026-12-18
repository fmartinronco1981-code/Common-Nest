"use strict";
/* CommonNest live.js — Conexión en vivo, carga y sincronización. Orden de carga obligatorio: ver index.html. */
function blockDay(){const z=zone();S.blocks.push({id:uid(),communityId:currentId,zoneId:z.id,date:$("blockDate").value,turnId:null,reason:$("blockReason").value});render();toast("Día bloqueado en "+z.name)}
/* ============================================================
   DATOS EN VIVO (v4.10)
   Si APP_CONFIG tiene dirección y clave pública, la app lee y
   guarda en el servidor: acceso real, reglas por comunidad y
   rol, y reservas validadas por las funciones del servidor.
   Si APP_CONFIG está vacío, trabaja con datos de este
   dispositivo. Nada de esto se muestra en pantalla.
   ============================================================ */
const LIVE=!!(APP_CONFIG.backendUrl&&APP_CONFIG.publicKey);
let sb=null,liveUser=null,liveInvitePreview=null,liveSnapshot=null,liveBusy=false;
const liveUrl=()=>String(APP_CONFIG.backendUrl||"").trim().replace(/\/rest\/v1\/?$/,"").replace(/\/+$/,"");
const t5=t=>t?String(t).slice(0,5):"";
const msOf=t=>t?new Date(t).getTime():null;
function liveErr(e){toast(friendlyError(e));console.error("[CommonNest]",e)}
async function liveRpc(name,args){const{data,error}=await sb.rpc(name,args||{});if(error)throw error;return data}
async function liveQuery(p){const{data,error}=await p;if(error)throw error;return data||[]}
if(LIVE)processReservations=()=>false;

function zoneFromRow(z,turns,extras){return{id:z.id,name:z.name,type:z.zone_type,fee:z.fee,deposit:z.deposit,
 allowedDays:z.allowed_days,durationMin:z.duration_minutes,openTime:t5(z.open_time),closeTime:t5(z.close_time),
 lightsFrom:t5(z.lights_from),lightsFeePerHour:+z.lights_fee_per_hour||0,weekendExtraType:z.weekend_extra_type,
 weekendExtraValue:+z.weekend_extra_value||0,maxWeekly:z.max_weekly_reservations,allowGuests:z.allow_guests,
 guestFee:+z.guest_fee||0,advanceDays:z.advance_days,marginEnabled:z.margin_enabled,durations:cleanDurations(z.durations),
 billingMode:z.billing_mode||(z.zone_type==="hourly"?"monthly":"upfront"),
 turns:turns.filter(t=>t.zone_id===z.id).map(t=>({id:t.id,label:t.label,start:t5(t.start_time),end:t5(t.end_time)})),
 hourExtras:extras.filter(x=>x.zone_id===z.id).map(x=>({id:x.id,start:t5(x.start_time),end:t5(x.end_time),type:x.extra_type,value:+x.value||0,label:x.label,days:x.days||[0,1,2,3,4,5,6]}))}}
function commFromRow(c,zones,turns,extras){return{id:c.id,_managerId:c.manager_id,name:c.name,color:c.color||"blue",createdAt:msOf(c.published_at)||msOf(c.created_at)||null,
 iban:c.iban||"",fee:+c.fee||0,deposit:+c.deposit||0,priorityDays:c.priority_days,annualLimit:c.annual_limit,
 advanceDays:c.advance_days,adminEmail:c.admin_email||"",confirmer:c.confirmer,managementMode:c.management_mode,
 paymentDays:c.payment_days,paymentHours:c.payment_hours,paymentConcept:c.payment_concept,
 minAdvanceDays:c.min_advance_days,reminderDays:c.reminder_days,allocationMode:c.allocation_mode,
 cancellationDays:c.cancellation_days,oneTurnPerDay:c.one_turn_per_day,allowedDays:c.allowed_days||[0,1,2,3,4,5,6],
 monthlyDueDays:c.monthly_due_days??7,debtBlockMode:c.debt_block_mode||"manual",
 debtBlockAmount:+c.debt_block_amount||0,debtBlockAfterDays:c.debt_block_after_days??0,
 templates:c.templates||{},rules:c.rules||"",privacy:c.privacy||"",plan:c.plan||"Pro",price:+c.price_year||0,
 status:c.subscription_status,trialEnds:c.trial_ends,renewalDate:c.renewal_date||c.trial_ends,
 zones:zones.filter(z=>z.community_id===c.id).map(z=>zoneFromRow(z,turns,extras))}}

async function loadLive(){
 if(!sb||!liveUser)return;
 try{await liveRpc("process_reservations_if_manager")}catch(e){console.warn(e)}
 const[profiles,comms,zones,turns,extras,members,reservations,blocks,notices,waitlist]=await Promise.all([
  liveQuery(sb.from("profiles").select("*").eq("id",liveUser.id)),
  liveQuery(sb.from("communities").select("*").order("created_at")),
  liveQuery(sb.from("zones").select("*").order("created_at")),
  liveQuery(sb.from("turns").select("*")),
  liveQuery(sb.from("zone_hour_extras").select("*")),
  liveQuery(sb.from("community_members").select("*").order("created_at")),
  liveQuery(sb.from("reservations").select("*").order("date")),
  liveQuery(sb.from("blocks").select("*")),
  liveQuery(sb.from("notices").select("*").order("created_at",{ascending:false})),
  liveQuery(sb.from("waitlist").select("*").order("created_at"))]);
 let proofRows=[];
 paymentDatesAvailable=reservations.every(r=>Object.prototype.hasOwnProperty.call(r,"paid_at"));
 try{proofRows=await liveQuery(sb.from("payment_proofs").select("*"));paymentProofsAvailable=true}
 catch(e){paymentProofsAvailable=false;console.warn("[CommonNest] Justificantes no activados: falta migración v4.8",e)}
 const proofByReservation=new Map(proofRows.map(x=>[x.reservation_id,x]));
 let monthlyRows=[],monthlyProofRows=[],debtRows=[];
 try{
  [monthlyRows,monthlyProofRows,debtRows]=await Promise.all([
   liveQuery(sb.from("monthly_accounts").select("*").order("period_month",{ascending:false})),
   liveQuery(sb.from("monthly_account_proofs").select("*")),
   liveQuery(sb.from("home_debt_blocks").select("*"))]);
  monthlyAvailable=true;
 }catch(e){monthlyAvailable=false;console.warn("[CommonNest] Cuenta mensual no activada: falta migración v4.10",e)}
 const proofByAccount=new Map(monthlyProofRows.map(x=>[x.monthly_account_id,x]));
 const communities=comms.map(c=>commFromRow(c,zones,turns,extras));
 try{requestContext=await liveRpc("urbanisation_request_context");requestAvailable=true}
 catch(e){requestContext=null;requestAvailable=false;console.warn("[CommonNest] Solicitudes no activadas: falta migración v4.12",e)}
 communities.forEach(c=>{c.subscription=(requestContext?.subscriptions||[]).find(x=>x.community_id===c.id)||null;
  if(c.subscription){c.price=+c.subscription.amount_year||0;c.status=c.subscription.status;c.renewalDate=c.subscription.renews_on}});
 const zoneName=id=>{for(const c of communities){const z=c.zones.find(z=>z.id===id);if(z)return z.name}return"Zona"};
 const turnLabel=(zid,tid,start,end)=>{for(const c of communities){const z=c.zones.find(z=>z.id===zid);
   const t=z&&(z.turns||[]).find(t=>t.id===tid);if(t)return t.label}
   return start&&end?t5(start)+"–"+t5(end):""};
 const memberOf=(cid,uid)=>members.find(m=>m.community_id===cid&&m.user_id===uid);
 const res=reservations.map(r=>({id:r.id,communityId:r.community_id,zoneId:r.zone_id,zoneName:zoneName(r.zone_id),
  turnId:r.turn_id,turnLabel:turnLabel(r.zone_id,r.turn_id,r.start_time,r.end_time),date:r.date,
  start:t5(r.start_time),end:t5(r.end_time),name:r.neighbor_name||"",home:r.home,email:r.email||"",
  reason:r.reason||"",guests:r.guests||0,eventType:r.event_type,activityScope:r.activity_scope,status:r.status,
  fee:+r.fee||0,deposit:+r.deposit||0,paid:!!r.paid,paidAt:msOf(r.paid_at),approvedAt:msOf(r.approved_at),paymentDeadline:msOf(r.payment_deadline),
  depositReturned:!!r.deposit_returned,createdAt:msOf(r.created_at)||Date.now(),
  neighborId:memberOf(r.community_id,r.user_id)?.id||null,_userId:r.user_id,
  refundFee:r.refund_fee===null?undefined:+r.refund_fee,refundDeposit:r.refund_deposit===null?undefined:+r.refund_deposit,
  refundChoice:r.refund_choice,cancelledBy:r.cancelled_by,cancelledAt:msOf(r.cancelled_at),cancelReason:r.cancel_reason||"",refundTransferredAt:msOf(r.refund_transferred_at),
  billingMode:r.billing_mode||"upfront",monthlyAccountId:r.monthly_account_id||null,
  monthlyAmount:+r.monthly_amount||0,monthlyRetained:!!r.monthly_retained,monthlyPaidAt:msOf(r.monthly_paid_at),
  paymentProof:(()=>{const x=proofByReservation.get(r.id);return x?{id:x.id,storagePath:x.storage_path,fileName:x.file_name,mimeType:x.mime_type,sizeBytes:+x.size_bytes||0,status:x.status,uploadedAt:msOf(x.uploaded_at),uploadedByRole:x.uploaded_by_role,reviewNote:x.review_note||"",reviewedAt:msOf(x.reviewed_at)}:null})(),
  priceDetail:{base:+r.base_fee||0,extra:+r.weekend_extra||0,hourExtras:+r.hour_extras_fee||0,lights:+r.lights_fee||0,
   lines:Array.isArray(r.price_lines)?r.price_lines:[],guestTotal:+r.guest_fee_total||0,fee:+r.fee||0,deposit:+r.deposit||0}}));
 // Ocupación anónima del calendario (sin datos personales de otros vecinos)
 for(const c of communities){
  try{const occ=await liveRpc("calendar_occupancy",{p_community:c.id});
   (occ||[]).forEach(o=>{if(!res.some(r=>r.id===o.id))res.push({id:o.id,_occ:true,communityId:c.id,zoneId:o.zone_id,
    zoneName:zoneName(o.zone_id),turnId:o.turn_id,turnLabel:turnLabel(o.zone_id,o.turn_id,o.start_time,o.end_time),
    date:o.date,start:t5(o.start_time),end:t5(o.end_time),name:"",home:"",email:"",reason:"",guests:0,
    eventType:o.event_type,status:o.status,fee:0,deposit:0,billingMode:"upfront",monthlyAccountId:null,monthlyAmount:0,monthlyRetained:false,monthlyPaidAt:null,paid:false,paymentDeadline:null,depositReturned:false,
    createdAt:Date.now(),neighborId:null,paidAt:null,approvedAt:null})});
  }catch(e){console.warn(e)}}
 const profile=profiles[0]||{};
 const keepId=currentId,keepZone=selZone,keepTab=tab;
 S=normalize({account:{name:profile.full_name||liveUser.user_metadata?.full_name||"",email:liveUser.email||profile.email||""},
  communities,
  neighbors:members.filter(m=>m.role==="neighbor").map(m=>({id:m.id,communityId:m.community_id,_userId:m.user_id,
   name:m.full_name||"",home:m.home||"",email:m.email||"",mobile:m.mobile||"",status:m.invite_status,
   invitedAt:msOf(m.invited_at),joinedAt:msOf(m.joined_at),inviteEmailSentAt:msOf(m.invite_email_sent_at)})),
  reservations:res,
  waitlist:waitlist.map(w=>({id:w.id,communityId:w.community_id,zoneId:w.zone_id,date:w.date,turnId:w.turn_id,
   start:t5(w.start_time),end:t5(w.end_time),home:w.home,createdAt:msOf(w.created_at)||Date.now()})),
  blocks:blocks.map(b=>({id:b.id,communityId:b.community_id,zoneId:b.zone_id,date:b.date,turnId:b.turn_id,
   start:t5(b.start_time),end:t5(b.end_time),reason:b.reason||""})),
  monthlyAccounts:monthlyRows.map(a=>({id:a.id,communityId:a.community_id,home:a.home,homeKey:a.home_key,
   ownerNeighborId:memberOf(a.community_id,a.owner_user_id)?.id||null,_ownerUserId:a.owner_user_id,
   period:a.period_month,accountNo:a.account_no||1,status:a.status,
   totalAmount:+a.total_amount||0,amountDue:+a.amount_due||0,
   closedAt:msOf(a.closed_at),dueAt:a.due_at,paidAt:msOf(a.paid_at),
   paymentProof:(()=>{const x=proofByAccount.get(a.id);return x?{id:x.id,storagePath:x.storage_path,fileName:x.file_name,mimeType:x.mime_type,sizeBytes:+x.size_bytes||0,status:x.status,uploadedAt:msOf(x.uploaded_at),uploadedByRole:x.uploaded_by_role,reviewNote:x.review_note||"",reviewedAt:msOf(x.reviewed_at)}:null})(),
   createdAt:msOf(a.created_at)||Date.now()})),
  debtBlocks:debtRows.map(b=>({id:b.id,communityId:b.community_id,home:b.home,homeKey:b.home_key,
   blocked:!!b.blocked,reason:b.reason||"",blockedAt:msOf(b.blocked_at)})),
  notices:notices.map(n=>({id:n.id,communityId:n.community_id,
   to:n.to_role==="admin"?"admin":(n.to_user===liveUser.id?"__mine__":(memberOf(n.community_id,n.to_user)?.home||"__mine__")),
   text:n.text,read:!!n.read,createdAt:msOf(n.created_at)||Date.now()}))});
 S.neighbors.forEach(n=>n.inviteToken="");
 liveSnapshot={communities:new Set(communities.map(c=>c.id)),
  zones:new Set(zones.map(z=>z.id)),turns:new Set(turns.map(t=>t.id)),
  extras:new Set(extras.map(x=>x.id)),members:new Set(members.filter(m=>m.role==="neighbor").map(m=>m.id)),
  blocks:new Set(blocks.map(b=>b.id))};
 const isAdmin=!!requestContext?.is_platform_admin||(requestContext?.firms||[]).length>0||communities.some(c=>c._managerId===liveUser.id)||members.some(m=>m.user_id===liveUser.id&&m.role==="admin"&&m.invite_status==="joined");
 const myMember=members.find(m=>m.user_id===liveUser.id&&m.role==="neighbor");
 if(!pendingInviteToken&&!pendingAdminToken){
  if(isAdmin){role="admin";currentNeighborId=null;
   currentId=communities.some(c=>c.id===keepId)?keepId:(communities.length===1?communities[0].id:null)}
  else if(myMember){role="neighbor";currentNeighborId=myMember.id;currentId=myMember.community_id}
  else{role="admin";currentId=null;currentNeighborId=null}
 }
 if(!pendingInviteToken&&!pendingAdminToken&&!navReady)restoreLiveNav(isAdmin,myMember,communities);
 else{tab=keepTab;if(role==="admin"&&!ADMIN_TABS.includes(tab))tab="pendientes";if(role==="neighbor"&&!NEIGHBOR_TABS.includes(tab))tab="calendario"}
 if(role==="admin"&&adminInside&&!communities.some(c=>c.id===currentId)){adminInside=false;tab="pendientes";pendingFilter="all"}
 selZone=keepZone;flushEmails();
 if(currentId&&comm()&&!comm().zones.some(z=>z.id===selZone))selZone=comm().zones[0]?.id;
 render();
}

async function upsertRows(table,rows){if(!rows.length)return;
 const{error}=await sb.from(table).upsert(rows);if(error)throw error}
async function deleteRows(table,ids){if(!ids.length)return;
 const{error}=await sb.from(table).delete().in("id",ids);if(error)throw error}
const removed=(before,now)=>[...(before||[])].filter(id=>!now.has(id));

async function syncAll(){
 if(!LIVE||role==="neighbor")return;
 const commRows=S.communities.map(c=>{const row={id:c.id,manager_id:c._managerId||liveUser.id,name:c.name,color:c.color||"blue",
  iban:c.iban||"",fee:(c.zones.find(z=>z.type!=="hourly")?.fee??0),deposit:(c.zones.find(z=>z.type!=="hourly")?.deposit??0),priority_days:c.priorityDays,annual_limit:c.annualLimit,
  advance_days:c.advanceDays,admin_email:c.adminEmail||"",confirmer:c.confirmer,management_mode:c.managementMode,
  payment_days:c.paymentDays,payment_hours:c.paymentHours,payment_concept:c.paymentConcept,
  min_advance_days:c.minAdvanceDays,reminder_days:c.reminderDays,allocation_mode:c.allocationMode,
  cancellation_days:c.cancellationDays,one_turn_per_day:c.oneTurnPerDay,allowed_days:[0,1,2,3,4,5,6],
  templates:c.templates,rules:c.rules,privacy:c.privacy,plan:c.plan,price_year:c.price,
  subscription_status:c.status,trial_ends:c.trialEnds,renewal_date:c.renewalDate||c.trialEnds};
  if(monthlyAvailable){row.monthly_due_days=c.monthlyDueDays??7;row.debt_block_mode=c.debtBlockMode||"manual";
   row.debt_block_amount=c.debtBlockAmount??0;row.debt_block_after_days=c.debtBlockAfterDays??0}
  return row});
 for(const row of commRows){
   if(liveSnapshot?.communities?.has(row.id)){
     const safe={...row};delete safe.manager_id;delete safe.admin_email;delete safe.plan;
     delete safe.price_year;delete safe.subscription_status;delete safe.trial_ends;delete safe.renewal_date;
     const{error}=await sb.from("communities").update(safe).eq("id",row.id);if(error)throw error;
   }else{
     const{error}=await sb.from("communities").insert(row);if(error)throw error;
   }
 }
 const zoneRows=[],turnRows=[],extraRows=[];
 S.communities.forEach(c=>c.zones.forEach(z=>{
  const zrow={id:z.id,community_id:c.id,name:z.name,fee:z.fee,deposit:z.deposit,allowed_days:z.allowedDays,
   zone_type:z.type,duration_minutes:z.durationMin,open_time:z.openTime,close_time:z.closeTime,
   lights_from:z.lightsFrom||"20:00",lights_fee_per_hour:0,weekend_extra_type:z.weekendExtraType,
   weekend_extra_value:z.weekendExtraValue,max_weekly_reservations:z.maxWeekly,allow_guests:z.allowGuests,
   guest_fee:z.guestFee,advance_days:z.type==="hourly"?(z.advanceDays??14):null,margin_enabled:z.type!=="hourly",durations:z.durations};
  if(monthlyAvailable)zrow.billing_mode=z.type==="hourly"?(z.billingMode||"monthly"):"upfront";
  zoneRows.push(zrow);
  (z.turns||[]).forEach(t=>turnRows.push({id:t.id,zone_id:z.id,label:t.label,start_time:t.start,end_time:t.end}));
  (z.hourExtras||[]).forEach(x=>extraRows.push({id:x.id,zone_id:z.id,start_time:x.start,end_time:x.end,
   extra_type:x.type,value:x.value,label:x.label,days:x.days}))}));
 await upsertRows("zones",zoneRows);
 await upsertRows("turns",turnRows);
 await upsertRows("zone_hour_extras",extraRows);
 await upsertRows("community_members",S.neighbors.map(n=>{const row={id:n.id,community_id:n.communityId,
   role:"neighbor",full_name:n.name||"",home:n.home||"",email:n.email||"",mobile:n.mobile||"",
   invite_status:n.status==="joined"?"joined":"invited"};
   return row}));
 await upsertRows("blocks",S.blocks.map(b=>({id:b.id,community_id:b.communityId,zone_id:b.zoneId,
  turn_id:b.turnId&&/^[0-9a-f-]{36}$/i.test(b.turnId)?b.turnId:null,date:b.date,
  start_time:b.start||null,end_time:b.end||null,reason:b.reason||""})));
 if(liveSnapshot){
  await deleteRows("zone_hour_extras",removed(liveSnapshot.extras,new Set(extraRows.map(x=>x.id))));
  await deleteRows("turns",removed(liveSnapshot.turns,new Set(turnRows.map(x=>x.id))));
  await deleteRows("blocks",removed(liveSnapshot.blocks,new Set(S.blocks.map(b=>b.id))));
  /* Vecinos: nunca borrar por ausencia en local (otro admin pudo darlos de alta);
     el borrado es explícito con deleteNeighbor. */
  await deleteRows("zones",removed(liveSnapshot.zones,new Set(zoneRows.map(z=>z.id))));
 }
}

async function liveAction(fn,okMsg){if(liveBusy)return;liveBusy=true;
 try{await fn();await loadLive();if(okMsg)toast(okMsg)}
 catch(e){liveErr(e);try{await loadLive()}catch(_){}}
 finally{liveBusy=false}}

