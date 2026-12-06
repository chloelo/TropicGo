/**
 * 找出跟原始資料不同的欄位，修改（PATCH）時只送這些欄位。
 * 陣列逐項比較，順序不同也算修改（例如圖片換了封面）
 * @param original 打開編輯時的原始資料
 * @param current 目前表單的資料
 * @returns 有修改的欄位和新的值；沒有修改時是空物件
 */
export function changedFields<T extends object>(
  original: { [K in keyof T]?: unknown },
  current: T,
): Partial<T> {
  const changes: Partial<T> = {}
  for (const key of Object.keys(current) as (keyof T)[]) {
    if (!isSameValue(original[key], current[key])) changes[key] = current[key]
  }
  return changes
}

function isSameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => item === b[index])
  }
  return a === b
}
