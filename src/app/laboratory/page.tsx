import {redirect} from 'next/navigation';
import {getSessionUser,sessionHome} from '@/backend/auth/session';
import {PortalShell} from '@/frontend/components/common/portal-shell';
import {LaboratoryDesk} from '@/frontend/components/laboratory/laboratory-desk';
export const dynamic='force-dynamic';
export default async function LaboratoryPage({searchParams}:{searchParams:Promise<{visit?:string}>}){const user=await getSessionUser();if(!user)redirect('/login');if(!['doctor','lab_technician','hospital_admin','super_admin'].includes(user.role))redirect(sessionHome(user.role));const params=await searchParams;return <PortalShell title="Laboratory" user={user} navItems={[{href:'/laboratory',label:'Laboratory',icon:'reports'},...(user.role==='doctor'?[{href:'/staff',label:'My queue',icon:'appointments' as const}]:[])]}><LaboratoryDesk role={user.role} initialVisit={params.visit||''}/></PortalShell>;}
