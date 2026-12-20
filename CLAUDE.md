# Reglas del proyecto

Juego 2.5D original de bromas al vecino. El plan completo está en [docs/plan.md](docs/plan.md).

## Idioma

- Hablar con Felipe en español rioplatense.
- Textos del juego, comentarios y docs en español. Nombres de código (variables, tipos, archivos)
  en inglés.

## Originalidad

- El juego está **inspirado** en la mecánica de bromas a vecinos, pero es original. No copiar
  nombres, personajes, arte, música ni niveles de ningún juego existente.

## Stack

- Babylon.js + TypeScript estricto + Vite. Vitest para la lógica, Playwright para el navegador.
- UI en DOM + CSS. **Sin React.**
- No agregar dependencias sin un motivo claro.

## Arquitectura (fija)

- `src/game/` es **lógica pura**: no importa Babylon ni toca el DOM. Todo lo que se pueda testear
  va acá y lleva test en `tests/`.
- `src/render/` sólo **lee** el estado del juego y lo dibuja. Nunca lo modifica.
- Escenas en `src/scenes/` (implementan `GameScene`).
- Los sistemas (`src/game/systems/`) corren a paso fijo desde `stepGame`.
- **Los niveles son datos** (`src/levels/*.json`), no código. Si un nivel necesita algo nuevo, se
  agrega al tipo en `src/levels/types.ts` y a la validación en `src/levels/validate.ts`. Nada de
  `if (level.id === ...)` ni ids de objetos hardcodeados en el código.

## Comandos

```bash
npm run dev        # servidor de desarrollo en http://localhost:5173
npm run check      # typecheck + lint + formato + tests de lógica
npm run e2e        # Playwright: abre el juego y guarda capturas en screenshots/
npm run build      # build de producción
```

- `?play` en la URL arranca directo en el nivel. `?debug` expone `window.__game` para pruebas.
- Antes de cada commit: `npm run check` tiene que pasar.
- Después de cambios visuales: correr `npm run e2e` y mirar las capturas.

## Estilo

- TypeScript estricto (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`). Sin `any`.
- ESLint strict type-checked y Prettier. No desactivar reglas sin dejar un comentario con el
  motivo.
