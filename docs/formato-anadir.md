# Cómo preparar un archivo para «Añadir desde un archivo»

La app (Ajustes → Añadir desde un archivo) suma lo que venga en el archivo a lo que ya hay. No borra ni cambia nada. Antes de añadir enseña una vista previa y guarda una copia para poder deshacer.

El archivo es un JSON con esta forma (todo es opcional salvo `"tipo"`):

```json
{
  "tipo": "oposicion-anadir",
  "fichas": [
    {
      "kind": "apartado",
      "codigo": "3.5.1",
      "titulo": "Principios y estrategias metodológicas",
      "pasos": [
        "Paso solo con texto",
        {
          "texto": "Quitar la cita del RD 1147/2011",
          "origenes": ["preparador"],
          "referencia": "comentario 12",
          "cita": "«Derogado por la nueva ley de FP»",
          "notas": "El RD 1147/2011 lo deroga el RD 659/2023.",
          "fecha": "2026-12-15",
          "estado": "sin_empezar",
          "porComprobar": false
        }
      ],
      "notas": ["**Título en negrita**\n- viñeta\n- otra viñeta"],
      "enlaces": [{ "titulo": "Nombre", "url": "https://..." }]
    },
    { "kind": "tema", "numero": 13, "pasos": ["Hacer el esquema"] }
  ],
  "tareas": [
    { "titulo": "Qué hay que hacer", "fecha": "2026-11-30", "tipo": "programacion", "ficha": { "kind": "apartado", "codigo": "3.5.1" } }
  ],
  "requisitos": [
    { "grupo": "contenido", "texto": "Texto del requisito" }
  ]
}
```

## Fichas

- `kind`: `tema`, `caso`, `apartado` (de la programación) o `unidad` (didáctica).
- Los apartados se buscan por `codigo` («1», «2», «3.3.1», «4»…). El código se compara sin distinguir mayúsculas ni espacios de más.
- Los temas, casos y unidades (y los apartados antiguos sin código) se buscan por `numero`, el número que se ve en la tarjeta.
- Si no hay ningún apartado con ese código y la ficha trae `titulo`, se crea: va detrás del apartado con el código anterior más cercano (por ejemplo, «B.5.5» detrás de «B.5.4»). Si no trae título, se ignora con un aviso.
- El código `General` («Todo el documento») va al principio del índice.

## Pasos

Un paso puede ser un texto o un objeto. En el objeto solo `texto` es obligatorio:

| Campo | Qué es |
| --- | --- |
| `texto` | Qué hay que hacer, en una línea (unas 12 palabras como mucho). |
| `origenes` | Quién lo pide, uno o varios: `preparador`, `orientaciones`, `convocatoria`, `criterios` (Criterios de evaluación 2025), `normativa`, `otras`. |
| `referencia` | Dónde está: «comentario 12», «pág. 22», «B.5, punto 5.6». |
| `cita` | Qué dice: el texto literal del comentario o del documento. |
| `notas` | Notas propias, con el mismo formato que las notas. |
| `fecha` | Cuándo hacerlo, `AAAA-MM-DD`. Los pasos con fecha salen en Planificación. |
| `estado` | `sin_empezar` (Pendiente), `en_curso` o `terminado` (Hecho). Si falta, Pendiente. |
| `porComprobar` | `true` si el dato aún no se ha verificado («Sin comprobar»). |

- Los valores que no valen (un origen desconocido, una fecha sin formato `AAAA-MM-DD`) se ignoran y salen como aviso en la vista previa; el resto del paso se añade.
- Si en esa ficha ya hay un paso con el mismo texto, cuenta como repetido y no se toca. Por eso, cargar el mismo archivo dos veces no duplica nada.
- La vista previa dice cuántos pasos nuevos van a cada ficha y cuántos tienen fecha.

## Tareas, requisitos y notas

- Tareas: `fecha` en formato `AAAA-MM-DD`. `tipo` (opcional): `tema`, `caso`, `programacion`, `importante` u `otro`; si se omite y hay `ficha`, se deduce. `ficha` (opcional) la relaciona con una tarjeta, por `codigo` o por `numero`.
- Requisitos: `grupo` es `contenido` o `formato`.
- Notas (y `cita` y `notas` de los pasos): `**texto**` es negrita y una línea que empieza por `- ` es una viñeta (dos espacios delante por cada nivel).
- No se repite nada que ya exista (mismo texto en la misma ficha, misma tarea el mismo día, mismo enlace).

Ejemplo completo: el archivo `ejemplo-anadir.json`, que está junto a este.
