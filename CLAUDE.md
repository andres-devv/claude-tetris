# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Tetris en JavaScript vanilla con Canvas 2D. Sin dependencias, `package.json`, build, linter ni tests: los cambios se verifican jugando en el navegador.

## Ejecución

Abrir `index.html` directamente (`start index.html` en Windows) o usar un servidor estático:

```bash
npx serve .
python3 -m http.server 8000
```

## Arquitectura

Toda la lógica está en `game.js`, un script clásico (no módulo) cargado al final de `index.html`. El estado vive en variables globales mutables (`board`, `current`, `next`, `score`, `paused`, `gameOver`...) que `init()` inicializa; también es el manejador del botón de reinicio, así que todo estado nuevo debe reiniciarse ahí.

- **Índices de color**: el valor de una celda (0 = vacía, 1–8 = pieza; 8 = tuerca, 3×3 con el centro vacío) es a la vez el índice en `PIECES` y en la paleta `colors` de cada skin de `SKINS` (`COLORS` es la de Retro), y las matrices de `PIECES` contienen ese mismo número. Añadir o reordenar piezas exige mantener sincronizadas las matrices y las cuatro paletas; `randomPiece()` usa `PIECES.length`, así que no hay que tocarlo.
- **Bloqueo de pieza**: la gravedad (`loop`), `softDrop()` y `hardDrop()` convergen en `lockPiece()` → `merge()` → `clearLines()` → `spawn()`. `spawn()` llama a `endGame()` si la pieza nueva ya colisiona.
- **Bucle**: `loop()` dibuja el tablero en cada fotograma y se reprograma mediante `animId`; pausa y fin de juego lo detienen con `cancelAnimationFrame(animId)`. Ojo: `endGame()` puede ejecutarse dentro del propio `loop()`, antes de que este pida el siguiente fotograma.
- **Renderizado**: el teclado solo modifica el estado y `draw()` lo refleja en el siguiente fotograma. En cambio, la vista previa (`drawNext()`) y los marcadores (`updateHUD()`) solo se actualizan cuando se los llama explícitamente.
- **Skins y tema**: son preferencias (`localStorage`), no estado de partida: `init()` no las toca. `applySkin()` termina llamando a `applyTheme()`, que relee las variables CSS, vacía la caché de sprites y redibuja. Cada skin tiene su entrada en `SKINS` y sus variables en `style.css` (`[data-skin="…"]`, más `[data-skin="…"][data-theme="light"]` para el modo claro). `forcedTheme` (Neon) impone el tema efectivo sin perder la preferencia, que vive en `themePref`. Una variable CSS nueva debe definirse también en cada skin si su valor base no encaja.
- **Overlay**: la pantalla de inicio, la pausa, sus controles y Game Over comparten el mismo elemento `#overlay`. `showOverlay(view)` decide qué bloques se ven en cada vista y `hideOverlay()` lo oculta (clase `hidden`), quita el foco y olvida las teclas mantenidas. Un bloque nuevo del overlay debe mostrarse u ocultarse desde `showOverlay()`.
- **Inicio**: al cargar se ejecuta `showStartScreen()`, no `init()`. Hasta pulsar «Jugar», `gameOver` vale `true` (bloquea teclas y pausa) y no existen `current` ni `next`.

Si cambian `COLS`, `ROWS` o `BLOCK`, hay que ajustar `width`/`height` de `<canvas id="board">` en `index.html` a `COLS × BLOCK` y `ROWS × BLOCK`.

## Convenciones

La interfaz y el README están en español (salvo etiquetas como SCORE o GAME OVER); los identificadores y comentarios de `game.js`, en inglés. El README documenta controles, puntuación, velocidad y constantes: actualízalo si cambian.
