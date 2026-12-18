"use strict";
/* CommonNest admin.js — Cuentas/exportación, dinero y ajustes de administración. Orden de carga obligatorio: ver index.html. */
function refundCard(r,done=false){return `<div class="card"><b>${esc(zoneNameText(r.zoneName||"Zona"))}</b> · ${fmt(r.date)} · ${esc(r.turnLabel||"")}
 <br><span class="muted">${esc(r.name)} · ${esc(r.home)}${r.cancelledAt?" · Cancelada el "+new Date(r.cancelledAt).toLocaleDateString("es-ES"):""}${r.cancelReason?" · "+esc(r.cancelReason):""}</span>
 <p>Cuota a devolver: <b>${money(r.refundFee)}</b> · Fianza a devolver: <b>${money(r.refundDeposit)}</b><br>Total: <b>${money(refundTotal(r))}</b>${done&&r.refundTransferredAt?" · Transferencia hecha el "+fmtDateTime(r.refundTransferredAt):""}</p>
 <div class="row">${done?`<button class="soft" onclick="markRefundTransferred('${r.id}',false)">Volver a pendientes</button>`:`<button class="green" onclick="markRefundTransferred('${r.id}',true)">Marcar transferencia hecha</button>`}</div></div>`}

/* ===== v4.12.14 · Cuentas: exportación Excel/PDF por mes o año =====
   Cobrado por fecha de pago. Las fianzas van separadas y no son
   ingreso. Devoluciones hechas por fecha de transferencia;
   pendientes por fecha de cancelación. Solo la urbanización abierta. */
let accountsExportMode="month";
let accountsExportYear=new Date().getFullYear();
let accountsExportMonth=new Date().getMonth()+1;
const ACCOUNTS_MONTHS=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
function accountsSelection(){
 const year=Math.max(2000,Math.min(2100,+accountsExportYear||new Date().getFullYear()));
 const month=Math.max(1,Math.min(12,+accountsExportMonth||1));
 const mode=accountsExportMode==="year"?"year":"month";
 return{mode,year,month,
  label:mode==="year"?"Año "+year:ACCOUNTS_MONTHS[month-1]+" de "+year,
  fileLabel:mode==="year"?String(year):year+"-"+String(month).padStart(2,"0")};
}
function setAccountsExportMode(mode){accountsExportMode=mode==="year"?"year":"month";render()}
function setAccountsExportYear(value){accountsExportYear=+value||new Date().getFullYear();render()}
function setAccountsExportMonth(value){accountsExportMonth=+value||1;render()}
function accountsDateInPeriod(date,sel){
 const s=String(date||"").slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 return sel.mode==="year"?s.startsWith(sel.year+"-"):s.startsWith(sel.year+"-"+String(sel.month).padStart(2,"0")+"-");
}
function accountsTsInPeriod(ts,sel){return !!ts&&accountsDateInPeriod(dk(ts),sel)}
function accountsFmtDate(value){
 if(!value)return"";
 const s=typeof value==="number"?dk(value):String(value).slice(0,10);
 const p=s.split("-");return p.length===3?p[2]+"/"+p[1]+"/"+p[0]:s;
}
function accountsFmtDateTime(ts){return ts?new Date(ts).toLocaleString("es-ES",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}):""}
function accountsProofText(p){return proofStatusLabel(p)+(p?.fileName?" · "+p.fileName:"")}
function accountsReservationStatus(r){
 return{waiting_margin:"En espera de margen",pending:"Pendiente",standby:"En espera",
  awaiting_payment:"Pendiente de pago",confirmed:"Confirmada",cancelled:"Anulada",
  rejected:"Rechazada"}[r.status]||r.status||"";
}
function accountsPaidTs(r){return r.paidAt||r.approvedAt||r.createdAt||null}
function accountsAccountPaidTs(a){return a.paidAt||a.closedAt||a.createdAt||null}
function buildAccountsReport(c,sel=accountsSelection()){
 const all=S.reservations.filter(r=>!r._occ&&r.communityId===c.id);
 const accounts=(S.monthlyAccounts||[]).filter(a=>a.communityId===c.id);
 const sum=(rows,fn)=>round2(rows.reduce((total,row)=>total+(+fn(row)||0),0));
 const paidUpfront=all.filter(r=>r.billingMode!=="monthly"&&r.paid&&(+r.fee||0)>0&&accountsTsInPeriod(accountsPaidTs(r),sel))
  .sort((a,b)=>accountsPaidTs(a)-accountsPaidTs(b)||String(a.date).localeCompare(String(b.date)));
 const paidMonthly=accounts.filter(a=>a.status==="paid"&&accountAmountDue(a)>0&&accountsTsInPeriod(accountsAccountPaidTs(a),sel))
  .sort((a,b)=>accountsAccountPaidTs(a)-accountsAccountPaidTs(b)||String(a.period).localeCompare(String(b.period)));
 const depositsReceived=all.filter(r=>r.paid&&(+r.deposit||0)>0&&accountsTsInPeriod(accountsPaidTs(r),sel))
  .sort((a,b)=>accountsPaidTs(a)-accountsPaidTs(b)||String(a.date).localeCompare(String(b.date)));
 const refundsDone=all.filter(r=>refundTotal(r)>0&&r.refundTransferredAt&&accountsTsInPeriod(r.refundTransferredAt,sel))
  .sort((a,b)=>a.refundTransferredAt-b.refundTransferredAt);
 const refundsPending=all.filter(r=>r.status==="cancelled"&&refundTotal(r)>0&&!r.refundTransferredAt&&
   accountsTsInPeriod(r.cancelledAt||r.createdAt,sel))
  .sort((a,b)=>(a.cancelledAt||a.createdAt||0)-(b.cancelledAt||b.createdAt||0));
 const pendingReservations=all.filter(r=>r.status==="awaiting_payment"&&accountsDateInPeriod(r.date,sel)&&
   ((r.billingMode!=="monthly"&&(+r.fee||0)>0)||(+r.deposit||0)>0))
  .sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.start||"").localeCompare(String(b.start||"")));
 const pendingMonthly=accounts.filter(a=>["open","closed"].includes(a.status)&&accountsDateInPeriod(a.period,sel)&&accountAmountDue(a)>0)
  .sort((a,b)=>String(a.period).localeCompare(String(b.period))||String(a.home).localeCompare(String(b.home)));
 const periodMonthly=accounts.filter(a=>accountsDateInPeriod(a.period,sel));
 const monthlyById=new Map();
 periodMonthly.forEach(a=>monthlyById.set(a.id,{account:a,inclusion:"Mes de la cuenta"}));
 paidMonthly.forEach(a=>{
  const old=monthlyById.get(a.id);
  monthlyById.set(a.id,{account:a,inclusion:old?"Mes de la cuenta y cobrada en el periodo":"Cobrada en el periodo"});
 });
 const monthlyRows=[...monthlyById.values()].sort((x,y)=>String(x.account.period).localeCompare(String(y.account.period))||
  String(x.account.home).localeCompare(String(y.account.home)));
 const relevantById=new Map();
 all.forEach(r=>{
  if(accountsDateInPeriod(r.date,sel)||(r.paid&&accountsTsInPeriod(accountsPaidTs(r),sel))||
     accountsTsInPeriod(r.refundTransferredAt,sel)||
     (r.status==="cancelled"&&refundTotal(r)>0&&accountsTsInPeriod(r.cancelledAt||r.createdAt,sel)))
   relevantById.set(r.id,r);
 });
 const relevantReservations=[...relevantById.values()]
  .sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.start||"").localeCompare(String(b.start||"")));
 const feesUpfront=sum(paidUpfront,r=>r.fee);
 const feesMonthly=sum(paidMonthly,a=>accountAmountDue(a));
 const feesCollected=round2(feesUpfront+feesMonthly);
 const depositsTotal=sum(depositsReceived,r=>r.deposit);
 const refundFeeDone=sum(refundsDone,r=>r.refundFee);
 const refundDepositDone=sum(refundsDone,r=>r.refundDeposit);
 const refundsDoneTotal=round2(refundFeeDone+refundDepositDone);
 const refundFeePending=sum(refundsPending,r=>r.refundFee);
 const refundDepositPending=sum(refundsPending,r=>r.refundDeposit);
 const refundsPendingTotal=round2(refundFeePending+refundDepositPending);
 const pendingReservationFees=sum(pendingReservations,r=>r.billingMode==="monthly"?0:r.fee);
 const pendingReservationDeposits=sum(pendingReservations,r=>r.deposit);
 const pendingMonthlyTotal=sum(pendingMonthly,a=>accountAmountDue(a));
 const pendingMonthlyOpen=sum(pendingMonthly.filter(a=>a.status==="open"),a=>accountAmountDue(a));
 const pendingMonthlyClosed=sum(pendingMonthly.filter(a=>a.status==="closed"),a=>accountAmountDue(a));
 const pendingTotal=round2(pendingReservationFees+pendingReservationDeposits+pendingMonthlyTotal);
 const depositsHeldNow=sum(all.filter(r=>r.paid&&["confirmed","awaiting_payment"].includes(r.status)&&!r.depositReturned),r=>r.deposit);
 const salaCollected=sum(paidUpfront.filter(r=>{
  const z=(c.zones||[]).find(x=>x.id===r.zoneId);return !z||z.type!=="hourly";
 }),r=>r.fee);
 const pistasCollected=round2(feesUpfront-salaCollected);
 const movements=[];
 paidUpfront.forEach(r=>movements.push({
  ts:accountsPaidTs(r),date:accountsFmtDate(accountsPaidTs(r)),type:"Cobro de cuota",
  concept:r.zoneName||"Reserva",who:(r.name||"")+" · "+(r.home||""),
  reservationDate:accountsFmtDate(r.date),turn:r.turnLabel||"",
  fee:+r.fee||0,deposit:0,refundFee:0,refundDeposit:0,cash:+r.fee||0,
  proof:accountsProofText(r.paymentProof),
  note:r.paidAt?"Fecha de pago registrada":"Fecha estimada: falta fecha exacta de pago"}));
 paidMonthly.forEach(a=>movements.push({
  ts:accountsAccountPaidTs(a),date:accountsFmtDate(accountsAccountPaidTs(a)),type:"Cobro de cuenta mensual",
  concept:"Cuenta mensual "+periodLabel(a.period),who:a.home||"",
  reservationDate:periodName(a.period),turn:"",
  fee:accountAmountDue(a),deposit:0,refundFee:0,refundDeposit:0,cash:accountAmountDue(a),
  proof:accountsProofText(a.paymentProof),
  note:a.paidAt?"Fecha de pago registrada":"Fecha estimada: falta fecha exacta de pago"}));
 depositsReceived.forEach(r=>movements.push({
  ts:accountsPaidTs(r),date:accountsFmtDate(accountsPaidTs(r)),type:"Fianza recibida",
  concept:r.zoneName||"Reserva",who:(r.name||"")+" · "+(r.home||""),
  reservationDate:accountsFmtDate(r.date),turn:r.turnLabel||"",
  fee:0,deposit:+r.deposit||0,refundFee:0,refundDeposit:0,cash:+r.deposit||0,
  proof:accountsProofText(r.paymentProof),
  note:"No es ingreso; pendiente de devolver o ya devuelta según la reserva"}));
 refundsDone.forEach(r=>movements.push({
  ts:r.refundTransferredAt,date:accountsFmtDate(r.refundTransferredAt),type:"Devolución hecha",
  concept:r.zoneName||"Reserva",who:(r.name||"")+" · "+(r.home||""),
  reservationDate:accountsFmtDate(r.date),turn:r.turnLabel||"",
  fee:0,deposit:0,refundFee:+r.refundFee||0,refundDeposit:+r.refundDeposit||0,cash:-refundTotal(r),
  proof:accountsProofText(r.paymentProof),note:r.cancelReason||"Transferencia registrada"}));
 movements.sort((a,b)=>(a.ts||0)-(b.ts||0)||a.type.localeCompare(b.type));
 const pendingRows=[];
 pendingReservations.forEach(r=>pendingRows.push({
  date:accountsFmtDate(r.date),type:"Reserva pendiente de pago",concept:r.zoneName||"Reserva",
  who:(r.name||"")+" · "+(r.home||""),turn:r.turnLabel||"",
  fee:r.billingMode==="monthly"?0:(+r.fee||0),deposit:+r.deposit||0,monthly:0,
  total:round2((r.billingMode==="monthly"?0:(+r.fee||0))+(+r.deposit||0)),
  due:r.paymentDeadline?accountsFmtDateTime(r.paymentDeadline):"",
  proof:accountsProofText(r.paymentProof),
  note:r.billingMode==="monthly"?"La cuota va en la cuenta mensual; aquí solo consta la fianza":""}));
 pendingMonthly.forEach(a=>pendingRows.push({
  date:periodName(a.period),type:a.status==="open"?"Cuenta mensual abierta":"Cuenta mensual cerrada",
  concept:"Cuenta mensual "+periodLabel(a.period),who:a.home||"",turn:"",
  fee:0,deposit:0,monthly:accountAmountDue(a),total:accountAmountDue(a),
  due:a.dueAt?accountsFmtDate(a.dueAt):"",proof:accountsProofText(a.paymentProof),
  note:a.status==="open"?"Acumulando":"Pendiente de pago"}));
 const summary=[
  ["Cuotas cobradas por reserva",feesUpfront,"Sala "+money(salaCollected)+" · Pistas "+money(pistasCollected)],
  ["Cuotas cobradas en cuentas mensuales",feesMonthly,"Por fecha de pago de la cuenta"],
  ["Total de cuotas cobradas",feesCollected,"Ingreso del periodo"],
  ["Fianzas recibidas",depositsTotal,"Separadas: no son ingreso"],
  ["Devoluciones de cuota hechas",-refundFeeDone,"Por fecha de transferencia"],
  ["Devoluciones de fianza hechas",-refundDepositDone,"Por fecha de transferencia"],
  ["Movimiento neto registrado",round2(feesCollected+depositsTotal-refundsDoneTotal),"Cuotas + fianzas recibidas − devoluciones hechas"],
  ["Pendiente de cobro del periodo",pendingTotal,"Reservas del periodo y cuentas mensuales del periodo"],
  ["Devoluciones pendientes del periodo",refundsPendingTotal,"Canceladas en el periodo y aún sin transferir"],
  ["Fianzas activas pendientes de devolver hoy",depositsHeldNow,"Foto actual, no solo del periodo"]
 ];
 return{community:c,selection:sel,all,accounts,paidUpfront,paidMonthly,depositsReceived,
  refundsDone,refundsPending,pendingReservations,pendingMonthly,monthlyRows,relevantReservations,
  movements,pendingRows,summary,totals:{feesUpfront,feesMonthly,feesCollected,salaCollected,
  pistasCollected,depositsTotal,refundFeeDone,refundDepositDone,refundsDoneTotal,
  refundFeePending,refundDepositPending,refundsPendingTotal,pendingReservationFees,
  pendingReservationDeposits,pendingMonthlyTotal,pendingMonthlyOpen,pendingMonthlyClosed,
  pendingTotal,depositsHeldNow,netFees:round2(feesCollected-refundFeeDone),
  cashNet:round2(feesCollected+depositsTotal-refundsDoneTotal)}};
}
function accountsAvailableYears(c,all,accounts){
 const years=new Set([new Date().getFullYear(),accountsExportYear]);
 all.forEach(r=>[r.date,dk(r.paidAt||r.approvedAt||r.createdAt||Date.now()),
  r.refundTransferredAt?dk(r.refundTransferredAt):"",r.cancelledAt?dk(r.cancelledAt):""]
  .forEach(d=>{const y=+String(d||"").slice(0,4);if(y>=2000&&y<=2100)years.add(y)}));
 accounts.forEach(a=>[a.period,a.paidAt?dk(a.paidAt):"",a.closedAt?dk(a.closedAt):""]
  .forEach(d=>{const y=+String(d||"").slice(0,4);if(y>=2000&&y<=2100)years.add(y)}));
 return[...years].sort((a,b)=>b-a);
}
function accountsExportHtml(c,all,accounts){
 const sel=accountsSelection(),report=buildAccountsReport(c,sel),years=accountsAvailableYears(c,all,accounts);
 return `<div class="accountsExport noprint">
  <div class="accountsExportHead"><b>Exportar cuentas</b><span>${esc(sel.label)} · solo ${esc(c.name)}</span></div>
  <div class="accountsExportControls">
   <div class="accountsMode" role="group" aria-label="Periodo de exportación">
    <button type="button" class="${sel.mode==="month"?"on":""}" onclick="setAccountsExportMode('month')">Mes</button>
    <button type="button" class="${sel.mode==="year"?"on":""}" onclick="setAccountsExportMode('year')">Año</button>
   </div>
   <select id="accountsExportYear" aria-label="Año" onchange="setAccountsExportYear(this.value)">
    ${years.map(y=>`<option value="${y}" ${y===sel.year?"selected":""}>${y}</option>`).join("")}
   </select>
   <select id="accountsExportMonth" aria-label="Mes" onchange="setAccountsExportMonth(this.value)" ${sel.mode==="year"?"disabled":""}>
    ${ACCOUNTS_MONTHS.map((name,i)=>`<option value="${i+1}" ${i+1===sel.month?"selected":""}>${name}</option>`).join("")}
   </select>
   <button type="button" class="green exportBtn" onclick="exportAccountsExcel()">Excel</button>
   <button type="button" class="soft exportBtn" onclick="exportAccountsPdf()">PDF</button>
  </div>
  <div class="accountsExportSummary">
   <span>Cuotas cobradas: <b>${money(report.totals.feesCollected)}</b></span>
   <span>Fianzas recibidas: <b>${money(report.totals.depositsTotal)}</b></span>
   <span>Pendiente: <b>${money(report.totals.pendingTotal)}</b></span>
   <span>Devoluciones hechas: <b>${money(report.totals.refundsDoneTotal)}</b></span>
  </div>
  <p class="accountsExportNote">Cobrado por fecha de pago · fianzas separadas, no son ingreso · devoluciones por fecha de transferencia.</p>
 </div>`;
}
function accountsFileBase(report){
 const clean=String(report.community.name||"urbanizacion").normalize("NFD")
  .replace(/[\u0300-\u036f]/g,"").replace(/[^a-zA-Z0-9]+/g,"-").replace(/^-|-$/g,"")||"urbanizacion";
 return "CommonNest-Cuentas-"+clean+"-"+report.selection.fileLabel;
}
function accountsCurrentReport(){
 const c=comm();
 if(role!=="admin"||!adminInside||!c){toast("Entra en una urbanización para exportar sus cuentas");return null}
 return buildAccountsReport(c,accountsSelection());
}
/* XLSX real generado en el navegador, sin librerías externas:
   ZIP almacenado + XML de Office Open XML. */
const accountsXmlEsc=s=>String(s??"").replace(/[<>&"']/g,ch=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;","'":"&apos;"}[ch]));
function accountsColName(index){
 let n=index+1,out="";
 while(n>0){const rem=(n-1)%26;out=String.fromCharCode(65+rem)+out;n=Math.floor((n-1)/26)}
 return out;
}
function accountsXlsxCell(cell,rowIndex,colIndex){
 const ref=accountsColName(colIndex)+(rowIndex+1);
 const value=cell&&typeof cell==="object"&&"v" in cell?cell.v:cell;
 const kind=cell&&typeof cell==="object"?cell.t:"text";
 const style=cell&&typeof cell==="object"?cell.s:null;
 const styleId=style==="title"?1:style==="subtitle"?2:style==="header"?3:
  kind==="money"?(style==="total"?6:4):style==="total"?5:kind==="number"?7:0;
 const sAttr=styleId?` s="${styleId}"`:"";
 if(value===null||value===undefined||value==="")return `<c r="${ref}"${sAttr}/>`;
 if(kind==="money"||kind==="number"){
  const n=Number(value);
  return `<c r="${ref}"${sAttr}><v>${Number.isFinite(n)?n:0}</v></c>`;
 }
 return `<c r="${ref}" t="inlineStr"${sAttr}><is><t xml:space="preserve">${accountsXmlEsc(value)}</t></is></c>`;
}
function accountsXlsxSheetXml(sheet){
 const rows=sheet.rows||[];
 const widths=sheet.widths||[];
 const cols=widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("");
 const headerRow=sheet.headerRow||0;
 const lastCol=accountsColName(Math.max(0,...rows.map(r=>r.length-1)));
 const freeze=headerRow?`<sheetViews><sheetView workbookViewId="0"><pane ySplit="${headerRow}" topLeftCell="A${headerRow+1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${headerRow+1}" sqref="A${headerRow+1}"/></sheetView></sheetViews>`:
  `<sheetViews><sheetView workbookViewId="0"/></sheetViews>`;
 const filter=headerRow&&rows.length>headerRow?`<autoFilter ref="A${headerRow}:${lastCol}${rows.length}"/>`:"";
 const rowXml=rows.map((row,rowIndex)=>{
  const height=rowIndex===0?24:rowIndex===1?18:undefined;
  return `<row r="${rowIndex+1}"${height?` ht="${height}" customHeight="1"`:""}>${row.map((cell,colIndex)=>accountsXlsxCell(cell,rowIndex,colIndex)).join("")}</row>`;
 }).join("");
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>${freeze}<sheetFormatPr defaultRowHeight="16"/>
${cols?`<cols>${cols}</cols>`:""}<sheetData>${rowXml}</sheetData>${filter}
<pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/>
<pageMargins left="0.35" right="0.35" top="0.5" bottom="0.5" header="0.25" footer="0.25"/>
</worksheet>`;
}
function accountsCrc32(bytes){
 let table=accountsCrc32.table;
 if(!table){table=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;table[n]=c>>>0}accountsCrc32.table=table}
 let crc=0xffffffff;
 for(let i=0;i<bytes.length;i++)crc=table[(crc^bytes[i])&0xff]^(crc>>>8);
 return (crc^0xffffffff)>>>0;
}
function accountsZipStore(files){
 const encoder=new TextEncoder(),chunks=[],central=[];
 let offset=0;
 const u16=n=>[n&255,(n>>>8)&255];
 const u32=n=>[n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255];
 files.forEach(file=>{
  const name=encoder.encode(file.name),data=file.data,crc=accountsCrc32(data);
  const local=new Uint8Array([
   ...u32(0x04034b50),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x5c21),
   ...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0),...name]);
  chunks.push(local,data);
  central.push(new Uint8Array([
   ...u32(0x02014b50),...u16(20),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x5c21),
   ...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0),...u16(0),
   ...u16(0),...u16(0),...u32(0),...u32(offset),...name]));
  offset+=local.length+data.length;
 });
 const centralSize=central.reduce((sum,x)=>sum+x.length,0);
 const end=new Uint8Array([
  ...u32(0x06054b50),...u16(0),...u16(0),...u16(files.length),...u16(files.length),
  ...u32(centralSize),...u32(offset),...u16(0)]);
 return new Blob([...chunks,...central,end],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
function buildAccountsXlsxBlob(sheets){
 const encoder=new TextEncoder();
 const safeSheets=sheets.map((sheet,i)=>({
  ...sheet,name:String(sheet.name||"Hoja "+(i+1)).replace(/[\\/?*\[\]:]/g," ").slice(0,31)||"Hoja "+(i+1)}));
 const contentTypes=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${safeSheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("\n")}
</Types>`;
 const rootRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
 const workbook=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<workbookPr/><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="18000" windowHeight="9000"/></bookViews>
<sheets>${safeSheets.map((sheet,i)=>`<sheet name="${accountsXmlEsc(sheet.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets>
<calcPr calcId="191029"/></workbook>`;
 const workbookRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${safeSheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("\n")}
<Relationship Id="rId${safeSheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
 const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00\\ €"/></numFmts>
<fonts count="5">
<font><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="16"/><color rgb="FF0B2A4A"/><name val="Calibri"/></font>
<font><sz val="11"/><color rgb="FF5D7488"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><color rgb="FF0B2A4A"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><color rgb="FF14532D"/><name val="Calibri"/></font>
</fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE8F2FB"/><bgColor rgb="FFE8F2FB"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFEEF8F1"/><bgColor rgb="FFEEF8F1"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FFC7DCEE"/></left><right style="thin"><color rgb="FFC7DCEE"/></right><top style="thin"><color rgb="FFC7DCEE"/></top><bottom style="thin"><color rgb="FFC7DCEE"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="8">
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"><alignment vertical="top" horizontal="right"/></xf>
<xf numFmtId="0" fontId="4" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="164" fontId="4" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="top" horizontal="right"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="top" horizontal="right"/></xf>
</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
 const files=[
  {name:"[Content_Types].xml",data:encoder.encode(contentTypes)},
  {name:"_rels/.rels",data:encoder.encode(rootRels)},
  {name:"xl/workbook.xml",data:encoder.encode(workbook)},
  {name:"xl/_rels/workbook.xml.rels",data:encoder.encode(workbookRels)},
  {name:"xl/styles.xml",data:encoder.encode(styles)},
  ...safeSheets.map((sheet,i)=>({name:"xl/worksheets/sheet"+(i+1)+".xml",
   data:encoder.encode(accountsXlsxSheetXml(sheet))}))
 ];
 return accountsZipStore(files);
}
function accountsSheetTitle(report,sheetTitle){
 return[
  [{v:"CommonNest · Cuentas",s:"title"}],
  [{v:report.community.name+" · "+report.selection.label+" · "+sheetTitle,s:"subtitle"}],
  []
 ];
}
function accountsExcelSheets(report){
 const moneyCell=(v,total=false)=>({v:+v||0,t:"money",s:total?"total":undefined});
 const header=values=>values.map(v=>({v,s:"header"}));
 const summaryRows=[
  ...accountsSheetTitle(report,"Resumen"),
  header(["Concepto","Importe","Criterio"]),
  ...report.summary.map((row,i)=>[
   {v:row[0],s:[2,6].includes(i)?"total":undefined},
   moneyCell(row[1],[2,6].includes(i)),row[2]]),
  [],
  [{v:"Criterio contable",s:"header"}],
  ["Cobrado por fecha de pago; cuentas mensuales por fecha de pago de la cuenta."],
  ["Fianzas separadas: no son ingreso."],
  ["Devoluciones hechas por fecha de transferencia; pendientes por fecha de cancelación."],
  ["Pendiente: reservas con fecha en el periodo y cuentas mensuales cuyo mes está en el periodo."],
  ["Solo se exporta la urbanización abierta; nunca Todas."],
  ["La suscripción CommonNest no está incluida en estos totales."]
 ];
 const movementRows=[
  ...accountsSheetTitle(report,"Movimientos"),
  header(["Fecha","Tipo","Concepto","Vecino / vivienda","Fecha reserva o mes","Turno","Cuota cobrada","Fianza recibida","Devolución cuota","Devolución fianza","Movimiento neto","Justificante","Nota"]),
  ...report.movements.map(m=>[m.date,m.type,m.concept,m.who,m.reservationDate,m.turn,
   moneyCell(m.fee),moneyCell(m.deposit),moneyCell(-m.refundFee),moneyCell(-m.refundDeposit),
   moneyCell(m.cash),m.proof,m.note]),
  [{v:"Totales",s:"total"},{v:"",s:"total"},{v:"",s:"total"},{v:"",s:"total"},{v:"",s:"total"},{v:"",s:"total"},
   moneyCell(report.totals.feesCollected,true),moneyCell(report.totals.depositsTotal,true),
   moneyCell(-report.totals.refundFeeDone,true),moneyCell(-report.totals.refundDepositDone,true),
   moneyCell(report.totals.cashNet,true),{v:"",s:"total"},{v:"",s:"total"}]
 ];
 const pendingRows=[
  ...accountsSheetTitle(report,"Pendientes"),
  header(["Fecha / mes","Tipo","Concepto","Vecino / vivienda","Turno","Cuota pendiente","Fianza pendiente","Cuenta mensual pendiente","Total pendiente","Vencimiento","Justificante","Nota"]),
  ...report.pendingRows.map(p=>[p.date,p.type,p.concept,p.who,p.turn,moneyCell(p.fee),
   moneyCell(p.deposit),moneyCell(p.monthly),moneyCell(p.total),p.due,p.proof,p.note]),
  [{v:"Totales",s:"total"},{v:"",s:"total"},{v:"",s:"total"},{v:"",s:"total"},{v:"",s:"total"},
   moneyCell(report.totals.pendingReservationFees,true),
   moneyCell(report.totals.pendingReservationDeposits,true),
   moneyCell(report.totals.pendingMonthlyTotal,true),
   moneyCell(report.totals.pendingTotal,true),{v:"",s:"total"},{v:"",s:"total"},{v:"",s:"total"}],
  [],
  [{v:"Devoluciones pendientes del periodo",s:"header"}],
  header(["Cancelación","Zona","Vecino / vivienda","Fecha reserva","Turno","Cuota a devolver","Fianza a devolver","Total","Motivo","Justificante"]),
  ...report.refundsPending.map(r=>[accountsFmtDate(r.cancelledAt||r.createdAt),r.zoneName||"",
   (r.name||"")+" · "+(r.home||""),accountsFmtDate(r.date),r.turnLabel||"",
   moneyCell(r.refundFee),moneyCell(r.refundDeposit),moneyCell(refundTotal(r)),
   r.cancelReason||"",accountsProofText(r.paymentProof)]),
  [{v:"Total pendiente de devolver",s:"total"},{v:"",s:"total"},{v:"",s:"total"},{v:"",s:"total"},{v:"",s:"total"},
   moneyCell(report.totals.refundFeePending,true),moneyCell(report.totals.refundDepositPending,true),
   moneyCell(report.totals.refundsPendingTotal,true),{v:"",s:"total"},{v:"",s:"total"}]
 ];
 const reservationRows=[
  ...accountsSheetTitle(report,"Reservas"),
  header(["Fecha reserva","Zona","Turno","Vecino","Vivienda","Estado","Cobro","Cuota","Fianza","Pagada","Fecha de pago","Fianza devuelta","Justificante","Devolución cuota","Devolución fianza","Estado devolución","Fecha transferencia","Motivo cancelación"]),
  ...report.relevantReservations.map(r=>[accountsFmtDate(r.date),r.zoneName||"",r.turnLabel||"",
   r.name||"",r.home||"",accountsReservationStatus(r),
   r.billingMode==="monthly"?"Cuenta mensual":"Por reserva",moneyCell(r.fee),moneyCell(r.deposit),
   r.paid?"Sí":"No",r.paid?accountsFmtDateTime(accountsPaidTs(r)):"",
   r.depositReturned?"Sí":"No",accountsProofText(r.paymentProof),
   moneyCell(r.refundFee),moneyCell(r.refundDeposit),
   refundTotal(r)>0?(r.refundTransferredAt?"Hecha":"Pendiente"):"Sin devolución",
   accountsFmtDateTime(r.refundTransferredAt),r.cancelReason||""])
 ];
 const monthlyRows=[
  ...accountsSheetTitle(report,"Cuentas mensuales"),
  header(["Mes","Vivienda","Cuenta","Estado","Inclusión en el periodo","Total acumulado","Importe debido","Cierre","Vencimiento","Fecha de pago","Justificante","Reservas que suman"]),
  ...report.monthlyRows.map(({account:a,inclusion})=>[
   periodName(a.period),a.home||"",{v:+a.accountNo||1,t:"number"},
   {open:"Abierta acumulando",closed:"Cerrada pendiente",paid:"Pagada"}[a.status]||a.status,
   inclusion,moneyCell(a.status==="open"?accountTotal(a):a.totalAmount),
   moneyCell(accountAmountDue(a)),accountsFmtDateTime(a.closedAt),accountsFmtDate(a.dueAt),
   a.status==="paid"?accountsFmtDateTime(accountsAccountPaidTs(a)):"",
   accountsProofText(a.paymentProof),
   accountItems(a).sort((x,y)=>String(x.date).localeCompare(String(y.date)))
    .map(r=>accountsFmtDate(r.date)+" "+(r.zoneName||"")+" "+(r.turnLabel||"")+" "+money(r.monthlyAmount)).join(" | ")])
 ];
 const refundRows=[
  ...accountsSheetTitle(report,"Devoluciones"),
  header(["Estado","Fecha transferencia / cancelación","Zona","Vecino / vivienda","Fecha reserva","Turno","Cuota","Fianza","Total","Motivo","Justificante"]),
  ...report.refundsDone.map(r=>["Hecha",accountsFmtDate(r.refundTransferredAt),r.zoneName||"",
   (r.name||"")+" · "+(r.home||""),accountsFmtDate(r.date),r.turnLabel||"",
   moneyCell(-(+r.refundFee||0)),moneyCell(-(+r.refundDeposit||0)),moneyCell(-refundTotal(r)),
   r.cancelReason||"",accountsProofText(r.paymentProof)]),
  ...report.refundsPending.map(r=>["Pendiente",accountsFmtDate(r.cancelledAt||r.createdAt),r.zoneName||"",
   (r.name||"")+" · "+(r.home||""),accountsFmtDate(r.date),r.turnLabel||"",
   moneyCell(r.refundFee),moneyCell(r.refundDeposit),moneyCell(refundTotal(r)),
   r.cancelReason||"",accountsProofText(r.paymentProof)])
 ];
 return[
  {name:"Resumen",widths:[42,18,72],headerRow:4,rows:summaryRows},
  {name:"Movimientos",widths:[13,24,24,28,18,16,16,16,18,18,18,38,42],headerRow:4,rows:movementRows},
  {name:"Pendientes",widths:[18,28,24,28,16,17,17,22,17,20,38,44],headerRow:4,rows:pendingRows},
  {name:"Reservas",widths:[15,22,16,24,18,22,18,14,14,10,20,16,38,17,17,18,20,34],headerRow:4,rows:reservationRows},
  {name:"Cuentas mensuales",widths:[20,20,10,22,34,18,18,20,15,20,38,72],headerRow:4,rows:monthlyRows},
  {name:"Devoluciones",widths:[16,30,22,28,15,16,15,15,15,34,38],headerRow:4,rows:refundRows}
 ];
}
function exportAccountsExcel(){
 const report=accountsCurrentReport();if(!report)return;
 try{
  const blob=buildAccountsXlsxBlob(accountsExcelSheets(report));
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=accountsFileBase(report)+".xlsx";
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
  toast("Excel de cuentas generado: "+report.selection.label);
 }catch(e){console.error("[CommonNest] Excel de cuentas",e);toast("No se pudo generar el Excel de cuentas")}
}
function accountsPrintTable(headers,rows,moneyCols=[]){
 if(!rows.length)return `<p class="empty">Sin registros en este periodo.</p>`;
 return `<table><thead><tr>${headers.map((h,i)=>`<th class="${moneyCols.includes(i)?"num":""}">${esc(h)}</th>`).join("")}</tr></thead>
 <tbody>${rows.map(row=>`<tr class="${row.total?"totalRow":""}">${row.cells.map((cell,i)=>
  `<td class="${moneyCols.includes(i)?"num":""}">${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}
function accountsPrintHtml(report){
 const t=report.totals;
 const summaryRows=report.summary.map((row,i)=>({total:[2,6].includes(i),cells:[row[0],money(row[1]),row[2]]}));
 const movementRows=report.movements.map(m=>({cells:[m.date,m.type,m.concept,m.who,m.reservationDate,
  money(m.fee),money(m.deposit),money(-m.refundFee),money(-m.refundDeposit),money(m.cash),m.proof]}));
 movementRows.push({total:true,cells:["","Totales","","","",money(t.feesCollected),money(t.depositsTotal),
  money(-t.refundFeeDone),money(-t.refundDepositDone),money(t.cashNet),""]});
 const pendingRows=report.pendingRows.map(p=>({cells:[p.date,p.type,p.concept,p.who,money(p.fee),
  money(p.deposit),money(p.monthly),money(p.total),p.due,p.proof]}));
 pendingRows.push({total:true,cells:["","Totales","","",money(t.pendingReservationFees),
  money(t.pendingReservationDeposits),money(t.pendingMonthlyTotal),money(t.pendingTotal),"",""]});
 const refundRows=[
  ...report.refundsDone.map(r=>({cells:["Hecha",accountsFmtDate(r.refundTransferredAt),r.zoneName||"",
   (r.name||"")+" · "+(r.home||""),accountsFmtDate(r.date),money(-(+r.refundFee||0)),
   money(-(+r.refundDeposit||0)),money(-refundTotal(r)),accountsProofText(r.paymentProof)]})),
  ...report.refundsPending.map(r=>({cells:["Pendiente",accountsFmtDate(r.cancelledAt||r.createdAt),r.zoneName||"",
   (r.name||"")+" · "+(r.home||""),accountsFmtDate(r.date),money(r.refundFee),
   money(r.refundDeposit),money(refundTotal(r)),accountsProofText(r.paymentProof)]}))
 ];
 const monthlyRows=report.monthlyRows.map(({account:a,inclusion})=>({cells:[
  periodName(a.period),a.home||"",{open:"Abierta",closed:"Cerrada pendiente",paid:"Pagada"}[a.status]||a.status,
  inclusion,money(accountAmountDue(a)),a.status==="paid"?accountsFmtDate(accountsAccountPaidTs(a)):"",
  accountsProofText(a.paymentProof),
  accountItems(a).map(r=>accountsFmtDate(r.date)+" "+(r.zoneName||"")+" "+money(r.monthlyAmount)).join(" | ")]}));
 const reservationRows=report.relevantReservations.map(r=>({cells:[
  accountsFmtDate(r.date),r.zoneName||"",r.turnLabel||"",r.name||"",r.home||"",
  accountsReservationStatus(r),money(r.fee),money(r.deposit),r.paid?"Sí":"No",
  r.paid?accountsFmtDate(accountsPaidTs(r)):"",accountsProofText(r.paymentProof),
  refundTotal(r)>0?(r.refundTransferredAt?"Devolución hecha":"Devolución pendiente"):""]}));
 return `<article class="accountsPrintDoc">
  <div class="accountsPrintHead">${brandLockup("print")}
   <div><h1>Cuentas · ${esc(report.community.name)}</h1>
   <p>${esc(report.selection.label)} · Generado el ${esc(fmtDateTime())}</p></div>
  </div>
  <h2>Resumen</h2>
  ${accountsPrintTable(["Concepto","Importe","Criterio"],summaryRows,[1])}
  <h2>Movimientos del periodo</h2>
  ${accountsPrintTable(["Fecha","Tipo","Concepto","Vecino / vivienda","Reserva / mes","Cuota","Fianza","Dev. cuota","Dev. fianza","Neto","Justificante"],movementRows,[5,6,7,8,9])}
  <h2>Pendiente de cobro del periodo</h2>
  ${accountsPrintTable(["Fecha / mes","Tipo","Concepto","Vecino / vivienda","Cuota","Fianza","Cuenta mensual","Total","Vencimiento","Justificante"],pendingRows,[4,5,6,7])}
  <h2>Devoluciones</h2>
  ${accountsPrintTable(["Estado","Fecha","Zona","Vecino / vivienda","Reserva","Cuota","Fianza","Total","Justificante"],refundRows,[5,6,7])}
  <h2>Cuentas mensuales</h2>
  ${accountsPrintTable(["Mes","Vivienda","Estado","Inclusión","Importe debido","Fecha de pago","Justificante","Reservas que suman"],monthlyRows,[4])}
  <h2>Reservas relacionadas con el periodo</h2>
  ${accountsPrintTable(["Fecha","Zona","Turno","Vecino","Vivienda","Estado","Cuota","Fianza","Pagada","Fecha de pago","Justificante","Devolución"],reservationRows,[6,7])}
  <div class="accountsPrintNotes"><b>Criterio:</b> cobrado por fecha de pago; cuentas mensuales por fecha de pago de la cuenta.
  Fianzas separadas, no son ingreso. Devoluciones hechas por fecha de transferencia y pendientes por fecha de cancelación.
  Pendiente: reservas con fecha en el periodo y cuentas mensuales cuyo mes está en el periodo.
  Solo incluye ${esc(report.community.name)}. La suscripción CommonNest no está incluida en estos totales.</div>
 </article>`;
}
function exportAccountsPdf(){
 const report=accountsCurrentReport();if(!report)return;
 const target=$("accountsPrint");
 if(!target)return toast("No se pudo preparar el PDF de cuentas");
 target.innerHTML=accountsPrintHtml(report);
 target.setAttribute("aria-hidden","false");
 document.body.classList.add("printing-accounts");
 const oldTitle=document.title;
 document.title=accountsFileBase(report);
 let cleaned=false;
 const cleanup=()=>{
  if(cleaned)return;cleaned=true;
  document.body.classList.remove("printing-accounts");
  document.title=oldTitle;
  target.setAttribute("aria-hidden","true");
 };
 window.addEventListener("afterprint",cleanup,{once:true});
 setTimeout(cleanup,120000);
 toast("Elige «Guardar como PDF» en la ventana de impresión");
 setTimeout(()=>window.print(),60);
}

function collectedThisMonth(c,all,accounts){
 const now=new Date();
 const report=buildAccountsReport(c,{mode:"month",year:now.getFullYear(),month:now.getMonth()+1,
  label:ACCOUNTS_MONTHS[now.getMonth()]+" de "+now.getFullYear(),
  fileLabel:now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")});
 return{period:periodOf(dk(now)),sala:report.totals.salaCollected,
  pistas:report.totals.pistasCollected,cuentas:report.totals.feesMonthly,
  total:report.totals.feesCollected}}
function viewMoney(){const c=comm();const all=S.reservations.filter(r=>!r._occ&&r.communityId===c.id);
 const list=all.filter(r=>r.status!=="cancelled");
 const accounts=(S.monthlyAccounts||[]).filter(a=>a.communityId===c.id)
  .sort((a,b)=>b.period.localeCompare(a.period)||a.home.localeCompare(b.home)||b.accountNo-a.accountNo);
 const openAccounts=accounts.filter(a=>a.status==="open");
 const closedAccounts=accounts.filter(a=>a.status==="closed");
 const paidAccounts=accounts.filter(a=>a.status==="paid");
 const openSum=openAccounts.reduce((a,x)=>a+accountTotal(x),0);
 const closedSum=closedAccounts.reduce((a,x)=>a+accountAmountDue(x),0);
 const paidMonthlySum=paidAccounts.reduce((a,x)=>a+accountAmountDue(x),0);
 const currentPeriod=periodOf(dk(new Date()));
 const endedOpen=openAccounts.filter(a=>a.period<currentPeriod).length;
 const fees=list.filter(r=>r.status==="confirmed"&&r.paid&&r.billingMode!=="monthly").reduce((a,r)=>a+(+r.fee||0),0)+paidMonthlySum;
 const deps=list.filter(r=>r.paid&&["confirmed","awaiting_payment"].includes(r.status)&&!r.depositReturned).reduce((a,r)=>a+(+r.deposit||0),0);
 const refunds=all.filter(refundPending).sort((a,b)=>(a.cancelledAt||0)-(b.cancelledAt||0)||a.date.localeCompare(b.date));
 const refundsDone=all.filter(refundDone).sort((a,b)=>(b.refundTransferredAt||0)-(a.refundTransferredAt||0));
 const refundSum=refunds.reduce((a,r)=>a+refundTotal(r),0);
 const collected=collectedThisMonth(c,all,accounts);
 $("view").innerHTML=`<section class="card"><h2>Cuentas de ${esc(c.name)}</h2>
 <div class="moneyMonthTotal"><div><b>Total cobrado este mes</b> · ${esc(periodName(collected.period))}</div><div class="amount">${money(collected.total)}</div>
 <div class="moneyBreakdown"><span>Sala: <b>${money(collected.sala)}</b></span><span>Pistas pago por reserva: <b>${money(collected.pistas)}</b></span><span>Cuentas mensuales pagadas: <b>${money(collected.cuentas)}</b></span></div>
 ${LIVE&&!paymentDatesAvailable?`<p class="muted">El total de este mes puede no incluir pagos antiguos sin fecha exacta.</p>`:""}</div>
 <p>Cuotas pagadas en total (histórico): <b>${money(fees)}</b><br>Cuentas mensuales acumulando: <b>${money(openSum)}</b> (${openAccounts.length}) · Cerradas pendientes de pago: <b>${money(closedSum)}</b> (${closedAccounts.length})<br>Fianzas de reservas activas pendientes de devolver: <b>${money(deps)}</b><br>Devoluciones de reservas canceladas pendientes: <b>${money(refundSum)}</b> (${refunds.length})<br>IBAN: <b>${esc(c.iban||"pendiente de configurar")}</b></p>
 ${LIVE&&!monthlyAvailable?`<p class="muted"><b>Cuenta mensual no disponible todavía.</b> Contacta con CommonNest.</p>`:""}
 ${accountsExportHtml(c,all,accounts)}</section>
 <section class="card"><h2>Cuentas mensuales de pistas</h2>
 <p class="muted">Bloqueo: <b>${c.debtBlockMode==="off"?"sin bloqueo":c.debtBlockMode==="auto"?"automático":"manual"}</b> · Ajustes &gt; Pago</p>
 ${endedOpen?`<div class="row"><button class="amber" onclick="closeEndedMonthlyAccounts()">Cerrar cuentas de meses terminados (${endedOpen})</button></div>`:""}
 ${closedAccounts.length?`<h3>Cerradas · pendientes de pago (${closedAccounts.length})</h3>${closedAccounts.map(a=>monthlyAccountCard(a,true)).join("")}`:'<p class="muted">Sin cuentas cerradas pendientes.</p>'}
 ${openAccounts.length?`<h3>Abiertas · acumulando (${openAccounts.length})</h3>${openAccounts.map(a=>monthlyAccountCard(a,true)).join("")}`:""}
 ${paidAccounts.length?`<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:800">Cuentas mensuales pagadas (${paidAccounts.length})</summary>${paidAccounts.map(a=>monthlyAccountCard(a,true)).join("")}</details>`:""}
 </section>
 <section class="card"><h2>Devoluciones pendientes</h2><p class="muted">Las hace administración/comunidad por transferencia a la vivienda. Marca «transferencia hecha» solo cuando esté enviada.</p>
 ${refunds.length?refunds.map(r=>refundCard(r)).join(""):'<p class="muted">Sin devoluciones pendientes.</p>'}
 ${refundsDone.length?`<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:800">Devoluciones hechas (${refundsDone.length})</summary>${refundsDone.map(r=>refundCard(r,true)).join("")}</details>`:""}
 </section>
 <section class="card"><h2>Suscripción CommonNest</h2><p class="muted">Precio por urbanización.</p>
${c.subscription?`<p><b>${money(subscriptionMonthlyAmount(c.subscription))}/mes</b> · Estado <b>${esc(c.subscription.status)}</b><br>Inicio <b>${fmt(c.subscription.starts_on)}</b> · Renovación <b>${fmt(c.subscription.renews_on)}</b></p>`
:LIVE?`<p><b>${money(subscriptionMonthlyAmount(null,c.price,c.status))}/mes</b> · Estado <b>${esc(c.status==="Mes gratis"?"Pendiente":c.status)}</b><br>Renovación <b>${fmtY(c.renewalDate||c.trialEnds)}</b></p>`
:`<p><b>${money(subscriptionMonthlyAmount(null,c.price,c.status))}/mes</b> · Estado <b>${esc(c.status==="Mes gratis"?"Pendiente":c.status)}</b><br>Renovación <b>${fmtY(c.renewalDate||c.trialEnds)}</b></p>
<div class="grid"><div><label>Estado</label><select id="subStatus">${["Pendiente","Activa","Pausada","Cancelada"].map(x=>`<option ${x===(c.status==="Mes gratis"?"Pendiente":c.status)?"selected":""}>${x}</option>`).join("")}</select></div>
<div><label>Precio suscripción (€/mes)</label><input id="subPrice" type="number" min="0" step="0.01" value="${subscriptionMonthlyAmount(null,c.price,c.status)}"></div>
<div><label>Fecha de renovación</label><input id="subRenewal" type="date" value="${c.renewalDate||c.trialEnds||""}"></div></div>
<button class="soft" onclick="saveSub()">Guardar suscripción</button>`}</section>
<section class="card"><h2>Reservas</h2>${list.length?list.map(r=>resCard(r,false,false,"view")).join(""):'<p class="muted">Sin reservas.</p>'}</section>`}
function saveSub(){const c=comm();c.status=$("subStatus").value;c.price=(+$("subPrice").value||0)*12;c.renewalDate=$("subRenewal").value||c.trialEnds;render();toast("Suscripción actualizada")}
const TPL_FIELDS=[["nombre","Nombre"],["comunidad","Comunidad"],["zona","Zona"],["fecha","Fecha"],["turno","Turno"],["cuota","Cuota"],["fianza","Fianza"],["total","Importe"],["iban","IBAN"],["concepto","Concepto"],["horas","Horas"],["plazo","Plazo"]];
const tplReadable=t=>String(t||"").replace(/\{\{(\w+)\}\}/g,(m,k)=>"["+(TPL_FIELDS.find(x=>x[0]===k)?.[1]||k)+"]");
const tplStored=t=>{let out=String(t||"");TPL_FIELDS.forEach(([k,label])=>{out=out.split("["+label+"]").join("{{"+k+"}}")});return out};
function insertTplField(key,field){const el=$("tpl_"+key);if(!el)return;const label=TPL_FIELDS.find(x=>x[0]===field)?.[1]||field;const text="["+label+"]";const a=el.selectionStart??el.value.length,b=el.selectionEnd??a;el.value=el.value.slice(0,a)+text+el.value.slice(b);el.focus();el.setSelectionRange(a+text.length,a+text.length);previewTpl(key)}
function tplPreviewVars(c){const z=c.zones[0];return{nombre:"María García",zona:z?.name||"Sala común",fecha:addD(7),turno:z?.turns?.[0]?.label||"Mañana",cuota:z?.fee??50,fianza:z?.deposit??100,plazo:Date.now()+(c.paymentHours??48)*3600000}}
function tplField(c,key,label){return `<label>${label}</label><div class="tplChips">${TPL_FIELDS.map(([k,name])=>`<button type="button" onclick="insertTplField('${key}','${k}')">${name}</button>`).join("")}</div><textarea id="tpl_${key}" rows="3" oninput="previewTpl('${key}')">${esc(tplReadable(c.templates[key]))}</textarea><div class="preview" id="prev_${key}">${esc(renderTpl(c,key,tplPreviewVars(c)))}</div>`}
function previewTpl(key){const c=comm();c.templates[key]=tplStored($("tpl_"+key).value);$("prev_"+key).textContent=renderTpl(c,key,tplPreviewVars(c))}
function setSettingsTab(t){settingsTab=t;render()}
function viewSettings(){const c=comm();
 const tabs=[["normas","Normas"],["precios","Pago"],["avisos","Avisos"],["zonas","Zonas"],["comunidad","Comunidad"],["gestion","Gestión interna"]];
 let body="";
 if(settingsTab==="normas")body=`<section class="card"><h2>Normas</h2>
 <h3>Sala común</h3><label>¿Cómo se adjudican las reservas de sala?</label><select id="sAlloc" onchange="document.getElementById('sLimitWrap').hidden=this.value!=='limit'">
 <option value="priority" ${c.allocationMode==="priority"?"selected":""}>Prioridad, sin máximo</option>
 <option value="limit" ${c.allocationMode==="limit"?"selected":""}>Límite anual</option></select>
 <details class="help"><summary aria-label="Ayuda">?</summary><p>Sala: prioridad sin máximo o límite anual. Pádel: primero que solicita.</p></details>
 <div class="grid"><div><label>Margen de confirmación de sala (días)</label><input id="sPriority" type="number" value="${c.priorityDays}"></div>
 <div id="sLimitWrap" class="conditionalField" ${c.allocationMode==="limit"?"":"hidden"}><label>Máximo de sala al año por vivienda</label><input id="sLimit" type="number" value="${c.annualLimit}"></div>
 <div><label>Antelación mínima común (días)</label><input id="sMinAdv" type="number" value="${c.minAdvanceDays}"></div>
 <div><label>Antelación máxima de sala (días, salvo acto con fecha fija)</label><input id="sAdvance" type="number" value="${c.advanceDays}"></div>
 <div><label>Recordatorio común (días antes)</label><input id="sReminder" type="number" value="${c.reminderDays}"></div>
 <div><label>Anulación común: días para recuperar la cuota</label><input id="sCancelDays" type="number" value="${c.cancellationDays}"></div>
 <div><label>Modo de gestión común</label><select id="sManagement"><option value="auto" ${c.managementMode==="auto"?"selected":""}>Gestión automática</option><option value="manual" ${c.managementMode==="manual"?"selected":""}>Confirmación manual</option></select></div></div><details class="help"><summary aria-label="Ayuda">?</summary><p>Automática: CommonNest confirma según las normas. Tú mantienes el control y puedes cancelar. Manual: confirmas tú cada solicitud.</p></details>
 <details class="help"><summary aria-label="Ayuda anulación">?</summary><p>Con antelación: cuota y fianza. Sin antelación: solo fianza. Revocar pendiente: gratis.</p></details>
 <label>Un turno al día por vivienda en salas</label><select id="sOneTurn"><option value="1" ${c.oneTurnPerDay?"selected":""}>Sí, solo mañana o tarde</option><option value="0" ${!c.oneTurnPerDay?"selected":""}>No, puede reservar los dos turnos</option></select>
 <label>Normas de conducta</label><textarea id="sRules" rows="12">${esc(rulesBaseText(c.rules))}</textarea><div class="preview rulesText">${esc(rulesSummary(c))}</div>
 <label>Aviso de privacidad</label><textarea id="sPrivacy" rows="3">${esc(c.privacy)}</textarea>
 <button class="green" onclick="saveSettings()">Guardar normas</button></section>`;
 else if(settingsTab==="precios")body=`<section class="card"><h2>Pago e impagos</h2>
 <div class="grid"><div><label>Plazo de pago tras el visto bueno (horas)</label><input id="sPayment" type="number" value="${c.paymentHours??48}"></div></div>
 <label>IBAN de cobro y fianza</label><input id="sIban" value="${esc(c.iban)}"><label>Concepto de la transferencia</label><input id="sConcept" value="${esc(c.paymentConcept||"Reserva zona común")}">
 ${c.zones.some(z=>z.type==="hourly")?`<h3>Cuenta mensual de pistas e impagos</h3>
 <div class="grid"><div><label>Días para pagar al cerrar el mes</label><input id="sMonthlyDue" type="number" min="0" value="${c.monthlyDueDays??7}"></div>
 <div><label>Bloqueo por impago</label><select id="sDebtMode" onchange="document.getElementById('sDebtAutoWrap').hidden=this.value!=='auto'">
  <option value="manual" ${c.debtBlockMode==="manual"?"selected":""}>Manual: bloquea administración desde Vecinos</option>
  <option value="auto" ${c.debtBlockMode==="auto"?"selected":""}>Automático al superar importe o días de deuda</option>
  <option value="off" ${c.debtBlockMode==="off"?"selected":""}>Sin bloqueo por impago</option></select></div>
 <div id="sDebtAutoWrap" class="conditionalField" ${c.debtBlockMode==="auto"?"":"hidden"}><div><label>Automático: deuda mayor de (€; 0 = cualquier importe)</label><input id="sDebtAmount" type="number" min="0" step="0.5" value="${c.debtBlockAmount??0}"></div>
 <div><label>Automático: días tras el vencimiento</label><input id="sDebtDays" type="number" min="0" value="${c.debtBlockAfterDays??0}"></div></div></div>
 <details class="help"><summary aria-label="Ayuda">?</summary><p>Cuenta mensual por vivienda. Bloqueo automático: meses cerrados vencidos.</p></details>
`:""}
 <button class="green" onclick="saveSettings()">Guardar pago</button></section>`;
 else if(settingsTab==="avisos")body=`<section class="card"><h2>Avisos</h2><p class="muted">Pulsa un dato para insertarlo en el texto.</p>
 ${tplField(c,"paymentRequest","Solicitud de pago tras el visto bueno (plazo configurado en Pago)")}${tplField(c,"confirmed","Confirmación")}${tplField(c,"rejected","Rechazo")}${tplField(c,"payment","Recordatorio de pago")}${tplField(c,"reminder","Recordatorio previo")}${tplField(c,"waitlist","Lista de espera")}
 <button class="green" onclick="saveSettings()">Guardar avisos</button></section>`;
 else if(settingsTab==="zonas")body=`<section class="card"><div class="zonesHelpRow"><details class="help"><summary aria-label="Ayuda sobre zonas">?</summary><p>Precio, fianza, días y horarios por zona.</p></details></div>
 ${c.zones.map(z=>zoneSettingsCard(c,z)).join("")}
 <label>Nueva zona</label><input id="newZone" placeholder="Pista de pádel, piscina, sala…">
  <label>Tipo</label><select id="newZoneType" onchange="document.getElementById('newZoneDurWrap').style.display=this.value==='hourly'?'block':'none'"><option value="turns">Sala por turnos largos</option><option value="hourly">Pista por horas</option></select>
  <div id="newZoneDurWrap" style="display:none"><label>Duraciones permitidas en la pista (según las normas)</label><div class="checks">${DURATION_OPTIONS.map(d=>`<label><input type="checkbox" class="newZoneDur" value="${d}" checked>${durationLabel(d)}</label>`).join("")}</div></div>
  <button onclick="addZone()">Añadir zona</button></section>
 <section class="card"><h2>Bloquear una fecha completa</h2><label>Fecha</label><input id="blockDate" type="date" value="${selDate}">
 <label>Motivo</label><input id="blockReason" placeholder="Mantenimiento, acto de la comunidad…"><button class="amber" onclick="blockDay()">Bloquear día en la zona elegida</button></section>`;
 else if(settingsTab==="gestion")body=`<section class="card"><h2>Gestión interna</h2><p class="muted">Servicios y Tablón son módulos del portal de vecinos. Desde aquí solo gestionas profesionales y moderas anuncios.</p><div class="row"><button class="green grow" onclick="openAdminInternal('servicios')">Profesionales y valoraciones</button><button class="green grow" onclick="openAdminInternal('tablon')">Moderación del tablón</button></div></section>`;
 else body=`<section class="card"><h2>Comunidad</h2>
 <label>Nombre de la comunidad</label><input id="sName" value="${esc(c.name)}">
 <label>Color de esta comunidad</label><div class="colorRow">${Object.entries(COMMUNITY_COLORS).map(([k,col])=>`<button type="button" class="colorSwatch ${c.color===k?"on":""}" style="background:linear-gradient(180deg,${col.light},${col.dark})" title="${col.name}" aria-label="Color ${col.name}" onclick="setCommunityColor('${k}')"></button>`).join("")}</div>
 <p class="muted"><b>${commColor(c).name}</b></p>
 <button class="green" onclick="saveSettings()">Guardar comunidad</button></section>`;
 $("view").innerHTML=`
 <nav class="subtabs">${tabs.map(t=>`<button class="${settingsTab===t[0]?"on":"soft"}" onclick="setSettingsTab('${t[0]}')">${t[1]}</button>`).join("")}</nav>${body}`}
function zoneSettingsCard(c,z){return `<div class="card zoneCard"><div class="zoneHead"><h3 class="zoneTitle">${esc(zoneNameText(z.name))}</h3><details class="zoneRename"><summary>Renombrar</summary><label>Nombre de la zona</label><input id="zName_${z.id}" value="${esc(zoneNameText(z.name))}" aria-label="Nombre de la zona ${esc(zoneNameText(z.name))}"></details></div>
 <label>Tipo de zona</label><select id="zType_${z.id}"><option value="turns" ${z.type==="turns"?"selected":""}>Sala por turnos largos</option><option value="hourly" ${z.type==="hourly"?"selected":""}>Pista por horas</option></select>
 <div class="grid"><div><label>Precio de esta zona (€; 0 = gratis)</label><input id="zFee_${z.id}" type="number" min="0" value="${z.fee??0}"></div>
 <div><label>Fianza de esta zona (€)</label><input id="zDeposit_${z.id}" type="number" min="0" value="${z.deposit??0}"></div>
 <div><label>Extra fin de semana</label><select id="zWeType_${z.id}" onchange="document.getElementById('zWeValWrap_${z.id}').hidden=this.value==='none'"><option value="none" ${z.weekendExtraType==="none"?"selected":""}>Sin extra</option><option value="percent" ${z.weekendExtraType==="percent"?"selected":""}>Porcentaje %</option><option value="fixed" ${z.weekendExtraType==="fixed"?"selected":""}>Importe fijo €</option></select></div>
 <div id="zWeValWrap_${z.id}" class="conditionalField" ${z.weekendExtraType==="none"?"hidden":""}><label>Valor del extra</label><input id="zWeVal_${z.id}" type="number" value="${z.weekendExtraValue||0}"></div></div>
 ${z.type==="hourly"?`<div class="grid"><div><label>Antelación máxima de esta pista (días)</label><input id="zAdvance_${z.id}" type="number" min="1" value="${z.advanceDays??14}"></div></div>`:""}
${z.type==="hourly"?`<h3>Pista por horas</h3>
 <label>¿Cómo se cobra la cuota de esta pista?</label><select id="zBilling_${z.id}">
  <option value="monthly" ${z.billingMode==="monthly"?"selected":""}>Cuenta mensual</option>
  <option value="upfront" ${z.billingMode==="upfront"?"selected":""}>Por reserva</option></select>
 <div class="grid">
 <div><label>Abre</label><input id="zOpen_${z.id}" type="time" value="${z.openTime}"></div>
 <div><label>Cierra</label><input id="zClose_${z.id}" type="time" value="${z.closeTime}"></div>
 <div><label>Máx. reservas por semana y vivienda (0 = sin máximo)</label><input id="zMaxWeekly_${z.id}" type="number" value="${z.maxWeekly}"></div>
 <div id="zGuestFeeWrap_${z.id}" class="conditionalField" ${z.allowGuests?"":"hidden"}><label>Precio por invitado de fuera (€)</label><input id="zGuestFee_${z.id}" type="number" value="${z.guestFee}"></div>
 <div><label>Invitados</label><select id="zGuests_${z.id}" onchange="document.getElementById('zGuestFeeWrap_${z.id}').hidden=this.value!=='1'"><option value="0" ${!z.allowGuests?"selected":""}>No se cobran invitados</option><option value="1" ${z.allowGuests?"selected":""}>Permitir invitados con precio</option></select></div></div>
 <label>Duraciones permitidas</label><div class="checks">${DURATION_OPTIONS.map(d=>`<label><input type="checkbox" class="zDur_${z.id}" value="${d}" ${z.durations.includes(d)?"checked":""}>${durationLabel(d)}</label>`).join("")}</div>
 <h3>Extras por hora</h3>
 <details class="help"><summary aria-label="Ayuda extras">?</summary><p>Pulsa las horas y pulsa «Aplicar extra». Pulsa una hora con extra para quitarlo.</p></details>
 <div class="hourgrid extraGrid">${hourSlots(z,30).map(t=>extraHourBtn(z,t)).join("")}</div>
 <div class="grid" style="margin-top:12px">
 <div><label>Etiqueta del extra</label><input id="zExtraLabel_${z.id}" placeholder="Focos, Hora punta…" value="Focos"></div>
 <div><label>Tipo</label><select id="zExtraType_${z.id}"><option value="fixed">Importe fijo €/hora</option><option value="percent">Porcentaje % del precio</option></select></div>
 <div><label>Valor</label><input id="zExtraValue_${z.id}" type="number" step="0.5" value="3"></div></div>
 <label>Días en que se aplica</label>${dayChecks("zExtraDay_"+z.id,[0,1,2,3,4,5,6])}
 <div class="row"><button class="amber" onclick="applyHourExtra('${z.id}')">Aplicar extra a las horas elegidas</button>
 <span class="muted" id="zExtraSel_${z.id}">${(extraSel[z.id]||[]).length?"Horas elegidas: "+[...extraSel[z.id]].sort().join(", "):"Ninguna hora elegida todavía"}</span></div>
 ${(z.hourExtras||[]).length?`<h3>Extras aplicados</h3>${z.hourExtras.map(x=>`<div class="card turn"><div><b>${esc(x.label)}</b> · ${x.start}–${x.end} · ${x.type==="percent"?"+"+x.value+"%":"+"+money(x.value)+"/hora"}<br><span class="muted">${(x.days||[]).map(d=>DAYS[d].slice(0,3)).join(", ")}</span></div><button class="dangerSoft" onclick="removeHourExtra('${z.id}','${x.id}')">Quitar extra</button></div>`).join("")}`:'<p class="muted">Sin extras.</p>'}
`:
 `<h3>Turnos</h3>${z.turns.map(t=>`<div class="grid"><div><label>Nombre</label><input id="tLabel_${t.id}" value="${esc(t.label)}"></div>
 <div><label>Inicio</label><input id="tStart_${t.id}" type="time" value="${t.start}"></div><div><label>Fin</label><input id="tEnd_${t.id}" type="time" value="${t.end}"></div></div>
 <button class="dangerSoft" onclick="deleteTurn('${z.id}','${t.id}')">Eliminar turno ${esc(t.label)}</button>`).join("")}`}
 <label>Días reservables de esta zona</label>${dayChecks("zDay_"+z.id,z.allowedDays||[0,1,2,3,4,5,6])}
 <div class="row" style="margin-top:12px"><button class="green" onclick="saveZone('${z.id}')">Guardar zona</button>${z.type==="turns"?`<button class="soft" onclick="addTurn('${z.id}')">Añadir turno</button>`:""}<button class="dangerSoft" onclick="deleteZone('${z.id}')">Eliminar zona</button></div></div>`}
function setCommunityColor(k){const c=comm();if(!c||!COMMUNITY_COLORS[k])return;c.color=k;render();toast("Color de la comunidad: "+COMMUNITY_COLORS[k].name)}
function saveSettings(){const c=comm();const v=id=>$(id)?$(id).value:null;
 if(v("sName")!==null)c.name=v("sName").trim()||c.name;
 if(v("sManagement")!==null){c.managementMode=v("sManagement");c.confirmer=c.managementMode==="manual"?"president":"auto"}if(v("sAlloc")!==null)c.allocationMode=v("sAlloc");
 if(v("sPayment")!==null){c.paymentHours=+v("sPayment")||48;c.paymentDays=Math.ceil(c.paymentHours/24)}if(v("sConcept")!==null)c.paymentConcept=v("sConcept").trim()||"Reserva zona común";if(v("sReminder")!==null)c.reminderDays=+v("sReminder")||0;
 if(v("sPriority")!==null)c.priorityDays=+v("sPriority")||0;if(v("sLimit")!==null)c.annualLimit=+v("sLimit")||0;
 if(v("sMinAdv")!==null)c.minAdvanceDays=+v("sMinAdv")||0;if(v("sAdvance")!==null)c.advanceDays=+v("sAdvance")||30;
 if(v("sCancelDays")!==null)c.cancellationDays=+v("sCancelDays")||0;
 if(v("sMonthlyDue")!==null)c.monthlyDueDays=Math.max(0,+v("sMonthlyDue")||0);
 if(v("sDebtMode")!==null)c.debtBlockMode=["off","manual","auto"].includes(v("sDebtMode"))?v("sDebtMode"):"manual";
 if(v("sDebtAmount")!==null)c.debtBlockAmount=Math.max(0,+v("sDebtAmount")||0);
 if(v("sDebtDays")!==null)c.debtBlockAfterDays=Math.max(0,+v("sDebtDays")||0);if(v("sOneTurn")!==null)c.oneTurnPerDay=v("sOneTurn")==="1";
 if(v("sIban")!==null)c.iban=v("sIban").trim();if(v("sRules")!==null)c.rules=v("sRules");syncRulesText(c);if(v("sPrivacy")!==null)c.privacy=v("sPrivacy");
 ["paymentRequest","confirmed","rejected","payment","reminder","waitlist"].forEach(k=>{const el=$("tpl_"+k);if(el)c.templates[k]=tplStored(el.value)});
 render();toast("Ajustes guardados")}
function saveZone(zid){const c=comm(),z=c.zones.find(x=>x.id===zid);
  if($("zType_"+zid).value==="hourly"&&document.querySelector(".zDur_"+zid)&&![...document.querySelectorAll(".zDur_"+zid+":checked")].length)return toast("Elige al menos una duración permitida para la pista (30 min, 45 min, 1 h o 1 h 30)");
  z.name=$("zName_"+zid).value.trim()||z.name;z.type=$("zType_"+zid).value;
 z.fee=Math.max(0,+$("zFee_"+zid).value||0);z.deposit=Math.max(0,+$("zDeposit_"+zid).value||0);
 z.weekendExtraType=$("zWeType_"+zid).value;z.weekendExtraValue=+$("zWeVal_"+zid).value||0;
 z.advanceDays=z.type==="hourly"?Math.max(1,+$("zAdvance_"+zid)?.value||14):null;z.marginEnabled=z.type!=="hourly";
 z.billingMode=z.type==="hourly"?($("zBilling_"+zid)?.value==="upfront"?"upfront":"monthly"):"upfront";
 const days=readDays("zDay_"+zid);if(!days.length)return toast("Elige al menos un día reservable para esta zona");z.allowedDays=days;
 if(z.type==="hourly"){z.openTime=$("zOpen_"+zid)?.value||z.openTime;z.closeTime=$("zClose_"+zid)?.value||z.closeTime;
   const durs=[...document.querySelectorAll(".zDur_"+zid+":checked")].map(x=>+x.value);z.durations=cleanDurations(durs.length?durs:z.durations);
  z.maxWeekly=+$("zMaxWeekly_"+zid)?.value||0;z.guestFee=+$("zGuestFee_"+zid)?.value||0;z.allowGuests=$("zGuests_"+zid)?.value==="1"}
 else z.turns.forEach(t=>{if($("tLabel_"+t.id)){t.label=$("tLabel_"+t.id).value.trim()||t.label;t.start=$("tStart_"+t.id).value||t.start;t.end=$("tEnd_"+t.id).value||t.end}});
 syncRulesText(c);render();toast("Zona guardada")}
function extraHourBtn(z,t){const ex=(z.hourExtras||[]).filter(x=>overlaps(toMin(t.start),toMin(t.end),toMin(x.start),toMin(x.end)));
 const sel=(extraSel[z.id]||[]).includes(t.start);
 return `<button class="hourbtn ${ex.length?"pending":"free"} ${sel?"sel":""}" title="${ex.length?"Quitar extra "+ex.map(x=>x.label).join(", "):"Pulsa para aplicar extra"}" onclick="clickExtraHour('${z.id}','${t.start}')"><b>${t.start}</b>${ex.map(x=>`<span class="extraTag">${esc(x.label)} ${x.type==="percent"?"+"+x.value+"%":"+"+money(x.value)+"/hora"}</span>`).join("")}<small>${ex.length?"Pulsa para quitar":"Sin extra"}</small></button>`}
function clickExtraHour(zid,start){const z=comm().zones.find(x=>x.id===zid);const end=toTime(toMin(start)+30);
 const covering=(z.hourExtras||[]).filter(x=>overlaps(toMin(start),toMin(end),toMin(x.start),toMin(x.end)));
 if(covering.length){z.hourExtras=z.hourExtras.filter(x=>!covering.includes(x));extraSel[zid]=[];
  render();toast("Extra quitado: "+covering.map(x=>x.label+" "+x.start+"–"+x.end).join(", "));return}
 extraSel[zid]=extraSel[zid]||[];
 extraSel[zid]=extraSel[zid].includes(start)?extraSel[zid].filter(x=>x!==start):[...extraSel[zid],start];
 render()}
function applyHourExtra(zid){const z=comm().zones.find(x=>x.id===zid);const starts=[...(extraSel[zid]||[])].sort();
 if(!starts.length)return toast("Pulsa primero las horas en la parrilla");
 const label=($("zExtraLabel_"+zid)?.value||"Extra").trim()||"Extra";
 const type=$("zExtraType_"+zid)?.value||"fixed";const value=+$("zExtraValue_"+zid)?.value||0;
 if(value<=0)return toast("Pon un importe mayor que cero");
 const days=readDays("zExtraDay_"+zid);if(!days.length)return toast("Elige al menos un día");
 // Agrupar horas elegidas contiguas en tramos
 const ranges=[];let a=toMin(starts[0]),prev=a;
 starts.slice(1).forEach(st=>{const m=toMin(st);if(m===prev+30)prev=m;else{ranges.push([a,prev+30]);a=m;prev=m}});
 ranges.push([a,prev+30]);
 z.hourExtras=z.hourExtras||[];
 ranges.forEach(([r1,r2])=>z.hourExtras.push({id:uid(),start:toTime(r1),end:toTime(r2),type,value,label,days}));
 extraSel[zid]=[];render();toast("Extra aplicado: "+label+" en "+ranges.map(r=>toTime(r[0])+"–"+toTime(r[1])).join(", "))}
function removeHourExtra(zid,xid){const z=comm().zones.find(x=>x.id===zid);z.hourExtras=(z.hourExtras||[]).filter(x=>x.id!==xid);render();toast("Extra quitado")}
function deleteTurn(zid,tid){const z=comm().zones.find(x=>x.id===zid);if(z.turns.length<2)return toast("Debe quedar al menos un turno");if(!confirm("¿Eliminar este turno?"))return;z.turns=z.turns.filter(t=>t.id!==tid);render()}
function addZone(){const name=$("newZone").value.trim();if(!name)return toast("Pon el nombre de la zona");const type=$("newZoneType").value;
  const durs=[...document.querySelectorAll(".newZoneDur:checked")].map(x=>+x.value);
  if(type==="hourly"&&!durs.length)return toast("Elige al menos una duración permitida para la pista (30 min, 45 min, 1 h o 1 h 30)");
  comm().zones.push(normalize({communities:[{zones:[{id:uid(),name,type,billingMode:type==="hourly"?"monthly":"upfront",fee:0,deposit:0,allowedDays:[0,1,2,3,4,5,6],advanceDays:type==="hourly"?14:null,durations:durs,turns:type==="hourly"?[]:[{id:uid(),label:"Mañana",start:"10:00",end:"14:00"},{id:uid(),label:"Tarde",start:"16:00",end:"22:00"}]}]}]}).communities[0].zones[0]);
 render();toast("Zona añadida")}
function addTurn(zid){const z=comm().zones.find(x=>x.id===zid);const label=prompt("Nombre del turno:","Mediodía");if(!label)return;
 const start=prompt("Hora de inicio (HH:MM):","14:00"),end=prompt("Hora de fin (HH:MM):","16:00");if(!start||!end)return;
 z.turns.push({id:uid(),label,start,end});render();toast("Turno añadido")}
function deleteZone(zid){const c=comm();const z=c.zones.find(x=>x.id===zid);if(c.zones.length<2)return toast("Debe quedar al menos una zona");if(!confirm("¿Eliminar la zona «"+zoneNameText(z?.name||"")+"» de "+c.name+"? Dejará de poder reservarse. Las reservas ya hechas se conservan en el historial."))return;
 c.zones=c.zones.filter(z=>z.id!==zid);selZone=c.zones[0].id;render()}
