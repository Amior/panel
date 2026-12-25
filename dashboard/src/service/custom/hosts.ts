import { fetcher } from '@/service/http'

export interface AdminHostItem {
  id: number
  remark: string
  original_remark: string
  allow_admin_rename: boolean
  is_disabled: boolean
  has_override: boolean
  priority: number
}

export interface AdminHostRenamePayload {
  remark: string | null
}

export const getMyHostsQueryKey = () => ['/api/hosts/my'] as const

export const getMyHosts = (options?: { signal?: AbortSignal }) =>
  fetcher<AdminHostItem[]>('/api/hosts/my', {
    method: 'GET',
    signal: options?.signal,
  })

export const renameMyHost = (hostId: number, payload: AdminHostRenamePayload) =>
  fetcher<AdminHostItem>(`/api/hosts/my/${hostId}`, {
    method: 'PUT',
    body: payload,
  })
