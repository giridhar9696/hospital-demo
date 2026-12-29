import {NextResponse} from 'next/server';
import {getSessionUser} from '@/backend/auth/session';
import {pharmacyRead,pharmacyCommand} from '@/backend/data/pharmacy';
import {parsePharmacyCommand} from '@/backend/data/pharmacy-workflow';
import {PharmacyError} from '@/backend/data/pharmacy-rules';
import {DatabaseOperationError} from '@/backend/data/database';
async function user(){const u=await getSessionUser();if(!u)throw new PharmacyError(401,'Sign in first.');if(!['doctor','pharmacist','hospital_admin','super_admin'].includes(u.role))throw new PharmacyError(403,'Pharmacy permission required.');return u;}
function fail(e:unknown){if(e instanceof PharmacyError)return NextResponse.json({error:e.message},{status:e.status});if(e instanceof SyntaxError)return NextResponse.json({error:'Invalid JSON.'},{status:400});if(e instanceof DatabaseOperationError){const status=e.code==='42501'?403:['23505','P0001'].includes(e.code)?409:['22023','22P02','22003','22007','22008','23514'].includes(e.code)?400:503;return NextResponse.json({error:status===409?'Prescription, catalogue or stock changed. Refresh and review before retrying.':status===403?'Pharmacy permission required.':'Pharmacy request unavailable or invalid.'},{status});}return NextResponse.json({error:'Save unresolved. Retain your details and retry the same request.'},{status:503});}
export async function GET(){try{return NextResponse.json(await pharmacyRead(await user()),{headers:{'Cache-Control':'no-store'}});}catch(e){return fail(e);}}
export async function POST(r:Request){try{const u=await user();return NextResponse.json(await pharmacyCommand(parsePharmacyCommand(await r.json()),u));}catch(e){return fail(e);}}
