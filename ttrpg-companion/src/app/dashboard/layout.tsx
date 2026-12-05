// src/app/dashboard/layout.tsx
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Sidebar from "@/components/ui/Sidebar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <div className="flex min-h-screen">
      <Sidebar user={session.user} />
      {/* Desktop: margin-left for sidebar. Mobile: padding-top for top bar */}
      <main className="flex-1 md:ml-60 pt-[49px] md:pt-0 p-4 md:p-6 min-h-screen w-full" style={{ background: "var(--bg-deep)" }}>
        {children}
      </main>
    </div>
  );
}
