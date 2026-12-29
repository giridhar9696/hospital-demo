import {redirect} from 'next/navigation';
import {getSessionUser,sessionHome} from '@/backend/auth/session';
import {PortalShell} from '@/frontend/components/common/portal-shell';
import {PharmacyDesk} from '@/frontend/components/pharmacy/pharmacy-desk';
export const dynamic='force-dynamic';
export default async function PharmacyPage({searchParams}:{searchParams:Promise<{visit?:string}>}){const u=await getSessionUser();if(!u)redirect('/login');if(!['doctor','pharmacist','hospital_admin','super_admin'].includes(u.role))redirect(sessionHome(u.role));return <PortalShell title="Pharmacy" user={u} navItems={[{href:'/pharmacy',label:'Prescriptions and stock',icon:'packages'},{href:'/inpatient',label:'Inpatient care',icon:'patients'},...(u.role==='doctor'?[{href:'/staff',label:'My queue',icon:'appointments' as const}]:[]),...(['hospital_admin','super_admin'].includes(u.role)?[{href:'/admin/dashboard',label:'Overview',icon:'dashboard' as const}]:[])]}><PharmacyDesk role={u.role} initialVisit={(await searchParams).visit||''}/></PortalShell>;}
