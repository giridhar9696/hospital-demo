import {NextResponse} from 'next/server';
import {getSessionUser} from '@/backend/auth/session';
import {laboratoryRead,laboratoryCommand} from '@/backend/data/laboratory';
import {LabError,parseLabCommand} from '@/backend/data/laboratory-rules';
import {DatabaseOperationError} from '@/backend/data/database';
function fail(e:unknown){if(e instanceof LabError)return NextResponse.json({error:e.message},{status:e.status});if(e instanceof SyntaxError)return NextResponse.json({error:'Invalid JSON.'},{status:400});if(e instanceof DatabaseOperationError){const status=e.code==='42501'?403:['23505','P0001'].includes(e.code)?409:['22023','22P02'].includes(e.code)?400:503;return NextResponse.json({error:status===409?'Record or specimen reference changed. Refresh before retrying.':status===403?'Laboratory permission required.':'Laboratory request unavailable or invalid.'},{status});}return NextResponse.json({error:'Laboratory unavailable. Keep your entered details and retry the same request.'},{status:503});}
async function user(){const u=await getSessionUser();if(!u)throw new LabError(401,'Sign in first.');if(!['doctor','lab_technician','hospital_admin','super_admin'].includes(u.role))throw new LabError(403,'Laboratory permission required.');return u;}
export async function GET(){try{return NextResponse.json(await laboratoryRead(await user()),{headers:{'Cache-Control':'no-store'}});}catch(e){return fail(e);}}
export async function POST(r:Request){try{const u=await user();return NextResponse.json(await laboratoryCommand(parseLabCommand(await r.json()),u));}catch(e){return fail(e);}}
