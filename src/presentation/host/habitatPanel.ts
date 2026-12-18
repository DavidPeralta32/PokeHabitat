import { randomUUID } from "node:crypto";
import type { MediaKind } from "../../domain/habitat/media";
import { createResidentMedia } from "../../infrastructure/storage/residentMedia";
import * as vscode from "vscode";
import { createHabitat, type HabitatStatus } from "../../application/habitat";
import { createEvolutionCatalog } from "../../infrastructure/pokeapi/evolutionCatalog";
import { createPokedex } from "../../infrastructure/pokeapi/pokedex";
import { createGlobalHabitatRepository } from "../../infrastructure/storage/globalHabitatRepository";
import {
  isViewMessage,
  type HabitatRequest,
  type HostMessage,
} from "../../shared/protocol";

/** Registra la pestaña y la vista del Explorador con el mismo estado guardado. */
export function registerHabitatPanel(context: vscode.ExtensionContext): void {
  const habitat = createHabitat(
    createGlobalHabitatRepository(context.globalState),
    randomUUID,
    createEvolutionCatalog(context.globalState),
  );
  const pokedex = createPokedex(context.globalState);
  const mediaRoot = vscode.Uri.joinPath(
    context.globalStorageUri,
    "resident-media",
  );
  const media = createResidentMedia(mediaRoot);
  const root = vscode.Uri.joinPath(context.extensionUri, "dist", "webview");
  const webviewOptions = {
    enableScripts: true,
    localResourceRoots: [root, mediaRoot],
  };
  const compactChanged = new vscode.EventEmitter<void>();
  let panel: vscode.WebviewPanel | undefined;

  const command = vscode.commands.registerCommand(
    "pokehabitat.openHabitat",
    open,
  );
  context.subscriptions.push(
    command,
    { dispose: () => panel?.dispose() },
    compactChanged,
    vscode.window.registerWebviewViewProvider("pokehabitat.compact", {
      resolveWebviewView: connectCompactView,
    }),
  );

  function connectCompactView(view: vscode.WebviewView): void {
    const { webview } = view;
    webview.options = webviewOptions;
    let ready = false;
    let revision = 0;

    async function publish(): Promise<void> {
      if (!ready || !view.visible) {
        return;
      }
      const request = ++revision;
      const snapshot = await habitat.currentSnapshot();
      if (request !== revision || !view.visible) {
        return;
      }
      const state: HostMessage = { type: "initialized", ...snapshot };
      await webview.postMessage(state);

      const entries = await media.list(
        snapshot.residents.map(({ species }) => species),
        webview,
      );
      if (request === revision && view.visible) {
        const resources: HostMessage = { type: "mediaState", entries };
        await webview.postMessage(resources);
      }
    }

    const messages = webview.onDidReceiveMessage((message: unknown) => {
      if (isViewMessage(message) && message.type === "ready") {
        ready = true;
        void publish();
      }
    });
    const updates = compactChanged.event(publish);
    const visibility = view.onDidChangeVisibility(() => {
      if (view.visible) {
        void publish();
      } else {
        revision++;
      }
    });
    view.onDidDispose(() => {
      ready = false;
      revision++;
      messages.dispose();
      updates.dispose();
      visibility.dispose();
    });
    webview.html = renderWebview(webview, "compact");
  }

  function applyRequest(
    message: HabitatRequest,
    signal: AbortSignal,
  ): Promise<HabitatStatus> | HabitatStatus {
    switch (message.type) {
      case "addResident":
        return pokedex.hasEntry(message.species)
          ? habitat.add(message.species)
          : "invalid";
      case "removeResident":
        return habitat.remove(message.id);
      case "updatePreferences":
        return habitat.updatePreferences(message.id, message.preferences);
      case "selectScene":
        return habitat.selectScene(message.scene);
      case "evolve":
        return habitat.evolve(
          message.id,
          message.expected,
          message.target,
          signal,
        );
    }
  }

  function open(): void {
    if (panel) {
      panel.reveal();
      return;
    }

    const view = vscode.window.createWebviewPanel(
      "pokehabitat.habitat",
      "PokéHabitat",
      vscode.ViewColumn.Active,
      webviewOptions,
    );
    panel = view;
    const lifetime = new AbortController();
    let mediaRequest = 0;
    let importing = false;

    async function publishMedia(): Promise<void> {
      const request = ++mediaRequest;
      const snapshot = await habitat.currentSnapshot();
      const entries = await media.list(
        snapshot.residents.map(({ species }) => species),
        view.webview,
      );
      if (!lifetime.signal.aborted && request === mediaRequest) {
        const response: HostMessage = { type: "mediaState", entries };
        await view.webview.postMessage(response);
      }
    }

    async function importMedia(id: string, kind: MediaKind): Promise<void> {
      if (importing) {
        return;
      }
      importing = true;
      try {
        const resident = (await habitat.currentSnapshot()).residents.find(
          (item) => item.id === id,
        );
        if (!resident || lifetime.signal.aborted) {
          return;
        }
        const [source] =
          (await vscode.window.showOpenDialog({
            title:
              kind === "sprite"
                ? "Importar sprite autorizado"
                : "Importar grito autorizado",
            canSelectMany: false,
            filters: {
              [kind === "sprite" ? "Hoja PNG" : "Audio WAV"]: [
                kind === "sprite" ? "png" : "wav",
              ],
            },
          })) ?? [];
        if (!source || lifetime.signal.aborted) {
          return;
        }
        const saved = await media.importFile(
          source,
          resident.species,
          kind,
          resident.preferences?.shiny === true,
        );
        if (!saved) {
          void vscode.window.showWarningMessage(
            kind === "sprite"
              ? "Usa un PNG de 192 × 48 píxeles de hasta 96 KiB."
              : "Usa un archivo WAV de hasta 2 MiB.",
          );
          return;
        }
        compactChanged.fire();
        await publishMedia();
      } catch {
        void vscode.window.showWarningMessage(
          "No se pudo importar el recurso.",
        );
      } finally {
        importing = false;
      }
    }

    const connection = view.webview.onDidReceiveMessage(
      async (message: unknown) => {
        if (!isViewMessage(message)) {
          return;
        }

        if (message.type === "importMedia") {
          await importMedia(message.id, message.kind);
          return;
        }

        if (message.type === "pokedexLookup") {
          const response: HostMessage = {
            type: "pokedexResult",
            requestId: message.requestId,
            result: await pokedex.lookup(message.query, lifetime.signal),
          };
          if (!lifetime.signal.aborted) {
            await view.webview.postMessage(response);
          }
          return;
        }

        if (message.type === "evolutionLookup") {
          const snapshot = await habitat.currentSnapshot();
          const response: HostMessage = {
            type: "evolutionOptions",
            requestId: message.requestId,
            species: message.species,
            choices: snapshot.residents.some(
              ({ species }) => species === message.species,
            )
              ? await habitat.getEvolutionOptions(
                  message.species,
                  lifetime.signal,
                )
              : { status: "unavailable" },
          };
          if (!lifetime.signal.aborted) {
            await view.webview.postMessage(response);
          }
          return;
        }

        const response: HostMessage =
          message.type === "ready"
            ? {
                type: "initialized",
                ...(await habitat.currentSnapshot()),
              }
            : {
                type: "habitatResult",
                requestId: message.requestId,
                status: await applyRequest(message, lifetime.signal),
                ...(await habitat.currentSnapshot()),
              };
        if (
          response.type === "habitatResult" &&
          response.status === "committed"
        ) {
          compactChanged.fire();
        }
        if (!lifetime.signal.aborted) {
          await view.webview.postMessage(response);
          await publishMedia();
        }
      },
    );

    view.onDidDispose(() => {
      lifetime.abort();
      connection.dispose();
      panel = undefined;
    });

    view.webview.html = renderWebview(view.webview, "full");
  }

  function renderWebview(
    webview: vscode.Webview,
    mode: "compact" | "full",
  ): string {
    const script = webview.asWebviewUri(vscode.Uri.joinPath(root, "app.js"));
    const styles = webview.asWebviewUri(vscode.Uri.joinPath(root, "app.css"));
    return `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${webview.cspSource}; style-src ${webview.cspSource}; img-src data: ${webview.cspSource}; media-src ${webview.cspSource}">
  <title>PokéHabitat</title>
  <link rel="stylesheet" href="${styles}">
</head>
<body>
  <div id="app" data-mode="${mode}"></div>
  <script src="${script}" defer></script>
</body>
</html>`;
  }
}
