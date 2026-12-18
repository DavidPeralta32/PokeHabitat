import type { MediaKind } from "../../domain/habitat/media";
import { createPinia } from "pinia";
import { createApp, h } from "vue";
import type {
  ResidentPreferences,
  SceneKind,
} from "../../domain/habitat/preferences";
import {
  isHostMessage,
  type HabitatRequest,
  type ViewMessage,
} from "../../shared/protocol";
import App from "./App.vue";
import { useEvolutionStore } from "./stores/evolutions";
import { useMediaStore } from "./stores/media";
import { useForestStore } from "./stores/forest";
import { usePokedexStore } from "./stores/pokedex";

declare function acquireVsCodeApi(): {
  postMessage(message: ViewMessage): void;
};

const vscode = acquireVsCodeApi();
const pinia = createPinia();
const forest = useForestStore(pinia);
const media = useMediaStore(pinia);
const evolutions = useEvolutionStore(pinia);
const pokedex = usePokedexStore(pinia);
const application = createApp({
  render: () =>
    h(App, {
      compact: document.getElementById("app")?.dataset.mode === "compact",
      onEvolve: requestEvolution,
      onLookupEvolution: requestEvolutionOptions,
      onLookup: requestLookup,
      onAdd: requestAdd,
      onRemove: requestRemove,
      onImportMedia: requestMediaImport,
      onSavePreferences: requestPreferences,
      onSelectScene: requestScene,
    }),
}).use(pinia);

function requestEvolutionOptions(species: string): void {
  const request = evolutions.start(species, crypto.randomUUID());
  if (request) {
    vscode.postMessage(request);
  }
}

function requestEvolution(target: string): void {
  const request = forest.requestEvolution(crypto.randomUUID(), target);
  if (request) {
    vscode.postMessage(request);
  }
}

function requestAdd(species: string): void {
  sendHabitat({ type: "addResident", requestId: crypto.randomUUID(), species });
}

function requestMediaImport(id: string, kind: MediaKind): void {
  vscode.postMessage({ type: "importMedia", id, kind });
}

function requestRemove(id: string): void {
  sendHabitat({ type: "removeResident", requestId: crypto.randomUUID(), id });
}

function sendHabitat(request: HabitatRequest): void {
  const message = forest.start(request);
  if (message) {
    vscode.postMessage(message);
  }
}

function requestPreferences(
  id: string,
  preferences: ResidentPreferences,
): void {
  sendHabitat({
    type: "updatePreferences",
    requestId: crypto.randomUUID(),
    id,
    preferences,
  });
}

function requestScene(scene: SceneKind): void {
  sendHabitat({ type: "selectScene", requestId: crypto.randomUUID(), scene });
}

function requestLookup(): void {
  const request = pokedex.requestLookup(crypto.randomUUID());
  if (request) {
    vscode.postMessage(request);
  }
}

const receiveMessage = (event: MessageEvent<unknown>) => {
  const message = event.data;
  if (!isHostMessage(message)) {
    return;
  }
  if (message.type === "pokedexResult") {
    pokedex.receive(message);
  } else if (message.type === "mediaState") {
    media.entries = message.entries;
  } else if (message.type === "evolutionOptions") {
    evolutions.receive(message);
  } else {
    forest.receive(message);
  }
};

window.addEventListener("message", receiveMessage);
window.addEventListener(
  "pagehide",
  () => {
    window.removeEventListener("message", receiveMessage);
    application.unmount();
  },
  { once: true },
);

application.mount("#app");
vscode.postMessage({ type: "ready" });
