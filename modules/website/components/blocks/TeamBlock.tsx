interface TeamMember {
  name: string
  role: string
  avatar?: string
  bio?: string
}

interface TeamProps {
  props: Record<string, unknown>
}

export function TeamBlock({ props }: TeamProps) {
  const title = (props.title as string) || 'Our Team'
  const subtitle = (props.subtitle as string) || ''
  const members = (props.members as TeamMember[]) || []

  return (
    <section className="px-6 py-20">
      <div className="mx-auto max-w-7xl">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-gray-900">{title}</h2>
          {subtitle && <p className="mt-4 text-lg text-gray-600">{subtitle}</p>}
        </div>
        <div className="mt-16 grid gap-8 md:grid-cols-3 lg:grid-cols-4">
          {members.map((member, index) => (
            <div key={index} className="text-center">
              {member.avatar ? (
                <img src={member.avatar} alt={member.name} className="mx-auto h-32 w-32 rounded-full object-cover" />
              ) : (
                <div className="mx-auto flex h-32 w-32 items-center justify-center rounded-full bg-gray-200 text-3xl font-bold text-gray-500">
                  {member.name.charAt(0)}
                </div>
              )}
              <h3 className="mt-4 text-lg font-semibold text-gray-900">{member.name}</h3>
              <p className="text-sm text-blue-600">{member.role}</p>
              {member.bio && <p className="mt-2 text-sm text-gray-500">{member.bio}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
