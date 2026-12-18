import { randomUUID } from "node:crypto";
import * as vscode from "vscode";
import { isPokedexQuery } from "../../domain/catalog/pokedexEntry";
import type { MediaKind, ResidentMedia } from "../../domain/habitat/media";
import { isAcceptedMedia, mediaLimit } from "./mediaFormat";

function isRegularFile(stat: vscode.FileStat): boolean {
  return stat.type === vscode.FileType.File;
}

/** Almacena recursos importados fuera del repositorio y del paquete VSIX. */
export function createResidentMedia(root: vscode.Uri) {
  function fileFor(
    species: string,
    kind: MediaKind,
    shiny = false,
  ): vscode.Uri {
    const file =
      kind === "cry"
        ? `cry-${species}.wav`
        : `sprite-${species}-${shiny ? "shiny" : "normal"}.png`;
    return vscode.Uri.joinPath(root, file);
  }

  async function resourceUrl(
    uri: vscode.Uri,
    webview: vscode.Webview,
  ): Promise<string | undefined> {
    try {
      const stat = await vscode.workspace.fs.stat(uri);
      if (isRegularFile(stat)) {
        return webview
          .asWebviewUri(uri)
          .with({ query: `v=${stat.mtime}-${stat.size}` })
          .toString();
      }
    } catch {
      // Una especie puede no tener ningún recurso importado.
    }
  }

  return {
    async list(
      species: string[],
      webview: vscode.Webview,
    ): Promise<ResidentMedia[]> {
      return Promise.all(
        [...new Set(species.filter(isPokedexQuery))].map(async (name) => {
          const [sprite, shinySprite, cry] = await Promise.all([
            resourceUrl(fileFor(name, "sprite"), webview),
            resourceUrl(fileFor(name, "sprite", true), webview),
            resourceUrl(fileFor(name, "cry"), webview),
          ]);
          return { species: name, sprite, shinySprite, cry };
        }),
      );
    },

    async importFile(
      source: vscode.Uri,
      species: string,
      kind: MediaKind,
      shiny: boolean,
    ): Promise<boolean> {
      if (!isPokedexQuery(species)) {
        return false;
      }
      const stat = await vscode.workspace.fs.stat(source);
      if (!isRegularFile(stat) || stat.size > mediaLimit[kind]) {
        return false;
      }
      const bytes = await vscode.workspace.fs.readFile(source);
      if (!isAcceptedMedia(bytes, kind)) {
        return false;
      }
      await vscode.workspace.fs.createDirectory(root);
      const staging = vscode.Uri.joinPath(root, `import-${randomUUID()}.tmp`);
      try {
        await vscode.workspace.fs.writeFile(staging, bytes);
        await vscode.workspace.fs.rename(
          staging,
          fileFor(species, kind, shiny),
          { overwrite: true },
        );
      } finally {
        await vscode.workspace.fs.delete(staging).then(undefined, () => {});
      }
      return true;
    },
  };
}
