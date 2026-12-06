<script setup lang="ts">
  import { computed, h, onMounted, ref } from 'vue'
  import {
    NButton,
    NSpace,
    useDialog as useNaiveDialog,
    useMessage,
    type DataTableColumns,
  } from 'naive-ui'
  import { api } from '@/api/client'
  import type { Media } from '@/api/tropicgo-api'
  import DemoLock from '@/components/admin/DemoLock.vue'
  import { useTable } from '@/composables/use-table'
  import { useAdminAuthStore } from '@/stores/admin-auth'
  import { apiErrorMessage } from '@/utils/api-error'
  import { formatDateTime } from '@/utils/format'
  import { imageUrl } from '@/utils/image-url'

  // 跟後端 middlewares/uploadImage.js 的限制一致。前端先檢查，不合格的檔案不用上傳就能看到錯誤
  const ACCEPT_TYPES = ['image/jpeg', 'image/png', 'image/webp']
  const MAX_FILE_SIZE = 5 * 1024 * 1024

  const props = withDefaults(
    defineProps<{
      /**
       * manage：圖庫管理頁，用表格顯示檔名、尺寸等資訊，可以複製網址、刪除；
       * pick：產品表單的挑圖視窗，以縮圖網格顯示，點圖片勾選
       */
      mode: 'manage' | 'pick'
      /** pick 模式最多可以選幾張 */
      maxSelect?: number
    }>(),
    { maxSelect: Infinity },
  )

  /** pick 模式已勾選的圖片網址，順序就是勾選的順序（第一張是封面） */
  const selected = defineModel<string[]>('selected', { default: () => [] })

  const message = useMessage()
  const naiveDialog = useNaiveDialog()
  const authStore = useAdminAuthStore()

  const {
    data: mediaList,
    page,
    totalPages,
    loading,
    load,
  } = useTable<Media>(async (p) => {
    const { data } = await api.admin.adminGetMediaList({ page: p })
    return { data: data.data, meta: data.meta }
  })

  onMounted(() => load(1))

  const fileInputRef = ref<HTMLInputElement | null>(null)
  const uploading = ref(false)
  const importUrl = ref('')
  const importing = ref(false)

  /** 新增的圖片排在第一頁最前面，重新載入第一頁；pick 模式會自動勾選新增的圖片 */
  async function afterAdded(media: Media) {
    await load(1)
    if (props.mode === 'pick' && selected.value.length < props.maxSelect) {
      selected.value = [...selected.value, media.url]
    }
  }

  async function handleFileChange(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    // 清空選取，下次選同一個檔案也會觸發 change
    input.value = ''
    if (!file) return

    if (!ACCEPT_TYPES.includes(file.type)) {
      message.error('只接受 jpg、png、webp 格式的圖片')
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      message.error('圖片不能超過 5MB')
      return
    }

    uploading.value = true
    try {
      const { data } = await api.admin.adminUploadMedia({ image: file })
      message.success('上傳成功')
      await afterAdded(data.data)
    } catch (error) {
      message.error(apiErrorMessage(error, '上傳失敗，請稍後再試', [400]))
    } finally {
      uploading.value = false
    }
  }

  async function handleImport() {
    const url = importUrl.value.trim()
    if (!url) return

    importing.value = true
    try {
      const { data } = await api.admin.adminImportMedia({ url })
      message.success('匯入成功')
      importUrl.value = ''
      await afterAdded(data.data)
    } catch (error) {
      message.error(apiErrorMessage(error, '匯入失敗，請稍後再試', [400]))
    } finally {
      importing.value = false
    }
  }

  function toggleSelect(media: Media) {
    if (selected.value.includes(media.url)) {
      selected.value = selected.value.filter((url) => url !== media.url)
      return
    }
    if (selected.value.length >= props.maxSelect) {
      message.warning(`最多只能選 ${props.maxSelect} 張`)
      return
    }
    selected.value = [...selected.value, media.url]
  }

  async function copyUrl(media: Media) {
    try {
      await navigator.clipboard.writeText(media.url)
      message.success('已複製網址')
    } catch {
      message.error('複製失敗，請改用右鍵複製圖片網址')
    }
  }

  /** 網址最後一段就是檔名（含副檔名）；中文檔名在網址裡是編碼過的，要轉回來 */
  function fileName(media: Media) {
    return decodeURIComponent(media.url.split('/').pop() ?? '')
  }

  function handleDelete(media: Media) {
    naiveDialog.error({
      title: '刪除圖片',
      content: '確定要刪除這張圖片嗎？刪除後無法復原。',
      positiveText: '刪除',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          await api.admin.adminDeleteMedia(media.id)
          message.success('刪除成功')
          // 刪掉這頁最後一張時退回上一頁，不要停在空白頁
          const targetPage =
            mediaList.value.length === 1 && page.value > 1 ? page.value - 1 : page.value
          await load(targetPage)
        } catch (error) {
          // 400 是後端的業務規則錯誤，例如「還有產品在使用」，訊息會列出產品名稱
          message.error(apiErrorMessage(error, '刪除失敗，請稍後再試', [400]))
        }
      },
    })
  }

  const columns: DataTableColumns<Media> = [
    {
      title: '圖片',
      key: 'image',
      width: 90,
      // 縮圖連到原圖。檔名欄已有相同連結，所以這個連結對鍵盤與螢幕閱讀器隱藏，避免重複
      render: (row) =>
        h(
          'a',
          { href: row.url, target: '_blank', rel: 'noopener', 'aria-hidden': 'true', tabindex: -1 },
          h('img', {
            src: imageUrl(row.url, { width: 120, aspectRatio: '1:1' }),
            alt: '',
            loading: 'lazy',
            class: 'block w-[60px] h-[60px] object-cover',
          }),
        ),
    },
    {
      title: '檔名',
      key: 'fileName',
      // 綠色表示可以點，滑鼠移上去才出現底線。
      // 檔名可能很長（例如 Unsplash 的 photo-1507525428034-...），超過就斷行，不撐開表格
      render: (row) =>
        h(
          'a',
          {
            href: row.url,
            target: '_blank',
            rel: 'noopener',
            class: 'break-all text-secondary no-underline hover:underline',
          },
          fileName(row),
        ),
    },
    { title: '尺寸', key: 'size', width: 110, render: (row) => `${row.width}×${row.height}` },
    {
      title: '檔案大小',
      key: 'bytes',
      width: 100,
      render: (row) => `${Math.round(row.bytes / 1024)} KB`,
    },
    {
      title: '上傳時間',
      key: 'created_at',
      width: 150,
      render: (row) => formatDateTime(row.created_at),
    },
    {
      title: '操作',
      key: 'actions',
      width: 170,
      render: (row) =>
        h(NSpace, null, {
          default: () => [
            h(
              NButton,
              { size: 'small', type: 'primary', ghost: true, onClick: () => copyUrl(row) },
              { default: () => '複製網址' },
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
  <div>
    <div class="flex flex-wrap items-start gap-3 mb-4">
      <DemoLock>
        <n-button
          type="primary"
          :loading="uploading"
          :disabled="authStore.isDemo"
          @click="fileInputRef?.click()"
        >
          上傳圖片
        </n-button>
      </DemoLock>
      <input
        ref="fileInputRef"
        type="file"
        :accept="ACCEPT_TYPES.join(',')"
        class="hidden"
        @change="handleFileChange"
      />
      <div class="flex-1 min-w-[260px]">
        <div class="flex gap-2">
          <n-input
            v-model:value="importUrl"
            placeholder="貼上圖片網址，例如 https://images.unsplash.com/..."
            :disabled="authStore.isDemo"
            :input-props="{ 'aria-label': '圖片網址' }"
            @keyup.enter="handleImport"
          />
          <DemoLock>
            <n-button
              type="primary"
              ghost
              :loading="importing"
              :disabled="authStore.isDemo || !importUrl.trim()"
              @click="handleImport"
            >
              匯入
            </n-button>
          </DemoLock>
        </div>
        <p class="mt-1 text-xs text-gray-500">
          支援 jpg、png、webp，單張 5MB 以內，建議橫向
          3:2。網址要貼圖片本身的網址，請使用有授權的圖片（例如 Unsplash）
        </p>
      </div>
    </div>

    <n-data-table
      v-if="mode === 'manage'"
      :columns="columns"
      :data="mediaList"
      :loading="loading"
      :pagination="pagination"
      :row-key="(row: Media) => row.id"
      remote
    />

    <template v-else>
      <n-spin :show="loading">
        <n-empty
          v-if="!loading && mediaList.length === 0"
          description="圖庫還沒有圖片，可以先上傳或匯入"
          class="py-10"
        />
        <ul
          v-else
          class="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3 min-h-[160px]"
        >
          <li
            v-for="media in mediaList"
            :key="media.id"
            class="relative border border-gray-200 rounded overflow-hidden"
          >
            <button
              type="button"
              class="block w-full aspect-square p-0 border-0 cursor-pointer bg-transparent"
              :aria-pressed="selected.includes(media.url)"
              :aria-label="`選擇圖片 ${fileName(media)}`"
              @click="toggleSelect(media)"
            >
              <img
                :src="imageUrl(media.url, { width: 280, aspectRatio: '1:1' })"
                alt=""
                loading="lazy"
                class="w-full h-full object-cover"
              />
              <span
                v-if="selected.includes(media.url)"
                class="absolute inset-0 border-4 border-secondary rounded"
              />
              <span
                v-if="selected.includes(media.url)"
                class="absolute top-2 left-2 w-6 h-6 rounded-full bg-secondary text-white text-sm leading-6 text-center"
              >
                {{ selected.indexOf(media.url) + 1 }}
              </span>
            </button>
          </li>
        </ul>
      </n-spin>

      <div
        v-if="totalPages > 1"
        class="flex justify-end mt-4"
      >
        <n-pagination
          :page="page"
          :page-count="totalPages"
          @update:page="load"
        />
      </div>
    </template>
  </div>
</template>
