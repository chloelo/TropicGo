import { h } from 'vue'
import { NButton } from 'naive-ui'
import DemoLock from '@/components/admin/DemoLock.vue'
import { useAdminAuthStore } from '@/stores/admin-auth'

interface TableButtonOptions {
  /** 會修改資料的動作：示範帳號停用，並包上 DemoLock 說明原因 */
  demoLocked?: boolean
  /** 其他停用條件，例如已截止的梯次不能編輯 */
  disabled?: boolean
}

/** 後台表格「操作」欄的動作按鈕：綠色外框和文字（後台的 primary 是綠色） */
export function tableButton(
  label: string,
  onClick: () => void,
  { demoLocked = false, disabled = false }: TableButtonOptions = {},
) {
  return renderButton(label, 'primary', onClick, demoLocked, disabled)
}

/** 後台表格「操作」欄的刪除按鈕：紅色外框和文字，示範帳號停用 */
export function tableDeleteButton(onClick: () => void) {
  return renderButton('刪除', 'error', onClick, true, false)
}

function renderButton(
  label: string,
  type: 'primary' | 'error',
  onClick: () => void,
  demoLocked: boolean,
  disabled: boolean,
) {
  const authStore = useAdminAuthStore()
  const button = () =>
    h(
      NButton,
      {
        size: 'small',
        type,
        ghost: true,
        disabled: (demoLocked && authStore.isDemo) || disabled,
        onClick,
      },
      { default: () => label },
    )
  return demoLocked ? h(DemoLock, null, { default: button }) : button()
}
