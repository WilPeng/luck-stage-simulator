import { doRequest } from './bbApi'
import type { BBHouseguest } from '../types/bigbrother'

function getApiRoot(): string {
  return ((import.meta as any).env?.VITE_API_BASE || '').replace(/\/$/, '') || '/api'
}

const API_BASE = `${getApiRoot()}/bigbrother`

export interface BBArchiveSummary {
  id: string
  name: string
  archivedAt: string
  seasonName?: string
  championName?: string
  playerCount?: number
  totalRounds?: number
  summary?: Record<string, any>
  counts?: Record<string, number>
  rooms?: { id: string; name: string; icon?: string; type?: string }[]
  [key: string]: any
}

// 登录页：历史赛季列表（公开）
export async function bbGetHistoryArchivesPublic(): Promise<BBArchiveSummary[]> {
  const res = await fetch(`${API_BASE}/auth/history/archives`)
  const json = await res.json().catch(() => ({}))
  if (!res.ok || json.success === false) throw new Error(json.error || '获取历史赛季失败')
  return json.data || []
}

// 登录页：历史赛季选手登录
export async function bbHistoryLogin(archiveId: string, username: string, password: string): Promise<{ token: string; user: BBHouseguest & Record<string, any> }> {
  const res = await fetch(`${API_BASE}/auth/history/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ archiveId, username, password })
  })
  const text = await res.text()
  let json: any = {}
  try { json = text ? JSON.parse(text) : {} } catch { throw new Error('服务器返回了无效响应') }
  if (res.ok && json.success !== false) return { token: json.token, user: json.data }
  const err = new Error(json.error || '登录失败')
  ;(err as any).status = res.status
  ;(err as any).code = json?.code
  throw err
}

// ===== 历史赛季（需要登录）=====
export async function bbGetArchives(): Promise<BBArchiveSummary[]> {
  return doRequest<BBArchiveSummary[]>('/archive')
}

export async function bbGetArchive(id: string): Promise<BBArchiveSummary> {
  return doRequest<BBArchiveSummary>(`/archive/${encodeURIComponent(id)}`)
}

export async function bbCreateArchive(name?: string): Promise<BBArchiveSummary> {
  return doRequest<BBArchiveSummary>('/archive', {
    method: 'POST',
    body: JSON.stringify({ name })
  })
}

export async function bbDeleteArchive(id: string): Promise<{ id: string }> {
  return doRequest<{ id: string }>(`/archive/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function bbRenameArchive(id: string, name: string): Promise<BBArchiveSummary> {
  return doRequest<BBArchiveSummary>(`/archive/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ name })
  })
}

export async function bbGetArchiveEvents(id: string): Promise<any> {
  return doRequest<any>(`/archive/${encodeURIComponent(id)}/events`)
}

export async function bbGetArchiveChats(id: string, params: { roomId?: string; chatType?: string; keyword?: string; page?: number; pageSize?: number } = {}): Promise<{ messages: any[]; total: number; page: number; pageSize: number }> {
  const qs = new URLSearchParams()
  if (params.roomId) qs.set('roomId', params.roomId)
  if (params.chatType) qs.set('chatType', params.chatType)
  if (params.keyword) qs.set('keyword', params.keyword)
  if (params.page) qs.set('page', String(params.page))
  if (params.pageSize) qs.set('pageSize', String(params.pageSize))
  const q = qs.toString()
  return doRequest<any>(`/archive/${encodeURIComponent(id)}/chats${q ? `?${q}` : ''}`)
}

export async function bbGetArchiveReplays(id: string, params: { gameType?: string; minigameId?: string; limit?: number } = {}): Promise<any[]> {
  const qs = new URLSearchParams()
  if (params.gameType) qs.set('gameType', params.gameType)
  if (params.minigameId) qs.set('minigameId', params.minigameId)
  if (params.limit) qs.set('limit', String(params.limit))
  const q = qs.toString()
  return doRequest<any[]>(`/archive/${encodeURIComponent(id)}/replays${q ? `?${q}` : ''}`)
}

export async function bbGetArchiveReplay(id: string, replayId: string): Promise<any> {
  return doRequest<any>(`/archive/${encodeURIComponent(id)}/replay/${encodeURIComponent(replayId)}`)
}
