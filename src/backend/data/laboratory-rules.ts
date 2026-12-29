import type {NivaraStore,SessionUser} from '../../types/index';
import type {LabCommand,LabContext,LabTest} from '../../types/laboratory';
export class LabError extends Error { status:number;constructor(status:number,message:string){super(message);this.status=status;} }
export function parseLabCommand(raw:unknown):LabCommand {
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new LabError(400,'Invalid laboratory request.');
 const x=raw as Record<string,unknown>;
 if(!['catalogue','order','collect','receive','process','complete','verify','amend','cancel','acknowledge'].includes(String(x.action))||typeof x.request_id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x.request_id)||typeof x.id!=='string'||!x.id||x.id.length>80||!Number.isInteger(x.version)||Number(x.version)<0)throw new LabError(400,'Check action, record and version.');
 for(const key of ['body','reason','sample_reference'])if(typeof x[key]!=='string'||(x[key] as string).length>(key==='body'?6000:300))throw new LabError(400,'Check laboratory fields and lengths.');
 const c:LabCommand={action:x.action as LabCommand['action'],request_id:x.request_id,id:x.id,version:Number(x.version),body:(x.body as string).trim(),reason:(x.reason as string).trim(),sample_reference:(x.sample_reference as string).trim(),confirmed:x.confirmed===true,critical:x.critical===true,priority:x.priority==='urgent'?'urgent':'routine'};
 if(c.action==='catalogue'){
  const t=x.test as LabTest|undefined;
  if(!t||['code','name','specimen','instructions','units','reference_range'].some(k=>typeof t[k as keyof LabTest]!=='string'||String(t[k as keyof LabTest]).length>300)||!t.code.trim()||!t.name.trim()||!t.specimen.trim()||typeof t.active!=='boolean')throw new LabError(400,'Provide test code, name, specimen and catalogue details.');
  c.test={id:c.id,code:t.code.trim().toUpperCase(),name:t.name.trim(),specimen:t.specimen.trim(),instructions:t.instructions.trim(),units:t.units.trim(),reference_range:t.reference_range.trim(),active:t.active,version:c.version};
 }
 if(['verify','amend','collect'].includes(c.action)&&!c.confirmed)throw new LabError(400,'Explicit review/identity confirmation required.');
 if(['amend','cancel'].includes(c.action)&&c.reason.length<5)throw new LabError(400,'A reason of at least five characters is required.');
 if(['complete','amend'].includes(c.action)&&!c.body)throw new LabError(400,'Result text is required.');
 if(c.action==='collect'&&c.sample_reference.length<3)throw new LabError(400,'Enter the specimen label/reference.');
 return c;
}
function allowed(u:SessionUser){if(!['doctor','lab_technician','hospital_admin','super_admin'].includes(u.role))throw new LabError(403,'Laboratory access required.');}
const admin=(u:SessionUser)=>['hospital_admin','super_admin'].includes(u.role);
export function readLab(store:NivaraStore,u:SessionUser):LabContext {
 allowed(u);const doctor=store.doctors.find(d=>d.profile_id===u.id&&d.is_active);
 const visits=(store.reception_visits||[]).filter(v=>v.doctor_id===doctor?.id&&v.status!=='cancelled');
 const inpatient=(store.inpatient_episodes||[]).filter(e=>e.doctor_id===doctor?.id&&u.role==='doctor');
 const orders=admin(u)?[]:(store.lab_orders||[]).filter(o=>u.role==='lab_technician'||visits.some(v=>v.id===o.visit_id)||inpatient.some(e=>e.id===o.visit_id)).map(o=>({...structuredClone(o),result_draft:u.role==='doctor'?'':o.result_draft,critical:u.role==='doctor'?Boolean(o.results.at(-1)?.critical):o.critical}));
 store.audit_logs.unshift({id:crypto.randomUUID(),actor_name:u.full_name,actor_role:u.role,action:'READ',entity_type:'laboratory',entity_ref:'worklist',created_at:new Date().toISOString()});
 return {catalogue:store.lab_catalogue||[],orders,visits:[...visits.map(v=>({id:v.id,patient_name:store.patients.find(p=>p.id===v.patient_id)?.full_name||'',patient_code:store.patients.find(p=>p.id===v.patient_id)?.patient_code||''})),...inpatient.filter(e=>e.status==='admitted').map(e=>({id:e.id,patient_name:e.patient_name,patient_code:e.patient_code+' · IP'}))],can_verify:u.role==='lab_technician'&&store.profiles.some(p=>p.id===u.id&&p.can_verify_lab===true)};
}
export function commandLab(store:NivaraStore,c:LabCommand,u:SessionUser){
 allowed(u);store.lab_requests||=[];store.lab_catalogue||=[];store.lab_orders||=[];
 const sig=JSON.stringify(c),prior=store.lab_requests.find(r=>r.id===c.request_id);
 if(prior){if(prior.actor_id!==u.id||prior.payload!==sig)throw new LabError(409,'Request already used for different details.');return prior.result;}
 const now=new Date().toISOString(),ctx=readLab(store,u);let id=c.id;
 if(c.action==='catalogue'){
  if(!admin(u))throw new LabError(403,'Administrator catalogue access required.');
  const existing=store.lab_catalogue.find(t=>t.id===c.id);if((existing?.version||0)!==c.version)throw new LabError(409,'Catalogue changed. Refresh first.');
  if(store.lab_catalogue.some(t=>t.code===c.test!.code&&t.id!==c.id))throw new LabError(409,'Test code already exists.');
  const value={...c.test!,version:c.version+1};if(existing)Object.assign(existing,value);else store.lab_catalogue.push(value);
 }else if(c.action==='order'){
  const v=store.reception_visits?.find(v=>v.id===c.id&&ctx.visits.some(x=>x.id===v.id))||store.inpatient_episodes?.find(e=>e.id===c.id&&e.status==='admitted'&&ctx.visits.some(x=>x.id===e.id));
  const t=store.lab_catalogue.find(t=>t.id===c.body&&t.active);
  if(u.role!=='doctor'||!v||!t)throw new LabError(403,'Assigned doctor, active visit and test required.');
  const patient=store.patients.find(p=>p.id===v.patient_id)!;id=crypto.randomUUID();
  store.lab_orders.push({id,visit_id:v.id,patient_id:v.patient_id,patient_name:patient.full_name,patient_code:patient.patient_code,doctor_id:v.doctor_id,doctor_name:u.full_name,test:structuredClone(t),priority:c.priority,stage:'requested',version:1,specimen_id:null,sample_reference:'',result_draft:'',critical:false,results:[],acknowledged_at:null,created_at:now,events:[]});
 }else{
  const o=store.lab_orders.find(o=>o.id===c.id&&ctx.orders.some(x=>x.id===o.id));if(!o)throw new LabError(403,'Order access required.');
  if(o.version!==c.version)throw new LabError(409,'Order changed. Refresh before saving.');
  if(c.action==='acknowledge'){
   if(u.role!=='doctor'||o.stage!=='verified'||!o.results.at(-1)?.critical||o.acknowledged_at)throw new LabError(403,'Assigned doctor can acknowledge a verified critical result once.');o.acknowledged_at=now;
  }else{
   if(u.role!=='lab_technician')throw new LabError(403,'Lab technician access required.');
   const transitions={collect:['requested','sample_collected'],receive:['sample_collected','received'],process:['received','processing'],complete:['processing','completed'],verify:['completed','verified']} as const;
   if(c.action==='cancel'){if(['verified','cancelled'].includes(o.stage))throw new LabError(409,'This order cannot be cancelled.');o.stage='cancelled';}
   else if(c.action==='amend'){
    if(!ctx.can_verify||o.stage!=='verified')throw new LabError(403,'Authorized verifier required for result amendment.');
    o.results.push({id:crypto.randomUUID(),body:c.body,critical:c.critical,reason:c.reason,author_id:u.id,author_name:u.full_name,created_at:now});o.acknowledged_at=null;
   }else{
    const transition=transitions[c.action as keyof typeof transitions];if(!transition||o.stage!==transition[0])throw new LabError(409,'Invalid sample/result stage transition.');
    if(c.action==='verify'&&!ctx.can_verify)throw new LabError(403,'Explicit laboratory verifier permission required.');
    if(c.action==='collect'){if(store.lab_orders.some(x=>x.sample_reference===c.sample_reference&&x.id!==o.id))throw new LabError(409,'Specimen reference already used.');o.specimen_id=crypto.randomUUID();o.sample_reference=c.sample_reference;}
    if(c.action==='complete'){o.result_draft=c.body;o.critical=c.critical;}
    if(c.action==='verify')o.results.push({id:crypto.randomUUID(),body:o.result_draft,critical:o.critical,reason:'Initial verified result',author_id:u.id,author_name:u.full_name,created_at:now});
    o.stage=transition[1];
   }
  }
  o.version++;o.events.push({action:c.action,actor_id:u.id,actor_name:u.full_name,reason:c.reason,created_at:now});
 }
 const result={id};store.lab_requests.push({id:c.request_id,actor_id:u.id,payload:sig,result});store.audit_logs.unshift({id:crypto.randomUUID(),actor_name:u.full_name,actor_role:u.role,action:c.action,entity_type:'laboratory',entity_ref:id,created_at:now});return result;
}
