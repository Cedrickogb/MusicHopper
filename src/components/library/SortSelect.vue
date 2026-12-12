<template>
  <label class="sort-select">
    <span class="whitespace-nowrap text-white/55">Trier par</span>
    <select :value="modelValue" @change="$emit('update:modelValue', $event.target.value)">
      <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
    <svg fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="size-3.5 pointer-events-none -ml-5"><path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" /></svg>
  </label>
</template>

<script setup>
defineProps({ modelValue: String, options: { type: Array, required: true } });
defineEmits(['update:modelValue']);
</script>

<style scoped>
.sort-select {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 13px;
}
select {
  flex: 1;
  min-width: 0;
  appearance: none;
  padding: 0.3rem 1.6rem 0.3rem 0.7rem;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #fff;
  cursor: pointer;
}
select:hover { background: rgba(255, 255, 255, 0.12); }
select:focus-visible { outline: 2px solid rgba(255, 255, 255, 0.6); outline-offset: 1px; }
option { background: #1c1c1e; color: #fff; }
</style>
