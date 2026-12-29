import type {ReactNode} from 'react';
import '@/frontend/styles/management.css';
export function ManagementTheme({children}:{children:ReactNode}){
 return <div className="management-theme">{children}</div>;
}
