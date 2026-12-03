export class ApiError extends Error {
  readonly status: number
  readonly detail: string | undefined

  constructor(
    status: number,
    message: string,
    detail?: string
  ) {
    super(message)

    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}