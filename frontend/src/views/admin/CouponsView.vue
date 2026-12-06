<script setup lang="ts">
  import { computed, h, onMounted, reactive, ref } from 'vue'
  import {
    NButton,
    NSpace,
    NTag,
    useMessage,
    type DataTableColumns,
    type FormInst,
    type FormRules,
  } from 'naive-ui'
  import { api } from '@/api/client'
  import { apiErrorMessage } from '@/utils/api-error'
  import { useAdminAuthStore } from '@/stores/admin-auth'
  import type { Coupon, CouponInput, CouponUpdate } from '@/api/tropicgo-api'
  import DemoLock from '@/components/admin/DemoLock.vue'
  import FormDialogFooter from '@/components/admin/FormDialogFooter.vue'
  import { useConfirmDelete } from '@/composables/use-confirm-delete'
  import { useDialog } from '@/composables/use-dialog'
  import { useTable } from '@/composables/use-table'
  import { changedFields } from '@/utils/changed-fields'
  import { formatDate, toLocalDateString } from '@/utils/format'
  import { tableButton, tableDeleteButton } from '@/utils/table-buttons'

  const message = useMessage()
  const authStore = useAdminAuthStore()
  const confirmDelete = useConfirmDelete()

  const {
    data: coupons,
    page,
    loading,
    load,
    pagination,
  } = useTable<Coupon>(async (p) => {
    const { data } = await api.admin.adminGetCoupons({ page: p })
    return { data: data.data, meta: data.meta }
  })

  const { showDialog, dialogOptions, openDialog, closeDialog } = useDialog()

  const formRef = ref<FormInst | null>(null)
  const submitting = ref(false)
  const isEdit = ref(false)
  const editingId = ref<string | null>(null)

  function emptyForm() {
    return {
      title: '',
      code: '',
      percent: 100,
      is_enabled: true,
    }
  }

  const form = reactive(emptyForm())
  // n-date-picker 用的是時間戳（ms），送出時再轉成後端要的日期字串
  const dueDateTimestamp = ref<number | null>(null)

  // 表單目前的值；到期日轉成日期字串，跟原始資料比較時才不會因為時間戳的時分秒不同被當成修改
  const currentValues = computed(() => ({
    ...form,
    due_date: dueDateTimestamp.value === null ? null : toLocalDateString(dueDateTimestamp.value),
  }))

  // 編輯時打開表單的原始資料，用來判斷有沒有修改、送出時只送修改的欄位；新增時是 null
  const original = ref<typeof currentValues.value | null>(null)
  const isDirty = computed(
    () =>
      original.value !== null &&
      Object.keys(changedFields(original.value, currentValues.value)).length > 0,
  )

  const rules: FormRules = {
    title: { required: true, message: '請輸入優惠券名稱', trigger: 'blur' },
    code: { required: true, message: '請輸入優惠碼', trigger: 'blur' },
    percent: { required: true, type: 'number', message: '請輸入折扣百分比', trigger: 'blur' },
  }

  onMounted(() => load(1))

  function openCreate() {
    isEdit.value = false
    editingId.value = null
    Object.assign(form, emptyForm())
    dueDateTimestamp.value = null
    original.value = null
    openDialog({ title: '新增優惠券' })
  }

  function openEdit(coupon: Coupon) {
    isEdit.value = true
    editingId.value = coupon.id!
    Object.assign(form, {
      title: coupon.title,
      code: coupon.code,
      percent: coupon.percent,
      is_enabled: coupon.is_enabled,
    })
    dueDateTimestamp.value = coupon.due_date ? new Date(coupon.due_date).getTime() : null
    original.value = { ...currentValues.value }
    // 示範帳號一樣打開表單，但整張唯讀，可以看到完整內容
    openDialog({ title: authStore.isDemo ? '檢視優惠券' : '編輯優惠券' })
  }

  async function handleSubmit() {
    await formRef.value?.validate()

    if (!dueDateTimestamp.value) {
      message.error('請選擇到期日')
      return
    }

    const payload: CouponInput = {
      ...form,
      due_date: toLocalDateString(dueDateTimestamp.value),
    }

    submitting.value = true
    try {
      if (isEdit.value && editingId.value && original.value) {
        const changes: CouponUpdate = changedFields(original.value, payload)
        await api.admin.adminUpdateCoupon(editingId.value, changes)
        message.success('更新成功')
      } else {
        await api.admin.adminCreateCoupon(payload)
        message.success('新增成功')
      }
      closeDialog()
      await load(page.value)
    } catch (error) {
      message.error(apiErrorMessage(error, '儲存失敗，優惠碼可能重複'))
    } finally {
      submitting.value = false
    }
  }

  function handleDelete(coupon: Coupon) {
    confirmDelete({
      title: '刪除優惠券',
      content: `確定要刪除「${coupon.title}」嗎？`,
      request: () => api.admin.adminDeleteCoupon(coupon.id),
      onSuccess: () => load(page.value),
      errorFallback: '刪除失敗，此優惠券可能已被訂單使用，可改為停用',
    })
  }

  const columns: DataTableColumns<Coupon> = [
    { title: '名稱', key: 'title' },
    { title: '優惠碼', key: 'code' },
    { title: '折扣', key: 'percent', render: (row) => `${row.percent}%` },
    { title: '到期日', key: 'due_date', render: (row) => formatDate(row.due_date) },
    {
      title: '狀態',
      key: 'is_enabled',
      render: (row) =>
        h(
          NTag,
          { type: row.is_enabled ? 'success' : 'default', size: 'small' },
          { default: () => (row.is_enabled ? '啟用' : '停用') },
        ),
    },
    {
      title: '操作',
      key: 'actions',
      render: (row) =>
        h(NSpace, null, {
          default: () => [
            tableButton(authStore.isDemo ? '檢視' : '編輯', () => openEdit(row)),
            tableDeleteButton(() => handleDelete(row)),
          ],
        }),
    },
  ]
</script>

<template>
  <n-card title="優惠券管理">
    <template #header-extra>
      <DemoLock>
        <n-button
          type="primary"
          :disabled="authStore.isDemo"
          @click="openCreate"
        >
          新增優惠券
        </n-button>
      </DemoLock>
    </template>

    <n-data-table
      :columns="columns"
      :data="coupons"
      :loading="loading"
      :pagination="pagination"
      :row-key="(row: Coupon) => row.id"
      remote
    />

    <!-- 最高到視窗高度減上下各 40px：標題和底部按鈕固定，只有中間內容捲動，內容再多按鈕也不會被推出畫面。
         點遮罩不關閉：避免誤點外面就遺失已填寫的內容。
         不自動聚焦第一個欄位：關閉時焦點會回到開啟彈窗的按鈕，若空的必填欄位正聚焦中，會觸發 blur 驗證，關閉前閃出錯誤訊息 -->
    <n-modal
      v-model:show="showDialog"
      preset="card"
      :title="dialogOptions.title"
      style="width: 480px; max-height: calc(100vh - 80px)"
      content-scrollable
      :mask-closable="false"
      :auto-focus="false"
    >
      <n-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-placement="top"
        :disabled="authStore.isDemo"
        :show-require-mark="!authStore.isDemo"
      >
        <n-form-item
          label="名稱"
          :label-props="{ for: 'coupon-title' }"
          path="title"
        >
          <n-input
            :input-props="{ id: 'coupon-title' }"
            v-model:value="form.title"
          />
        </n-form-item>
        <n-form-item
          label="優惠碼"
          :label-props="{ for: 'coupon-code' }"
          path="code"
        >
          <n-input
            :input-props="{ id: 'coupon-code' }"
            v-model:value="form.code"
          />
        </n-form-item>
        <n-form-item
          label="折扣（要付的百分比，90 代表打 9 折）"
          :label-props="{ for: 'coupon-percent' }"
          path="percent"
        >
          <n-input-number
            :input-props="{ id: 'coupon-percent' }"
            v-model:value="form.percent"
            :min="1"
            :max="100"
            style="width: 100%"
          />
        </n-form-item>
        <n-form-item label="到期日">
          <n-date-picker
            v-model:value="dueDateTimestamp"
            type="date"
            style="width: 100%"
          />
        </n-form-item>
        <n-form-item label="啟用">
          <n-switch v-model:value="form.is_enabled" />
        </n-form-item>
      </n-form>

      <template #footer>
        <!-- 編輯時沒有修改任何欄位就不能儲存 -->
        <FormDialogFooter
          :loading="submitting"
          :submit-disabled="isEdit && !isDirty"
          @cancel="closeDialog"
          @submit="handleSubmit"
        />
      </template>
    </n-modal>
  </n-card>
</template>
