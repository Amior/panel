import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { getMyHosts, getMyHostsQueryKey, renameMyHost, type AdminHostItem } from '@/service/custom/hosts'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

export default function MyHostsView() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [editingHost, setEditingHost] = useState<AdminHostItem | null>(null)
  const [name, setName] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: getMyHostsQueryKey(),
    queryFn: ({ signal }) => getMyHosts({ signal }),
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: getMyHostsQueryKey() })

  const openRename = (host: AdminHostItem) => {
    setEditingHost(host)
    setName(host.has_override ? host.remark : '')
  }

  const handleRename = async () => {
    if (!editingHost) return
    const trimmed = name.trim()
    if (!trimmed) {
      toast.error(t('hostsDialog.remarkRequired', { defaultValue: 'Remark is required' }))
      return
    }
    setIsSaving(true)
    try {
      await renameMyHost(editingHost.id, { remark: trimmed })
      await refresh()
      toast.success(t('myHosts.renameSuccess', { defaultValue: 'Host renamed successfully' }))
      setEditingHost(null)
    } catch (error: any) {
      toast.error(error?.data?.detail || error?.message || t('myHosts.renameFailed', { defaultValue: 'Failed to rename host' }))
    } finally {
      setIsSaving(false)
    }
  }

  const handleReset = async (host: AdminHostItem) => {
    setIsSaving(true)
    try {
      await renameMyHost(host.id, { remark: null })
      await refresh()
      toast.success(t('myHosts.resetSuccess', { defaultValue: 'Host name reset to default' }))
    } catch (error: any) {
      toast.error(error?.data?.detail || error?.message || t('myHosts.resetFailed', { defaultValue: 'Failed to reset host name' }))
    } finally {
      setIsSaving(false)
    }
  }

  const renameable = (data ?? []).filter(host => host.allow_admin_rename)

  return (
    <div className="flex w-full flex-col gap-4">
      {isLoading ? (
        <div className="grid gap-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      ) : renameable.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <h3 className="text-lg font-semibold">{t('myHosts.emptyTitle', { defaultValue: 'No hosts available to rename' })}</h3>
            <p className="text-muted-foreground mx-auto mt-2 max-w-2xl">
              {t('myHosts.emptyDescription', { defaultValue: 'The manager has not allowed renaming any host yet.' })}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {renameable.map(host => (
            <Card key={host.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{host.remark}</span>
                    {host.has_override && <Badge variant="secondary">{t('myHosts.customName', { defaultValue: 'Custom name' })}</Badge>}
                    {host.is_disabled && <Badge variant="destructive">{t('disabled', { defaultValue: 'Disabled' })}</Badge>}
                  </div>
                  {host.has_override && (
                    <p className="text-muted-foreground truncate text-xs">
                      {t('myHosts.defaultName', { defaultValue: 'Default name' })}: {host.original_remark}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {host.has_override && (
                    <Button variant="outline" size="sm" disabled={isSaving} onClick={() => handleReset(host)}>
                      <RotateCcw className="h-4 w-4" />
                      {t('myHosts.resetToDefault', { defaultValue: 'Reset to default' })}
                    </Button>
                  )}
                  <Button size="sm" onClick={() => openRename(host)}>
                    <Pencil className="h-4 w-4" />
                    {t('myHosts.rename', { defaultValue: 'Rename' })}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!editingHost} onOpenChange={open => !open && setEditingHost(null)}>
        <DialogContent className="w-full max-w-md">
          <DialogHeader>
            <DialogTitle>{t('myHosts.renameTitle', { defaultValue: 'Rename Host' })}</DialogTitle>
            <DialogDescription>
              {t('myHosts.renameDescription', { defaultValue: 'This name is only used for your own users’ configs.' })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Input
              autoFocus
              value={name}
              onChange={event => setName(event.target.value)}
              placeholder={t('myHosts.enterName', { defaultValue: 'Enter a name' })}
              onKeyDown={event => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  void handleRename()
                }
              }}
            />
            {editingHost && (
              <p className="text-muted-foreground text-xs">
                {t('myHosts.defaultName', { defaultValue: 'Default name' })}: {editingHost.original_remark}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingHost(null)} disabled={isSaving}>
              {t('cancel', { defaultValue: 'Cancel' })}
            </Button>
            <Button onClick={handleRename} disabled={isSaving}>
              {t('save', { defaultValue: 'Save' })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
