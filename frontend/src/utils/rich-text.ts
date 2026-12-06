import { generateHTML, generateJSON } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'

/**
 * 後台文字編輯器的擴充設定。比對內容有沒有修改時（normalizeRichText）也要用同一組，
 * 輸出的 HTML 寫法才會跟編輯器一致
 */
export const richTextExtensions = [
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
]

// 內容為空時 Tiptap 仍會輸出 <p></p>
const EMPTY_HTML = '<p></p>'

/**
 * 把 HTML 轉成編輯器輸出的寫法。資料庫裡的 HTML 經過編輯器解析再輸出後，
 * 寫法可能跟原本不同（例如空白、屬性），編輯前先轉一次當作比對基準，
 * 內容改了再改回原樣時才會判定為沒有修改
 * @param html 資料庫裡的 HTML
 * @returns 跟編輯器輸出一致的 HTML；內容為空時回傳空字串，跟編輯器的 v-model 一致
 */
export function normalizeRichText(html: string): string {
  if (!html) return ''
  const normalized = generateHTML(generateJSON(html, richTextExtensions), richTextExtensions)
  return normalized === EMPTY_HTML ? '' : normalized
}
