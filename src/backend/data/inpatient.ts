import type {SessionUser} from '@/types';
import type {InpatientCommand,InpatientContext} from '@/types/inpatient';
import {isDemoMode} from './mode';
import {callDatabase} from './database';
import {mutateStore} from './store';
import {commandInpatient,readInpatient} from './inpatient-rules';
export function inpatientRead(u:SessionUser):Promise<InpatientContext>{return isDemoMode()?Promise.resolve(mutateStore(s=>readInpatient(s,u))):callDatabase('inpatient_read',{});}
export function inpatientCommand(c:InpatientCommand,u:SessionUser):Promise<{id:string}>{return isDemoMode()?Promise.resolve(mutateStore(s=>commandInpatient(s,c,u))):callDatabase('inpatient_command',{p_input:c});}
