import type {NivaraStore,SessionUser} from '../../types/index';
import type {Medicine,PharmacyCommand,PharmacyContext,PrescriptionLine} from '../../types/pharmacy';
import {dispenseMedicine,PharmacyError} from './pharmacy-rules.ts';
const admin=(u:SessionUser)=>['hospital_admin','super_admin'].includes(u.role);
function fail(status:number,message:string):never{throw new PharmacyError(status,message);}
const text=(v:unknown,max=300)=>typeof v==='string'&&v.length<=max?v.trim():fail(400,'Invalid pharmacy field.');
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)?v:fail(400,'Invalid record reference.');
export function parsePharmacyCommand(raw:unknown):PharmacyCommand {
 if(!raw||typeof raw!=='object'||Array.isArray(raw))fail(400,'Invalid pharmacy request.');
 const x=raw as Record<string,unknown>;
 if(!['catalogue','stock','sign','cancel','dispense'].includes(String(x.action))||!Number.isSafeInteger(x.version)||Number(x.version)<0)fail(400,'Invalid action or version.');
 const c:PharmacyCommand={action:x.action as PharmacyCommand['action'],request_id:uuid(x.request_id),id:uuid(x.id),version:Number(x.version),confirmed:x.confirmed===true,reason:text(x.reason??''),reference:text(x.reference??'',150),quantity:Number(x.quantity??0),medicine_id:text(x.medicine_id??''),lot:text(x.lot??'',100),expires_on:text(x.expires_on??'',10),lines:[],replaces_id:x.replaces_id?uuid(x.replaces_id):null,line_id:text(x.line_id??''),batch_id:text(x.batch_id??'')};
 if(c.action==='catalogue'){
  const m=x.medicine as Medicine|undefined;if(!m||typeof m.active!=='boolean')fail(400,'Medicine details required.');
  c.medicine={id:c.id,code:text(m.code).toUpperCase(),name:text(m.name),strength:text(m.strength),form:text(m.form),unit:text(m.unit),active:m.active,version:c.version};
  if(['code','name','strength','form','unit'].some(k=>!c.medicine![k as keyof Medicine]))fail(400,'Code, medicine, strength, form and stock unit required.');
 }
 if(c.action==='sign'){
  if(!Array.isArray(x.lines)||!x.lines.length||x.lines.length>30)fail(400,'Enter one to thirty prescription lines.');
  c.lines=x.lines.map(raw=>{if(!raw||typeof raw!=='object'||Array.isArray(raw))fail(400,'Invalid prescription line.');const l=raw as PrescriptionLine;if(l.alternatives!==undefined&&!Array.isArray(l.alternatives))fail(400,'Invalid approved alternatives.');const quantity=l.quantity;if(!Number.isSafeInteger(quantity)||quantity<1||quantity>100000)fail(400,'Positive whole stock-unit quantity required.');const line={id:uuid(l.id),medicine:{id:uuid(l.medicine?.id)} as Medicine,alternatives:(l.alternatives||[]).map(m=>({id:uuid(m?.id)} as Medicine)),dose:text(l.dose),route:text(l.route),frequency:text(l.frequency),duration:text(l.duration),instructions:text(l.instructions,1000),quantity};if(!line.dose||!line.route||!line.frequency||!line.duration||line.alternatives.length>5)fail(400,'Complete dose, route, frequency and duration.');return line;});
  if(new Set(c.lines.map(l=>l.id)).size!==c.lines.length)fail(400,'Duplicate prescription line.');
 }
 if(['sign','cancel','stock','dispense'].includes(c.action)&&!c.confirmed)fail(400,'Explicit review and identity confirmation required.');
 if(c.action==='cancel'&&c.reason.length<5)fail(400,'Explain the signed prescription cancellation.');
 if(c.replaces_id&&c.reason.length<5)fail(400,'Explain the prescription correction.');
 if(c.action==='stock'&&(!Number.isSafeInteger(c.quantity)||!c.quantity||Math.abs(c.quantity)>100000||c.reason.length<5||c.reference.length<3||!c.lot||!/^\d{4}-\d{2}-\d{2}$/.test(c.expires_on)||Number.isNaN(Date.parse(c.expires_on))||new Date(c.expires_on).toISOString().slice(0,10)!==c.expires_on))fail(400,'Check stock quantity, batch, expiry, reference and reason.');
 if(c.action==='dispense'){uuid(c.line_id);uuid(c.batch_id);}
 return c;
}
function allowed(u:SessionUser){if(!admin(u)&&!['doctor','pharmacist'].includes(u.role))fail(403,'Pharmacy access required.');}
export function readPharmacy(s:NivaraStore,u:SessionUser):PharmacyContext {
 allowed(u);const d=s.doctors.find(d=>d.profile_id===u.id&&d.is_active),visits=(s.reception_visits||[]).filter(v=>v.doctor_id===d?.id&&v.status!=='cancelled');
 const inpatient=(s.inpatient_episodes||[]).filter(e=>e.doctor_id===d?.id&&u.role==='doctor');
 const prescriptions=(s.prescriptions||[]).filter(p=>u.role==='pharmacist'||u.role==='doctor'&&(visits.some(v=>v.id===p.visit_id)||inpatient.some(e=>e.id===p.episode_id)));
 return structuredClone({catalogue:s.medicines||[],prescriptions,batches:u.role==='doctor'?[]:s.medicine_batches||[],entries:(s.stock_entries||[]).filter(e=>admin(u)||u.role==='pharmacist'||prescriptions.some(p=>p.id===e.prescription_id)),visits:[...visits.map(v=>({id:v.id,patient_name:s.patients.find(p=>p.id===v.patient_id)?.full_name||'',patient_code:s.patients.find(p=>p.id===v.patient_id)?.patient_code||''})),...inpatient.filter(e=>e.status==='admitted').map(e=>({id:e.id,patient_name:e.patient_name,patient_code:e.patient_code+' · IP'}))]});
}
export function commandPharmacy(s:NivaraStore,c:PharmacyCommand,u:SessionUser,today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date())){
 allowed(u);s.medicines||=[];s.prescriptions||=[];s.medicine_batches||=[];s.stock_entries||=[];s.pharmacy_requests||=[];
 const prior=s.pharmacy_requests.find(r=>r.id===c.request_id),payload=JSON.stringify(c);if(prior){if(prior.actor_id!==u.id||prior.payload!==payload)fail(409,'Request already used for different details.');return prior.result;}
 const now=new Date().toISOString();let id=c.id;
 if(c.action==='catalogue'){
  if(!admin(u))fail(403,'Administrator catalogue permission required.');const existing=s.medicines.find(m=>m.id===id);if((existing?.version||0)!==c.version)fail(409,'Medicine changed. Refresh first.');if(s.medicines.some(m=>m.code===c.medicine!.code&&m.id!==id))fail(409,'Medicine code already exists.');if(existing&&(s.medicine_batches.some(b=>b.medicine_id===id)||s.inpatient_care?.some(r=>r.medicine_id===id)||s.prescriptions.some(p=>p.lines.some(l=>l.medicine.id===id||l.alternatives?.some(a=>a.id===id))))&&(['unit','strength','form'] as const).some(k=>existing[k]!==c.medicine![k]))fail(409,'Used medicine strength, form and stock unit cannot change. Create a new catalogue entry.');const m={...c.medicine!,version:c.version+1};if(existing)Object.assign(existing,m);else s.medicines.push(m);
 }else if(c.action==='stock'){
  if(u.role!=='pharmacist')fail(403,'Pharmacist stock permission required.');const m=s.medicines.find(m=>m.id===c.medicine_id&&m.active);if(!m)fail(409,'Active catalogue medicine required.');const batch=s.medicine_batches.find(b=>b.id===id);if((batch?.version||0)!==c.version)fail(409,'Batch changed. Refresh first.');if(batch&&(batch.medicine_id!==m.id||batch.lot!==c.lot||batch.expires_on!==c.expires_on))fail(409,'Batch identity cannot change.');if(!batch&&(c.quantity<0||s.medicine_batches.some(b=>b.medicine_id===m.id&&b.lot===c.lot)))fail(409,'Batch exists or negative opening stock.');if((batch?.quantity||0)+c.quantity<0)fail(409,'Adjustment exceeds stock.');if(batch){batch.quantity+=c.quantity;batch.version++;}else s.medicine_batches.push({id,medicine_id:m.id,lot:c.lot,expires_on:c.expires_on,quantity:c.quantity,version:1});s.stock_entries.push({id:crypto.randomUUID(),batch_id:id,quantity:c.quantity,actor_id:u.id,reference:c.reference,reason:c.reason,created_at:now,prescription_id:null,line_id:null});
 }else if(c.action==='cancel'){
  const ctx=readPharmacy(s,u),old=s.prescriptions.find(p=>p.id===c.id&&ctx.prescriptions.some(x=>x.id===p.id));if(u.role!=='doctor'||!old)fail(403,'Assigned doctor required to cancel a prescription.');if(old.voided||s.prescriptions.some(p=>p.replaces_id===old.id))fail(409,'Current prescription required for cancellation.');
  const episode=s.inpatient_episodes?.find(e=>e.id===old.episode_id),visit=s.reception_visits?.find(v=>v.id===old.visit_id);id=crypto.randomUUID();s.prescriptions.push({...structuredClone(old),id,root_id:old.root_id||old.id,doctor_id:episode?.doctor_id||visit!.doctor_id,doctor_name:u.full_name,lines:[],voided:true,signed_at:now,reason:c.reason,replaces_id:old.id});if(episode){episode.version++;if(episode.status!=='closed'){delete episode.clearances.nursing;delete episode.clearances.pharmacy;}}
 }else if(c.action==='sign'){
  const ctx=readPharmacy(s,u),episode=s.inpatient_episodes?.find(e=>e.id===c.id&&e.status==='admitted'&&ctx.visits.some(x=>x.id===e.id)),v=s.reception_visits?.find(v=>v.id===c.id&&ctx.visits.some(x=>x.id===v.id)&&['in_consultation','completed'].includes(v.status))||episode;if(u.role!=='doctor'||!v)fail(403,'Assigned doctor and consultation visit required.');
  const old=c.replaces_id?s.prescriptions.find(p=>p.id===c.replaces_id&&p.visit_id===v.id):null;if(c.replaces_id&&(!old||s.prescriptions.some(p=>p.replaces_id===old.id)))fail(409,'Current prescription required for correction.');
  if(!old&&s.prescriptions.some(p=>p.visit_id===v.id&&!s.prescriptions!.some(x=>x.replaces_id===p.id)))fail(409,'Correct the current prescription instead of creating a duplicate.');
  const lines=c.lines.map(l=>{const medicine=s.medicines!.find(m=>m.id===l.medicine.id&&m.active),alternatives=(l.alternatives||[]).map(a=>s.medicines!.find(m=>m.id===a.id&&m.active));if(!medicine||alternatives.some(m=>!m||m.unit!==medicine.unit||m.id===medicine.id))fail(409,'Active medicines and alternatives with identical stock units required.');return {...l,medicine:structuredClone(medicine),alternatives:structuredClone(alternatives) as Medicine[]};});
  const root=old?.root_id||old?.id;const family=s.prescriptions.filter(p=>(p.root_id||p.id)===root).map(p=>p.id);
  for(const l of old?.lines||[]){const issued=-s.stock_entries.filter(e=>family.includes(e.prescription_id||'')&&e.line_id===l.id&&e.quantity<0).reduce((n,e)=>n+e.quantity,0);const next=lines.find(x=>x.id===l.id);if(issued&&(!next||next.medicine.id!==l.medicine.id||next.quantity<issued))fail(409,'Preserve issued lines and quantities; document changes in the correction.');}
  id=crypto.randomUUID();const p=s.patients.find(p=>p.id===v.patient_id)!;s.prescriptions.push({id,root_id:root||id,episode_id:episode?.id||null,visit_id:v.id,patient_id:p.id,patient_name:p.full_name,patient_code:p.patient_code,doctor_id:v.doctor_id,doctor_name:u.full_name,lines,signed_at:now,reason:c.reason,replaces_id:old?.id||null});if(episode){episode.version++;delete episode.clearances.nursing;delete episode.clearances.pharmacy;}
 }else{
  // The enclosing request is stored once with its complete command payload.
  const episode=s.inpatient_episodes?.find(e=>e.id===s.prescriptions!.find(p=>p.id===c.id)?.episode_id);if(episode?.status==='closed')fail(409,'Inpatient account closed.');const localRequests:NonNullable<NivaraStore['pharmacy_requests']>=[];
  const result=dispenseMedicine({prescriptions:s.prescriptions,batches:s.medicine_batches,entries:s.stock_entries,requests:localRequests},{request_id:c.request_id,prescription_id:c.id,line_id:c.line_id,batch_id:c.batch_id,quantity:c.quantity,reference:c.reference,confirmed:c.confirmed},u,today,now);id=result.id;if(episode){episode.version++;delete episode.clearances.pharmacy;}
 }
 const result={id};s.pharmacy_requests.push({id:c.request_id,actor_id:u.id,payload,result});s.audit_logs.unshift({id:crypto.randomUUID(),actor_name:u.full_name,actor_role:u.role,action:c.action,entity_type:'pharmacy',entity_ref:id,created_at:now});return result;
}

