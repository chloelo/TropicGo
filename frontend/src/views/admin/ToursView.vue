<script setup lang="ts">
  import { computed, h, onMounted, reactive, ref } from 'vue'
  import {
    NButton,
    NImage,
    NSpace,
    NTag,
    useDialog as useNaiveDialog,
    useMessage,
    type DataTableColumns,
    type FormInst,
    type FormItemInst,
    type FormRules,
  } from 'naive-ui'
  import { api } from '@/api/client'
  import { apiErrorMessage } from '@/utils/api-error'
  import { useAdminAuthStore } from '@/stores/admin-auth'
  import type { Region, Tour, TourInput, TourUpdate } from '@/api/tropicgo-api'
  import DemoLock from '@/components/admin/DemoLock.vue'
  import DeparturesDialog from '@/components/admin/DeparturesDialog.vue'
  import MediaLibrary from '@/components/admin/MediaLibrary.vue'
  import RichTextEditor from '@/components/admin/RichTextEditor.vue'
  import { useDialog } from '@/composables/use-dialog'
  import { useTable } from '@/composables/use-table'
  import { changedFields } from '@/utils/changed-fields'
  import { DEPARTURE_CITIES, isDepartureCity, type DepartureCity } from '@/utils/departure-city'
  import { formatCurrency } from '@/utils/format'
  import { imageUrl } from '@/utils/image-url'
  import { normalizeRichText } from '@/utils/rich-text'

  const message = useMessage()
  const authStore = useAdminAuthStore()
  const naiveDialog = useNaiveDialog()

  const regions = ref<Region[]>([])
  const regionOptions = computed(() => regions.value.map((r) => ({ label: r.name, value: r.id })))

  const {
    data: tours,
    page,
    totalPages,
    loading,
    load,
  } = useTable<Tour>(async (p) => {
    const { data } = await api.admin.adminGetTours({ page: p })
    return { data: data.data, meta: data.meta }
  })

  const { showDialog, dialogOptions, openDialog, closeDialog } = useDialog()

  const formRef = ref<FormInst | null>(null)
  const descriptionItemRef = ref<FormItemInst | null>(null)

  // RichTextEditor 不是 Naive UI 表單元件，blur 時不會自動驗證，需手動觸發。
  // 驗證失敗時 validate() 會 reject，錯誤訊息已顯示於欄位下方，不需另外處理
  function validateDescription() {
    descriptionItemRef.value?.validate({ trigger: 'blur' }).catch(() => {})
  }
  const submitting = ref(false)
  const isEdit = ref(false)
  const editingId = ref<string | null>(null)

  // 出發城市是下拉選單，編輯時如果原本的值不在選項裡就先清空（null），讓必填驗證提醒重新選
  type TourForm = Omit<TourInput, 'images' | 'departure_city'> & {
    departure_city: DepartureCity | null
  }

  const departureCityOptions = DEPARTURE_CITIES.map((city) => ({ label: city, value: city }))

  function emptyForm(): TourForm {
    return {
      title: '',
      region_id: '',
      summary: '',
      description: '',
      content: '',
      unit: '人',
      departure_city: '桃園',
      min_group_size: 15,
      origin_price: 0,
      price: 0,
      is_popular: false,
      is_enabled: true,
    }
  }

  const form = reactive(emptyForm())
  // 產品圖片：圖庫裡的網址，第一張是封面
  const images = ref<string[]>([])

  // 每個產品的圖片上限，跟後端 schemas/tour.js 的 MAX_IMAGES 一致
  const MAX_IMAGES = 6

  // 挑圖視窗：勾選的結果先放在 pickerSelected，按「確定」才套用到產品，按取消不會影響產品原本的圖片
  const showPicker = ref(false)
  const pickerSelected = ref<string[]>([])

  function openPicker() {
    pickerSelected.value = [...images.value]
    showPicker.value = true
  }

  function confirmPicker() {
    images.value = [...pickerSelected.value]
    showPicker.value = false
  }

  // 編輯時打開表單的原始資料，用來判斷有沒有修改、送出時只送修改的欄位；新增時是 null
  const original = ref<(TourForm & { images: string[] }) | null>(null)
  const isDirty = computed(
    () =>
      original.value !== null &&
      Object.keys(changedFields(original.value, { ...form, images: images.value })).length > 0,
  )

  function removeImage(url: string) {
    images.value = images.value.filter((item) => item !== url)
  }

  function setCover(url: string) {
    images.value = [url, ...images.value.filter((item) => item !== url)]
  }

  const rules: FormRules = {
    title: { required: true, message: '請輸入產品名稱', trigger: 'blur' },
    region_id: { required: true, message: '請選擇地區', trigger: 'change' },
    summary: { required: true, message: '請輸入產品摘要', trigger: 'blur' },
    description: { required: true, message: '請輸入產品介紹', trigger: 'blur' },
    content: { required: true, message: '請輸入費用包含說明', trigger: 'blur' },
    departure_city: { required: true, message: '請選擇出發城市', trigger: 'change' },
  }

  onMounted(async () => {
    const { data } = await api.regions.getRegions()
    regions.value = data.data
    await load(1)
  })

  function openCreate() {
    isEdit.value = false
    editingId.value = null
    Object.assign(form, emptyForm())
    images.value = []
    original.value = null
    openDialog({ title: '新增產品' })
  }

  function openEdit(tour: Tour) {
    isEdit.value = true
    editingId.value = tour.id
    const values: TourForm = {
      title: tour.title,
      region_id: tour.region.id,
      summary: tour.summary,
      // 先轉成編輯器輸出的寫法，內容改了再改回原樣時才會判定為沒有修改
      description: normalizeRichText(tour.description),
      content: tour.content,
      unit: tour.unit,
      departure_city: isDepartureCity(tour.departure_city) ? tour.departure_city : null,
      min_group_size: tour.min_group_size,
      origin_price: tour.origin_price,
      price: tour.price,
      is_popular: tour.is_popular,
      is_enabled: tour.is_enabled,
    }
    Object.assign(form, values)
    images.value = tour.images.map((img) => img.url)
    original.value = { ...values, images: [...images.value] }
    // 示範帳號一樣打開表單，但整張唯讀，可以看到完整內容
    openDialog({ title: authStore.isDemo ? '檢視產品' : '編輯產品' })
  }

  async function handleSubmit() {
    await formRef.value?.validate()

    if (images.value.length === 0) {
      message.error('請至少選擇一張圖片')
      return
    }

    // 上面的驗證已經擋掉 null，這裡的檢查只是讓型別確定出發城市不是 null
    const departureCity = form.departure_city
    if (!departureCity) return

    const payload: TourInput = { ...form, departure_city: departureCity, images: images.value }

    submitting.value = true
    try {
      if (isEdit.value && editingId.value && original.value) {
        const changes: TourUpdate = changedFields(original.value, payload)
        await api.admin.adminUpdateTour(editingId.value, changes)
        message.success('更新成功')
      } else {
        await api.admin.adminCreateTour(payload)
        message.success('新增成功')
      }
      closeDialog()
      await load(page.value)
    } catch (error) {
      message.error(apiErrorMessage(error, '儲存失敗，請檢查欄位內容'))
    } finally {
      submitting.value = false
    }
  }

  // 梯次管理另外開一個彈窗，示範帳號也可以打開檢視
  const departuresTour = ref<Tour | null>(null)
  const showDepartures = ref(false)

  function openDepartures(tour: Tour) {
    departuresTour.value = tour
    showDepartures.value = true
  }

  function handleDelete(tour: Tour) {
    // 刪除不能復原：用「危險」類型（紅色圖示和刪除鈕）；取消鈕維持灰色，畫面上只有刪除鈕有顏色
    // （灰色的焦點、hover 樣式在 utils/naive-theme.ts）
    naiveDialog.error({
      title: '刪除產品',
      content: `確定要刪除「${tour.title}」嗎？`,
      positiveText: '刪除',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          await api.admin.adminDeleteTour(tour.id)
          message.success('刪除成功')
          await load(page.value)
        } catch (error) {
          message.error(apiErrorMessage(error, '刪除失敗，此產品可能已有訂單使用，可改為下架'))
        }
      },
    })
  }

  const columns: DataTableColumns<Tour> = [
    {
      title: '圖片',
      key: 'image',
      width: 90,
      render: (row) =>
        row.images[0]?.url
          ? h(NImage, {
              src: imageUrl(row.images[0].url, { width: 120, aspectRatio: '1:1' }),
              width: 60,
              height: 60,
              objectFit: 'cover',
              previewDisabled: true,
            })
          : '—',
    },
    { title: '名稱', key: 'title' },
    { title: '地區', key: 'region', render: (row) => row.region.name },
    { title: '出發城市', key: 'departure_city' },
    { title: '價格', key: 'price', render: (row) => formatCurrency(row.price) },
    {
      title: '狀態',
      key: 'is_enabled',
      render: (row) =>
        h(
          NTag,
          { type: row.is_enabled ? 'success' : 'default', size: 'small' },
          { default: () => (row.is_enabled ? '上架' : '下架') },
        ),
    },
    {
      title: '操作',
      key: 'actions',
      render: (row) =>
        h(NSpace, null, {
          default: () => [
            // 列表上的動作按鈕：綠色外框和文字（後台的 primary 是綠色）
            h(
              NButton,
              { size: 'small', type: 'primary', ghost: true, onClick: () => openEdit(row) },
              { default: () => (authStore.isDemo ? '檢視' : '編輯') },
            ),
            h(
              NButton,
              { size: 'small', type: 'primary', ghost: true, onClick: () => openDepartures(row) },
              { default: () => '梯次' },
            ),
            h(DemoLock, null, {
              default: () =>
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'error',
                    ghost: true,
                    disabled: authStore.isDemo,
                    onClick: () => handleDelete(row),
                  },
                  { default: () => '刪除' },
                ),
            }),
          ],
        }),
    },
  ]

  const pagination = computed(() => ({
    page: page.value,
    pageCount: totalPages.value,
    onUpdatePage: (p: number) => load(p),
  }))
</script>

<template>
  <n-card title="產品管理">
    <template #header-extra>
      <DemoLock>
        <n-button
          type="primary"
          :disabled="authStore.isDemo"
          @click="openCreate"
        >
          新增產品
        </n-button>
      </DemoLock>
    </template>

    <n-data-table
      :columns="columns"
      :data="tours"
      :loading="loading"
      :pagination="pagination"
      :row-key="(row: Tour) => row.id"
      remote
    />

    <!-- 最高到視窗高度減上下各 40px：標題和底部按鈕固定，只有中間內容捲動，內容再多按鈕也不會被推出畫面。
         寬 800px：編輯器沿用前台字級，過窄時標題容易斷行；窄螢幕左右各保留 16px -->
    <n-modal
      v-model:show="showDialog"
      preset="card"
      :title="dialogOptions.title"
      style="width: 800px; max-width: calc(100vw - 32px); max-height: calc(100vh - 80px)"
      content-scrollable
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
          label="產品名稱"
          :label-props="{ for: 'tour-title' }"
          path="title"
        >
          <n-input
            :input-props="{ id: 'tour-title' }"
            v-model:value="form.title"
          />
        </n-form-item>
        <n-form-item
          label="地區"
          path="region_id"
        >
          <n-select
            v-model:value="form.region_id"
            :options="regionOptions"
          />
        </n-form-item>
        <n-form-item
          label="摘要"
          :label-props="{ for: 'tour-summary' }"
          path="summary"
        >
          <n-input
            :input-props="{ id: 'tour-summary' }"
            v-model:value="form.summary"
          />
        </n-form-item>
        <n-form-item
          ref="descriptionItemRef"
          label="完整介紹"
          :label-props="{ id: 'tour-description-label' }"
          path="description"
        >
          <RichTextEditor
            v-model="form.description"
            :disabled="authStore.isDemo"
            labelledby="tour-description-label"
            @blur="validateDescription"
          />
        </n-form-item>
        <n-form-item
          label="費用包含"
          :label-props="{ for: 'tour-content' }"
          path="content"
        >
          <n-input
            :input-props="{ id: 'tour-content' }"
            v-model:value="form.content"
            type="textarea"
            :rows="2"
          />
        </n-form-item>
        <n-form-item
          label="單位"
          :label-props="{ for: 'tour-unit' }"
        >
          <n-input
            :input-props="{ id: 'tour-unit' }"
            v-model:value="form.unit"
          />
        </n-form-item>
        <n-form-item
          label="出發城市"
          path="departure_city"
        >
          <n-select
            v-model:value="form.departure_city"
            :options="departureCityOptions"
            placeholder="請選擇"
          />
        </n-form-item>
        <n-form-item
          label="成團人數"
          :label-props="{ for: 'tour-min-group-size' }"
        >
          <n-input-number
            :input-props="{ id: 'tour-min-group-size' }"
            v-model:value="form.min_group_size"
            :min="1"
            style="width: 100%"
          />
        </n-form-item>
        <n-form-item
          label="原價"
          :label-props="{ for: 'tour-origin-price' }"
        >
          <n-input-number
            :input-props="{ id: 'tour-origin-price' }"
            v-model:value="form.origin_price"
            :min="0"
            style="width: 100%"
          />
        </n-form-item>
        <n-form-item
          label="優惠價"
          :label-props="{ for: 'tour-price' }"
        >
          <n-input-number
            :input-props="{ id: 'tour-price' }"
            v-model:value="form.price"
            :min="0"
            style="width: 100%"
          />
        </n-form-item>
        <!-- 圖片從圖庫挑選，第一張是封面。示範帳號只看得到縮圖，沒有操作按鈕 -->
        <n-form-item :label="`圖片（最多 ${MAX_IMAGES} 張，第一張是封面）`">
          <div class="w-full">
            <ul
              v-if="images.length"
              class="grid grid-cols-3 gap-2 mb-2"
            >
              <li
                v-for="(url, index) in images"
                :key="url"
                class="relative border border-gray-200 rounded overflow-hidden"
              >
                <img
                  :src="imageUrl(url, { width: 280, aspectRatio: '1:1' })"
                  :alt="`第 ${index + 1} 張圖`"
                  class="block w-full aspect-square object-cover"
                />
                <span
                  v-if="index === 0"
                  class="absolute top-1 left-1 px-1.5 rounded bg-primary text-white text-xs"
                >
                  封面
                </span>
                <div
                  v-if="!authStore.isDemo"
                  class="flex gap-1 p-1"
                >
                  <n-button
                    v-if="index > 0"
                    size="tiny"
                    type="primary"
                    ghost
                    @click="setCover(url)"
                  >
                    設為封面
                  </n-button>
                  <n-button
                    size="tiny"
                    type="error"
                    ghost
                    @click="removeImage(url)"
                  >
                    移除
                  </n-button>
                </div>
              </li>
            </ul>
            <n-button
              v-if="!authStore.isDemo"
              type="primary"
              ghost
              @click="openPicker"
            >
              選擇圖片
            </n-button>
          </div>
        </n-form-item>
        <!-- 兩個開關同一排各佔一半，文字在左、開關緊接在右邊。
             不用 n-form-item 的 label：左側 label 的寬度是整個表單統一算的，短的「上架」前面會空一截 -->
        <div class="grid grid-cols-2">
          <n-form-item :show-label="false">
            <span class="mr-3">熱門產品</span>
            <n-switch
              v-model:value="form.is_popular"
              aria-label="熱門產品"
            />
          </n-form-item>
          <n-form-item :show-label="false">
            <span class="mr-3">上架</span>
            <n-switch
              v-model:value="form.is_enabled"
              aria-label="上架"
            />
          </n-form-item>
        </div>
      </n-form>

      <template #footer>
        <n-space justify="end">
          <!-- 示範帳號：表單唯讀，只留關閉 -->
          <n-button
            v-if="authStore.isDemo"
            type="primary"
            ghost
            @click="closeDialog"
          >
            關閉
          </n-button>
          <template v-else>
            <n-button
              type="primary"
              ghost
              @click="closeDialog"
            >
              取消
            </n-button>
            <!-- 編輯時沒有修改任何欄位就不能儲存 -->
            <n-button
              type="primary"
              :loading="submitting"
              :disabled="isEdit && !isDirty"
              @click="handleSubmit"
            >
              儲存
            </n-button>
          </template>
        </n-space>
      </template>
    </n-modal>

    <!-- 挑圖視窗疊在產品表單上面；圖庫可能很多張，只有中間捲動，確定按鈕固定在底部 -->
    <n-modal
      v-model:show="showPicker"
      preset="card"
      :title="`選擇圖片（已選 ${pickerSelected.length} / ${MAX_IMAGES}）`"
      style="width: 900px; max-height: calc(100vh - 80px)"
      content-scrollable
      :segmented="{ footer: 'soft' }"
    >
      <MediaLibrary
        v-model:selected="pickerSelected"
        mode="pick"
        :max-select="MAX_IMAGES"
      />
      <template #footer>
        <n-space justify="end">
          <n-button
            type="primary"
            ghost
            @click="showPicker = false"
          >
            取消
          </n-button>
          <n-button
            type="primary"
            @click="confirmPicker"
          >
            確定
          </n-button>
        </n-space>
      </template>
    </n-modal>

    <DeparturesDialog
      v-model:show="showDepartures"
      :tour="departuresTour"
    />
  </n-card>
</template>
