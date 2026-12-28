# Tetris

Implementación del clásico **Tetris** en JavaScript vanilla, usando HTML5 Canvas y CSS. Sin dependencias externas, sin frameworks, sin proceso de build: solo abrir y jugar.

![Tech](https://img.shields.io/badge/HTML5-Canvas-orange)
![Tech](https://img.shields.io/badge/CSS3-blueviolet)
![Tech](https://img.shields.io/badge/JavaScript-Vanilla-yellow)

---

## Tabla de contenidos

- [Tetris](#tetris)
  - [Tabla de contenidos](#tabla-de-contenidos)
  - [Qué hace el proyecto](#qué-hace-el-proyecto)
  - [Cómo ejecutar el juego](#cómo-ejecutar-el-juego)
    - [Opción 1: abrir el archivo directamente](#opción-1-abrir-el-archivo-directamente)
    - [Opción 2: servidor local (recomendado)](#opción-2-servidor-local-recomendado)
  - [Controles](#controles)
  - [Récords](#récords)
  - [Cómo funciona](#cómo-funciona)
    - [1. `index.html`](#1-indexhtml)
    - [2. `style.css`](#2-stylecss)
    - [3. `game.js`](#3-gamejs)
    - [Flujo del juego](#flujo-del-juego)
  - [Tecnologías](#tecnologías)
  - [Estructura del proyecto](#estructura-del-proyecto)
  - [Personalización](#personalización)
  - [Licencia](#licencia)

---

## Qué hace el proyecto

Es una versión jugable del Tetris clásico con todas las mecánicas que esperarías:

- Tablero de **10 × 20** celdas.
- Las **7 piezas estándar** (I, O, T, S, Z, J, L) con colores diferenciados.
- **Pieza reto: la tuerca**, un bloque gris de 3 × 3 con el centro vacío. Aparece con la misma probabilidad que las demás. El hueco queda tapado al caer: para rellenarlo hay que completar antes la fila de encima.
- **Rotación** con _wall kicks_ básicos (pequeños desplazamientos para que la pieza pueda rotar pegada a la pared).
- **Soft drop** (bajada acelerada) y **hard drop** (caída instantánea).
- **Pieza fantasma** (_ghost piece_): muestra dónde aterrizará la pieza actual.
- **Vista previa** de la siguiente pieza.
- **Sistema de puntuación** clásico de Tetris (100 / 300 / 500 / 800 multiplicado por nivel).
- **Niveles** que aumentan cada 10 líneas y aceleran la caída.
- **Pantalla de inicio**: la partida no empieza hasta pulsar «Jugar».
- **Nivel inicial** configurable de 1 a 10 desde la pantalla de inicio, la pausa o Game Over. Se aplica en la próxima partida, no en la actual, y vuelve a 1 al recargar la página.
- **Menú de pausa** con las opciones Reanudar, Reiniciar y Ver controles; mientras está abierto, ninguna tecla llega al juego.
- **Game Over** con opción de reinicio.
- **Top 5 local**: se muestra en la pantalla de inicio y en Game Over (ver [Récords](#récords)).
- **Mejor combo y máximo de líneas**: récords históricos visibles en el panel lateral (`MARCAS`), en la pantalla de inicio y en Game Over (ver [Récords](#récords)).
- **Tema claro / oscuro**: botón junto al título. Arranca en oscuro por defecto y la elección se guarda en `localStorage` (clave `tetris-theme`).
- **Skins**: Retro (por defecto), Neon, Pastel y Pixel art, con los botones situados junto al de tema. Cambian al momento la página, el tablero y las piezas, incluso en pausa, y la elección se guarda en `localStorage` (clave `tetris-skin`). Neon usa siempre fondo negro: mientras está activa, el botón de tema se deshabilita y tu preferencia de tema se conserva para las demás skins.

---

## Cómo ejecutar el juego

No hay nada que instalar ni compilar. Tienes dos opciones:

### Opción 1: abrir el archivo directamente

```bash
open index.html        # macOS
xdg-open index.html    # Linux
start index.html       # Windows
```

### Opción 2: servidor local (recomendado)

Cualquier servidor estático funciona. Algunos ejemplos:

```bash
# Con Python 3
python3 -m http.server 8000

# Con Node.js (npx)
npx serve .

# Con PHP
php -S localhost:8000
```

Después abre `http://localhost:8000` en el navegador.

---

## Controles

| Tecla     | Acción                            |
| --------- | --------------------------------- |
| `←` / `→` | Mover la pieza horizontalmente    |
| `↑` o `X` | Rotar la pieza en sentido horario |
| `↓`       | Soft drop (bajar más rápido)      |
| `Espacio` | Hard drop (caída instantánea)     |
| `P`       | Pausar / reanudar                 |
| `Esc`     | Pausar / reanudar                 |

El menú de pausa se maneja con el ratón o con el teclado (`Tab` para moverse, `Enter` o `Espacio` para elegir). En la vista de controles, `Esc` vuelve al menú y `P` reanuda la partida directamente. Una tecla mantenida desde antes de reanudar no mueve la pieza hasta que se suelta y se vuelve a pulsar.

---

## Récords

Las cinco mejores puntuaciones se guardan en `localStorage` (clave `tetris-records`), como una lista de objetos `{ name, score }`.

- Si la puntuación es mayor que 0 y entra en el top 5, en Game Over se pide un nombre de hasta 12 caracteres. Se guarda con `Enter` o «Guardar»; si queda vacío, se usa «Jugador». La fila nueva aparece resaltada.
- **Al reiniciar sin guardar**, el récord se guarda igualmente con el nombre escrito hasta ese momento (o «Jugador»). Si se cierra o recarga la página, se pierde.
- En caso de empate, la puntuación más antigua queda por encima. Con la tabla llena, igualar la quinta no basta para entrar.
- «Borrar récords» vacía la tabla y pone a 0 las marcas, previa confirmación. Está en la pantalla de inicio y en Game Over.
- Los datos no válidos se ignoran. Si `localStorage` no está disponible, los récords duran hasta que se cierra o recarga la página.

### Marcas

- **Mejor combo**: mayor número de piezas consecutivas que han limpiado líneas. La primera pieza que limpia cuenta 1, cada siguiente suma 1 y la primera que no limpia lo devuelve a 0. No afecta a la puntuación.
- **Máx. líneas**: más líneas eliminadas en una sola partida.

Se guardan en `localStorage` (clave `tetris-stats`) en cuanto se superan, aunque la partida no termine. Si el almacenamiento no está disponible, duran hasta que se recarga la página.

---

## Cómo funciona

El juego se compone de tres archivos que cooperan:

### 1. `index.html`

Define la estructura visual:

- Un `<canvas id="board">` de **300 × 600** píxeles donde se renderiza el tablero.
- Un panel lateral con `SCORE`, `LINES`, `LEVEL`, marcas históricas, vista de la siguiente pieza y la lista de controles.
- Un overlay compartido por la pantalla de inicio, el menú de **PAUSA** (con su vista de controles) y **GAME OVER**. Incluye el selector de nivel inicial y, salvo en la pausa, la tabla de récords con las marcas.

### 2. `style.css`

Aporta el aspecto visual con estética _dark / retro arcade_ (con variante clara mediante variables CSS y `data-theme="light"`, y variables propias por skin mediante `data-skin`): fondo oscuro, tipografía monoespaciada para los marcadores y _backdrop blur_ en los overlays.

### 3. `game.js`

Contiene toda la lógica del juego. A grandes rasgos:

- **Modelo del tablero**: una matriz `ROWS × COLS` donde cada celda guarda `0` (vacía) o un índice de color (1–8) que identifica la pieza.
- **Piezas**: definidas como matrices cuadradas. Para rotar se calcula la transposición + reverso de filas (`rotateCW`).
- **Detección de colisiones** (`collide`): comprueba que ninguna celda de la pieza salga del tablero ni se solape con bloques ya fijados.
- **Wall kicks** (`tryRotate`): si la rotación choca, intenta desplazar la pieza ±1 y ±2 columnas antes de descartar el giro.
- **Game loop** (`loop`): basado en `requestAnimationFrame`, acumula el tiempo transcurrido y baja la pieza una fila cuando se supera `dropInterval`.
- **Limpieza de líneas** (`clearLines`): recorre el tablero de abajo hacia arriba; cada fila completa se elimina y se inserta una vacía en la cima.
- **Puntuación**: usa la tabla clásica `[0, 100, 300, 500, 800]` multiplicada por el nivel actual; el hard drop suma 2 puntos por celda recorrida y el soft drop 1 punto por fila.
- **Nivel y velocidad**: el nivel es `nivel inicial + floor(líneas / 10)`; la velocidad de caída se calcula como `max(100, 1000 − (level − 1) × 90)` milisegundos (`dropIntervalFor`).
- **Ghost piece** (`ghostY`): proyecta la posición final de la pieza actual hacia abajo y la dibuja semitransparente, con el `ghostAlpha` de la skin (`0.2` en Retro).
- **Skins** (`SKINS`): cada una define su paleta de 8 colores (`colors`), su función de dibujo (`paint`) y la opacidad de la pieza fantasma. Salvo Retro, los bloques se pintan una sola vez por color en un canvas auxiliar (`getSprite`) y luego se copian, para que el brillo de Neon no ralentice el juego.

### Flujo del juego

```
showStartScreen()                   → tablero vacío, récords y botón «Jugar»
        ↓ clic en «Jugar» (o en «Reiniciar» más adelante)
init()
  ├─ saveRecord()                   → solo si quedaba un récord sin guardar
  ├─ createBoard()                  → matriz vacía
  ├─ next = randomPiece()
  ├─ spawn()                        → mueve next a current y genera nueva next
  └─ requestAnimationFrame(loop)
        ↓
   loop(timestamp)
     ├─ acumula dt
     ├─ si dt ≥ dropInterval → baja la pieza o llama a lockPiece()
     ├─ draw()  (grid + tablero + ghost + pieza actual)
     └─ requestAnimationFrame(loop)

   keydown → mover / rotar / soft-drop / hard-drop / pausa
```

Cuando una pieza recién generada ya colisiona al aparecer (`spawn`), se dispara `endGame()` y se muestra el overlay de **Game Over** con la tabla de récords. Si la puntuación entra en el top 5, `askRecordName()` pide el nombre y `saveRecord()` lo guarda una sola vez.

---

## Tecnologías

- **HTML5** — marcado y dos elementos `<canvas>` (tablero y vista previa).
- **CSS3** — _flexbox_, variables de color, `backdrop-filter` y `box-shadow`.
- **JavaScript (ES6+) vanilla** — `const`/`let`, _arrow functions_, _spread operator_, `Array.from`, _template literals_…
- **Canvas 2D API** — para todo el renderizado del juego.
- **`requestAnimationFrame`** — para el bucle de juego sincronizado con el navegador.

**Sin dependencias.** No hay `package.json`, ni bundler, ni transpilador.

---

## Estructura del proyecto

```
03-tetris/
├── index.html      # Estructura del DOM y canvas
├── style.css       # Estilos del juego (dark theme)
├── game.js         # Toda la lógica del Tetris (~300 líneas)
└── README.md
```

---

## Personalización

Algunos parámetros fáciles de tunear en `game.js`:

| Parámetro      | Significado                              | Por defecto           |
| -------------- | ---------------------------------------- | --------------------- |
| `COLS`         | Columnas del tablero                     | `10`                  |
| `ROWS`         | Filas del tablero                        | `20`                  |
| `BLOCK`        | Tamaño en píxeles de cada celda          | `30`                  |
| `COLORS`       | Paleta de Retro por tipo de pieza        | 8 colores             |
| `SKINS`        | Paleta, dibujo y fantasma de cada skin   | 4 skins               |
| `LINE_SCORES`  | Puntos por 1, 2, 3 o 4 líneas eliminadas | `[0,100,300,500,800]` |
| `dropIntervalFor()` | Velocidad de caída en ms según el nivel | `1000` en el nivel 1 |

> Si cambias `COLS`, `ROWS` o `BLOCK`, recuerda ajustar también `width` y `height` del `<canvas id="board">` en `index.html` para que coincida (`COLS × BLOCK` × `ROWS × BLOCK`).

---

## Licencia

Proyecto de uso libre con fines educativos y de práctica.
