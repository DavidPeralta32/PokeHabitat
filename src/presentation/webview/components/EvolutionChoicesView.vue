<script setup lang="ts">
import { computed } from "vue";
import { residentName } from "../../../domain/habitat/resident";
import { getNextSpecies, isSpecies } from "../../../domain/habitat/species";
import { useEvolutionStore } from "../stores/evolutions";

const props = defineProps<{ species: string; busy: boolean }>();
defineEmits<{ lookup: [species: string]; evolve: [target: string] }>();
const store = useEvolutionStore();

const choices = computed(() => {
  if (isSpecies(props.species)) {
    const next = getNextSpecies(props.species);
    return { status: "available" as const, targets: next ? [next] : [] };
  }

  return store.choices.get(props.species);
});
</script>

<template>
  <template v-if="choices?.status === 'available'">
    <button
      v-for="target in choices.targets"
      :key="target"
      type="button"
      :disabled="busy"
      @click="$emit('evolve', target)"
    >
      Evolucionar a {{ residentName(target) }}
    </button>
    <p v-if="!choices.targets.length">Sin evoluciones directas</p>
  </template>
  <template v-else>
    <button
      type="button"
      :disabled="busy || store.requests.has(species)"
      @click="$emit('lookup', species)"
    >
      Consultar evoluciones
    </button>
    <output v-if="store.requests.has(species)">Consultando evoluciones…</output>
    <p v-else-if="choices?.status === 'unavailable'">
      No se pudieron consultar las evoluciones. Puedes intentarlo otra vez.
    </p>
  </template>
</template>
