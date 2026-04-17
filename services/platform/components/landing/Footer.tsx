import Link from 'next/link'

export function Footer() {
  return (
    <footer className="border-t border-white/[0.04] py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[13px] text-gray-500">
        <div className="flex items-center gap-3">
          <img src="/logo-white.svg" alt="Buildlish" className="h-4 opacity-50" />
          <span className="text-gray-600">&copy; {new Date().getFullYear()}</span>
        </div>
        <div className="flex items-center gap-6">
          <a href="https://github.com/buildlish/buildlish" className="hover:text-white transition-colors">GitHub</a>
          <Link href="/docs" className="hover:text-white transition-colors">Docs</Link>
          <a href="https://github.com/buildlish/buildlish/blob/main/LICENSE" className="hover:text-white transition-colors">MIT License</a>
        </div>
      </div>
    </footer>
  )
}
