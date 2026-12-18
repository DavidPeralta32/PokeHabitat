import type * as vscode from "vscode";
import { registerHabitatPanel } from "./presentation/host/habitatPanel";

/** Activa los comandos de PokéHabitat. */
export function activate(context: vscode.ExtensionContext): void {
  registerHabitatPanel(context);
}
