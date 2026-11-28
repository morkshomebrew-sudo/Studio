// src/app/dashboard/page.tsx
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Scroll, Users, Dices, BookOpen } from "lucide-react";

export default async function DashboardPage() {
  const session = await auth();
  const userId = session!.user!.id!;

  const [memberships, characters, recentRolls] = await Promise.all([
    prisma.campaignMember.count({ where: { userId } }),
    prisma.character.count({ where: { ownerId: userId } }),
    prisma.rollLog.findMany({
      where: { campaign: { members: { some: { userId } } } },
      orderBy: { rolledAt: "desc" },
      take: 5,
      include: { character: { select: { name: true } } },
    }),
  ]);

  const stats = [
    { label: "Campaigns", value: memberships, icon: Scroll, href: "/dashboard/campaigns", color: "text-gold" },
    { label: "Characters", value: characters, icon: Users, href: "/dashboard/characters", color: "text-purple-400" },
    { label: "Quick Roll", value: "d20", icon: Dices, href: "/dashboard/dice", color: "text-blue-400" },
    { label: "Roll History", value: "View", icon: BookOpen, href: "/dashboard/rolls", color: "text-green-400" },
  ];

  return (
    <div className="max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-display text-gold tracking-wider">
          Welcome back, {session?.user?.name?.split(" ")[0]}
        </h1>
        <p className="text-muted mt-1 italic">May your dice roll true.</p>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {stats.map(({ label, value, icon: Icon, href, color }) => (
          <Link key={href} href={href} className="card hover:border-stone-500 transition-colors group">
            <div className="card-body flex flex-col items-center text-center py-6">
              <Icon size={24} className={`${color} mb-2 group-hover:scale-110 transition-transform`} />
              <span className={`text-2xl font-display ${color}`}>{value}</span>
              <span className="text-xs text-muted font-display tracking-wider mt-1">{label}</span>
            </div>
          </Link>
        ))}
      </div>

      {/* Recent rolls */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <h2 className="font-display tracking-wider">Recent Rolls</h2>
          <Link href="/dashboard/rolls" className="text-xs text-gold hover:underline">View all →</Link>
        </div>
        <div className="divide-y divide-stone-800">
          {recentRolls.length === 0 ? (
            <div className="card-body text-muted italic text-center py-8">
              No rolls yet. Head to the dice roller!
            </div>
          ) : (
            recentRolls.map((roll) => (
              <div key={roll.id} className="px-5 py-3 flex items-center justify-between">
                <div>
                  <span className="text-sm font-display text-gold">{roll.actorLabel}</span>
                  <span className="text-xs text-muted ml-2 font-mono">{roll.formula}</span>
                </div>
                <div className="flex items-center gap-3">
                  {roll.damageType && (
                    <span className="tag">{roll.damageType}</span>
                  )}
                  <span className="text-xl font-display text-gold">{roll.total}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
