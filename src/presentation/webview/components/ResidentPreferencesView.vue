<script setup lang="ts">
import { reactive, watch } from "vue";
import type { Resident } from "../../../domain/habitat/resident";
import {
  defaultPreferences,
  preferenceLimits,
  type ResidentPreferences,
} from "../../../domain/habitat/preferences";

const props = defineProps<{ resident: Resident; disabled: boolean }>();
const emit = defineEmits<{ save: [id: string, value: ResidentPreferences] }>();
const form = reactive({ ...defaultPreferences });
const number = new Intl.NumberFormat("es");

watch(
  () => props.resident.preferences,
  (value) => {
    Object.assign(form, defaultPreferences, value);
  },
  { immediate: true },
);

function save(): void {
  emit("save", props.resident.id, {
    nickname: form.nickname.trim(),
    size: form.size,
    speed: form.speed,
    shiny: form.shiny,
  });
}
</script>

<template>
  <details class="resident-preferences">
    <summary>Personalizar habitante</summary>
    <form @submit.prevent="save">
      <fieldset :disabled="disabled">
        <legend>Apodo y movimiento</legend>
        <label for="resident-nickname">Apodo</label>
        <input
          id="resident-nickname"
          v-model="form.nickname"
          :maxlength="preferenceLimits.nickname"
        />
        <label for="resident-size">Tamaño</label>
        <div>
          <input
            id="resident-size"
            v-model.number="form.size"
            type="range"
            :min="preferenceLimits.size.min"
            :max="preferenceLimits.size.max"
            step="0.05"
          />
          <output for="resident-size">{{ number.format(form.size) }}×</output>
        </div>
        <label for="resident-speed">Velocidad</label>
        <div>
          <input
            id="resident-speed"
            v-model.number="form.speed"
            type="range"
            :min="preferenceLimits.speed.min"
            :max="preferenceLimits.speed.max"
            step="0.05"
          />
          <output for="resident-speed">{{ number.format(form.speed) }}×</output>
        </div>
        <label
          ><input v-model="form.shiny" type="checkbox" /> Variante Shiny</label
        >
        <button type="submit">Guardar cambios</button>
      </fieldset>
    </form>
  </details>
</template>

<style scoped>
.resident-preferences {
  margin-block: 0.75rem;
}

fieldset {
  display: grid;
  gap: 0.45rem;
  max-width: 25rem;
  padding-inline: 0;
  border: 0;
}

fieldset div {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

input[type="text"],
input:not([type]) {
  padding: 0.3rem;
  color: var(--vscode-input-foreground);
  background: var(--vscode-input-background);
  border: 1px solid
    var(--vscode-input-border, var(--vscode-panel-border, #737373));
}

button {
  justify-self: start;
}
</style>
