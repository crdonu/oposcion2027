# Instrucciones: rediseño de los pasos y del índice de la programación

Estas instrucciones son para el agente que va a programar los cambios. La usuaria (la opositora) lleva sus tareas de corrección de la programación en una hoja de cálculo con 66 filas. Cada fila tiene ocho datos. En la app, un paso solo guarda una línea de texto y una casilla, así que esa información no le cabe. Hay que ampliar los pasos, poner el índice nuevo de la programación y permitir cargar la hoja desde un archivo.

Lee antes `README.md`, que explica la arquitectura (domain → application → presentation, e infrastructure con los adaptadores). Respeta esa separación y el estilo del código: funciones puras en `useCases.ts`, textos de la interfaz en español y comentarios breves en español.

## Decisiones ya tomadas por la usuaria

1. **Pasos que se despliegan** (sección 3): cerrados ocupan una línea; abiertos enseñan todos los campos.
2. **Índice nuevo** de la programación, con códigos como «B.3.1» (sección 2).
3. **Los pasos con fecha salen en Planificación** sin crear una tarea aparte (sección 4).
4. **«Añadir desde un archivo»** acepta pasos con todos los campos, para cargar la hoja de una vez (sección 5).

## Decisiones pendientes: pregúntaselas a la usuaria antes de empezar

- **Qué hacer con los 11 apartados que ya tiene la app** (sección 2.3). Recomendación: opción B, la conversión con vista previa.
- **Opciones de «Quién lo pide»**: se proponen las de la sección 1.2 como lista fija con selección múltiple. Confírmalo.

---

## 1. Modelo de datos (`src/domain/entities.ts`)

### 1.1 `Ficha`: código de apartado

Añade a `Ficha` un campo opcional:

```ts
/** Solo apartados: código del índice («Introducción», «A», «A.1», «B.3.1»…). Si existe, se muestra en lugar del número. */
codigo?: string;
```

- `numero` sigue siendo obligatorio (temas, casos y unidades lo usan). En los apartados con `codigo`, `numero` no se muestra.
- **Nivel** del apartado, que se calcula a partir del código (pon la función en `src/domain/rules.ts`):
  - nivel 0: sin punto, como «Introducción», «A», «B», «Conclusión» o «Bibliografía»;
  - nivel 1: un punto, como «A.1» o «B.4»;
  - nivel 2: dos puntos, como «B.3.1».
- Actualiza `etiquetaFicha` y `nombreFicha` en `rules.ts`. Un apartado con código se nombra «B.3.1 Relación entre…». Si el código es una palabra («Introducción») y coincide con el título, no se repite: queda solo «Introducción».

### 1.2 `Paso`: campos nuevos

```ts
export type OrigenPaso = 'preparador' | 'orientaciones' | 'convocatoria' | 'criterios' | 'normativa' | 'otras';

export const ORIGEN_LABEL: Record<OrigenPaso, string> = {
  preparador: 'Preparador',
  orientaciones: 'Orientaciones',
  convocatoria: 'Convocatoria',
  criterios: 'Criterios de evaluación 2025',
  normativa: 'Normativa',
  otras: 'Otras correcciones',
};

export interface Paso {
  id: string;
  texto: string;              // qué hay que hacer (una línea)
  hecho: boolean;             // se mantiene: siempre igual a (estado === 'terminado')
  estado?: Estado;            // 'sin_empezar' | 'en_curso' | 'terminado'
  origenes?: OrigenPaso[];    // quién lo pide (puede ser más de uno)
  referencia?: string;        // «comentario 12», «pág. 22», «B.5, punto 5.6»
  cita?: string;              // qué dice: texto literal del comentario o del documento
  notas?: string;             // notas propias; mismo formato que las notas (**negrita**, viñetas «- », anidadas)
  fecha?: string;             // YYYY-MM-DD: cuándo hacerlo
  porComprobar?: boolean;     // «Sin comprobar»: el dato aún no se ha verificado en la norma o el documento
}
```

- En los pasos, las etiquetas de estado son **Pendiente / En curso / Hecho**, como en la hoja de la usuaria. Las fichas siguen con «Sin empezar / En curso / Terminado». Crea `ESTADO_PASO_LABEL`.
- `hecho` se mantiene para no romper los datos guardados ni el código que lo lee. Cada vez que cambie `estado`, actualiza `hecho`. Cuando se marque la casilla, pon `estado: 'terminado'`; cuando se desmarque, `'sin_empezar'`.
- Leer el estado de un paso: `p.estado ?? (p.hecho ? 'terminado' : 'sin_empezar')`. Pon esa función en `rules.ts` (`estadoPaso(p)`).
- Los campos vacíos no se guardan: si el texto queda vacío, borra la clave en lugar de guardar `''`.

### 1.3 Migración

Los datos se guardan como un JSON entero (Firestore en `users/{uid}/data/app`, campo `json`, o `localStorage`). Los campos opcionales nuevos no necesitan migración. No subas `version` de `AppData`. Si añades algo a `migrar()` en `useCases.ts`, que solo complete y nunca borre.

---

## 2. Índice nuevo de la programación

### 2.1 Apartados

Este es el índice que ha dado la usuaria, en este orden (`orden` 1, 2, 3…):

| Código | Título |
| --- | --- |
| Introducción | Identificación del título y del módulo (denominación, duración y curso) |
| A | Fundamentación |
| A.1 | Legislación |
| A.2 | Aspectos psicopedagógicos |
| A.3 | Contextualización: entorno, centro y alumnado |
| B | Desarrollo curricular |
| B.1 | Competencia general, competencias profesionales y para la empleabilidad y estándares de competencia |
| B.2 | Objetivos generales del ciclo relacionados con el módulo |
| B.3 | Resultados de aprendizaje, criterios de evaluación y contenidos |
| B.3.1 | Relación entre resultados de aprendizaje, criterios de evaluación y contenidos |
| B.3.2 | Contenidos transversales: igualdad, prevención de la violencia y no discriminación |
| B.4 | Unidades didácticas |
| B.4.1 | Relación de unidades didácticas |
| B.4.2 | Secuenciación y distribución temporal |
| B.4.3 | Desarrollo de las unidades: competencias, contenidos y actividades |
| B.5 | Metodología |
| B.5.1 | Principios y estrategias metodológicas |
| B.5.2 | Actividades de enseñanza-aprendizaje |
| B.5.3 | Organización y recursos didácticos |
| B.5.4 | Formación en la empresa |
| B.6 | Evaluación del alumnado |
| B.6.1 | Actividades e instrumentos de evaluación |
| B.6.2 | Criterios de calificación |
| B.6.3 | Refuerzo y recuperación |
| B.7 | Medidas de atención al alumnado con necesidades específicas de apoyo educativo: adaptaciones de acceso y diseño universal |
| B.8 | Evaluación de la propia práctica docente |
| Conclusión | Conclusión |
| Bibliografía | Bibliografía (de aula y departamento, y webgrafía) |

- En B.3.1 va la tabla de RA, CE y contenidos. Puedes ponerlo como paso inicial: «Tabla de RA, CE y contenidos».
- En B.4.3 se desarrollan las unidades UD1 a UD12, cada una con su título. **Las unidades siguen siendo fichas de tipo `unidad`**, como ahora: no se convierten en apartados. En la ficha de B.4.3 puede haber un enlace o una línea que lleve a la sección «Unidades didácticas».
- Actualiza `APARTADOS` en `src/application/seed.ts` con este índice (con `codigo`), para quien empiece de cero. Pasa los pasos iniciales de `PASOS_APARTADO`: los del antiguo 4 (Denominación, Código, Duración, Curso, Régimen dual) van a «Introducción», los del 8 a «B.5.4» y los del 10 a «B.7».

### 2.2 Cómo se ve en la página Programación

- `ProgramacionPage.tsx` / `FichaGrid.tsx`: la sección «Apartados del documento» enseña los apartados en orden.
  - Los de **nivel 0** (Introducción, A, B, Conclusión, Bibliografía) hacen de encabezado de grupo.
  - Los de **nivel 1 y 2** van debajo, en tarjetas, con el código en la línea pequeña de arriba (`card-kicker`).
  - Basta con una sangría o un grupo visual por nivel.
  - Cada tarjeta enseña también cuántos pasos pendientes tiene, por ejemplo «3 pendientes».
- El botón «+ Apartado» crea un apartado sin código, al final. La usuaria lo rellena en la ficha.
- `FichaPanel.tsx`: en los apartados, el campo «Número» pasa a ser **«Código»** (texto). La cabecera (`ficha-kicker`) y el texto de confirmación al borrar usan el código.
- Ordenar: siguen valiendo los botones de subir y bajar (`moverFicha`).

### 2.3 Los 11 apartados que ya tiene la app (decisión pendiente)

Los datos reales de la usuaria tienen hoy 11 apartados (`numero` 1–11, sin código), que pueden tener pasos, notas, enlaces y tareas relacionadas. **Nunca se puede perder nada de eso.** Hay dos opciones; pregúntale cuál quiere:

- **Opción A, crear al lado.** Se crean los apartados del índice nuevo y los viejos se quedan. Ella pasa a mano lo que quiera y borra los viejos.
- **Opción B, convertir (recomendada).** Un botón en Ajustes, «Pasar al índice nuevo», que:
  1. enseña una vista previa de lo que va a hacer (como «Añadir desde un archivo»);
  2. guarda una copia antes con `copiaPrevia` (`src/infrastructure/CopiaPrevia.ts`), para poder deshacer;
  3. pone código y título nuevos a cada apartado viejo según esta tabla, y conserva su id, sus pasos, notas, enlaces, estado y tareas relacionadas:

     | Apartado viejo | Pasa a ser |
     | --- | --- |
     | 1. Introducción | Introducción |
     | 2. Fundamentación | A |
     | 3. Contextualización | A.3 |
     | 4. Identificación del título y del módulo | se une a «Introducción»: sus pasos, notas y enlaces pasan allí, y sus tareas apuntan a «Introducción». Después se borra |
     | 5. Elementos curriculares | B |
     | 6. Unidades didácticas | B.4 |
     | 7. Metodología | B.5 |
     | 8. Formación en empresa (FP Dual) | B.5.4 |
     | 9. Evaluación | B.6 |
     | 10. Atención a la diversidad | B.7 |
     | 11. Evaluación de la propia práctica docente | B.8 |

  4. busca los apartados viejos por **título** y no por número, porque la usuaria puede haberlos renumerado. El que no encuentre lo deja como está y lo dice en la vista previa;
  5. crea los apartados del índice que falten y deja todos con el `orden` de la tabla 2.1. Los que no estén en el índice van al final;
  6. si ya hay apartados con código (el botón se pulsó antes), no duplica nada.

---

## 3. Pasos que se despliegan (`FichaPanel.tsx`)

Saca el paso a un componente propio (por ejemplo `src/presentation/components/PasoItem.tsx`), porque también se usará en Planificación.

### 3.1 Paso cerrado (una línea)

```
☐  Quitar la cita del RD 1147/2011    [Preparador] [com. 12]  [15 dic]  [Sin comprobar]  ▸
```

- La casilla marca o desmarca «Hecho». Si el paso está «En curso», la casilla tiene un aspecto distinto (por ejemplo, medio rellena) y al pulsarla pasa a «Hecho».
- El texto se puede editar en línea, como ahora.
- Etiquetas pequeñas, solo si hay dato:
  - un color por origen;
  - la referencia;
  - la fecha corta («15 dic»), en rojo si ya ha pasado y el paso no está hecho;
  - «Sin comprobar»;
  - un indicador discreto si tiene cita o notas.
- La flecha (o pulsar la fila fuera del texto) despliega el paso. Mantén el botón de borrar, con confirmación si el paso tiene cita o notas.

### 3.2 Paso abierto

Debajo de la línea, en este orden:

| Campo | Control |
| --- | --- |
| Estado | selector Pendiente / En curso / Hecho |
| Cuándo | `input type="date"`, con botón para quitar la fecha |
| Quién lo pide | botones de alternar, uno por origen (se pueden marcar varios) |
| Referencia | campo de texto corto |
| Qué dice | texto largo: verlo con `NotaRender` y editarlo con `NotaEditor` (carga diferida, como ahora) |
| Notas | igual que «Qué dice» |
| Sin comprobar | casilla |

- En pasos de varios párrafos, «Qué dice» y «Notas» pueden ser largos: que se lean enteros sin cortar.
- Se pueden abrir varios pasos a la vez. No hace falta recordar cuáles estaban abiertos al recargar.

### 3.3 Lista de pasos

- El progreso de la ficha (`progresoPasos`) cuenta los pasos con estado «Hecho».
- Encima de la lista, un interruptor «Ocultar hechos», que vale para todas las fichas mientras dura la sesión (`sessionStorage`).
- «+ Añadir paso» crea un paso solo con texto, como ahora.

---

## 4. Pasos con fecha en Planificación (`PlanificacionPage.tsx`)

Los pasos con `fecha` se ven en el calendario **sin crear ninguna `Tarea`**: el dato vive solo en el paso.

- En `rules.ts`, una función que devuelva los pasos con fecha y su ficha (`{ ficha, paso }[]`) y otra que los filtre por día o semana, como `tareasDelDia` y `tareasDeSemana`.
- **Semana y Mes:** salen junto a las tareas de ese día, con el color de Programación y un rótulo con el código del apartado: «B.5.1 · Quitar la cita del RD 1147/2011».
  - La casilla marca el paso como hecho.
  - Al pulsar el texto se abre un diálogo con el paso abierto (el mismo `PasoItem` de la sección 3) y un enlace «Ir al apartado», que lleva a Programación con esa ficha abierta. Para eso, `ProgramacionPage` puede leer el id de la ficha de la URL, por ejemplo `?ficha=<id>`.
  - Arrastrar el paso a otro día le cambia la `fecha`. Usa otro tipo de dato en el arrastre, por ejemplo `text/paso` con `fichaId:pasoId`.
- **Hasta junio:** los pasos cuentan en su semana como un chip pequeño con el código del apartado («B.5.1»). Si en una semana hay muchos de un mismo apartado, agrúpalos («B.5.1 ×3»).
- **Atrasado:** los pasos con fecha pasada que no estén hechos aparecen en la franja de atrasados, con «Pasar a hoy» y la casilla.
- El recuento «x de y hechas» de la semana incluye los pasos.
- `TareaDialog` no cambia.

---

## 5. «Añadir desde un archivo» con pasos completos (`src/application/anadir.ts`)

Amplía el formato sin romper lo que ya funciona (los archivos de ahora tienen que seguir cargando igual).

### 5.1 Encontrar o crear el apartado

- Una ficha del archivo puede identificarse por `"codigo"` además de por `"numero"`: `{ "kind": "apartado", "codigo": "B.3.1" }`. El código se compara sin distinguir mayúsculas ni espacios de más.
- Si no existe ningún apartado con ese código y la entrada trae `"titulo"`, se crea (en la vista previa: «Apartado nuevo: B.3.1 …»). Va detrás del apartado con el código anterior más cercano, o al final si no hay ninguno. Si no trae título, se ignora con un aviso, como ahora.
- `"ficha"` en las tareas también acepta `codigo`.

### 5.2 Pasos completos

Un paso puede ser un texto (como ahora) o un objeto:

```json
{
  "texto": "Quitar la cita del RD 1147/2011",
  "origenes": ["preparador"],
  "referencia": "comentario 12",
  "cita": "«Derogado por la nueva ley de FP» (sobre la cita del art. 8.6 del Real Decreto 1147/2011, en B.5. Metodología, punto 1).",
  "notas": "El RD 1147/2011 lo deroga el RD 659/2023, disposición derogatoria única, apartado 2.",
  "fecha": "2026-12-15",
  "estado": "sin_empezar",
  "porComprobar": false
}
```

- Solo `texto` es obligatorio. Los valores que no valgan (un origen desconocido, una fecha sin formato `AAAA-MM-DD`) se ignoran y salen como aviso en la vista previa.
- No se repiten pasos: si en esa ficha ya hay uno con el mismo texto, se cuenta como repetido y no se toca.
- Crea en `useCases.ts` un `anadirPaso` que acepte los campos opcionales, o una función nueva `anadirPasoCompleto`.
- La vista previa dice cuántos pasos nuevos van a cada apartado y cuántos tienen fecha.
- Actualiza `docs/formato-anadir.md` y `docs/ejemplo-anadir.json` con el formato nuevo.

### 5.3 Cómo pasar la hoja de la usuaria a este formato

La hoja está en Claude: <https://claude.ai/artifact/UrGgR8LRYc1wVmeipnP9BJ>, hoja «Cambios», filas 2–67. Columnas y cómo se convierten:

| Columna de la hoja | Campo |
| --- | --- |
| A. Apartado de mi índice | ficha por `codigo`: el código del principio («B.3.1 Tabla…» → `B.3.1`; «0. Introducción» → `Introducción`). Las filas de «0. Todo el documento» van a un apartado nuevo con código `General`, título «Todo el documento», que se crea al principio del índice. Si una fila nombra dos apartados («B.5.2 Actividades y B.5.3 Recursos»), va al primero y se menciona el segundo en las notas |
| B. Quién lo pide | `origenes`: Preparador → `preparador`; Orientaciones → `orientaciones`; Convocatoria → `convocatoria`; Criterios de evaluación de 2025 → `criterios`; Otras correcciones → `otras`; «Artículo 67» → `normativa`. Si nombra varios («Preparador y Orientaciones»), van todos |
| C. Comentario o página | `referencia`: un número solo → «comentario N»; lo demás, tal cual |
| D. Qué dice | `cita` |
| E. Qué hay que cambiar | `texto`. Si está vacía, `texto` es una frase corta e imperativa sacada de «Qué dice». Si empieza por «Comentario de la opositora», ese texto va a `notas` y `texto` es una frase corta con la acción |
| F. Cuándo | `fecha`: «Jueves 10/12/2026» → `2026-12-10` |
| G. Notas | `notas`. Si contiene «Sin comprobar», `porComprobar: true` y se quita esa frase del texto |
| H. Estado | `estado`: Pendiente → `sin_empezar`, En curso → `en_curso`, Hecho → `terminado` |

- `texto` debe caber en una línea (unas 12 palabras como mucho). El detalle va en la cita y en las notas.
- Guarda el resultado en `docs/correcciones-programacion.json` para que la usuaria lo cargue desde Ajustes → Añadir desde un archivo. Si no tienes acceso a la hoja, díselo y pídele que la descargue como CSV.

---

## 6. Copia para Claude en Drive (`src/application/contenidoDocumento.ts`)

- Los apartados salen con su código y por orden.
- Cada paso con estado («[Pendiente]», «[En curso]», «[Hecho]»), su texto y, si los tiene: quién lo pide, referencia, fecha, «sin comprobar», qué dice y notas (las notas con `textoHtml`).
- En la sección Planificación, una lista aparte, «Pasos con fecha», ordenada por fecha.

---

## 7. Comprobaciones antes de terminar

1. `npm run build` y `npm run lint` sin errores.
2. Con datos de antes (pasos con solo `texto` y `hecho`), la app abre igual y no pierde nada.
3. Cargar `docs/correcciones-programacion.json` en una copia de prueba: la vista previa es correcta, se pueden deshacer los cambios y no se duplica nada si se carga dos veces.
4. Si haces la opción B de la sección 2.3, pruébala con unos datos de prueba que tengan los 11 apartados viejos, con pasos, notas y una tarea relacionada.
5. Revisa en el navegador (el móvil también, en vertical) la ficha con pasos largos, y las vistas Semana, Mes y Hasta junio con pasos fechados.

## 8. Publicación

Cada push a `main` publica la web (`.github/workflows/deploy.yml`). Trabaja en una rama y no pases a `main` sin que la usuaria lo apruebe. Antes de que ella use la versión nueva con sus datos reales, recuérdale que haga una copia de seguridad (Ajustes → Copia de seguridad).
