import type {SessionUser} from '@/types';
import type {PharmacyCommand,PharmacyContext} from '@/types/pharmacy';
import {isDemoMode} from './mode';
import {callDatabase} from './database';
import {mutateStore} from './store';
import {commandPharmacy,readPharmacy} from './pharmacy-workflow';
export function pharmacyRead(u:SessionUser):Promise<PharmacyContext>{return isDemoMode()?Promise.resolve(mutateStore(s=>readPharmacy(s,u))):callDatabase('pharmacy_read',{});}
export function pharmacyCommand(c:PharmacyCommand,u:SessionUser):Promise<{id:string}>{return isDemoMode()?Promise.resolve(mutateStore(s=>commandPharmacy(s,c,u))):callDatabase(c.action==='cancel'?'pharmacy_cancel':'pharmacy_command',{p_input:c});}
