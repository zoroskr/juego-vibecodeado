import {
  Color3,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  MeshBuilder,
  StandardMaterial,
  UniversalCamera,
  Vector3,
  Color4,
  type Engine,
  type Mesh,
  Scene,
} from "@babylonjs/core";
import { continuousPos } from "../game/geometry";
import type { GameState, Walker } from "../game/state";
import { visionSpan } from "../game/systems/vision";
import { buildHouse, Z } from "./house";
import { Palette } from "./materials";
import { drawBubble, drawKid, drawNeighbour } from "./sprites";

interface Sprite {
  mesh: Mesh;
  height: number;
}

function spriteMaterial(scene: Scene, name: string, canvas: HTMLCanvasElement): StandardMaterial {
  const texture = new DynamicTexture(`${name}-tex`, canvas, scene, true);
  texture.hasAlpha = true;
  texture.update();
  const material = new StandardMaterial(`${name}-mat`, scene);
  material.diffuseTexture = texture;
  material.useAlphaFromDiffuseTexture = true;
  material.emissiveColor = new Color3(0.55, 0.55, 0.55);
  material.specularColor = Color3.Black();
  material.backFaceCulling = false;
  return material;
}

/** Dibuja el estado del juego con Babylon. No modifica el estado. */
export class LevelView {
  readonly scene: Scene;
  private readonly camera: UniversalCamera;
  private readonly palette: Palette;
  private readonly kid: Sprite;
  private readonly neighbour: Sprite;
  private readonly calmMaterial: StandardMaterial;
  private readonly angryMaterial: StandardMaterial;
  private readonly bubbleMesh: Mesh;
  private readonly bubbleCanvas: HTMLCanvasElement;
  private readonly bubbleTexture: DynamicTexture;
  private bubbleText = "";
  private readonly vision: Mesh;
  private readonly visionCalm: StandardMaterial;
  private readonly visionAlert: StandardMaterial;
  private readonly itemMeshes = new Map<string, Mesh>();
  private readonly prankMeshes = new Map<string, Mesh>();
  private cameraX: number;
  private walkClock = 0;
  private lastKidX = 0;

  constructor(
    engine: Engine,
    private readonly state: GameState,
  ) {
    const { level } = state;
    this.scene = new Scene(engine);
    this.scene.clearColor = new Color4(0.62, 0.82, 0.95, 1);
    this.palette = new Palette(this.scene);

    const hemi = new HemisphericLight("sky", new Vector3(0, 1, -0.4), this.scene);
    hemi.intensity = 0.75;
    hemi.groundColor = new Color3(0.45, 0.42, 0.4);
    const sun = new DirectionalLight("sun", new Vector3(0.4, -1, 0.6), this.scene);
    sun.intensity = 0.45;

    this.cameraX = state.player.pos.x;
    this.camera = new UniversalCamera("camera", new Vector3(this.cameraX, 4, -16), this.scene);
    this.camera.fov = 0.72;
    this.camera.minZ = 0.1;

    buildHouse(this.scene, level, this.palette);

    const kidCanvas = drawKid();
    const kidMat = spriteMaterial(this.scene, "kid", kidCanvas);
    this.kid = this.makeSprite("kid", 1.2, 1.8, kidMat);

    this.calmMaterial = spriteMaterial(this.scene, "neighbour-calm", drawNeighbour(false));
    this.angryMaterial = spriteMaterial(this.scene, "neighbour-angry", drawNeighbour(true));
    this.neighbour = this.makeSprite("neighbour", 1.4, 2.1, this.calmMaterial);

    this.bubbleCanvas = document.createElement("canvas");
    this.bubbleCanvas.width = 768;
    this.bubbleCanvas.height = 100;
    this.bubbleTexture = new DynamicTexture("bubble-tex", this.bubbleCanvas, this.scene, true);
    this.bubbleTexture.hasAlpha = true;
    const bubbleMat = new StandardMaterial("bubble-mat", this.scene);
    bubbleMat.diffuseTexture = this.bubbleTexture;
    bubbleMat.useAlphaFromDiffuseTexture = true;
    bubbleMat.emissiveColor = Color3.White();
    bubbleMat.disableLighting = true;
    this.bubbleMesh = MeshBuilder.CreatePlane("bubble", { width: 4.6, height: 0.6 }, this.scene);
    this.bubbleMesh.material = bubbleMat;

    this.visionCalm = this.palette.get("#fff27a", 0.45);
    this.visionAlert = this.palette.get("#ff4b3a", 0.5);
    this.vision = MeshBuilder.CreateBox(
      "vision",
      { width: 1, height: 0.04, depth: 1.4 },
      this.scene,
    );

    for (const item of level.items) {
      const mesh =
        item.shape === "tube"
          ? MeshBuilder.CreateCylinder(
              `item-${item.id}`,
              { height: 0.45, diameter: 0.22, tessellation: 8 },
              this.scene,
            )
          : MeshBuilder.CreateBox(
              `item-${item.id}`,
              { width: 0.55, height: 0.16, depth: 0.2 },
              this.scene,
            );
      mesh.material = this.palette.get(item.color);
      mesh.position.set(item.x, item.floor * level.house.floorHeight + item.elevation + 0.12, 0.9);
      if (item.shape === "bar") mesh.rotation.z = 0.35;
      this.itemMeshes.set(item.id, mesh);
    }
    for (const prank of level.pranks) {
      const y = prank.floor * level.house.floorHeight;
      const mesh =
        prank.trigger.kind === "walkOver"
          ? MeshBuilder.CreateBox(
              `prank-${prank.id}`,
              { width: 0.5, height: 0.06, depth: 0.35 },
              this.scene,
            )
          : MeshBuilder.CreateBox(
              `prank-${prank.id}`,
              { width: 1.4, height: 0.05, depth: 0.8 },
              this.scene,
            );
      if (prank.trigger.kind === "walkOver") {
        mesh.position.set(prank.x, y + 0.03, Z.characters + 0.1);
        mesh.material = this.palette.get("#f5d33b");
      } else {
        const prop = level.props.find(
          (p) => p.floor === prank.floor && Math.abs(p.x - prank.x) < 0.5,
        );
        mesh.position.set(prank.x, y + (prop?.height ?? 0.5) * 0.62, prop?.z ?? 0.6);
        mesh.material = this.palette.get("#7be36b", 0.85);
      }
      this.prankMeshes.set(prank.id, mesh);
    }

    this.lastKidX = state.player.pos.x;
    this.sync(0);
  }

  private makeSprite(
    name: string,
    width: number,
    height: number,
    material: StandardMaterial,
  ): Sprite {
    const mesh = MeshBuilder.CreatePlane(name, { width, height }, this.scene);
    mesh.material = material;
    return { mesh, height };
  }

  private placeWalker(sprite: Sprite, walker: Walker, z: number, bob: number): void {
    const { floorHeight } = this.state.level.house;
    const pos = continuousPos(this.state.level, walker);
    sprite.mesh.position.set(pos.x, pos.floor * floorHeight + sprite.height / 2 + bob, z);
    sprite.mesh.scaling.x = walker.facing;
    sprite.mesh.rotation.z = 0;
  }

  /** Actualiza la escena para reflejar el estado. `dt` sólo se usa para animación visual. */
  sync(dt: number): void {
    const { state } = this;
    const { player, neighbour, level } = state;
    const H = level.house.floorHeight;

    // Pibe
    const kidPos = continuousPos(level, player);
    const moving = Math.abs(kidPos.x - this.lastKidX) > 1e-4;
    this.lastKidX = kidPos.x;
    this.walkClock += moving ? dt * 12 : 0;
    const kidZ = player.climb ? Z.stairs - 0.6 : Z.characters - 0.05;
    this.placeWalker(
      this.kid,
      player,
      kidZ,
      moving ? Math.abs(Math.sin(this.walkClock)) * 0.08 : 0,
    );
    this.kid.mesh.visibility = player.hiddenIn !== null ? 0.3 : 1;

    // Vecino
    const nZ = neighbour.climb ? Z.stairs - 0.6 : Z.characters;
    const walking = neighbour.mode === "walking" || neighbour.mode === "chasing";
    this.placeWalker(
      this.neighbour,
      neighbour,
      nZ,
      walking ? Math.abs(Math.sin(state.time * 9)) * 0.07 : 0,
    );
    this.neighbour.mesh.material = neighbour.angry ? this.angryMaterial : this.calmMaterial;
    if (neighbour.mode === "stunned") {
      this.neighbour.mesh.rotation.z = Math.PI / 2;
      this.neighbour.mesh.position.y = neighbour.pos.floor * H + 0.55;
    }

    // Globito
    const alarm = neighbour.mode === "chasing" || state.status === "lost";
    const text = neighbour.bubble ?? "";
    const key = `${text}|${alarm}`;
    if (key !== this.bubbleText) {
      this.bubbleText = key;
      drawBubble(this.bubbleCanvas, text, alarm);
      this.bubbleTexture.update();
    }
    const nPos = continuousPos(level, neighbour);
    this.bubbleMesh.position.set(nPos.x, nPos.floor * H + 2.5, Z.front - 0.3);

    // Cono de visión
    const span = visionSpan(state);
    this.vision.isVisible = span !== null && state.status === "playing";
    if (span) {
      this.vision.scaling.x = Math.max(0.01, span.x1 - span.x0);
      this.vision.position.set((span.x0 + span.x1) / 2, span.floor * H + 0.03, Z.characters + 0.1);
      this.vision.material = neighbour.mode === "chasing" ? this.visionAlert : this.visionCalm;
    }

    // Objetos y bromas
    for (const [id, mesh] of this.itemMeshes) mesh.isVisible = state.items[id] === "inWorld";
    for (const [id, mesh] of this.prankMeshes) mesh.isVisible = state.pranks[id] !== "pending";

    // Cámara que sigue al pibe en x y sube con él
    const W = level.house.width;
    const targetX = Math.min(W / 2 + 3, Math.max(W / 2 - 3, kidPos.x));
    this.cameraX += (targetX - this.cameraX) * Math.min(1, dt * 3 || 1);
    const camY = 3.3 + kidPos.floor * 0.3;
    this.camera.position.set(this.cameraX, camY + 0.6, -16);
    this.camera.setTarget(new Vector3(this.cameraX, camY, 0.5));
  }

  render(): void {
    this.scene.render();
  }

  dispose(): void {
    this.scene.dispose();
  }
}
