import {
  Color3,
  PBRMaterial,
  type AbstractMesh,
  type AnimationGroup,
  type TransformNode,
} from "@babylonjs/core";
import type { CharacterLookDef } from "../levels/types";
import type { ModelLibrary } from "./assets";

export type CharacterLook = CharacterLookDef;

export type CharacterAnim =
  "idle" | "walk" | "run" | "fall" | "sit" | "pickup" | "victory" | "defeat";

/** Nombres de las animaciones en los modelos de Quaternius. */
const CLIP: Record<CharacterAnim, { name: string; loop: boolean; speed: number }> = {
  idle: { name: "Idle", loop: true, speed: 1 },
  walk: { name: "Walk", loop: true, speed: 1.15 },
  run: { name: "Run", loop: true, speed: 1 },
  fall: { name: "Death", loop: false, speed: 1.3 },
  sit: { name: "SitDown", loop: false, speed: 1 },
  pickup: { name: "PickUp", loop: false, speed: 1.4 },
  victory: { name: "Victory", loop: true, speed: 1 },
  defeat: { name: "Defeat", loop: true, speed: 1 },
};

/** Personaje 3D animado. Se carga en segundo plano; hasta entonces no se ve. */
export class CharacterModel {
  root: TransformNode | null = null;
  private meshes: AbstractMesh[] = [];
  private groups = new Map<string, AnimationGroup>();
  private current: CharacterAnim | null = null;
  private skin: PBRMaterial | null = null;
  private skinColor = Color3.White();
  readonly ready: Promise<void>;

  constructor(library: ModelLibrary, name: string, look: CharacterLook) {
    this.ready = library.instantiate(look.model, name, true).then((inst) => {
      const measured = inst.root.getHierarchyBoundingVectors(true);
      const h = Math.max(1e-3, measured.max.y - measured.min.y);
      for (const mesh of inst.meshes) {
        const mat = mesh.material;
        if (!mat) continue;
        const base = mat.name.replace(/^.*?-/, "").replace(/\.\d+$/, "");
        const key = Object.keys(look.colors).find((k) => base === k || mat.name.endsWith(k));
        if (look.hide.some((hidden) => base === hidden || mat.name.endsWith(hidden))) {
          mesh.setEnabled(false);
        }
        if (key && mat instanceof PBRMaterial) {
          const color = look.colors[key];
          if (color) mat.albedoColor = Color3.FromHexString(color).toLinearSpace();
          if (key === "Skin") {
            this.skin = mat;
            this.skinColor = mat.albedoColor.clone();
          }
        }
      }
      // La altura medida incluye partes escondidas: medimos de nuevo sin ellas.
      const visible = inst.meshes.filter((m) => m.isEnabled());
      let top = -Infinity;
      let bottom = Infinity;
      for (const m of visible) {
        m.computeWorldMatrix(true);
        const bb = m.getBoundingInfo().boundingBox;
        top = Math.max(top, bb.maximumWorld.y);
        bottom = Math.min(bottom, bb.minimumWorld.y);
      }
      const realH = Number.isFinite(top) ? Math.min(h, top - bottom) : h;
      const s = look.height / Math.max(realH, 1e-3);
      inst.root.scaling.set(s * look.girth, s, s * look.girth);
      this.root = inst.root;
      this.meshes = inst.meshes;
      for (const g of inst.animations) {
        g.stop();
        this.groups.set(g.name.replace(/^.*?-/, ""), g);
        this.groups.set(g.name, g);
      }
      this.play("idle");
    });
  }

  get loaded(): boolean {
    return this.root !== null;
  }

  get allMeshes(): AbstractMesh[] {
    return this.meshes;
  }

  play(anim: CharacterAnim): void {
    if (this.current === anim) return;
    const clip = CLIP[anim];
    const group = this.groups.get(clip.name);
    if (!group) return;
    for (const g of this.groups.values()) if (g !== group) g.stop();
    group.start(clip.loop, clip.speed, group.from, group.to, false);
    this.current = anim;
  }

  /** Tiñe la piel (por ejemplo, rojo de bronca). `amount` va de 0 a 1. */
  flush(amount: number): void {
    if (!this.skin) return;
    const red = new Color3(0.85, 0.12, 0.08);
    this.skin.albedoColor = Color3.Lerp(this.skinColor, red, amount * 0.55);
  }

  setVisibility(v: number): void {
    for (const m of this.meshes) m.visibility = v;
  }
}
