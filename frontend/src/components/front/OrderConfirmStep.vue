<script setup lang="ts">
  import type { Order } from '@/api/tropicgo-api'
  import OrderContactInfo from '@/components/front/OrderContactInfo.vue'
  import OrderDetails from '@/components/front/OrderDetails.vue'

  defineProps<{
    order: Order
    paying: boolean
  }>()
  const emit = defineEmits<{ pay: [] }>()
</script>

<template>
  <div class="flex justify-center -mx-[15px]">
    <div class="w-full md:w-2/3 px-[15px]">
      <OrderDetails :order="order" />

      <OrderContactInfo :order="order">
        <button
          type="button"
          class="mt-4 w-full px-3 py-[6px] border border-secondary bg-secondary text-white hover:bg-secondary-dark hover:border-secondary-dark transition-colors disabled:opacity-65 disabled:pointer-events-none"
          :disabled="paying"
          @click="emit('pay')"
        >
          確認付款
        </button>
      </OrderContactInfo>
    </div>
  </div>
</template>
