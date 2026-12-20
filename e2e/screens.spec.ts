import { expect, test, type Page } from "@playwright/test";

/**
 * Abre el juego, arma situaciones con la API de depuración (?debug) y saca capturas
 * en screenshots/. Sirve como prueba de humo del render y para mostrar avances.
 */

async function openGame(page: Page, errors: string[]): Promise<void> {
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?debug");
  await page.waitForFunction(() => window.__game !== undefined, null, { timeout: 90_000 });
  await page.evaluate(() => window.__game?.ready());
}

async function shot(page: Page, name: string): Promise<void> {
  await page.evaluate(() => {
    window.__game?.renderFrames(20);
  });
  await page.screenshot({ path: `screenshots/${name}.png` });
}

test("título, bromas, persecución y final", async ({ page }) => {
  const errors: string[] = [];
  await openGame(page, errors);
  await page.screenshot({ path: "screenshots/0-titulo.png" });

  await page.evaluate(() => {
    window.__game?.start();
  });
  await page.evaluate(() => window.__game?.ready());
  await shot(page, "1-inicio");

  // El pibe espera a que el vecino deje la cocina (si estuvieran en el mismo cuarto lo vería) y
  // agarra la banana.
  const pickedUp = await page.evaluate(() => {
    const game = window.__game;
    const state = game?.state();
    if (!game || !state) return false;
    game.advance(13);
    state.player.pos = { floor: 0, x: 17.6 };
    game.press();
    return state.player.inventory.includes("banana") && state.neighbour.mode !== "chasing";
  });
  expect(pickedUp).toBe(true);
  await shot(page, "2-banana");

  // Arma la cáscara en el pasillo y se esconde en el ropero.
  await page.evaluate(() => {
    const game = window.__game;
    const state = game?.state();
    if (!game || !state) return;
    state.player.pos = { floor: 1, x: 8.5 };
    game.press();
    state.player.pos = { floor: 1, x: 14.3 };
    game.press();
  });
  await shot(page, "3-cascara-armada");

  const slipped = await page.evaluate(() => {
    const game = window.__game;
    const state = game?.state();
    if (!game || !state) return false;
    for (let i = 0; i < 60 * 40 && state.pranks["banana-peel"] !== "done"; i++) {
      game.advance(1 / 60);
    }
    game.advance(0.3);
    return state.pranks["banana-peel"] === "done";
  });
  expect(slipped).toBe(true);
  await shot(page, "4-resbalon");

  // Sale del ropero delante del vecino enojado: lo ve y lo persigue.
  const chasing = await page.evaluate(() => {
    const game = window.__game;
    const state = game?.state();
    if (!game || !state) return false;
    game.advance(3);
    state.player.hiddenIn = null;
    // Lo ubicamos en el pasillo, adelante del vecino que va hacia la escalera.
    state.neighbour.climb = null;
    state.neighbour.pos = { floor: 1, x: 9.6 };
    state.neighbour.facing = -1;
    state.player.pos = { floor: 1, x: 6.2 };
    game.advance(0.4);
    return state.neighbour.mode === "chasing";
  });
  expect(chasing).toBe(true);
  await shot(page, "5-persecucion");

  // Escapa por la puerta: pantalla de resultado con estrellas.
  const won = await page.evaluate(() => {
    const game = window.__game;
    const state = game?.state();
    if (!game || !state) return false;
    state.neighbour.mode = "waiting";
    state.neighbour.timer = 99;
    state.neighbour.pos = { floor: 1, x: 18 };
    state.player.pos = { floor: 0, x: 0.6 };
    game.press();
    return state.status === "won";
  });
  expect(won).toBe(true);
  await shot(page, "6-final");

  expect(errors).toEqual([]);
});

test("el teclado mueve al pibe en el juego real", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?debug");
  await page.waitForFunction(() => window.__game !== undefined, null, { timeout: 90_000 });
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => window.__game?.state() !== null);
  const startX = await page.evaluate(() => window.__game?.state()?.player.pos.x ?? 0);
  await page.keyboard.down("KeyD");
  await page.waitForTimeout(800);
  await page.keyboard.up("KeyD");
  const endX = await page.evaluate(() => window.__game?.state()?.player.pos.x ?? 0);
  expect(endX).toBeGreaterThan(startX + 0.5);
  expect(errors).toEqual([]);
});
