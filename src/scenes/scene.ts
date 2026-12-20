/** Una escena del juego (título, nivel...). El SceneManager llama a estos métodos. */
export interface GameScene {
  update(dt: number): void;
  render(): void;
  dispose(): void;
}

export class SceneManager {
  private current: GameScene | null = null;

  get active(): GameScene | null {
    return this.current;
  }

  switchTo(next: GameScene): void {
    this.current?.dispose();
    this.current = next;
  }

  frame(dt: number): void {
    this.current?.update(dt);
    this.current?.render();
  }
}
