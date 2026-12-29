import {NextResponse} from 'next/server';
import {getSessionUser} from '@/backend/auth/session';
import {inpatientRead,inpatientCommand} from '@/backend/data/inpatient';
import {InpatientError,parseInpatientCommand} from '@/backend/data/inpatient-rules';
import {DatabaseOperationError} from '@/backend/data/database';
async function user(){const u=await getSessionUser();if(!u)throw new InpatientError(401,'Sign in first.');if(!['doctor','nurse','pharmacist','billing_staff','receptionist','hospital_admin','super_admin'].includes(u.role))throw new InpatientError(403,'Inpatient permission required.');return u;}
function fail(e:unknown){if(e instanceof InpatientError)return NextResponse.json({error:e.message},{status:e.status});if(e instanceof SyntaxError)return NextResponse.json({error:'Invalid JSON.'},{status:400});if(e instanceof DatabaseOperationError){const status=e.code==='42501'?403:['23505','P0001'].includes(e.code)?409:['22023','22P02','22003','22007','22008','23514'].includes(e.code)?400:503;return NextResponse.json({error:status===409?'Episode, bed, order or account changed. Refresh and review before retrying.':status===403?'Assigned staff or department permission required.':'Inpatient request unavailable or invalid.'},{status});}return NextResponse.json({error:'Save unresolved. Retain your details and retry the same request.'},{status:503});}
export async function GET(){try{return NextResponse.json(await inpatientRead(await user()),{headers:{'Cache-Control':'no-store'}});}catch(e){return fail(e);}}
export async function POST(r:Request){try{const u=await user();return NextResponse.json(await inpatientCommand(parseInpatientCommand(await r.json()),u));}catch(e){return fail(e);}}
