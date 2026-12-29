import type {SessionUser} from '@/types';
import type {LabCommand,LabContext} from '@/types/laboratory';
import {isDemoMode} from './mode';
import {callDatabase} from './database';
import {mutateStore} from './store';
import {commandLab,readLab} from './laboratory-rules';
export function laboratoryRead(user:SessionUser):Promise<LabContext>{return isDemoMode()?Promise.resolve(mutateStore(s=>readLab(s,user))):callDatabase('laboratory_read',{});}
export function laboratoryCommand(input:LabCommand,user:SessionUser):Promise<{id:string}>{return isDemoMode()?Promise.resolve(mutateStore(s=>commandLab(s,input,user))):callDatabase('laboratory_command',{p_input:input});}
