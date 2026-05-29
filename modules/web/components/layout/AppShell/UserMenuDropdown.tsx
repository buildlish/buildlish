import React from 'react'
import {
  ChevronsUpDown,
  Code2,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  UserCircle,
  WandSparkles,
} from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth, useCurrentUser, useToken } from '@/core/AppContext'
import { useTranslation } from '@/lib/i18n'
import { useNavigationStore } from '@/stores/navigation'
import { useDevModeStore } from '@/stores/devmode'
import { useStudioStore } from '@/stores/studio'
import { useThemeStore } from '@/stores/theme'

interface UserMenuDropdownProps {
  align?: 'start' | 'end'
  /**
   * Compact = avatar + first-name button used in the borderless
   * launcher header. Non-compact fills its width and is used in the
   * sidebar footer.
   */
  compact?: boolean
  /**
   * Callback to open the My-Account dialog. The dialog itself lives at
   * the shell root so this menu only signals open intent.
   */
  onOpenAccount: () => void
}

/**
 * User identity + preferences dropdown. Single source of truth for the
 * launcher and sidebar footers — both call the same component with
 * different layout flags. All side effects (theme, dev mode, studio,
 * server reload, logout) live here so the orchestrator stays clean.
 */
export const UserMenuDropdown: React.FC<UserMenuDropdownProps> = ({
  align = 'end',
  compact = false,
  onOpenAccount,
}) => {
  const user = useCurrentUser()
  const token = useToken() || ''
  const { logout } = useAuth()
  const { t } = useTranslation()
  const { theme, setTheme } = useThemeStore()
  const devMode = useDevModeStore()
  const studioMode = useStudioStore()
  const viewType = useNavigationStore((s) => s.viewType)
  const getActiveMenuItem = useNavigationStore((s) => s.getActiveMenuItem)

  const [reloading, setReloading] = React.useState(false)

  const handleReload = async () => {
    setReloading(true)
    try {
      const res = await fetch('/api/admin/reload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        window.location.reload()
      }
    } catch {
      // Reload failures are surfaced by the network panel; nothing useful to do here.
    } finally {
      setReloading(false)
    }
  }

  const handleToggleStudio = () => {
    if (!studioMode.enabled) {
      const item = getActiveMenuItem()
      studioMode.setContext(item?.model || null, null, viewType || 'list')
    }
    studioMode.toggle()
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={compact ? 'sm' : 'default'}
          className={compact ? 'gap-2' : 'w-full justify-start gap-2 px-2'}
        >
          <Avatar className="h-6 w-6">
            <AvatarFallback className="text-xs">
              {(user?.displayName || user?.username || '?').charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className={compact ? 'text-sm hidden sm:inline' : 'truncate text-sm'}>
            {user?.displayName || user?.username}
          </span>
          {!compact && <ChevronsUpDown className="ms-auto h-4 w-4 opacity-50" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-56">
        <DropdownMenuLabel>{t('base.shell.my_account')}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onOpenAccount}>
          <UserCircle className="h-4 w-4" />
          {t('base.shell.profile')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {theme === 'dark' ? t('base.pref.light_mode') : t('base.pref.dark_mode')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => devMode.toggle()}>
          <Code2 className="h-4 w-4" />
          {devMode.enabled ? t('base.dev.disable_mode') : t('base.dev.enable_mode')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleToggleStudio}>
          <WandSparkles className="h-4 w-4" />
          {studioMode.enabled ? 'Exit Studio' : 'Open Studio'}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={reloading} onClick={handleReload}>
          <RefreshCw className={`h-4 w-4 ${reloading ? 'animate-spin' : ''}`} />
          {reloading ? t('base.dev.reloading') : t('base.dev.reload_modules')}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={logout} className="text-destructive">
          <LogOut className="h-4 w-4" />
          {t('base.action.logout')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
