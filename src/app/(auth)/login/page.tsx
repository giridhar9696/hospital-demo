import LoginForm from "./login-form";
import { isDemoMode } from "@/backend/data/mode";

export const dynamic = "force-dynamic";

export default function LoginPage() { return <LoginForm demoEnabled={isDemoMode()} />; }
