# Plan del juego

> Nombre de trabajo: **Jodas al Vecino**. Es un juego **original** inspirado en la idea de hacerle
> bromas a un vecino dentro de su casa. No usamos nombres, personajes, arte, música ni niveles de
> ningún juego existente.

## Concepto

- **Protagonista:** un pibe normal de barrio que hace jodas.
- **Vecinos:** uno distinto por nivel, cada uno con su personalidad, su casa y su rutina.
- **Tono:** humor slapstick de dibujo animado. Nadie sale lastimado de verdad.
- **Lugar:** suburbio genérico.

## Mecánica principal

1. **Entrar** a la casa del vecino (siempre se arranca en la puerta de entrada).
2. **Juntar objetos** repartidos por la casa (banana, pegamento...).
3. **Preparar trampas** en lugares concretos usando esos objetos.
4. **Esperar** a que el vecino caiga siguiendo su **rutina visible** (se ve qué está haciendo y
   hacia dónde mira).
5. **Escapar** por la puerta sin que te agarre.

Reglas:

- Al caer en una broma, el vecino queda aturdido unos segundos, **se enoja** y pasa a una
  **rutina enojada** (más rápido, otro recorrido).
- **Combos:** si una broma se activa poco después de otra, suma puntos extra.
- **Cuartos con puertas:** cada cuarto está separado del siguiente por un tabique con puerta, que
  se abre sola cuando alguien pasa (y avisa que el vecino viene).
- **Detección por cuarto:** no hay cono ni distancia de visión. Si el pibe y el vecino están en el
  mismo cuarto y el pibe no está escondido, el vecino lo ve y sale corriendo a agarrarlo. Si te
  vas por una puerta o por la escalera mientras te corre, te sigue.
- **Esconderse:** en escondites (cortina, despensa, ropero). Si te escondés con el vecino en el
  mismo cuarto, te vio y te encuentra; si te escondés antes de que entre, te busca un rato y se
  rinde.
- Si te agarra, perdés el nivel.
- **Puntaje:** bromas + combos + bonus por tiempo, con **1 a 3 estrellas**. No hay límite de tiempo
  duro.
- Para salir hay que haber hecho al menos una broma.

## Estética

- **2.5D:** la casa se ve en corte lateral, como casa de muñecas.
- Escenario **3D caricaturesco**: casa de muñecas con empapelados, pisos de madera y cerámica,
  ventanas con cortinas, lámparas cálidas por cuarto, sombras suaves y techo de tejas.
- Muebles y personajes son **modelos 3D animados** con licencia CC0 (KayKit, Kenney, Quaternius),
  recoloreados a nuestro gusto. Detalle en [creditos.md](creditos.md).
- Los modelos viven en `src/assets/models/` como `.glb` y en el build quedan embebidos en el JS.

## Stack

| Qué                           | Elección                                |
| ----------------------------- | --------------------------------------- |
| Motor de render               | Babylon.js                              |
| Lenguaje                      | TypeScript estricto                     |
| Build / dev server            | Vite                                    |
| Tests de lógica               | Vitest                                  |
| Tests en navegador y capturas | Playwright                              |
| Calidad                       | ESLint (strict type-checked) + Prettier |
| Escritorio / Steam            | Tauri (más adelante)                    |
| UI                            | DOM + CSS encima del canvas. Sin React. |

## Arquitectura

```
src/
  levels/     Niveles como datos (JSON) + tipos + validación
  game/       Lógica pura: estado, entidades y sistemas. No conoce Babylon ni el DOM
    systems/  player, neighbour, detection, doors, pranks, score
  render/     Babylon: arma la casa a partir del nivel y dibuja el estado
  scenes/     Escenas (título, nivel) y SceneManager
  ui/         HUD y pantallas en DOM
  input/      Teclado
```

- **Escenas:** cada pantalla es una `GameScene` (`update`, `render`, `dispose`) que maneja el
  `SceneManager`.
- **Entidades:** el pibe y el vecino son `Walker` (posición = piso + x, escalera en curso,
  orientación). Objetos y bromas son estados por id.
- **Sistemas:** funciones que avanzan el estado a paso fijo (1/60 s), en orden: jugador → vecino →
  bromas → puntaje. Emiten eventos que el HUD usa para avisos.
- **Niveles como datos:** todo lo de un nivel (habitaciones, escaleras, muebles, objetos, bromas,
  rutinas, puntaje) vive en `src/levels/*.json` y se valida al cargar.

## Etapas

### 1. Prototipo (este PR)

- Casa de 2 pisos con formas simples.
- El pibe camina, sube y baja la escalera, agarra objetos, arma bromas y se esconde.
- Un vecino (Don Rulo) con rutina, detección por cuarto, persecución y búsqueda.
- 2 bromas: cáscara de banana en el pasillo y pegamento en el sillón (combinables).
- Pantalla de título, HUD y pantalla de resultado con estrellas.

### 2. Demo

- 5 bromas, idealmente con combos pensados entre sí.
- Arte real con assets libres (Kenney, Quaternius) y sprites dibujados.
- Sonido y música.
- Animaciones de reacción del vecino.
- 2 o 3 niveles con vecinos distintos.

### 3. Versión Steam

- Empaquetado con Tauri.
- Más niveles, guardado de progreso, menú de opciones, soporte de joystick.
- Logros de Steam.

## Ideas pendientes de decidir

- Nombre definitivo del juego.
- Cómo se ve el barrio entre niveles (mapa, menú).
- Si el pibe tiene un "inventario" limitado o ilimitado.
