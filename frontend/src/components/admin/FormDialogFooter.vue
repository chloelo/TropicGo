<script setup lang="ts">
  import { useAdminAuthStore } from '@/stores/admin-auth'

  /** 後台表單彈窗底部的按鈕：一般帳號是取消和送出，示範帳號表單唯讀，只留關閉 */
  withDefaults(
    defineProps<{
      loading?: boolean
      submitDisabled?: boolean
      submitText?: string
    }>(),
    { loading: false, submitDisabled: false, submitText: '儲存' },
  )

  const emit = defineEmits<{ cancel: []; submit: [] }>()

  const authStore = useAdminAuthStore()
</script>

<template>
  <n-space justify="end">
    <n-button
      v-if="authStore.isDemo"
      type="primary"
      ghost
      @click="emit('cancel')"
    >
      關閉
    </n-button>
    <template v-else>
      <n-button
        type="primary"
        ghost
        @click="emit('cancel')"
      >
        取消
      </n-button>
      <n-button
        type="primary"
        :loading="loading"
        :disabled="submitDisabled"
        @click="emit('submit')"
      >
        {{ submitText }}
      </n-button>
    </template>
  </n-space>
</template>
