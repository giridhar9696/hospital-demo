import {randomUUID} from 'node:crypto';
import {createLaboratoryFixture,labVisit} from './laboratory-fixture.mjs';
import {commandInpatient,parseInpatientCommand} from '../src/backend/data/inpatient-rules.ts';
import {commandPharmacy,parsePharmacyCommand} from '../src/backend/data/pharmacy-workflow.ts';
import {saveClinicalCommand} from '../src/backend/data/clinical-rules.ts';
import {commandLab,parseLabCommand} from '../src/backend/data/laboratory-rules.ts';
export function createHmsFixture({rehearsal=false}={}){
 const s=createLaboratoryFixture(),stamp=new Date().toISOString();for(const [name,role]of [['hms-pharmacist','pharmacist'],['hms-nurse','nurse'],['hms-other-nurse','nurse'],['hms-billing','billing_staff'],['hms-reception','receptionist']])s.profiles.push({id:name==='hms-nurse'?'00000000-0000-4000-8000-000000000061':name==='hms-other-nurse'?'00000000-0000-4000-8000-000000000062':name,email:`${name}@example.test`,full_name:`Synthetic ${name}`,phone:'9999999911',role,created_at:stamp,updated_at:stamp});
 const admin=s.profiles.find(p=>p.role==='hospital_admin'||p.role==='super_admin'),doctor=s.profiles.find(p=>p.id==='lab-doctor'),nurse=s.profiles.find(p=>p.email==='hms-nurse@example.test'),pharmacist=s.profiles.find(p=>p.id==='hms-pharmacist');
 const ids={bed:randomUUID(),bed2:randomUUID(),medicine:randomUUID(),line:randomUUID(),visit:labVisit,patient:s.patients[0].id,doctor:s.doctors[0].id,nurse:nurse.id};
 const ip=(action,id,extra={},actor=admin)=>commandInpatient(s,parseInpatientCommand({action,id,version:s.inpatient_episodes?.find(e=>e.id===id)?.version||0,request_id:randomUUID(),confirmed:true,body:'Synthetic test documentation only',reason:'Synthetic reviewed reason',reference:randomUUID(),occurred_at:stamp,...extra}),actor);
 ip('bed',ids.bed,{ward:'SYNTHETIC WARD',room:'Demo room',label:'A',active:true});ip('bed',ids.bed2,{ward:'SYNTHETIC WARD',room:'Demo room',label:'B',active:true});
 commandPharmacy(s,parsePharmacyCommand({action:'catalogue',id:ids.medicine,version:0,request_id:randomUUID(),medicine:{code:'SYNTHETIC-ONLY',name:'Synthetic training medicine',strength:'Not a clinical product',form:'Training form',unit:'training unit',active:true}}),admin);
 if(rehearsal){
  ids.episode=ip('admit',randomUUID(),{patient_id:ids.patient,doctor_id:ids.doctor,nurse_ids:[nurse.id],bed_id:ids.bed,source_visit_id:labVisit,payer:'Synthetic self pay'}).id;
  ip('care',ids.episode,{kind:'medication_order',medicine_id:ids.medicine,dose:'Synthetic dose — not for clinical use',route:'Training route',due_at:stamp},doctor);
  ip('care',ids.episode,{kind:'observation',observations:{pulse:'Synthetic training value only'},body:'Synthetic bedside observation. No real patient measurements.'},nurse);
  ip('care',ids.episode,{kind:'discharge_summary',body:'Synthetic training admission, course and discharge condition. Not a clinical record.',discharge_medicines:'Training instructions only — no clinical use.',follow_up:'Synthetic follow-up and return precautions.'},doctor);
  ids.deposit=ip('money',ids.episode,{kind:'charge',category:'room',amount:100000}).id;ids.deposit=ip('money',ids.episode,{kind:'deposit',category:'cash',amount:100000}).id;ids.bill=ip('money',ids.episode,{kind:'final_bill'}).id;
  ids.rx=commandPharmacy(s,parsePharmacyCommand({action:'sign',id:ids.episode,version:0,request_id:randomUUID(),confirmed:true,lines:[{id:ids.line,medicine:{id:ids.medicine},quantity:5,dose:'Training dose, not for clinical use',route:'Training route',frequency:'Clinician-entered example',duration:'Training duration',instructions:'Synthetic demonstration only.'}]}),doctor).id;
  const batch=randomUUID();commandPharmacy(s,parsePharmacyCommand({action:'stock',id:batch,version:0,request_id:randomUUID(),confirmed:true,medicine_id:ids.medicine,lot:'SYNTHETIC-LOT',expires_on:'2099-01-01',quantity:10,reason:'Synthetic training receipt',reference:'SYNTHETIC-STOCK'}),pharmacist);ids.batch=batch;
  const test=randomUUID();commandLab(s,parseLabCommand({action:'catalogue',id:test,version:0,request_id:randomUUID(),body:'',reason:'',sample_reference:'',test:{code:'SYNTHETIC-UI',name:'Synthetic training laboratory test',specimen:'Training specimen',instructions:'Not for clinical use',units:'training unit',reference_range:'No clinical range configured',active:true}}),admin);const order=commandLab(s,parseLabCommand({action:'order',id:ids.episode,version:0,request_id:randomUUID(),body:test,reason:'',sample_reference:''}),doctor).id;
  const tech=s.profiles.find(p=>p.id==='lab-verifier');for(const [action,version,extra]of [['collect',1,{sample_reference:'SYNTHETIC-UI-SAMPLE'}],['receive',2,{}],['process',3,{}],['complete',4,{body:'Synthetic verified training result — no clinical use.'}],['verify',5,{}]])commandLab(s,parseLabCommand({action,id:order,version,request_id:randomUUID(),confirmed:true,body:'',reason:'',sample_reference:'',...extra}),tech);
  saveClinicalCommand(s,labVisit,{action:'finalize',version:0,request_id:randomUUID(),approved:true,body:{history:'Synthetic history',allergies:'Synthetic allergy history',symptoms:'Synthetic symptoms',findings:'Synthetic findings',assessment:'Synthetic assessment',advice:'Training advice',internal_notes:'INTERNAL-TRAINING-NOTES',patient_summary:'Synthetic patient summary — no clinical use.',follow_up:'Synthetic follow-up.'}},doctor);
 }
 return {store:s,ids};
}

