<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  useTemplateRef,
  watch,
} from "vue";
import type { MediaKind } from "../../domain/habitat/media";
import {
  isSceneKind,
  sceneNames,
  type ResidentPreferences,
  type SceneKind,
} from "../../domain/habitat/preferences";
import { residentLimit, residentName } from "../../domain/habitat/resident";
import EvolutionChoicesView from "./components/EvolutionChoicesView.vue";
import PokedexView from "./components/PokedexView.vue";
import ResidentPreferencesView from "./components/ResidentPreferencesView.vue";
import { startForest } from "./game/forest";
import { useForestStore } from "./stores/forest";
import { useMediaStore } from "./stores/media";

const props = defineProps<{ compact: boolean }>();

const emit = defineEmits<{
  evolve: [target: string];
  lookupEvolution: [species: string];
  lookup: [];
  add: [species: string];
  remove: [id: string];
  importMedia: [id: string, kind: MediaKind];
  savePreferences: [id: string, preferences: ResidentPreferences];
  selectScene: [scene: SceneKind];
}>();

const forest = useForestStore();
const media = useMediaStore();
const audioElement = useTemplateRef<HTMLAudioElement>("cry");
const audioError = ref(false);
const selectedCry = computed(() =>
  forest.selected ? media.forSpecies(forest.selected.species)?.cry : undefined,
);
const canvasHost = useTemplateRef<HTMLElement>("canvasHost");
const selectionControl = useTemplateRef<HTMLElement>("selectionControl");
let stopForest: (() => void) | undefined;

function selectResident(id: string): void {
  if (!props.compact) {
    forest.selectedId = id;
  }
}

function clearSelection(): void {
  forest.selectedId = null;
  selectionControl.value?.focus();
}

function importSelectedMedia(kind: MediaKind): void {
  const resident = forest.selected;
  if (resident) {
    emit("importMedia", resident.id, kind);
  }
}

function stopCry(): void {
  audioElement.value?.pause();
}

function onVisibilityChange(): void {
  if (document.hidden) {
    stopCry();
  }
}

async function playCry(): Promise<void> {
  const audio = audioElement.value;
  if (!audio) {
    return;
  }
  audioError.value = false;
  try {
    audio.currentTime = 0;
    await audio.play();
  } catch {
    audioError.value = true;
  }
}

function selectScene(event: Event): void {
  const control = event.target;
  if (control instanceof HTMLSelectElement && isSceneKind(control.value)) {
    emit("selectScene", control.value);
    control.value = forest.scene;
  }
}

function requestRemoval(): void {
  const selected = forest.selected;
  if (selected) {
    emit("remove", selected.id);
    clearSelection();
  }
}

onMounted(() => {
  document.addEventListener("visibilitychange", onVisibilityChange);
  if (canvasHost.value) {
    stopForest = startForest(canvasHost.value, {
      selectResident,
      selectedId: () => forest.selectedId,
      getResidents: () => forest.residents,
      getScene: () => forest.scene,
      getSprite: (species, shiny) => {
        const entry = media.forSpecies(species);
        return shiny ? entry?.shinySprite : entry?.sprite;
      },
      isEvolving: (id) => forest.evolvingId === id,
      finishEvolution: (id) => {
        if (forest.evolvingId === id) {
          forest.evolvingId = null;
        }
      },
    });
  }
});

watch(selectedCry, () => {
  stopCry();
  audioError.value = false;
});

onBeforeUnmount(() => {
  document.removeEventListener("visibilitychange", onVisibilityChange);
  stopCry();
  stopForest?.();
});
</script>

<template>
  <main
    class="habitat"
    :class="{ 'habitat--compact': props.compact }"
    @keydown.esc="forest.selectedId && clearSelection()"
  >
    <h1 v-if="!props.compact">{{ sceneNames[forest.scene] }}</h1>
    <div v-if="!props.compact" class="scene-selector">
      <label for="habitat-scene">Escenario</label>
      <select
        id="habitat-scene"
        :value="forest.scene"
        :disabled="!forest.residents || forest.busy"
        @change="selectScene"
      >
        <option v-for="(name, scene) in sceneNames" :key="scene" :value="scene">
          {{ name }}
        </option>
      </select>
    </div>
    <output class="habitat-status">
      <template v-if="!forest.residents">Cargando el hábitat…</template>
      <template v-else-if="props.compact && !forest.residents.length">
        Añade un habitante desde la Pokédex del hábitat.
      </template>
      <template v-else-if="forest.pending">Guardando el hábitat…</template>
      <template v-else-if="forest.evolvingId">Evolución en curso…</template>
    </output>
    <p v-if="forest.error" role="alert">{{ forest.error }}</p>
    <figure
      class="forest"
      :aria-label="sceneNames[forest.scene] + ' con habitantes animados'"
    >
      <div ref="canvasHost" class="forest-canvas"></div>
    </figure>
    <fieldset
      v-if="!props.compact && forest.residents"
      ref="selectionControl"
      tabindex="-1"
      class="resident-list"
    >
      <legend>
        Habitantes ({{ forest.residents.length }}/{{ residentLimit }})
      </legend>
      <button
        v-for="(resident, index) in forest.residents"
        :key="resident.id"
        type="button"
        aria-controls="resident-actions"
        :aria-expanded="resident.id === forest.selectedId"
        @click="
          resident.id === forest.selectedId
            ? clearSelection()
            : selectResident(resident.id)
        "
      >
        {{ index + 1 }}.
        {{ resident.preferences?.nickname || residentName(resident.species) }}
      </button>
      <p v-if="!forest.residents.length">
        Añade un habitante desde la Pokédex.
      </p>
    </fieldset>
    <section
      v-if="!props.compact"
      v-show="forest.selected"
      id="resident-actions"
      aria-label="Acciones del habitante"
    >
      <template v-if="forest.selected">
        <h2>
          {{
            forest.selected.preferences?.nickname ||
            residentName(forest.selected.species)
          }}
        </h2>
        <p v-if="forest.selected.preferences?.shiny">Variante Shiny</p>
        <p v-if="forest.selected.preferences?.nickname">
          {{ residentName(forest.selected.species) }}
        </p>
        <ResidentPreferencesView
          :key="forest.selected.id"
          :resident="forest.selected"
          :disabled="forest.busy"
          @save="(id, preferences) => emit('savePreferences', id, preferences)"
        />
        <EvolutionChoicesView
          :species="forest.selected.species"
          :busy="forest.busy"
          @lookup="$emit('lookupEvolution', $event)"
          @evolve="$emit('evolve', $event)"
        />
        <details class="resident-media">
          <summary>Sprites y gritos</summary>
          <button
            type="button"
            :disabled="forest.busy"
            @click="importSelectedMedia('sprite')"
          >
            Importar sprite
            {{ forest.selected.preferences?.shiny ? "Shiny" : "normal" }}
          </button>
          <button
            type="button"
            :disabled="forest.busy"
            @click="importSelectedMedia('cry')"
          >
            Importar grito
          </button>
          <button v-if="selectedCry" type="button" @click="playCry">
            Reproducir grito
          </button>
          <output v-if="audioError">No se pudo reproducir el grito.</output>
        </details>
        <button type="button" :disabled="forest.busy" @click="requestRemoval">
          Retirar del bosque
        </button>
        <button type="button" @click="clearSelection">Quitar selección</button>
      </template>
    </section>
    <audio
      v-if="!props.compact && selectedCry"
      ref="cry"
      :key="selectedCry"
      :src="selectedCry"
      preload="none"
    ></audio>
    <PokedexView
      v-if="!props.compact"
      :add-disabled="!forest.residents || forest.busy || forest.full"
      @lookup="$emit('lookup')"
      @add="$emit('add', $event)"
    />
  </main>
</template>

<style>
.habitat {
  max-width: 68rem;
  margin-inline: auto;
  padding: 1rem;
}

.scene-selector {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-block-end: 0.75rem;
}

.scene-selector select {
  color: var(--vscode-dropdown-foreground);
  background: var(--vscode-dropdown-background);
  border: 1px solid
    var(--vscode-dropdown-border, var(--vscode-panel-border, #737373));
}

.forest {
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: #26483b;
  margin: 0 0 1rem;
}

.forest-canvas {
  width: 100%;
  height: 100%;
}

#app[data-mode="compact"] {
  height: 100vh;
}

body:has(#app[data-mode="compact"]) {
  margin: 0;
  padding: 0;
}

.habitat--compact {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  padding: 0.25rem;
}

.habitat--compact .forest {
  flex: 1;
  min-height: 0;
  aspect-ratio: auto;
  margin: 0;
}

.habitat-status:not(:empty) {
  display: block;
  margin-block: 1rem;
}

.resident-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  border: 0;
  padding: 0;
  margin: 0 0 0.75rem;
}

.resident-media {
  margin-block: 0.75rem;
}

.habitat button {
  padding: 0.4em 0.8em;
  color: var(--vscode-button-foreground);
  background: var(--vscode-button-background);
  border: 1px solid var(--vscode-contrastBorder, transparent);
  cursor: pointer;
}
</style>
