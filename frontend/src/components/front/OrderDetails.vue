<script setup lang="ts">
  import { computed } from 'vue'
  import type { Order } from '@/api/tropicgo-api'
  import { formatCurrency, formatDate } from '@/utils/format'

  const props = defineProps<{ order: Order }>()

  const originalAmount = computed(() =>
    props.order.items.reduce((sum, item) => sum + item.subtotal, 0),
  )
  const discount = computed(() => originalAmount.value - props.order.total_amount)
</script>

<template>
  <div class="p-4 mb-12 border border-[#dee2e6]">
    <h4
      class="mb-6 pb-2 text-center text-[24px] font-medium leading-[1.2] border-b border-[#dee2e6]"
    >
      訂單明細
    </h4>
    <!-- 顯示訂單編號：客人之後查詢訂單時用得到 -->
    <div class="flex justify-between mb-4">
      <p class="font-bold">訂單編號</p>
      <p>{{ order.order_number }}</p>
    </div>
    <div
      v-for="item in order.items"
      :key="item.id"
      class="flex mb-4"
    >
      <img
        v-if="item.tour.image"
        :src="item.tour.image"
        :alt="item.title_snapshot"
        class="w-12 h-12 object-cover shrink-0 mr-2"
      />
      <div class="w-full">
        <div class="flex justify-between mb-1">
          <p class="mr-2 font-bold">{{ item.title_snapshot }}</p>
          <p class="text-right whitespace-nowrap">{{ formatCurrency(item.subtotal) }}</p>
        </div>
        <div
          v-if="item.departure"
          class="flex justify-between text-[14px] text-[#6c757d]"
        >
          <p>出發日期</p>
          <p>{{ formatDate(item.departure.departure_date) }}</p>
        </div>
        <div class="flex justify-between text-[14px] text-[#6c757d]">
          <p>人數</p>
          <p>
            {{ item.quantity }} {{ item.tour.unit }} ×
            {{ formatCurrency(item.unit_price_snapshot) }}
          </p>
        </div>
      </div>
    </div>

    <template v-if="discount > 0">
      <div class="mt-4 flex justify-between">
        <p class="font-bold">商品原價</p>
        <p>{{ formatCurrency(originalAmount) }}</p>
      </div>
      <div class="mt-2 flex justify-between">
        <p class="font-bold">折扣金額</p>
        <p class="text-[#dc3545]">- {{ formatCurrency(discount) }}</p>
      </div>
    </template>

    <div
      class="mt-4 pt-4 flex justify-between items-center border-t border-dashed border-[#dee2e6]"
    >
      <p class="font-bold">訂單金額</p>
      <p class="text-[24px] font-bold leading-[1.2] text-secondary">
        {{ formatCurrency(order.total_amount) }}
      </p>
    </div>
  </div>
</template>
