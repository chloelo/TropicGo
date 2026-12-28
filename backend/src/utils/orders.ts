import type { Order } from '../entities/Order';
import type { TourImage } from '../entities/TourImage';

// 查訂單時一起載入的關聯：明細要帶出梯次（出發日期）和產品（單位、圖片）
export const ORDER_RELATIONS = { items: { departure: true, tour: { images: true } }, coupon: true };

// 產品第一張圖（sort_order 最小）當明細縮圖；沒有圖片時是 null
function coverImage(images: TourImage[]): string | null {
  if (!images.length) return null;
  return images.reduce((first, img) => (img.sort_order < first.sort_order ? img : first)).url;
}

/**
 * 整理成回傳給前端的訂單：明細的梯次只留 id 和出發日期，
 * 名額上限、已報名人數這些內部數字不回傳。加入梯次功能前的舊訂單，梯次是 null。
 * 產品只留單位和縮圖，用來顯示明細；名稱和價格以下單時的快照為準
 */
export function toOrderResponse(order: Order) {
  return {
    ...order,
    items: order.items.map(({ departure, tour, ...item }) => ({
      ...item,
      departure: departure ? { id: departure.id, departure_date: departure.departure_date } : null,
      tour: { id: tour.id, unit: tour.unit, image: coverImage(tour.images) },
    })),
  };
}
