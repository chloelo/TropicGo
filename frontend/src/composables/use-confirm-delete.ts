import { useDialog, useMessage } from 'naive-ui'
import { apiErrorMessage } from '@/utils/api-error'

export interface ConfirmDeleteOptions {
  title: string
  content: string
  /** 按下刪除後呼叫的 API */
  request: () => Promise<unknown>
  /** 刪除成功後執行，通常是重新載入列表 */
  onSuccess: () => unknown
  /** 刪除失敗時的預設訊息 */
  errorFallback: string
  /** 另外要顯示後端說明的狀態碼，見 apiErrorMessage */
  showServerMessageFor?: number[]
}

/** 後台共用的刪除確認框：確認後呼叫 API，成功、失敗都用 message 提示 */
export function useConfirmDelete() {
  const dialog = useDialog()
  const message = useMessage()

  return function confirmDelete(options: ConfirmDeleteOptions) {
    // 刪除不能復原：用「危險」類型（紅色圖示和刪除鈕）；取消鈕維持灰色，畫面上只有刪除鈕有顏色
    // （灰色的焦點、hover 樣式在 utils/naive-theme.ts）
    dialog.error({
      title: options.title,
      content: options.content,
      positiveText: '刪除',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          await options.request()
          message.success('刪除成功')
          await options.onSuccess()
        } catch (error) {
          message.error(apiErrorMessage(error, options.errorFallback, options.showServerMessageFor))
        }
      },
    })
  }
}
