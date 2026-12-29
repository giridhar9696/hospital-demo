import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const text=v=>typeof v==='string'&&v.trim().length>0;
const positive=v=>Number.isSafeInteger(v)&&v>0;
const gates=['pharmacy_validation','inpatient_and_nursing_validation','discharge_and_accounting_validation','management_ui_acceptance','laboratory_validation','genuine_auth','provider_test_and_reconciliation','clinician_and_print_signoff','staff_rehearsal','capacity_test','database_restore','rollback_compatibility','downtime_and_service_handoff'];
export function assessReadiness(config){
  const pending=[];
  if(!config||typeof config!=='object'||Array.isArray(config))return {ready:false,pending:['Valid opening configuration required']};
  if(!['test','production'].includes(config.environment))pending.push('Explicit target environment');
  for(const key of ['hospital_owner','support_owner','retention_policy_reference','previous_release_reference'])if(!text(config[key]))pending.push(key);
  if(!Array.isArray(config.departments)||!config.departments.length||!config.departments.every(text))pending.push('Confirmed departments');
  if(!Array.isArray(config.doctors)||!config.doctors.length||!config.doctors.every(d=>d&&text(d.name)&&Array.isArray(config.departments)&&config.departments.includes(d.department)&&Number.isSafeInteger(d.fee_paise)&&d.fee_paise>=0&&text(d.schedule_reference)))pending.push('Doctors, departments, fees and schedule references');
  if(config.staff_roles_confirmed!==true)pending.push('Staff roles confirmed');
  for(const key of ['expected_patients_per_day','peak_concurrent_users','recovery_time_minutes'])if(!positive(config[key]))pending.push(key);
  if(!Number.isSafeInteger(config.recovery_point_minutes)||config.recovery_point_minutes<0)pending.push('recovery_point_minutes');
  for(const key of gates){const e=config.evidence?.[key];if(!e||e.status!=='passed'||!text(e.reviewer)||!text(e.reference)||!/^\d{4}-\d{2}-\d{2}$/.test(e.date||'')||Number.isNaN(Date.parse(e.date))||new Date(e.date).toISOString().slice(0,10)!==e.date)pending.push(`Evidence: ${key}`);}
  return {ready:pending.length===0,pending};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{const result=assessReadiness(JSON.parse(await readFile(process.argv[2]||'docs/pilot-opening.json','utf8')));console.log(JSON.stringify({status:result.ready?'DOCUMENTED_GATES_COMPLETE':'NOT_READY',...result,note:'Evidence references require human review. This command never authorizes deployment or activates payments.'},null,2));process.exitCode=result.ready?0:2;}
  catch{console.error('Opening configuration is unreadable or invalid JSON. No configuration values were logged.');process.exitCode=1;}
}
