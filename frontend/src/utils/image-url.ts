const CLOUDINARY_UPLOAD_SEGMENT = '/image/upload/'

interface ImageUrlOptions {
  /** 顯示寬度（px），建議給實際顯示寬度的 2 倍，高解析度螢幕才不會模糊 */
  width?: number
  /** 固定長寬比，例如 '1:1'、'3:2'：超出比例的部分裁掉，由 Cloudinary 自動找畫面主體保留 */
  aspectRatio?: string
}

/**
 * 在 Cloudinary 圖片網址加上轉換參數：f_auto 依瀏覽器自動選格式（例如 WebP、AVIF）、q_auto 自動調整畫質，
 * 再依顯示大小縮圖，減少下載量。不是 Cloudinary 的網址原樣回傳
 */
export function imageUrl(
  url: string | undefined,
  { width, aspectRatio }: ImageUrlOptions = {},
): string {
  if (!url) return ''
  const index = url.indexOf(CLOUDINARY_UPLOAD_SEGMENT)
  if (!url.startsWith('https://res.cloudinary.com/') || index === -1) return url

  const params = ['f_auto', 'q_auto']
  // c_fill + g_auto：裁成指定比例，裁切位置由 Cloudinary 判斷主體；c_limit：只縮小、不裁切
  if (aspectRatio) params.push(`c_fill,g_auto,ar_${aspectRatio}`)
  else if (width) params.push('c_limit')
  if (width) params.push(`w_${width}`)

  const insertAt = index + CLOUDINARY_UPLOAD_SEGMENT.length
  return `${url.slice(0, insertAt)}${params.join(',')}/${url.slice(insertAt)}`
}
