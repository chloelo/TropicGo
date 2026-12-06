<script setup lang="ts">
  import { watch } from 'vue'
  import { EditorContent, useEditor, type ChainedCommands, type Editor } from '@tiptap/vue-3'
  import StarterKit from '@tiptap/starter-kit'

  const props = defineProps<{
    modelValue: string
    disabled?: boolean
    // 表單 label 的 id；編輯區不是 <input>，無法透過 label 的 for 關聯，改用 aria-labelledby
    labelledby?: string
  }>()

  const emit = defineEmits<{
    'update:modelValue': [value: string]
    blur: []
  }>()

  const editor = useEditor({
    content: props.modelValue,
    editable: !props.disabled,
    extensions: [
      StarterKit.configure({
        // 與前台產品頁一致，內文標題使用 h3、h4
        heading: { levels: [3, 4] },
        // 停用工具列未提供的功能，避免透過快捷鍵或 Markdown 語法產生前台未定義樣式的標籤
        code: false,
        codeBlock: false,
        horizontalRule: false,
        link: false,
        strike: false,
        underline: false,
        // 停用結尾自動補上的空段落，避免前台多出空白
        trailingNode: false,
      }),
    ],
    editorProps: {
      attributes: {
        class: 'rich-text min-h-40 px-3 py-2 outline-none',
        role: 'textbox',
        'aria-multiline': 'true',
        ...(props.labelledby ? { 'aria-labelledby': props.labelledby } : {}),
      },
    },
    // 內容為空時 Tiptap 仍會輸出 <p></p>，轉為空字串讓必填驗證生效
    onUpdate: ({ editor }) => emit('update:modelValue', editor.isEmpty ? '' : editor.getHTML()),
    onBlur: () => emit('blur'),
  })

  // 僅同步外部變更（如切換產品）；輸入觸發的更新內容相同，不重設以保留游標位置
  watch(
    () => props.modelValue,
    (value) => {
      const current = editor.value
      if (!current) return
      const currentValue = current.isEmpty ? '' : current.getHTML()
      if (value !== currentValue) current.commands.setContent(value, { emitUpdate: false })
    },
  )

  watch(
    () => props.disabled,
    (disabled) => editor.value?.setEditable(!disabled, false),
  )

  type ToolbarButton = {
    label: string
    // 與 text 擇一；沒有對應 icon 的按鈕（標題層級）顯示文字
    icon?: string
    text?: string
    isActive?: (editor: Editor) => boolean
    canRun?: (editor: Editor) => boolean
    run: (chain: ChainedCommands) => ChainedCommands
  }

  const toolbarGroups: ToolbarButton[][] = [
    [
      {
        label: '粗體',
        icon: 'i-fa6-bold',
        isActive: (e) => e.isActive('bold'),
        run: (c) => c.toggleBold(),
      },
      {
        label: '斜體',
        icon: 'i-fa6-italic',
        isActive: (e) => e.isActive('italic'),
        run: (c) => c.toggleItalic(),
      },
    ],
    [
      {
        label: '標題 3',
        text: 'H3',
        isActive: (e) => e.isActive('heading', { level: 3 }),
        run: (c) => c.toggleHeading({ level: 3 }),
      },
      {
        label: '標題 4',
        text: 'H4',
        isActive: (e) => e.isActive('heading', { level: 4 }),
        run: (c) => c.toggleHeading({ level: 4 }),
      },
    ],
    [
      {
        label: '項目清單',
        icon: 'i-fa6-list-ul',
        isActive: (e) => e.isActive('bulletList'),
        run: (c) => c.toggleBulletList(),
      },
      {
        label: '編號清單',
        icon: 'i-fa6-list-ol',
        isActive: (e) => e.isActive('orderedList'),
        run: (c) => c.toggleOrderedList(),
      },
      {
        label: '引用',
        icon: 'i-fa6-quote-left',
        isActive: (e) => e.isActive('blockquote'),
        run: (c) => c.toggleBlockquote(),
      },
    ],
    [
      {
        label: '復原',
        icon: 'i-fa6-rotate-left',
        canRun: (e) => e.can().undo(),
        run: (c) => c.undo(),
      },
      {
        label: '重做',
        icon: 'i-fa6-rotate-right',
        canRun: (e) => e.can().redo(),
        run: (c) => c.redo(),
      },
    ],
  ]

  function runCommand(button: ToolbarButton) {
    if (!editor.value) return
    button.run(editor.value.chain().focus()).run()
  }
</script>

<template>
  <!-- 外框與 Naive UI 輸入框一致，focus 時使用後台 primary 色；唯讀時灰底並隱藏工具列 -->
  <div
    class="w-full border border-[rgb(224,224,230)] rounded-[3px] transition-colors"
    :class="disabled ? 'bg-[rgb(250,250,252)]' : 'focus-within:border-secondary'"
  >
    <div
      v-if="editor && !disabled"
      class="flex flex-wrap items-center gap-1 px-2 py-1 border-b border-[rgb(224,224,230)]"
      role="toolbar"
      aria-label="文字格式"
    >
      <template
        v-for="(group, groupIndex) in toolbarGroups"
        :key="groupIndex"
      >
        <span
          v-if="groupIndex > 0"
          class="w-px h-4 mx-1 bg-[rgb(224,224,230)]"
          aria-hidden="true"
        />
        <n-button
          v-for="button in group"
          :key="button.label"
          size="small"
          :type="button.isActive?.(editor) ? 'primary' : 'default'"
          :secondary="button.isActive?.(editor)"
          :quaternary="!button.isActive?.(editor)"
          :disabled="button.canRun ? !button.canRun(editor) : false"
          :aria-label="button.label"
          :aria-pressed="button.isActive ? button.isActive(editor) : undefined"
          :title="button.label"
          @click="runCommand(button)"
        >
          <span
            v-if="button.icon"
            :class="button.icon"
          />
          <span
            v-else
            class="font-bold"
          >
            {{ button.text }}
          </span>
        </n-button>
      </template>
    </div>
    <EditorContent :editor="editor" />
  </div>
</template>
