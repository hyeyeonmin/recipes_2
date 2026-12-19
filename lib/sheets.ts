export type SheetName = 'fridge_items' | 'wishlist_recipes' | 'homemade_recipes'

const SCRIPT_URL = process.env.NEXT_PUBLIC_GOOGLE_SCRIPT_URL || ''

export async function fetchSheetItems<T = Record<string, unknown>>(
  sheet: SheetName
): Promise<T[]> {
  if (!SCRIPT_URL) {
    throw new Error('NEXT_PUBLIC_GOOGLE_SCRIPT_URL 환경 변수가 설정되지 않았습니다.')
  }
  const url = `${SCRIPT_URL}?sheet=${encodeURIComponent(sheet)}`
  const res = await fetch(url, { method: 'GET', cache: 'no-store' })
  if (!res.ok) {
    throw new Error(`시트 조회 실패 (${res.status})`)
  }
  const data = await res.json()
  if (!data.ok) {
    throw new Error(data.error || '시트 조회 중 오류가 발생했습니다.')
  }
  return Array.isArray(data.items) ? data.items : []
}

async function postSheetAction(payload: {
  sheet: SheetName
  action: 'create' | 'update' | 'delete'
  id?: string
  data?: Record<string, unknown>
}) {
  if (!SCRIPT_URL) return
  const res = await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new Error(`시트 반영 실패 (${res.status})`)
  }
  const data = await res.json()
  if (!data.ok) {
    throw new Error(data.error || '시트 반영 중 오류가 발생했습니다.')
  }
}

export function createSheetItem(sheet: SheetName, data: Record<string, unknown>) {
  return postSheetAction({ sheet, action: 'create', data })
}

export function updateSheetItem(
  sheet: SheetName,
  id: string,
  data: Record<string, unknown>
) {
  return postSheetAction({ sheet, action: 'update', id, data })
}

export function deleteSheetItem(sheet: SheetName, id: string) {
  return postSheetAction({ sheet, action: 'delete', id })
}
