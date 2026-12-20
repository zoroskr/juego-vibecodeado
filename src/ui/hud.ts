import type { GameEvent, GameState } from "../game/state";
import { findInteraction } from "../game/systems/player";

const PRANK_ICON = { pending: "☐", armed: "⚙", done: "✔" } as const;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  parent: HTMLElement,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  parent.appendChild(node);
  return node;
}

/** HUD en DOM encima del canvas: puntaje, bromas, inventario, ayuda contextual y avisos. */
export class Hud {
  private readonly root: HTMLDivElement;
  private readonly stats: HTMLDivElement;
  private readonly pranks: HTMLDivElement;
  private readonly inventory: HTMLDivElement;
  private readonly hint: HTMLDivElement;
  private readonly toast: HTMLDivElement;
  private toastTimer = 0;
  private lastRender = "";

  constructor(parent: HTMLElement) {
    this.root = el("div", "hud", parent);
    this.stats = el("div", "hud-panel hud-stats", this.root);
    this.pranks = el("div", "hud-panel hud-pranks", this.root);
    this.inventory = el("div", "hud-panel hud-inventory", this.root);
    this.hint = el("div", "hud-hint", this.root);
    this.toast = el("div", "hud-toast", this.root);
  }

  private showToast(text: string, kind: "good" | "bad" | "info"): void {
    this.toast.textContent = text;
    this.toast.dataset.kind = kind;
    this.toast.classList.add("visible");
    this.toastTimer = 2.2;
  }

  handleEvents(state: GameState, events: readonly GameEvent[]): void {
    for (const event of events) {
      switch (event.type) {
        case "pickedUp": {
          const item = state.level.items.find((i) => i.id === event.itemId);
          this.showToast(`Agarraste: ${item?.name ?? event.itemId}`, "info");
          break;
        }
        case "prankArmed":
          this.showToast("Broma lista. Ahora a esperar...", "info");
          break;
        case "prankTriggered": {
          const prank = state.level.pranks.find((p) => p.id === event.prankId);
          const points = prank?.points ?? 0;
          this.showToast(
            event.combo
              ? `¡COMBO! +${points} +${state.level.scoring.comboBonus}`
              : `¡Broma! +${points}`,
            "good",
          );
          break;
        }
        case "spotted":
          this.showToast("¡Te vio! ¡Escondete!", "bad");
          break;
        case "lostTrack":
          this.showToast("Te perdió el rastro", "info");
          break;
        case "hint":
          this.showToast(event.text, "info");
          break;
        case "hid":
        case "unhid":
        case "caught":
        case "escaped":
          break;
      }
    }
  }

  update(state: GameState, dt: number): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast.classList.remove("visible");
    }
    const score = state.score.prankPoints + state.score.comboBonus;
    const seconds = Math.floor(state.time);
    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    const interaction = findInteraction(state);
    const key = JSON.stringify([
      score,
      time,
      state.pranks,
      state.player.inventory,
      interaction?.label,
      state.status,
    ]);
    if (key === this.lastRender) return;
    this.lastRender = key;

    this.stats.innerHTML = `<b>${state.level.neighbour.name}</b><br>Puntaje: <b>${score}</b> · ⏱ ${time}`;
    this.pranks.innerHTML =
      "<b>Bromas</b>" +
      state.level.pranks
        .map(
          (p) =>
            `<div class="prank-${state.pranks[p.id] ?? "pending"}">${PRANK_ICON[state.pranks[p.id] ?? "pending"]} ${p.name}</div>`,
        )
        .join("");
    const held = state.player.inventory
      .map((id) => state.level.items.find((i) => i.id === id)?.name ?? id)
      .join(", ");
    this.inventory.innerHTML = `🎒 ${held === "" ? "<i>vacío</i>" : held}`;
    this.hint.textContent =
      state.status === "playing" && interaction ? `[E] ${interaction.label}` : "";
    this.hint.classList.toggle("visible", this.hint.textContent !== "");
  }

  dispose(): void {
    this.root.remove();
  }
}

/** Pantalla superpuesta (título, victoria, derrota). */
export class Overlay {
  private readonly root: HTMLDivElement;

  constructor(parent: HTMLElement, html: string, className = "") {
    this.root = el("div", `overlay ${className}`, parent);
    this.root.innerHTML = html;
  }

  dispose(): void {
    this.root.remove();
  }
}
