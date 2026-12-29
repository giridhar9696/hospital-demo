import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assessReadiness} from './phase7-readiness.mjs';
test('opening defaults fail closed and each acceptance item needs dated reviewed evidence',async()=>{
 const opening=JSON.parse(await readFile('docs/pilot-opening.json','utf8'));assert.equal(assessReadiness(opening).ready,false);
 const complete={...opening,hospital_owner:'Hospital reviewer',support_owner:'Support reviewer',departments:['Test department'],doctors:[{name:'Test doctor',department:'Test department',fee_paise:100000,schedule_reference:'Approved schedule'}],staff_roles_confirmed:true,expected_patients_per_day:20,peak_concurrent_users:3,recovery_time_minutes:60,recovery_point_minutes:0,retention_policy_reference:'Reviewed policy',previous_release_reference:'Reviewed version',evidence:Object.fromEntries(Object.keys(opening.evidence).map(k=>[k,{status:'passed',reviewer:'Test reviewer',date:'2026-12-29',reference:'Synthetic evidence for validator test only'}]))};
 assert.equal(assessReadiness(complete).ready,true);
 for(const key of Object.keys(complete.evidence)){const changed=structuredClone(complete);changed.evidence[key].status='pending';assert.equal(assessReadiness(changed).ready,false);changed.evidence[key].status='passed';changed.evidence[key].date='2026-02-31';assert.equal(assessReadiness(changed).ready,false);}
 for(const bad of [null,[],{}, {...complete,departments:42},{...complete,expected_patients_per_day:0},{...complete,doctors:[{name:'Incomplete'}]},{...complete,staff_roles_confirmed:'true'}])assert.equal(assessReadiness(bad).ready,false);
});
