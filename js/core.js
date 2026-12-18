"use strict";
/* CommonNest core.js — Utilidades, estado base, reglas y precios. Orden de carga obligatorio: ver index.html. */
const $=id=>document.getElementById(id), esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const logoI2=(suffix="main")=>`<svg viewBox="0 0 64 64" role="img" aria-label="CommonNest"><defs><linearGradient id="cnI2-${suffix}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1663b8"/><stop offset="1" stop-color="#159a7c"/></linearGradient></defs><path d="M32 3 57 17.5v29L32 61 7 46.5v-29Z" fill="url(#cnI2-${suffix})" stroke-linejoin="round"/><path d="M13 34 20 27l7 7v9H13Z" fill="#fff" opacity=".82"/><path d="M37 34 44 27l7 7v9H37Z" fill="#fff" opacity=".82"/><path d="M23 32 32 22l9 10v13H23Z" fill="#fff"/><path d="M29 45v-7a3 3 0 0 1 6 0v7Z" fill="#f28c28"/><path d="M13 47Q32 59 51 47" fill="none" stroke="#ffa64d" stroke-width="4" stroke-linecap="round"/><path d="M19 52Q32 59 45 52" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg>`;
const brandLockup=(suffix="main")=>`<span class="brandLockup"><span class="brandMark">${logoI2(suffix)}</span><span class="brandWord">Common<span>Nest</span></span></span>`;
const uid=()=>(APP_CONFIG.backendUrl&&APP_CONFIG.publicKey&&crypto.randomUUID)?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const dk=d=>{const x=new Date(d);return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0")};
const addD=(n,base=new Date())=>{const d=new Date(base);d.setDate(d.getDate()+n);return dk(d)};
const fmt=s=>new Date(s+"T12:00").toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long"});
const money=n=>Number(n||0).toLocaleString("es-ES",{style:"currency",currency:"EUR"});
const fmtY=s=>s?new Date(s+"T12:00").toLocaleDateString("es-ES",{day:"numeric",month:"short",year:"numeric"}):"";
const fmtDMY=s=>{const p=String(s||"").slice(0,10).split("-");return p.length===3?p[2]+"/"+p[1]+"/"+p[0]:String(s||"")};
const LEGAL_OWNER="",LEGAL_EMAIL=""; /* Rellenar titular y correo de contacto antes de vender */
const fmtDateTime=ts=>ts?new Date(ts).toLocaleString("es-ES",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}):"";
const monthYearLabel=d=>{const x=d.toLocaleDateString("es-ES",{month:"long",year:"numeric"});return x.replace(/\s+de\s+/i," de ")};
const friendlyError=(e,fallback="No se ha podido completar. Inténtalo otra vez.")=>{const raw=String((e&&e.message)||e||"");console.warn("[CommonNest]",e);
 if(/invalid login|invalid credentials/i.test(raw))return"Correo o contraseña incorrectos.";
 if(/already registered|already exists|user already/i.test(raw))return"Ya existe una cuenta con ese correo. Entra con tu contraseña o recupérala.";
 if(/email not confirmed|confirm.*email/i.test(raw))return"Confirma primero tu correo desde el enlace que te enviamos.";
 if(/rate limit|too many/i.test(raw))return"Demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo.";
 if(/network|fetch|connection|offline/i.test(raw))return"Sin conexión o servicio no disponible. Revisa tu conexión y recarga.";
 if(/permission|row-level|rls|not authorized|unauthorized|forbidden|401|403/i.test(raw))return"No tienes acceso a eso o tu sesión ha caducado. Sal y vuelve a entrar.";
 if(/supabase|migration|migraci|resend|verify jwt|edge function|sql|studio|token|jwt|api key|secret/i.test(raw))return fallback;
 return raw&&raw.length<=180?raw:fallback};
const APP_VERSION="v4.12.31";
const SUBSCRIPTION_MONTHLY_PRICE=20;
function subscriptionMonthlyAmount(sub,fallbackYear=0,fallbackStatus=""){const status=sub?.status||fallbackStatus;const year=sub?+sub.amount_year||0:+fallbackYear||0;if((status==="Pendiente"||status==="Mes gratis")&&(!year||year===120||year===129||year===240))return SUBSCRIPTION_MONTHLY_PRICE;return Math.round((year/12)*100)/100}
const zoneNameText=n=>{let x=String(n||"").trim();const low=x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ");
 if(["sala comun","sala"].includes(low))return"Sala común";
 if(["pista padel","padel","pista de padel"].includes(low))return"Pista pádel";
 return x.replace(/\s*-\s*PRUEBA\b/gi,"").replace(/\bpadel\b/gi,"pádel").replace(/\bcomun\b/gi,"común")};
const isPastDate=date=>String(date||"")<dk(new Date());
const isPastSlot=(date,start)=>isPastDate(date)||(String(date)===dk(new Date())&&start&&toMin(start)<=new Date().getHours()*60+new Date().getMinutes());
const roleLabel=()=>role==="admin"?"Administrador":role==="neighbor"?"Vecino":"";
const legalLinksHtml=()=>`<div class="legalLinks"><button type="button" onclick="openLegalModal('privacy')">Privacidad</button><button type="button" onclick="openLegalModal('legal')">Aviso legal</button></div>`;
function openLegalModal(kind){const privacy=kind==="privacy";$("rulesModal").innerHTML=`<div class="modal rulesModal" onclick="if(event.target===this)closeRulesModal()"><div class="sheet rulesSheet"><div class="row"><h2 class="grow">${privacy?"Privacidad":"Aviso legal"}</h2><button class="soft headbtn" onclick="closeRulesModal()">✕ Cerrar</button></div><div class="rulesBody">${privacy?`<p>CommonNest ayuda a gestionar reservas de zonas comunes. Solo se usan los datos necesarios para identificar la vivienda, gestionar reservas, pagos, justificantes y avisos.</p><p>Cada vecino accede a su comunidad y cada administrador a las urbanizaciones de su administración. ${LEGAL_OWNER?`Responsable: ${esc(LEGAL_OWNER)}${LEGAL_EMAIL?` · ${esc(LEGAL_EMAIL)}`:""}. `:""}Para consultar, corregir o borrar tus datos, contacta con la administración de tu comunidad${LEGAL_EMAIL?` o escribe a ${esc(LEGAL_EMAIL)}`:""}.</p>`:`<p>${LEGAL_OWNER?`Titular: ${esc(LEGAL_OWNER)}${LEGAL_EMAIL?` · Contacto: ${esc(LEGAL_EMAIL)}`:""}. `:""}CommonNest es una herramienta para gestionar reservas de zonas comunes. Las normas, precios, fianzas y plazos los establece cada comunidad y se muestran antes de reservar.</p><p>Para dudas sobre una reserva o un pago, contacta con la administración de tu comunidad. Para dudas sobre el acceso, usa el enlace de invitación que te haya enviado.</p>`}</div></div></div>`}
async function forgotPassword(){const email=($("aEmail")?.value||"").trim().toLowerCase();if(!email.includes("@"))return toast("Escribe primero tu correo y pulsa otra vez «He olvidado mi contraseña»");
 if(!LIVE||!sb)return toast("La recuperación por correo no está disponible en este modo. Pide ayuda a administración.");
 try{const{error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.href.split("#")[0]});if(error)throw error;
  toast("Si ese correo tiene cuenta, te llegará un enlace para crear una contraseña nueva. Si no llega, revisa spam o pide ayuda a administración.");}
 catch(e){toast(friendlyError(e,"No se pudo pedir el correo de recuperación. Inténtalo otra vez o pide ayuda a administración."))}}

let passwordRecovery=false;
function renderPasswordRecovery(){try{updateHeader()}catch(e){}$("app").innerHTML=`<section class="card brandHero">${brandLockup("recovery")}</section><section class="card"><h2>Crea una contraseña nueva</h2><p class="muted">Has abierto el enlace de recuperación de tu correo.</p><label>Nueva contraseña</label><input id="newPass" type="password" placeholder="Al menos 10 caracteres" autocomplete="new-password"><label>Repite la contraseña</label><input id="newPass2" type="password" placeholder="La misma otra vez" autocomplete="new-password"><button class="green" onclick="updateRecoveredPassword()">Guardar contraseña y entrar</button>${legalLinksHtml()}</section>`}
async function updateRecoveredPassword(){const a=$("newPass")?.value||"",b=$("newPass2")?.value||"";if(a.length<10)return toast("Pon una contraseña de al menos 10 caracteres");if(a!==b)return toast("Las contraseñas no coinciden");
 try{const{error}=await sb.auth.updateUser({password:a});if(error)throw error;passwordRecovery=false;stripInviteParams();const{data}=await sb.auth.getSession();liveUser=data.session?.user||liveUser;navReady=false;await loadLive();toast("Contraseña actualizada")}
 catch(e){toast("No se pudo guardar la contraseña: "+((e&&e.message)||e))}}
const DURATION_OPTIONS=[30,45,60,90];
const durationLabel=d=>d===60?"1 h":d===90?"1 h 30":d+" min";
const cleanDurations=v=>{const out=[...new Set((Array.isArray(v)?v:[]).map(Number).filter(x=>DURATION_OPTIONS.includes(x)))].sort((a,b)=>a-b);return out.length?out:[60,90]};
const DAYS=["Domingo","Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"];
const COMMUNITY_COLORS={blue:{name:"Azul",main:"#0b5fa5",light:"#1683d6",dark:"#073763",soft:"#e0f2fe"},teal:{name:"Verde azulado",main:"#0f766e",light:"#14b8a6",dark:"#134e4a",soft:"#ccfbf1"},green:{name:"Verde",main:"#15803d",light:"#22c55e",dark:"#14532d",soft:"#dcfce7"},violet:{name:"Morado",main:"#6d28d9",light:"#8b5cf6",dark:"#4c1d95",soft:"#ede9fe"},rose:{name:"Rosa",main:"#be185d",light:"#ec4899",dark:"#831843",soft:"#fce7f3"},orange:{name:"Naranja",main:"#c2410c",light:"#f97316",dark:"#7c2d12",soft:"#ffedd5"},slate:{name:"Gris azulado",main:"#475569",light:"#64748b",dark:"#1e293b",soft:"#e2e8f0"}};
const commColor=c=>COMMUNITY_COLORS[c?.color]||COMMUNITY_COLORS.blue;
function applyCommunityColor(c){const col=commColor(c),r=document.documentElement.style;r.setProperty("--comm",col.main);r.setProperty("--comm-light",col.light);r.setProperty("--comm-dark",col.dark);r.setProperty("--comm-soft",col.soft);const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=col.main}
const DEFAULT_RULES="Normas de uso de las zonas comunes\n1. El solicitante deberá ser titular o inquilino de la vivienda y se hará responsable de sus invitados y de cualquier daño.\n2. La zona debe quedar recogida y limpia, terminando dentro del horario reservado. No se sacará mobiliario y la puerta permanecerá cerrada durante el uso.\n3. No se accederá en traje de baño o mojado, ni se pegará o anclará material en las paredes.\n4. Los niños estarán acompañados por adultos y los invitados seguirán las instrucciones de la Junta de Gobierno o la administración.\n5. La celebración se limitará al recinto reservado. Los actos comunitarios tienen preferencia sobre los particulares.\n6. Si la zona queda sucia, la limpieza externa se descontará de la fianza y, si cuesta más, se cobrará la diferencia.\n7. La cuota, la fianza, los plazos, la antelación y la anulación son los establecidos por la comunidad y se muestran en las normas de reserva de cada zona.";
const defaultTemplates=()=>({confirmed:"Hola {{nombre}}, tu reserva de {{zona}} en {{comunidad}} para el {{fecha}} ({{turno}}) está confirmada. Cuota {{cuota}} + fianza {{fianza}} = {{total}}.",
rejected:"Hola {{nombre}}, tu reserva de {{zona}} en {{comunidad}} para el {{fecha}} ({{turno}}) no ha podido confirmarse.",
payment:"Hola {{nombre}}, recuerda pagar {{total}} (cuota {{cuota}} + fianza {{fianza}}) de tu reserva de {{zona}} el {{fecha}}.",
paymentRequest:"Hola {{nombre}}, tienes el visto bueno para {{zona}} en {{comunidad}} el {{fecha}} ({{turno}}). Tienes {{horas}} horas para hacer el pago de {{total}} (cuota {{cuota}} + fianza {{fianza}}) por transferencia al IBAN {{iban}}, concepto: {{concepto}}. Plazo hasta el {{plazo}}. Una vez que lo hagas se te confirmará la reserva. Si no pagas en plazo, la reserva se anulará y pasará al siguiente solicitante.",
reminder:"Hola {{nombre}}, te recordamos tu reserva de {{zona}} en {{comunidad}} el {{fecha}} ({{turno}}).",
waitlist:"Hola {{nombre}}, se ha liberado {{zona}} en {{comunidad}} el {{fecha}} ({{turno}}). Entra y resérvalo si te interesa."});

const RULES_MARK="— Normas de reserva de la comunidad —";
const LEGACY_RULES_MARKS=["— Reglas que aplica la app —",RULES_MARK];
function rulesBaseText(v){let base=String(v||"");LEGACY_RULES_MARKS.forEach(m=>{base=base.split(m)[0]});return base.trim()}
function rulesSummary(c){
 const lines=[RULES_MARK,"Comunes: gestión "+(c.managementMode==="manual"?"con confirmación manual":"automática")+" · pago en "+(c.paymentHours??48)+" horas tras el visto bueno · anulación con "+(c.cancellationDays??7)+" días para recuperar la cuota."];
 (c.zones||[]).forEach(z=>{
  const days=(z.allowedDays||[0,1,2,3,4,5,6]).map(d=>DAYS[d].slice(0,3)).join(", ");
  if(z.type==="hourly")lines.push(z.name+" (pista): primero que solicita · antelación máxima "+(z.advanceDays??14)+" días · duraciones "+(z.durations||[60,90]).map(durationLabel).join("/")+" · "+(z.maxWeekly?"máximo "+z.maxWeekly+" por semana y vivienda":"sin máximo semanal")+" · cuota "+money(z.fee||0)+" · fianza "+money(z.deposit||0)+" · días "+days+".");
  else lines.push(z.name+" (sala común): antelación máxima "+c.advanceDays+" días salvo acto con fecha fija · margen de confirmación "+(c.priorityDays??14)+" días · "+(c.allocationMode==="limit"?"máximo "+c.annualLimit+" reservas de sala al año por vivienda":"prioridad a quien menos salas haya reservado este año")+" · cuota "+money(z.fee||0)+" · fianza "+money(z.deposit||0)+" · días "+days+".");
 });
 return lines.join("\n");
}
function syncRulesText(c){
 let base=rulesBaseText(c.rules);
 if(base.startsWith("12. Sobre el uso")&&base.includes("100 €")&&base.includes("50 €"))base=DEFAULT_RULES;
 if(!base)base=DEFAULT_RULES;
 c.rules=base+"\n\n"+rulesSummary(c);return c;
}
function normalize(S){S.communities??=[];S.neighbors??=[];S.reservations??=[];S.waitlist??=[];S.blocks??=[];S.notices??=[];S.monthlyAccounts??=[];S.debtBlocks??=[];S.serviceProviders??=[];S.serviceContacts??=[];S.serviceReviews??=[];S.serviceMonths??=[];S.boardAds??=[];S.account??=null;(S.communities||[]).forEach(c=>{c.createdAt=c.createdAt||(c.created_at?new Date(c.created_at).getTime():null)||null;c.adminEmail??="";if(!COMMUNITY_COLORS[c.color])c.color="blue";c.confirmer??="admin";c.paymentDays??=2;c.paymentHours??=(c.paymentDays*24||48);c.paymentConcept??="Reserva zona común";c.renewalDate??=c.trialEnds;c.advanceDays??=30;c.priorityDays??=14;if(c.advanceDays===90||c.advanceDays===60)c.advanceDays=30;c.minAdvanceDays??=0;c.reminderDays??=1;c.allowedDays??=[0,1,2,3,4,5,6];c.templates={...defaultTemplates(),...(c.templates||{})};
 c.allocationMode??="priority";c.cancellationDays??=7;c.monthlyDueDays??=7;if(!["off","manual","auto"].includes(c.debtBlockMode))c.debtBlockMode="manual";c.debtBlockAmount??=0;c.debtBlockAfterDays??=0;c.oneTurnPerDay??=true;c.managementMode??=(c.confirmer==="president"?"manual":"auto");if(!["auto","manual"].includes(c.managementMode))c.managementMode="auto";c.confirmer=c.managementMode==="manual"?"president":"auto";
 (c.zones||[]).forEach(z=>{z.type??="turns";if(z.fee===null||z.fee===undefined||z.fee==="")z.fee=+c.fee||0;if(z.deposit===null||z.deposit===undefined||z.deposit==="")z.deposit=+c.deposit||0;if(!Array.isArray(z.allowedDays)||!z.allowedDays.length)z.allowedDays=[...(c.allowedDays||[0,1,2,3,4,5,6])];z.durationMin??=90;z.openTime??="09:00";z.closeTime??="22:00";z.lightsFrom??="20:00";z.lightsFeePerHour??=0;z.weekendExtraType??="none";z.weekendExtraValue??=0;z.maxConsecutive??=2;z.maxWeekly??=0;z.allowGuests??=false;z.guestFee??=0;z.cancelHours??=2;z.advanceDays=z.type==="hourly"?(z.advanceDays??14):null;z.marginEnabled=z.type!=="hourly";
  z.durations=cleanDurations(z.durations);if(!["monthly","upfront"].includes(z.billingMode))z.billingMode=z.type==="hourly"?"monthly":"upfront";if(z.type!=="hourly")z.billingMode="upfront";
  if(!Array.isArray(z.hourExtras))z.hourExtras=[];
  if(z.type==="hourly"&&(+z.lightsFeePerHour||0)>0&&!z.hourExtras.some(x=>/foco/i.test(x.label||"")))z.hourExtras.push({id:uid(),start:z.lightsFrom||"20:00",end:z.closeTime||"22:00",type:"fixed",value:+z.lightsFeePerHour,label:"Focos",days:[0,1,2,3,4,5,6]});
  z.lightsFeePerHour=0;
  z.hourExtras.forEach(x=>{x.id??=uid();x.type??="fixed";x.value=+x.value||0;x.label??="Extra";x.days=Array.isArray(x.days)&&x.days.length?x.days:[0,1,2,3,4,5,6]})});
 syncRulesText(c)});
 (S.neighbors||[]).forEach(n=>{n.status??="invited";n.mobile??="";n.inviteToken??=uid()+uid()});(S.reservations||[]).forEach(r=>{const zc=(S.communities||[]).find(c=>c.id===r.communityId),zz=zc&&(zc.zones||[]).find(z=>z.id===r.zoneId);if(!["monthly","upfront"].includes(r.billingMode))r.billingMode=zz&&zz.type==="hourly"?(zz.billingMode||"monthly"):"upfront";r.monthlyAccountId??=null;r.monthlyAmount??=(r.billingMode==="monthly"?(+r.fee||0):0);r.monthlyRetained??=false;r.monthlyPaidAt??=null;r.paidAt??=null;r.paymentProof??=null;if(r.paymentProof&&!["uploaded","accepted","rejected"].includes(r.paymentProof.status))r.paymentProof=null;r.refundFee??=0;r.refundDeposit??=0;r.refundTransferredAt??=null;if(r.status==="cancelled"&&r.depositReturned)r.refundDeposit=0});(S.monthlyAccounts||[]).forEach(a=>{a.homeKey??=homeKey(a.home);a.accountNo??=1;a.status??="open";a.totalAmount??=0;a.amountDue??=0;a.paymentProof??=null;if(a.paymentProof&&!["uploaded","accepted","rejected"].includes(a.paymentProof.status))a.paymentProof=null});
 (S.debtBlocks||[]).forEach(b=>{b.homeKey??=homeKey(b.home);b.blocked??=false;b.reason??=""});
 (S.communities||[]).forEach(c=>delete c.invite);return S}
const toMin=t=>{const[a,b]=String(t||"0:0").split(":").map(Number);return a*60+(b||0)};
const toTime=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
function zoneTurns(z){return z.type==="hourly"?[]:(z.turns||[])}
// Pistas por horas: inicios cada 15 minutos (para que encajen las
// reservas de 45 min), sin turnos mañana/tarde. Los extras por hora
// se siguen marcando en medias horas: hourSlots(z,30).
function hourSlots(z,step=15){const out=[];let m=toMin(z.openTime||"09:00");const end=toMin(z.closeTime||"22:00");
 while(m+step<=end){out.push({start:toTime(m),end:toTime(m+step)});m+=step}return out}
const overlaps=(a1,a2,b1,b2)=>a1<b2&&b1<a2;
function extrasAt(z,date,start,end){const dow=new Date(date+"T12:00").getDay();
 return (z.hourExtras||[]).filter(x=>(x.days||[0,1,2,3,4,5,6]).includes(dow)&&overlaps(toMin(start),toMin(end),toMin(x.start),toMin(x.end)))}
function extraLabel(x){return x.label+" "+(x.type==="percent"?"+"+x.value+"%":"+"+money(x.value)+"/hora")}
function priceBreakdown(c,z,date,turn,guests=0){const base=effFee(c,z);const dow=new Date(date+"T12:00").getDay();const weekend=[0,6].includes(dow);
 const durMin=Math.max(1,toMin(turn.end)-toMin(turn.start));const lines=[];
 let extra=0;if(weekend&&z.weekendExtraType==="percent")extra=base*(+z.weekendExtraValue||0)/100;else if(weekend&&z.weekendExtraType==="fixed")extra=+z.weekendExtraValue||0;
 extra=Math.round(extra*100)/100;if(extra)lines.push({label:"Extra fin de semana",amount:extra});
 let hourTotal=0,lights=0;
 if(z.type==="hourly")extrasAt(z,date,turn.start,turn.end).forEach(x=>{
   const ov=Math.min(toMin(turn.end),toMin(x.end))-Math.max(toMin(turn.start),toMin(x.start));if(ov<=0)return;
   const amt=Math.round((x.type==="percent"?base*(+x.value||0)/100*(ov/durMin):(+x.value||0)*(ov/60))*100)/100;
   if(amt){lines.push({label:x.label+" ("+x.start+"–"+x.end+")",amount:amt});hourTotal+=amt;if(/foco/i.test(x.label))lights+=amt}});
 const guestTotal=z.allowGuests?Math.max(0,+guests||0)*(+z.guestFee||0):0;
 if(guestTotal)lines.push({label:"Invitados",amount:Math.round(guestTotal*100)/100});
 const fee=Math.round((base+extra+hourTotal+guestTotal)*100)/100;
 return{base,extra,hourExtras:Math.round(hourTotal*100)/100,lights:Math.round(lights*100)/100,lines,guestTotal,fee,deposit:effDeposit(c,z),weekend}}
function priceText(pb,billing="upfront"){const lines=pb.lines||[];
 if(pb.fee===0)return "Gratis"+(pb.deposit?" · Fianza "+money(pb.deposit):" · Sin fianza")+(billing==="monthly"?"":" · Total "+money(pb.deposit));
 const parts=[];if(pb.base)parts.push("Cuota "+money(pb.base));
 lines.forEach(l=>parts.push(l.label+": "+money(l.amount)));
 if(!pb.base&&!lines.length)parts.push("Cuota "+money(pb.fee));
 return parts.join(" · ")+(pb.deposit?" · Fianza "+money(pb.deposit):" · Sin fianza")+
  (billing==="monthly"?" · Se suma a la cuenta mensual":" · Total "+money(pb.fee+pb.deposit))}
function priceBreakdownHtml(pb,billing="upfront",paymentHours=48){const lines=pb.lines||[];
 if(pb.fee===0)return `<div class="line"><span>Gratis</span><b>${money(0)}</b></div>`+(pb.deposit?`<div class="line"><span>Fianza</span><b>${money(pb.deposit)}</b></div>`:"")+(billing==="monthly"?"":`<div class="line total"><span>Total</span><span>${money(pb.deposit)}</span></div>`);
 return (pb.base?`<div class="line"><span>Cuota</span><b>${money(pb.base)}</b></div>`:"")
  +lines.map(l=>`<div class="line"><span>${esc(l.label)}</span><b>${money(l.amount)}</b></div>`).join("")
  +(pb.deposit?`<div class="line"><span>Fianza</span><b>${money(pb.deposit)}</b></div>`:`<div class="line"><span>Sin fianza</span><b>${money(0)}</b></div>`)
  +(billing==="monthly"
    ?`<div class="line total"><span>Se suma a la cuenta mensual</span><span>${money(pb.fee)}</span></div>`+(pb.deposit?`<div class="line"><span>Fianza a pagar en ${paymentHours} h</span><b>${money(pb.deposit)}</b></div>`:"")
    :`<div class="line total"><span>Total</span><span>${money(pb.fee+pb.deposit)}</span></div>`)}
function refundCalc(c,r,now=new Date()){const days=(new Date(r.date+"T12:00")-new Date(dk(now)+"T12:00"))/86400000;
 if(["pending","waiting_margin","standby"].includes(r.status))return{fee:+r.fee||0,deposit:+r.deposit||0,full:true,days};
 const full=days>=(c.cancellationDays??7);return{fee:full?(+r.fee||0):0,deposit:+r.deposit||0,full,days}}
const effFee=(c,z)=>z?+z.fee||0:0;
const effDeposit=(c,z)=>z?+z.deposit||0:0;
const zoneDays=(c,z)=>(z&&Array.isArray(z.allowedDays)&&z.allowedDays.length)?z.allowedDays:[0,1,2,3,4,5,6];
const dayAllowed=(c,z,date)=>zoneDays(c,z).includes(new Date(date+"T12:00").getDay());

/* --- Cuenta mensual de pistas y bloqueo por impago (v4.10) ---
   La cuota de pista por horas, con extras prorrateados, se suma
   al mes de la vivienda. Solo la fianza, si la hay, va en el plazo configurado.
   La sala sigue igual: cuota + fianza tras el visto bueno. */
const homeKey=h=>String(h||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const periodOf=date=>String(date||"").slice(0,7)+"-01";
const periodLabel=period=>{const[y,m]=String(period||"").split("-");return m+"/"+y};
const periodName=period=>new Date(period+"T12:00").toLocaleDateString("es-ES",{month:"long",year:"numeric"});
const round2=n=>Math.round((+n||0)*100)/100;
let pendingMonthlyProofAccountId=null,monthlyAvailable=true,paymentDatesAvailable=true;
let requestContext=null,requestAvailable=false;
