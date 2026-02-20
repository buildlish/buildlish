import React, { useEffect } from 'react'
import { cn } from '@/lib/utils'
import { Bell, CheckCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useNotificationStore } from '@/stores/notifications'
import { useTranslation } from '@/lib/i18n'

interface NotificationBellProps {
  token: string
}

function timeAgo(dateStr: string): string {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diff = Math.floor((now - then) / 1000)
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

const typeColors: Record<string, string> = {
  info: 'bg-primary',
  success: 'bg-emerald-500 dark:bg-emerald-400',
  warning: 'bg-amber-500 dark:bg-amber-400',
  error: 'bg-destructive',
  system: 'bg-muted-foreground',
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ token }) => {
  const { t } = useTranslation()
  const {
    notifications, unreadCount, panelOpen,
    connect, fetchNotifications, fetchUnreadCount,
    markRead, markAllRead, setPanelOpen,
  } = useNotificationStore()

  useEffect(() => {
    connect(token)
    fetchUnreadCount(token)
  }, [token])

  useEffect(() => {
    if (panelOpen) fetchNotifications(token)
  }, [panelOpen])

  return (
    <Popover open={panelOpen} onOpenChange={setPanelOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -end-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-3 py-2 border-b">
          <span className="font-semibold text-sm">{t('base.notification.title')}</span>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => markAllRead(token)}>
              <CheckCheck className="h-3.5 w-3.5 me-1" /> {t('base.action.mark_all_read')}
            </Button>
          )}
        </div>
        <ScrollArea className="max-h-[400px]">
          {notifications.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              {t('base.notification.empty')}
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={cn(
                  'flex items-start gap-3 px-3 py-2.5 border-b last:border-0 cursor-pointer hover:bg-muted/50 transition-colors',
                  !n.is_read && 'bg-primary/5'
                )}
                onClick={() => !n.is_read && markRead(n.id, token)}
              >
                <div className={cn(
                  'mt-1.5 w-2 h-2 rounded-full shrink-0',
                  !n.is_read ? (typeColors[n.type] || 'bg-primary') : 'bg-transparent'
                )} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium leading-tight">{n.title}</p>
                  {n.body && (
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.body}</p>
                  )}
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {timeAgo(n.created_at)}
                  </p>
                </div>
              </div>
            ))
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}
