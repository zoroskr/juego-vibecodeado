import {
  Color3,
  Color4,
  DefaultRenderingPipeline,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  ImageProcessingConfiguration,
  MeshBuilder,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  UniversalCamera,
  Vector3,
  type AbstractMesh,
  type Engine,
  type Mesh,
  type TransformNode,
} from "@babylonjs/core";
import { continuousPos } from "../game/geometry";
import type { GameState, Walker } from "../game/state";
import { visionSpan } from "../game/systems/vision";
import type { PropDef, WaypointDef } from "../levels/types";
import { ModelLibrary } from "./assets";
import { drawBubble } from "./bubble";
import { CharacterModel, type CharacterAnim, type CharacterLook } from "./characters";
import { buildHouse, Z } from "./house";
import { buildGluePuddle, buildItem, buildPeel, buildProcedural } from "./items";
import { MAX_LIGHTS, Palette } from "./materials";

/** El protagonista es siempre el mismo pibe (los vecinos cambian por nivel). */
const KID_LOOK: CharacterLook = {
  model: "quaternius-characters/Casual_Male.glb",
  height: 1.45,
  girth: 1,
  colors: {
    Skin: "#f2b48c",
    Shirt: "#d8433a",
    Pants: "#3b5b92",
    Hair: "#6b3f22",
    Belt: "#2b2b2b",
  },
  hide: [],
};

/** Ángulo para mirar a un costado girando un poco hacia la cámara (3/4). */
const SIDE_YAW = Math.PI / 2 + 0.5;

/** Dibuja el estado del juego con Babylon. No modifica el estado. */
export class LevelView {
  readonly scene: Scene;
  /** Se resuelve cuando terminaron de cargar personajes y muebles. */
  readonly ready: Promise<void>;
  private readonly camera: UniversalCamera;
  private readonly palette: Palette;
  private readonly library: ModelLibrary;
  private readonly shadows: ShadowGenerator;
  private readonly kid: CharacterModel;
  private readonly neighbour: CharacterModel;
  private readonly bubbleMesh: Mesh;
  private readonly bubbleCanvas: HTMLCanvasElement;
  private readonly bubbleTexture: DynamicTexture;
  private bubbleText = "";
  private readonly vision: Mesh;
  private readonly visionCalm: StandardMaterial;
  private readonly visionAlert: StandardMaterial;
  private readonly itemNodes = new Map<string, TransformNode>();
  private readonly prankNodes = new Map<string, TransformNode>();
  private cameraX: number;
  private lastKidX = 0;
  private kidYaw = SIDE_YAW;
  private nYaw = -SIDE_YAW;
  private lastInventory = 0;
  private pickupTimer = 0;
  private flush = 0;

  constructor(
    engine: Engine,
    private readonly state: GameState,
  ) {
    const { level } = state;
    const H = level.house.floorHeight;
    this.scene = new Scene(engine);
    this.scene.clearColor = new Color4(0.36, 0.65, 0.9, 1);
    this.scene.ambientColor = new Color3(0.25, 0.22, 0.2);
    this.scene.animationPropertiesOverride = null;
    this.palette = new Palette(this.scene);
    this.library = new ModelLibrary(this.scene, MAX_LIGHTS);

    // Luz: cielo cálido, sol de la tarde con sombras, y una lámpara por cuarto.
    const hemi = new HemisphericLight("sky", new Vector3(0.1, 1, -0.6), this.scene);
    hemi.intensity = 0.62;
    hemi.diffuse = Color3.FromHexString("#fff1dc");
    hemi.groundColor = Color3.FromHexString("#6b5a4c");
    hemi.specular = Color3.Black();
    const sun = new DirectionalLight("sun", new Vector3(0.45, -0.75, 0.55), this.scene);
    sun.position = new Vector3(level.house.width / 2 - 14, 24, -18);
    sun.intensity = 0.9;
    sun.diffuse = Color3.FromHexString("#ffe2b8");
    sun.specular = Color3.Black();
    sun.shadowMinZ = 1;
    sun.shadowMaxZ = 70;
    this.shadows = new ShadowGenerator(2048, sun);
    this.shadows.usePercentageCloserFiltering = true;
    this.shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    this.shadows.bias = 0.002;
    this.shadows.normalBias = 0.02;
    this.shadows.darkness = 0.45;

    this.cameraX = state.player.pos.x;
    this.camera = new UniversalCamera("camera", new Vector3(this.cameraX, 4, -15), this.scene);
    this.camera.fov = 0.68;
    this.camera.minZ = 0.1;
    this.camera.maxZ = 300;

    const ip = this.scene.imageProcessingConfiguration;
    ip.toneMappingEnabled = true;
    ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL;
    ip.exposure = 1.15;
    ip.contrast = 1.12;
    ip.vignetteEnabled = true;
    ip.vignetteWeight = 1.6;
    ip.vignetteColor = new Color4(0.2, 0.12, 0.05, 0);
    const pipeline = new DefaultRenderingPipeline("pipeline", true, this.scene, [this.camera]);
    pipeline.samples = 4;
    pipeline.fxaaEnabled = true;
    pipeline.bloomEnabled = true;
    pipeline.bloomThreshold = 0.85;
    pipeline.bloomWeight = 0.25;
    pipeline.bloomKernel = 48;

    const house = buildHouse(this.scene, level, this.palette, this.library);
    for (const m of house.shadowReceivers) m.receiveShadows = true;

    // Muebles y adornos
    const propsReady = level.props.map((prop) => this.buildProp(prop));

    // Personajes
    this.kid = new CharacterModel(this.library, "kid", KID_LOOK);
    this.neighbour = new CharacterModel(this.library, "neighbour", level.neighbour.look);
    const charsReady = [this.kid, this.neighbour].map((c) =>
      c.ready.then(() => {
        for (const m of c.allMeshes) this.shadows.addShadowCaster(m, false);
      }),
    );

    // Globito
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
    this.bubbleMesh.renderingGroupId = 1;

    // Cono de visión: una franja translúcida en el piso
    this.visionCalm = this.palette.glow("#fff27a");
    this.visionCalm.alpha = 0.32;
    this.visionAlert = this.palette.glow("#ff4b3a");
    this.visionAlert.alpha = 0.38;
    this.vision = MeshBuilder.CreateBox(
      "vision",
      { width: 1, height: 0.02, depth: 1.3 },
      this.scene,
    );

    for (const item of level.items) {
      const node = buildItem(this.scene, this.palette, item, `item-${item.id}`);
      node.position.set(item.x, item.floor * H + item.elevation, 0.9);
      if (item.shape === "bar") node.rotation.y = 0.3;
      for (const m of node.getChildMeshes()) this.shadows.addShadowCaster(m, false);
      this.itemNodes.set(item.id, node);
    }
    for (const prank of level.pranks) {
      const y = prank.floor * H;
      if (prank.trigger.kind === "walkOver") {
        const node = buildPeel(this.scene, this.palette, `prank-${prank.id}`);
        node.position.set(prank.x, y, Z.characters + 0.15);
        this.prankNodes.set(prank.id, node);
      } else {
        const prop = propAt(level.props, prank.floor, prank.x);
        const node = buildGluePuddle(this.scene, this.palette, `prank-${prank.id}`);
        node.position.set(prank.x, y + (prop?.height ?? 0.9) * 0.45, (prop?.z ?? 0.6) - 0.05);
        this.prankNodes.set(prank.id, node);
      }
    }

    this.lastKidX = state.player.pos.x;
    this.lastInventory = state.player.inventory.length;
    this.ready = Promise.all([...propsReady, ...charsReady]).then(async () => {
      this.sync(0);
      await this.scene.whenReadyAsync();
    });
    this.sync(0);
  }

  private async buildProp(prop: PropDef): Promise<void> {
    const H = this.state.level.house.floorHeight;
    const y = prop.floor * H + (prop.elevation ?? 0);
    if (prop.model?.startsWith("@")) {
      const node = buildProcedural(this.scene, this.palette, prop);
      node.position.set(prop.x, y, prop.z);
      for (const m of node.getChildMeshes()) {
        m.receiveShadows = true;
        this.shadows.addShadowCaster(m, false);
      }
      return;
    }
    if (prop.model === undefined) {
      const mesh = MeshBuilder.CreateBox(
        `prop-${prop.id}`,
        { width: prop.width, height: prop.height, depth: prop.depth },
        this.scene,
      );
      mesh.position.set(prop.x, y + prop.height / 2, prop.z);
      mesh.material = this.palette.get(prop.color ?? "#999999");
      mesh.receiveShadows = true;
      this.shadows.addShadowCaster(mesh);
      return;
    }
    try {
      const inst = await this.library.instantiateFitted(
        prop.model,
        `prop-${prop.id}`,
        { width: prop.width, height: prop.height, depth: prop.depth },
        prop.rotation ?? 0,
      );
      inst.root.position.set(prop.x, y, prop.z);
      // Lo que cuelga de la pared (cuadros, estantes) no hace sombra: queda más prolijo.
      const casts = prop.elevation === undefined || prop.z < 1.5;
      for (const m of inst.meshes) {
        m.receiveShadows = true;
        if (casts) this.shadows.addShadowCaster(m, false);
      }
    } catch (error) {
      console.warn(`No se pudo cargar el modelo de ${prop.id}`, error);
    }
  }

  private placeWalker(c: CharacterModel, walker: Walker, z: number, yaw: number): void {
    if (!c.root) return;
    const { floorHeight } = this.state.level.house;
    const pos = continuousPos(this.state.level, walker);
    c.root.position.set(pos.x, pos.floor * floorHeight, z);
    c.root.rotationQuaternion = null;
    c.root.rotation.y = yaw;
  }

  private currentWaypoint(): WaypointDef | undefined {
    const { neighbour, level } = this.state;
    const routine = neighbour.angry ? level.neighbour.angryRoutine : level.neighbour.routine;
    const id = routine[neighbour.routineIndex % routine.length];
    return level.waypoints.find((wp) => wp.id === id);
  }

  /** Actualiza la escena para reflejar el estado. `dt` sólo se usa para animación visual. */
  sync(dt: number): void {
    const { state } = this;
    const { player, neighbour, level } = state;
    const H = level.house.floorHeight;
    const turn = Math.min(1, dt * 10 || 1);

    // Pibe
    const kidPos = continuousPos(level, player);
    const moving = Math.abs(kidPos.x - this.lastKidX) > 1e-4 || player.climb !== null;
    this.lastKidX = kidPos.x;
    if (player.inventory.length > this.lastInventory) this.pickupTimer = 0.9;
    this.lastInventory = player.inventory.length;
    this.pickupTimer = Math.max(0, this.pickupTimer - dt);
    let kidAnim: CharacterAnim = moving ? "walk" : "idle";
    if (this.pickupTimer > 0) kidAnim = "pickup";
    if (state.status === "won") kidAnim = "victory";
    if (state.status === "lost") kidAnim = "defeat";
    const kidTarget = state.status !== "playing" ? Math.PI : player.facing * SIDE_YAW;
    this.kidYaw += (kidTarget - this.kidYaw) * turn;
    const kidZ = player.climb ? Z.stairs - 0.1 : Z.characters - 0.1;
    this.placeWalker(this.kid, player, kidZ, this.kidYaw);
    this.kid.play(kidAnim);
    this.kid.setVisibility(player.hiddenIn !== null ? 0.25 : 1);

    // Vecino
    const wp = this.currentWaypoint();
    const pose =
      neighbour.mode === "waiting" || neighbour.mode === "stunned" ? wp?.pose : undefined;
    const atProp = wp ? propAt(level.props, wp.floor, wp.x) : undefined;
    let nAnim: CharacterAnim = "idle";
    let nZ = neighbour.climb ? Z.stairs - 0.1 : Z.characters;
    let nTarget = neighbour.facing * SIDE_YAW;
    let lift = 0;
    switch (neighbour.mode) {
      case "walking":
        nAnim = "walk";
        break;
      case "chasing":
        nAnim = "run";
        break;
      case "stunned":
        nAnim = pose === "sit" ? "sit" : "fall";
        break;
      case "waiting":
      case "searching":
        nAnim = "idle";
        break;
    }
    if (pose === "sit" || pose === "sleep") {
      nAnim = pose === "sit" ? "sit" : "fall";
      nTarget = Math.PI;
      nZ = atProp ? atProp.z - 0.1 : nZ;
      if (pose === "sleep") {
        nTarget = Math.PI / 2;
        lift = atProp ? atProp.height * 0.75 : 0;
      }
    }
    this.nYaw += (nTarget - this.nYaw) * turn;
    this.placeWalker(this.neighbour, neighbour, nZ, this.nYaw);
    if (this.neighbour.root) this.neighbour.root.position.y += lift;
    this.neighbour.play(nAnim);
    const flushTarget = neighbour.angry ? (neighbour.mode === "chasing" ? 1 : 0.55) : 0;
    this.flush += (flushTarget - this.flush) * Math.min(1, dt * 3 || 1);
    this.neighbour.flush(this.flush);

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
    this.bubbleMesh.position.set(
      nPos.x,
      nPos.floor * H + level.neighbour.look.height + 0.55 + lift,
      Z.front - 0.3,
    );

    // Cono de visión
    const span = visionSpan(state);
    this.vision.isVisible = span !== null && state.status === "playing";
    if (span) {
      this.vision.scaling.x = Math.max(0.01, span.x1 - span.x0);
      this.vision.position.set((span.x0 + span.x1) / 2, span.floor * H + 0.02, Z.characters + 0.1);
      this.vision.material = neighbour.mode === "chasing" ? this.visionAlert : this.visionCalm;
    }

    // Objetos y bromas (los que están en el mundo giran un poquito para llamar la atención)
    for (const [id, node] of this.itemNodes) {
      node.setEnabled(state.items[id] === "inWorld");
      node.rotation.y += dt * 1.2;
    }
    for (const [id, node] of this.prankNodes) node.setEnabled(state.pranks[id] !== "pending");

    // Cámara que sigue al pibe en x y sube con él
    const W = level.house.width;
    const targetX = Math.min(W / 2 + 3, Math.max(W / 2 - 3, kidPos.x));
    this.cameraX += (targetX - this.cameraX) * Math.min(1, dt * 3 || 1);
    const camY = 3.2 + kidPos.floor * 0.35;
    this.camera.position.set(this.cameraX, camY + 0.9, -15);
    this.camera.setTarget(new Vector3(this.cameraX, camY, 0.5));
  }

  /** Mallas de los personajes (para pruebas). */
  characterMeshes(): AbstractMesh[] {
    return [...this.kid.allMeshes, ...this.neighbour.allMeshes];
  }

  render(): void {
    this.scene.render();
  }

  dispose(): void {
    this.scene.dispose();
  }
}

/** Mueble que ocupa la posición x en ese piso (el más grande, si hay varios). */
function propAt(props: PropDef[], floor: number, x: number): PropDef | undefined {
  return props
    .filter(
      (p) => p.floor === floor && Math.abs(p.x - x) <= p.width / 2 && p.elevation === undefined,
    )
    .sort((a, b) => b.width * b.height - a.width * a.height)[0];
}
