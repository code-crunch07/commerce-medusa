import { AccountShell } from "@/components/account-pages";
export const metadata = { robots: { index: false } };
export default function Layout({ children }: { children: React.ReactNode }) { return <AccountShell>{children}</AccountShell>; }
