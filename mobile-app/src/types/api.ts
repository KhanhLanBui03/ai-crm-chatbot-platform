import type { Schemas } from '@/src/types/schema'

export type ApiResponse<T> = Omit<Schemas['ApiResponse'], 'data'> & { data: T }

export type Page<T> = Omit<Schemas['Page'], 'items'> & { items: T[] }

export class ApiError extends Error {
  readonly status: number
  readonly traceId: string | null
  readonly code: string | null
  readonly data: unknown

  constructor(
    message: string,
    status: number,
    traceId: string | null,
    code: string | null = null,
    data: unknown = null,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.traceId = traceId
    this.code = code
    this.data = data
  }
}
