import {
  Color3,
  Mesh,
  MeshBuilder,
  PointLight,
  StandardMaterial,
  TransformNode,
  Vector3,
  Vector4,
  VertexData,
  type Material,
  type Scene,
} from "@babylonjs/core";
import type { DoorDef, LevelDef, RoomDef } from "../levels/types";
import type { ModelLibrary } from "./assets";
import { MAX_LIGHTS, type Palette } from "./materials";
import { TextureFactory } from "./textures";

/** Profundidades del corte lateral (cámara en z negativo mirando a +z). */
export const Z = {
  front: -1.2,
  back: 2.2,
  characters: 0,
  stairs: 1.3,
} as const;

const WALL_T = 0.2;
const SLAB_T = 0.3;
const DOOR_H = 2.3;
/** Hueco de las puertas entre cuartos (en profundidad): de DOOR_Z0 a DOOR_Z1. */
export const DOOR_Z0 = -0.45;
export const DOOR_Z1 = 0.8;
const GROUND_Y = -0.35;
/** Color del corte (la "sección" de paredes y losas que se ve de frente, como maqueta). */
const CUT = "#4a3528";
const TRIM = "#f3ead8";
const WOOD = "#8a5a3b";

export interface HouseBuild {
  /** Mallas que reciben sombra del sol. */
  shadowReceivers: Mesh[];
  /** Lámparas de cada cuarto (para prenderlas/apagarlas o ajustar intensidad). */
  lamps: PointLight[];
}

interface BoxOpts {
  /** Metros por repetición de la textura (si el material tiene textura). */
  tile?: number;
}

class Builder {
  readonly receivers: Mesh[] = [];
  readonly tex: TextureFactory;

  constructor(
    readonly scene: Scene,
    readonly palette: Palette,
  ) {
    this.tex = new TextureFactory(scene);
  }

  /** Caja por extremos. Si hay `tile`, las UV de cada cara se escalan a su tamaño real. */
  box(
    name: string,
    material: Material,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    opts: BoxOpts = {},
  ): Mesh {
    const w = x1 - x0;
    const h = y1 - y0;
    const d = z1 - z0;
    const t = opts.tile;
    const faceUV =
      t === undefined
        ? undefined
        : [
            new Vector4(0, 0, w / t, h / t),
            new Vector4(0, 0, w / t, h / t),
            new Vector4(0, 0, d / t, h / t),
            new Vector4(0, 0, d / t, h / t),
            new Vector4(0, 0, w / t, d / t),
            new Vector4(0, 0, w / t, d / t),
          ];
    const mesh = MeshBuilder.CreateBox(
      name,
      faceUV
        ? { width: w, height: h, depth: d, faceUV, wrap: true }
        : { width: w, height: h, depth: d },
      this.scene,
    );
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    mesh.material = material;
    mesh.isPickable = false;
    return mesh;
  }

  color(hex: string): StandardMaterial {
    return this.palette.get(hex);
  }
}

/** Construye la casa en corte (casa de muñecas) a partir del nivel. */
export function buildHouse(
  scene: Scene,
  level: LevelDef,
  palette: Palette,
  library: ModelLibrary,
): HouseBuild {
  const b = new Builder(scene, palette);
  const lamps: PointLight[] = [];
  const { width: W, floorHeight: H, floors } = level.house;
  const top = floors.length * H;

  buildSurroundings(b, library, W);

  // Cimientos de piedra bajo la planta baja
  const stone = palette.textured("stone", b.tex.paving("#a9a196"));
  b.box(
    "foundation",
    stone,
    -WALL_T - 0.1,
    W + WALL_T + 0.1,
    GROUND_Y,
    -SLAB_T,
    Z.front - 0.1,
    Z.back + 0.1,
    {
      tile: 0.8,
    },
  );

  // Losas: la cara de arriba es el piso del cuarto (con textura) y el frente es el "corte".
  const stairsGap = level.stairs.map((s) => ({
    x0: Math.min(s.lowerX, s.upperX) - 0.2,
    x1: Math.max(s.lowerX, s.upperX) + 0.2,
    floor: s.lowerFloor + 1,
  }));
  const cut = b.color(CUT);
  const ceiling = b.color("#f6efe2");
  for (let f = 0; f <= floors.length; f++) {
    const y = f * H;
    const gaps = stairsGap.filter((g) => g.floor === f);
    const pieces: [number, number, number, number][] = [];
    if (gaps.length === 0) {
      pieces.push([-WALL_T, W + WALL_T, Z.front, Z.back]);
    } else {
      pieces.push([-WALL_T, W + WALL_T, Z.front, 0.6]);
      let cursor = -WALL_T;
      for (const g of gaps) {
        pieces.push([cursor, g.x0, 0.6, Z.back]);
        cursor = g.x1;
      }
      pieces.push([cursor, W + WALL_T, 0.6, Z.back]);
    }
    pieces.forEach(([x0, x1, z0, z1], i) => {
      b.box(`slab-${f}-${i}`, cut, x0, x1, y - SLAB_T, y - 0.02, z0, z1);
      if (f > 0) {
        b.box(`ceiling-${f}-${i}`, ceiling, x0, x1, y - SLAB_T - 0.01, y - SLAB_T, z0 + 0.04, z1);
      }
    });
    // Moldura clara en el borde del corte
    b.box(
      `slab-trim-${f}`,
      b.color("#d9c4a4"),
      -WALL_T,
      W + WALL_T,
      y - 0.06,
      y - 0.02,
      Z.front - 0.02,
      Z.front,
    );

    // Pisos de cada cuarto (encima de la losa)
    const floor = floors[f];
    if (!floor) continue;
    for (const room of floor.rooms) {
      const style = room.floorStyle ?? "wood";
      const color = room.floorColor ?? (style === "wood" ? "#b07a4a" : "#e9e2d0");
      const mat = palette.textured(`floor-${style}-${color}`, b.tex.floor(style, color));
      for (const [x0, x1, z0, z1] of pieces) {
        const a = Math.max(x0, room.x0);
        const c = Math.min(x1, room.x1);
        if (c <= a) continue;
        const m = b.box(`floor-${room.id}-${a}`, mat, a, c, y - 0.02, y, z0, z1, { tile: 2 });
        b.receivers.push(m);
      }
    }
  }

  floors.forEach((floor, f) => {
    const y0 = f * H;
    for (const room of floor.rooms) {
      buildRoom(b, room, y0, H, lamps);
      // Tabique con puerta en el borde izquierdo de cada cuarto interior
      if (room.x0 > 0) buildPartition(b, room.x0, y0, H);
    }
    // Paredes exteriores laterales: ladrillo por fuera, empapelado por dentro
    const brick = palette.textured("bricks", b.tex.bricks("#c46a4c"));
    const firstRoom = floor.rooms.find((r) => r.x0 === 0);
    const lastRoom = floor.rooms.find((r) => r.x1 === W);
    b.box(`side-r-${f}`, brick, W, W + WALL_T, y0 - 0.02, y0 + H - SLAB_T, Z.front, Z.back, {
      tile: 1,
    });
    b.box(`side-r-cut-${f}`, cut, W, W + WALL_T, y0, y0 + H, Z.front - 0.01, Z.front);
    if (lastRoom) sideLining(b, lastRoom, W - 0.01, y0, H, Z.front);
    if (f === level.exit.floor) {
      b.box(`side-l-${f}-back`, brick, -WALL_T, 0, y0, y0 + H - SLAB_T, 0.8, Z.back, { tile: 1 });
      b.box(`side-l-${f}-lintel`, brick, -WALL_T, 0, y0 + DOOR_H, y0 + H - SLAB_T, Z.front, 0.8, {
        tile: 1,
      });
      b.box(`side-l-cut-${f}`, cut, -WALL_T, 0, y0 + DOOR_H, y0 + H, Z.front - 0.01, Z.front);
      if (firstRoom) sideLining(b, firstRoom, 0.01, y0, H, 0.8);
      buildFrontDoor(b, y0);
    } else {
      b.box(`side-l-${f}`, brick, -WALL_T, 0, y0, y0 + H - SLAB_T, Z.front, Z.back, { tile: 1 });
      b.box(`side-l-cut-${f}`, cut, -WALL_T, 0, y0, y0 + H, Z.front - 0.01, Z.front);
      if (firstRoom) sideLining(b, firstRoom, 0.01, y0, H, Z.front);
    }
  });

  for (const stairs of level.stairs)
    buildStairs(b, stairs.lowerX, stairs.upperX, stairs.lowerFloor * H, H);

  buildRoof(b, library, W, top);

  return { shadowReceivers: b.receivers, lamps };
}

/** Pared del fondo con empapelado, zócalo, moldura, ventanas y lámpara de techo. */
function buildRoom(b: Builder, room: RoomDef, y0: number, H: number, lamps: PointLight[]): void {
  const { palette, tex } = b;
  const wallMat = palette.textured(
    `wall-${room.wallpaper ?? "plain"}-${room.wallColor}`,
    tex.wallpaper(room.wallpaper ?? "plain", room.wallColor),
  );
  const zw0 = Z.back - WALL_T;
  const top = y0 + H - SLAB_T;
  const wins = [...(room.windows ?? [])].sort((a, c) => a - c);
  const WIN_W = 1.2;
  const SILL = y0 + 0.95;
  const LINTEL = y0 + 2.25;
  let cursor = room.x0;
  const segs: Mesh[] = [];
  for (const wx of wins) {
    segs.push(
      b.box(`wall-${room.id}-${cursor}`, wallMat, cursor, wx - WIN_W / 2, y0, top, zw0, Z.back, {
        tile: 1,
      }),
    );
    segs.push(
      b.box(
        `wall-${room.id}-sill-${wx}`,
        wallMat,
        wx - WIN_W / 2,
        wx + WIN_W / 2,
        y0,
        SILL,
        zw0,
        Z.back,
        { tile: 1 },
      ),
    );
    segs.push(
      b.box(
        `wall-${room.id}-lin-${wx}`,
        wallMat,
        wx - WIN_W / 2,
        wx + WIN_W / 2,
        LINTEL,
        top,
        zw0,
        Z.back,
        { tile: 1 },
      ),
    );
    buildWindow(b, `${room.id}-${wx}`, wx, WIN_W, SILL, LINTEL, room.wallColor);
    cursor = wx + WIN_W / 2;
  }
  segs.push(
    b.box(`wall-${room.id}-end`, wallMat, cursor, room.x1, y0, top, zw0, Z.back, { tile: 1 }),
  );
  b.receivers.push(...segs);

  // Azulejos a media altura en cocina/baño (si el empapelado es de azulejos, va entero)
  const skirting = b.color(room.wallpaper === "tiles" ? "#e8e4dc" : "#fbf5ea");
  b.box(`skirt-${room.id}`, skirting, room.x0, room.x1, y0, y0 + 0.14, zw0 - 0.05, zw0);
  b.box(`crown-${room.id}`, b.color("#fbf5ea"), room.x0, room.x1, top - 0.1, top, zw0 - 0.06, zw0);

  // Lámpara de techo: cable, pantalla y lamparita que brilla
  const cx = (room.x0 + room.x1) / 2;
  const lampY = top - 0.75;
  const cord = MeshBuilder.CreateCylinder(
    `cord-${room.id}`,
    { height: 0.6, diameter: 0.03 },
    b.scene,
  );
  cord.position.set(cx, top - 0.3, 0.7);
  cord.material = b.color("#3a3a3a");
  const shade = MeshBuilder.CreateCylinder(
    `shade-${room.id}`,
    {
      height: 0.3,
      diameterTop: 0.22,
      diameterBottom: 0.62,
      tessellation: 20,
      cap: Mesh.NO_CAP,
      sideOrientation: Mesh.DOUBLESIDE,
    },
    b.scene,
  );
  shade.position.set(cx, lampY + 0.05, 0.7);
  shade.material = b.color("#f0c66b");
  const bulb = MeshBuilder.CreateSphere(
    `bulb-${room.id}`,
    { diameter: 0.16, segments: 8 },
    b.scene,
  );
  bulb.position.set(cx, lampY - 0.06, 0.7);
  bulb.material = palette.glow("#fff3c4");

  const light = new PointLight(`lamp-${room.id}`, new Vector3(cx, lampY - 0.25, 0.2), b.scene);
  light.diffuse = Color3.FromHexString("#ffcf8a");
  light.specular = Color3.Black();
  light.intensity = 0.55;
  light.range = Math.max(6, room.x1 - room.x0 + 1);
  lamps.push(light);
}

function buildWindow(
  b: Builder,
  id: string,
  x: number,
  w: number,
  y0: number,
  y1: number,
  wallColor: string,
): void {
  const { palette } = b;
  const zf = Z.back - WALL_T;
  // Vista de afuera: un pedazo de cielo con jardín, que brilla un poco
  const view = MeshBuilder.CreatePlane(`view-${id}`, { width: w, height: y1 - y0 }, b.scene);
  view.position.set(x, (y0 + y1) / 2, Z.back + 0.15);
  const viewMat = new StandardMaterial(`view-mat-${id}`, b.scene);
  viewMat.diffuseTexture = b.tex.sky();
  viewMat.emissiveTexture = viewMat.diffuseTexture;
  viewMat.disableLighting = true;
  view.material = viewMat;
  const frame = b.color("#fbf7ef");
  const t = 0.07;
  b.box(`win-l-${id}`, frame, x - w / 2, x - w / 2 + t, y0, y1, zf - 0.04, Z.back);
  b.box(`win-r-${id}`, frame, x + w / 2 - t, x + w / 2, y0, y1, zf - 0.04, Z.back);
  b.box(`win-t-${id}`, frame, x - w / 2, x + w / 2, y1 - t, y1, zf - 0.04, Z.back);
  b.box(
    `win-b-${id}`,
    frame,
    x - w / 2 - 0.08,
    x + w / 2 + 0.08,
    y0 - 0.05,
    y0 + 0.04,
    zf - 0.14,
    Z.back,
  );
  b.box(`win-mv-${id}`, frame, x - 0.025, x + 0.025, y0, y1, zf + 0.06, zf + 0.1);
  b.box(
    `win-mh-${id}`,
    frame,
    x - w / 2,
    x + w / 2,
    (y0 + y1) / 2 + 0.1,
    (y0 + y1) / 2 + 0.15,
    zf + 0.06,
    zf + 0.1,
  );
  // Cortinas con pliegues (cilindros aplastados) y galería
  const curtain = palette.get(curtainColor(wallColor));
  for (const side of [-1, 1] as const) {
    for (let k = 0; k < 3; k++) {
      const fold = MeshBuilder.CreateCylinder(
        `curtain-${id}-${side}-${k}`,
        { height: y1 - y0 + 0.45, diameter: 0.16, tessellation: 10 },
        b.scene,
      );
      fold.scaling.z = 0.55;
      fold.position.set(x + side * (w / 2 + 0.02 + k * 0.11), (y0 + y1) / 2 + 0.02, zf - 0.12);
      fold.material = curtain;
    }
  }
  b.box(
    `valance-${id}`,
    b.color(WOOD),
    x - w / 2 - 0.45,
    x + w / 2 + 0.45,
    y1 + 0.18,
    y1 + 0.27,
    zf - 0.22,
    zf,
  );
}

function curtainColor(wall: string): string {
  const n = Number.parseInt(wall.slice(1), 16);
  // complementario suave del empapelado
  const r = 255 - ((n >> 16) & 255) * 0.5;
  const g = 255 - ((n >> 8) & 255) * 0.6;
  const bl = 255 - (n & 255) * 0.6;
  const hex = (v: number): string =>
    Math.round(Math.max(60, Math.min(235, v)))
      .toString(16)
      .padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(bl)}`;
}

/** Revestimiento interior de la pared lateral (para que no se vea ladrillo desde adentro). */
function sideLining(b: Builder, room: RoomDef, x: number, y0: number, H: number, z0: number): void {
  const mat = b.palette.textured(
    `wall-${room.wallpaper ?? "plain"}-${room.wallColor}`,
    b.tex.wallpaper(room.wallpaper ?? "plain", room.wallColor),
  );
  const m = b.box(
    `lining-${room.id}`,
    mat,
    x - 0.01,
    x + 0.01,
    y0,
    y0 + H - SLAB_T,
    z0,
    Z.back - WALL_T,
    { tile: 1 },
  );
  b.receivers.push(m);
}

/** Tabique entre cuartos: pared al fondo y al frente, dintel y marco de madera. */
function buildPartition(b: Builder, x: number, y0: number, H: number): void {
  const T = 0.09;
  const wall = b.color("#efe4cf");
  const top = y0 + H - SLAB_T;
  b.box(`part-${x}-${y0}`, wall, x - T, x + T, y0, top, DOOR_Z1, Z.back - WALL_T);
  // Tramo de pared delante de la puerta: deja un hueco de puerta normal y separa los cuartos.
  b.box(`part-front-${x}-${y0}`, wall, x - T, x + T, y0, top, Z.front, DOOR_Z0);
  b.box(`lintel-${x}-${y0}`, wall, x - T, x + T, y0 + DOOR_H, top, DOOR_Z0, DOOR_Z1);
  b.box(
    `part-cut-${x}-${y0}`,
    b.color(CUT),
    x - T,
    x + T,
    y0,
    top + SLAB_T,
    Z.front - 0.01,
    Z.front,
  );
  // marco de la puerta
  const frame = b.color(WOOD);
  const outer = [x - T - 0.03, x + T + 0.03] as const;
  b.box(`frame-top-${x}-${y0}`, frame, ...outer, y0 + DOOR_H - 0.1, y0 + DOOR_H, DOOR_Z0, DOOR_Z1);
  b.box(`frame-back-${x}-${y0}`, frame, ...outer, y0, y0 + DOOR_H, DOOR_Z1 - 0.02, DOOR_Z1 + 0.1);
  b.box(`frame-front-${x}-${y0}`, frame, ...outer, y0, y0 + DOOR_H, DOOR_Z0 - 0.1, DOOR_Z0 + 0.02);
}

/**
 * Hoja de una puerta entre cuartos. Devuelve el nodo de la bisagra (en el fondo del hueco):
 * girándolo en y la puerta se abre hacia un cuarto o el otro.
 */
export function buildDoorLeaf(
  scene: Scene,
  palette: Palette,
  door: DoorDef,
  floorHeight: number,
): TransformNode {
  const hinge = new TransformNode(`door-${door.id}`, scene);
  hinge.position.set(door.x, door.floor * floorHeight, DOOR_Z1 - 0.04);
  const width = DOOR_Z1 - DOOR_Z0 - 0.08;
  const height = DOOR_H - 0.12;
  const leaf = MeshBuilder.CreateBox(
    `door-${door.id}-leaf`,
    { width: 0.07, height, depth: width },
    scene,
  );
  leaf.material = palette.get(door.color ?? "#a8693f");
  leaf.parent = hinge;
  leaf.position.set(0, height / 2 + 0.02, -width / 2);
  // Tableros en relieve de los dos lados, para que se lea como puerta.
  const panel = palette.get(door.color === undefined ? "#8c5532" : "#c9d3d6");
  for (const side of [-1, 1]) {
    for (const [y, h] of [
      [0.55, 0.75],
      [1.5, 0.8],
    ] as const) {
      const inset = MeshBuilder.CreateBox(
        `door-${door.id}-panel`,
        { width: 0.02, height: h, depth: width - 0.3 },
        scene,
      );
      inset.material = panel;
      inset.parent = hinge;
      inset.position.set(side * 0.04, y, -width / 2);
    }
    const knob = MeshBuilder.CreateSphere(`door-${door.id}-knob`, { diameter: 0.09 }, scene);
    knob.material = palette.get("#e8c35a");
    knob.parent = hinge;
    knob.position.set(side * 0.07, 1.05, -width + 0.14);
  }
  for (const m of hinge.getChildMeshes()) m.isPickable = false;
  return hinge;
}

/** Puerta de entrada abierta, escalón y alero. */
function buildFrontDoor(b: Builder, y0: number): void {
  const door = b.color("#2f6f5e");
  const panel = b.box("front-door", door, -0.04, 0.04, y0, y0 + DOOR_H - 0.05, -0.85, 0.05);
  panel.rotation.y = -1.1;
  panel.position.set(-0.75, y0 + (DOOR_H - 0.05) / 2, Z.front + 0.05);
  const knob = MeshBuilder.CreateSphere("door-knob", { diameter: 0.1 }, b.scene);
  knob.material = b.color("#e8c35a");
  knob.parent = panel;
  knob.position.set(-0.08, -0.05, -0.35);
  b.box(
    "door-frame",
    b.color(TRIM),
    -WALL_T - 0.05,
    0.05,
    y0 + DOOR_H,
    y0 + DOOR_H + 0.12,
    Z.front - 0.05,
    0.8,
  );
  b.box(
    "door-step",
    b.palette.textured("stone", b.tex.paving("#a9a196")),
    -1.4,
    0,
    GROUND_Y,
    -0.02,
    Z.front - 0.3,
    0.8,
    { tile: 0.8 },
  );
  b.box("door-mat-out", b.color("#7b4a2e"), -1.2, -0.3, -0.02, 0, -0.9, 0.4);
  // lámpara de la entrada
  const lamp = MeshBuilder.CreateSphere("porch-lamp", { diameter: 0.22 }, b.scene);
  lamp.position.set(-WALL_T - 0.15, y0 + DOOR_H + 0.35, 1.1);
  lamp.material = b.palette.glow("#ffe7a8");
}

/** Escalera de madera con baranda. */
function buildStairs(b: Builder, lowerX: number, upperX: number, y0: number, H: number): void {
  const steps = 13;
  const dx = (upperX - lowerX) / steps;
  const tread = b.color("#b9844f");
  const riser = b.color("#f3ead8");
  const z0 = Z.stairs - 0.5;
  const z1 = Z.stairs + 0.5;
  for (let i = 0; i < steps; i++) {
    const xa = lowerX + dx * i;
    const xb = xa + dx;
    const yTop = y0 + ((i + 1) * H) / steps;
    b.box(`step-${i}`, riser, Math.min(xa, xb), Math.max(xa, xb), y0, yTop - 0.06, z0, z1);
    b.box(
      `tread-${i}`,
      tread,
      Math.min(xa, xb) - 0.03,
      Math.max(xa, xb) + 0.03,
      yTop - 0.06,
      yTop,
      z0 - 0.03,
      z1,
    );
  }
  // baranda: pasamanos inclinado y barrotes
  const rail = b.color(WOOD);
  const zr = z0 + 0.02;
  const len = Math.hypot(upperX - lowerX, H);
  const hand = MeshBuilder.CreateCylinder("handrail", { height: len, diameter: 0.07 }, b.scene);
  hand.material = rail;
  hand.rotation.z = Math.atan2(upperX - lowerX, H) * -1;
  hand.position.set((lowerX + upperX) / 2, y0 + H / 2 + 0.9, zr);
  for (let i = 0; i <= steps; i += 2) {
    const x = lowerX + dx * (i + 0.5);
    const y = y0 + ((i + 1) * H) / steps;
    const post = MeshBuilder.CreateCylinder(
      `baluster-${i}`,
      { height: 0.9, diameter: 0.045 },
      b.scene,
    );
    post.material = rail;
    post.position.set(x, y + 0.45, zr);
  }
  const newel = b.box("newel", rail, lowerX - 0.1, lowerX + 0.1, y0, y0 + 1.15, zr - 0.1, zr + 0.1);
  newel.isPickable = false;
}

/** Techo a dos aguas con tejas, frontón de madera (el altillo) y chimenea. */
function buildRoof(b: Builder, library: ModelLibrary, W: number, top: number): void {
  const roofH = 2.8;
  const over = 0.9;
  const half = W / 2 + over;
  const slope = Math.hypot(half, roofH);
  const angle = Math.atan2(roofH, half);
  const shingles = b.palette.textured("shingles", b.tex.shingles("#b4533c"));
  for (const side of [-1, 1] as const) {
    const roof = MeshBuilder.CreateBox(
      `roof-${side}`,
      {
        width: slope + 0.2,
        height: 0.32,
        depth: Z.back - Z.front + 1.2,
        faceUV: [
          new Vector4(0, 0, 0.01, 0.01),
          new Vector4(0, 0, 0.01, 0.01),
          new Vector4(0, 0, 1, 1),
          new Vector4(0, 0, 1, 1),
          new Vector4(0, 0, (slope + 0.2) / 1.2, (Z.back - Z.front + 1.2) / 1.2),
          new Vector4(0, 0, 1, 1),
        ],
        wrap: true,
      },
      b.scene,
    );
    roof.material = shingles;
    roof.rotation.z = -side * angle;
    roof.position.set(
      W / 2 + (side * half) / 2,
      top + roofH / 2 + 0.05,
      (Z.front + Z.back) / 2 + 0.3,
    );
    // borde frontal (corte) y canaleta
    const edge = MeshBuilder.CreateBox(
      `roof-edge-${side}`,
      { width: slope + 0.2, height: 0.34, depth: 0.06 },
      b.scene,
    );
    edge.material = b.color("#7d3626");
    edge.rotation.z = roof.rotation.z;
    edge.position.set(roof.position.x, roof.position.y, Z.front - 0.33);
  }
  // Frontón trasero (triángulo) con tablas de madera
  const gable = new Mesh("gable", b.scene);
  const vd = new VertexData();
  const zg = Z.back;
  vd.positions = [0, top, zg, W, top, zg, W / 2, top + roofH * (W / 2 / half), zg];
  vd.indices = [0, 2, 1];
  vd.uvs = [0, 0, W / 1.5, 0, W / 3, (roofH * (W / 2 / half)) / 1.5];
  const normals: number[] = [];
  VertexData.ComputeNormals(vd.positions, vd.indices, normals);
  vd.normals = normals;
  vd.applyToMesh(gable);
  gable.material = b.palette.textured("attic-wood", b.tex.floor("wood", "#9a6b45"));
  b.receivers.push(gable);
  // Viga y algunas cajas en el altillo
  b.box("attic-beam", b.color("#6e4a31"), 0.4, W - 0.4, top + 1.1, top + 1.3, 1.6, 1.8);
  const boxes: [number, number][] = [
    [W * 0.22, 0],
    [W * 0.27, 25],
    [W * 0.7, -15],
  ];
  boxes.forEach(([x, rot], i) => {
    void library
      .instantiateFitted(
        "kenney-furniture/cardboardBoxClosed.glb",
        `attic-box-${i}`,
        { width: 0.9, height: 0.7, depth: 0.9 },
        rot,
      )
      .then((inst) => {
        inst.root.position.set(x, top, 1.2);
      });
  });
  // Chimenea
  const brick = b.palette.textured("bricks", b.tex.bricks("#c46a4c"));
  const cx = W * 0.72;
  const roofAt = top + roofH * (1 - Math.abs(cx + 0.45 - W / 2) / half);
  b.box("chimney", brick, cx, cx + 0.9, roofAt - 0.2, top + roofH + 0.9, 1.3, 2.2, { tile: 1 });
  b.box(
    "chimney-cap",
    b.color("#5e4a40"),
    cx - 0.08,
    cx + 0.98,
    top + roofH + 0.9,
    top + roofH + 1.05,
    1.22,
    2.28,
  );
}

/** Cielo, vereda, calle, jardín, cerco y árboles. No depende del nivel salvo por el ancho. */
function buildSurroundings(b: Builder, library: ModelLibrary, W: number): void {
  const { palette, tex, scene } = b;
  const sky = MeshBuilder.CreatePlane("sky", { width: 240, height: 90 }, scene);
  sky.position.set(W / 2, 22, 90);
  const skyMat = new StandardMaterial("sky-mat", scene);
  skyMat.emissiveTexture = tex.sky();
  skyMat.disableLighting = true;
  skyMat.maxSimultaneousLights = MAX_LIGHTS;
  sky.material = skyMat;

  const grass = palette.textured("grass", tex.grass());
  const g = b.box("grass", grass, -60, 80, GROUND_Y - 0.4, GROUND_Y, -1.9, 70, { tile: 2 });
  b.receivers.push(g);
  const walk = palette.textured("sidewalk", tex.paving("#d8d2c4"));
  b.box("sidewalk", walk, -60, 80, GROUND_Y - 0.4, GROUND_Y + 0.02, -4.4, -1.9, { tile: 1.2 });
  b.box("curb", b.color("#bdb6a6"), -60, 80, GROUND_Y - 0.4, GROUND_Y + 0.05, -4.6, -4.4);
  b.box("street", b.color("#4d4f57"), -60, 80, GROUND_Y - 0.6, GROUND_Y - 0.12, -16, -4.6);
  for (let x = -58; x < 80; x += 4) {
    b.box(`lane-${x}`, b.color("#f2e6a0"), x, x + 2, GROUND_Y - 0.12, GROUND_Y - 0.1, -9, -8.8);
  }
  // Camino de entrada
  b.box(
    "path",
    b.palette.textured("stone", tex.paving("#a9a196")),
    -2.6,
    -1.4,
    GROUND_Y,
    GROUND_Y + 0.03,
    -1.9,
    0.8,
    {
      tile: 0.8,
    },
  );

  // Cerco blanco de madera en el frente del jardín
  const picket = b.color("#fbf7ef");
  for (const [a, c] of [
    [-14, -3],
    [W + 1.5, W + 14],
  ] as const) {
    b.box(`fence-rail-${a}`, picket, a, c, GROUND_Y + 0.35, GROUND_Y + 0.45, -1.75, -1.7);
    b.box(`fence-rail2-${a}`, picket, a, c, GROUND_Y + 0.7, GROUND_Y + 0.8, -1.75, -1.7);
    for (let x = a; x <= c; x += 0.35) {
      b.box(`picket-${x}`, picket, x, x + 0.16, GROUND_Y, GROUND_Y + 1, -1.8, -1.74);
    }
  }

  // Arbustos redondos
  const bush = b.color("#4f9a48");
  for (const [x, z, s] of [
    [-3.3, -0.6, 0.9],
    [-4.4, 0.4, 1.1],
    [W + 1.2, -0.4, 1],
    [W + 2.3, 0.6, 1.2],
  ] as const) {
    const m = MeshBuilder.CreateSphere(`bush-${x}`, { diameter: s, segments: 8 }, scene);
    m.scaling.y = 0.75;
    m.position.set(x, GROUND_Y + s * 0.32, z);
    m.material = bush;
  }

  // Árboles (modelo 3D) y buzón
  const trees: [string, number, number, number][] = [
    ["kenney-nature/tree.glb", -8, 3.5, 4.2],
    ["kenney-nature/tree-high.glb", -12.5, 7, 6.5],
    ["kenney-nature/tree.glb", W + 6, 3, 4.6],
    ["kenney-nature/tree-high.glb", W + 10.5, 8, 7],
  ];
  trees.forEach(([path, x, z, h], i) => {
    void library
      .instantiateFitted(path, `tree-${i}`, { width: h, height: h, depth: h }, i * 40)
      .then((inst) => {
        inst.root.position.set(x, GROUND_Y, z);
      });
  });
  const post = b.box(
    "mailbox-post",
    b.color("#6d4c33"),
    -3.05,
    -2.95,
    GROUND_Y,
    GROUND_Y + 1.1,
    -1.55,
    -1.45,
  );
  post.isPickable = false;
  const box = MeshBuilder.CreateCylinder(
    "mailbox",
    { height: 0.5, diameter: 0.3, tessellation: 16 },
    scene,
  );
  box.rotation.x = Math.PI / 2;
  box.scaling.x = 0.9;
  box.position.set(-3, GROUND_Y + 1.2, -1.5);
  box.material = b.color("#3d6fb6");
  b.box(
    "mailbox-flag",
    b.color("#d8433a"),
    -2.84,
    -2.82,
    GROUND_Y + 1.2,
    GROUND_Y + 1.45,
    -1.5,
    -1.4,
  );
}
