import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { RelTime } from '@/components/RelTime'
import { readSession } from '@/lib/session'

interface Member {
  email: string
  role: 'owner' | 'admin' | 'developer' | 'billing' | 'viewer'
  joinedAt: string
  status: 'active' | 'pending'
  lastSeenAt?: string
}

export default async function MembersPage() {
  const session = await readSession()
  const me = session!.user

  const members: Member[] = [
    { email: me.email, role: 'owner', joinedAt: me.createdAt, status: 'active', lastSeenAt: new Date().toISOString() },
  ]

  return (
    <div>
      <PageHeader
        title="Members"
        description="Owner, admins, developers, billing contacts, viewers. Invites expire after 7 days."
        actions={
          <>
            <button className="h-9 px-3 rounded-md border border-foreground/15 text-sm hover:bg-foreground/[0.04]">Roles</button>
            <button className="btn-brand h-9 px-4 rounded-md text-sm font-medium">Invite member</button>
          </>
        }
      />

      <div className="rounded-xl border border-foreground/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-foreground/[0.02] text-[11px] uppercase tracking-wider text-foreground/55">
            <tr>
              <th className="text-left font-medium px-4 py-2.5">Email</th>
              <th className="text-left font-medium px-4 py-2.5">Role</th>
              <th className="text-left font-medium px-4 py-2.5">Status</th>
              <th className="text-left font-medium px-4 py-2.5">Last seen</th>
              <th className="text-right font-medium px-4 py-2.5">Joined</th>
            </tr>
          </thead>
          <tbody className="row-divider">
            {members.map((m) => (
              <tr key={m.email} className="hover:bg-foreground/[0.02]">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="h-7 w-7 rounded-full bg-foreground/10 flex items-center justify-center text-[11px] font-medium">
                      {m.email.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="font-medium">{m.email}</span>
                  </div>
                </td>
                <td className="px-4 py-3 capitalize text-foreground/75">{m.role}</td>
                <td className="px-4 py-3"><StatusBadge status={m.status} /></td>
                <td className="px-4 py-3 text-foreground/65"><RelTime iso={m.lastSeenAt} /></td>
                <td className="px-4 py-3 text-right text-foreground/55"><RelTime iso={m.joinedAt} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
