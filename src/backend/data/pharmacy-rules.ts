import type {MedicineBatch,Prescription,StockEntry,DispenseRequest} from '../../types/pharmacy';
export class PharmacyError extends Error {status:number;constructor(status:number,message:string){super(message);this.status=status;}}
export interface DispensingLedger {
 prescriptions:Prescription[];batches:MedicineBatch[];entries:StockEntry[];
 requests:{id:string;actor_id:string;payload:string;result:{id:string}}[];
}
export function dispenseMedicine(ledger:DispensingLedger,input:DispenseRequest,actor:{id:string;role:string},today:string,now=new Date().toISOString()){
 if(actor.role!=='pharmacist')throw new PharmacyError(403,'Pharmacist access required.');
 if(!input||!input.confirmed||!Number.isSafeInteger(input.quantity)||input.quantity<=0||input.quantity>100000||typeof input.reference!=='string'||input.reference.trim().length<3||input.reference.length>150||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.request_id))throw new PharmacyError(400,'Confirm the patient, medicine, batch and positive whole-unit quantity.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(today)||Number.isNaN(Date.parse(today))||new Date(today).toISOString().slice(0,10)!==today)throw new PharmacyError(400,'Invalid hospital date.');
 const payload=JSON.stringify(input),prior=ledger.requests.find(r=>r.id===input.request_id);
 if(prior){if(prior.actor_id!==actor.id||prior.payload!==payload)throw new PharmacyError(409,'Request already used for different dispensing details.');return prior.result;}
 const rx=ledger.prescriptions.find(p=>p.id===input.prescription_id),line=rx?.lines.find(l=>l.id===input.line_id),batch=ledger.batches.find(b=>b.id===input.batch_id);
 if(!rx||!rx.signed_at||!line||!batch||![line.medicine.id,...(line.alternatives||[]).map(m=>m.id)].includes(batch.medicine_id))throw new PharmacyError(409,'Signed prescription and matching medicine batch required.');
 if(!Number.isSafeInteger(line.quantity)||line.quantity<=0)throw new PharmacyError(409,'Prescribed quantity requires review before dispensing.');
 if(ledger.prescriptions.some(p=>p.replaces_id===rx.id))throw new PharmacyError(409,'Prescription has been replaced; review the current signed prescription.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(batch.expires_on)||Number.isNaN(Date.parse(batch.expires_on))||new Date(batch.expires_on).toISOString().slice(0,10)!==batch.expires_on||batch.expires_on<=today)throw new PharmacyError(409,'Expired or expiry-day stock cannot be dispensed.');
 const family=ledger.prescriptions.filter(p=>(p.root_id||p.id)===(rx.root_id||rx.id)).map(p=>p.id);
 const issued=-ledger.entries.filter(e=>family.includes(e.prescription_id||'')&&e.line_id===line.id&&e.quantity<0).reduce((n,e)=>n+e.quantity,0);
 if(!Number.isSafeInteger(batch.quantity)||batch.quantity<input.quantity||input.quantity>line.quantity-issued)throw new PharmacyError(409,'Quantity exceeds available stock or remaining prescribed quantity.');
 const id=crypto.randomUUID();const entry:StockEntry={id,batch_id:batch.id,quantity:-input.quantity,actor_id:actor.id,reference:input.reference.trim(),reason:'Prescription dispensing',created_at:now,prescription_id:rx.id,line_id:line.id};
 batch.quantity-=input.quantity;batch.version++;ledger.entries.push(entry);const result={id};ledger.requests.push({id:input.request_id,actor_id:actor.id,payload,result});return result;
}
