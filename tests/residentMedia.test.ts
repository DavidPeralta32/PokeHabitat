import { expect, it } from "vitest";
import { isAcceptedMedia } from "../src/infrastructure/storage/mediaFormat";
import {
  isResidentPreferences,
  defaultPreferences,
} from "../src/domain/habitat/preferences";
import { isHostMessage, isViewMessage } from "../src/shared/protocol";

it("acepta preferencias previas y Shiny sin cambiar el formato guardado", () => {
  expect(isResidentPreferences({ nickname: "", size: 1, speed: 1 })).toBe(true);
  expect(isResidentPreferences({ ...defaultPreferences, shiny: true })).toBe(
    true,
  );
  expect(isResidentPreferences({ ...defaultPreferences, shiny: "true" })).toBe(
    false,
  );
});

it("admite la hoja de cuatro fotogramas y rechaza dimensiones distintas", () => {
  const bytes = new Uint8Array(33);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);
  const header = new DataView(bytes.buffer);
  header.setUint32(16, 192);
  header.setUint32(20, 48);
  expect(isAcceptedMedia(bytes, "sprite")).toBe(true);
  header.setUint32(16, 48);
  expect(isAcceptedMedia(bytes, "sprite")).toBe(false);
});

it("admite WAV de tamaño acotado y valida el protocolo de importación", () => {
  const bytes = new Uint8Array(44);
  bytes.set(new TextEncoder().encode("RIFF....WAVE"));
  expect(isAcceptedMedia(bytes, "cry")).toBe(true);
  expect(isAcceptedMedia(new Uint8Array(2 * 1024 * 1024 + 1), "cry")).toBe(
    false,
  );
  expect(
    isViewMessage({ type: "importMedia", id: "starter", kind: "sprite" }),
  ).toBe(true);
  expect(
    isViewMessage({ type: "importMedia", id: "../file", kind: "sprite" }),
  ).toBe(false);
  expect(
    isHostMessage({
      type: "mediaState",
      entries: [{ species: "eevee", cry: "javascript:alert(1)" }],
    }),
  ).toBe(false);
});
