// Capa de dominio: tipos puros, sin dependencias de React ni del navegador.

export type Estado = 'sin_empezar' | 'en_curso' | 'terminado';

export const ESTADOS: Estado[] = ['sin_empezar', 'en_curso', 'terminado'];

export const ESTADO_LABEL: Record<Estado, string> = {
  sin_empezar: 'Sin empezar',
  en_curso: 'En curso',
  terminado: 'Terminado',
};

/** Tipos de ficha (tarjeta con su ficha de detalle). */
export type FichaKind = 'tema' | 'caso' | 'apartado' | 'unidad';

export const FICHA_PREFIX: Record<FichaKind, string> = {
  tema: 'Tema',
  caso: 'Caso',
  apartado: 'Apartado',
  unidad: 'UT',
};

/** «Tema 13», «Caso 2», «UT0» (las unidades de trabajo van sin espacio). */
export const etiquetaNumero = (kind: FichaKind, numero: number) => (kind === 'unidad' ? `UT${numero}` : `${FICHA_PREFIX[kind]} ${numero}`);

/** Etiquetas del estado en los pasos (como en la hoja de correcciones). */
export const ESTADO_PASO_LABEL: Record<Estado, string> = {
  sin_empezar: 'Pendiente',
  en_curso: 'En curso',
  terminado: 'Hecho',
};

/** Quién pide un cambio (un paso puede tener varios). */
export type OrigenPaso = 'preparador' | 'orientaciones' | 'convocatoria' | 'criterios' | 'normativa' | 'otras';

export const ORIGENES: OrigenPaso[] = ['preparador', 'orientaciones', 'convocatoria', 'criterios', 'normativa', 'otras'];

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
  /** Qué hay que hacer (una línea). */
  texto: string;
  /** Se mantiene por compatibilidad: siempre igual a (estado === 'terminado'). */
  hecho: boolean;
  estado?: Estado;
  /** Quién lo pide (puede ser más de uno). */
  origenes?: OrigenPaso[];
  /** «comentario 12», «pág. 22», «B.5, punto 5.6». */
  referencia?: string;
  /** Qué dice: texto literal del comentario o del documento. */
  cita?: string;
  /** Notas propias; mismo formato que las notas (**negrita**, viñetas «- »). */
  notas?: string;
  /** YYYY-MM-DD: cuándo hacerlo. */
  fecha?: string;
  /** «Sin comprobar»: el dato aún no se ha verificado en la norma o el documento. */
  porComprobar?: boolean;
}

/** Campos opcionales de un paso (todo menos id, texto y hecho). */
export type CamposPaso = Omit<Paso, 'id' | 'texto' | 'hecho'>;

export interface Enlace {
  id: string;
  titulo: string;
  url: string;
  /** true: es un esquema o imagen y se muestra dentro de la página. */
  mostrar?: boolean;
}

export interface Nota {
  id: string;
  texto: string;
  creada: string; // ISO datetime
  editada?: string;
}

export interface Ficha {
  id: string;
  kind: FichaKind;
  numero: number;
  /** Solo apartados: código del índice («Introducción», «A», «A.1», «B.3.1»…). Si existe, se muestra en lugar del número. */
  codigo?: string;
  titulo: string;
  estado: Estado;
  orden: number;
  pasos: Paso[];
  enlaces: Enlace[];
  notas: Nota[];
  /** Solo apartados: ya no está en el índice; se guarda con su contenido en «Sin colocar». */
  fueraDeIndice?: boolean;
}

/** Tipo de tarea del calendario. Determina su color. */
export type TareaTipo = 'tema' | 'caso' | 'programacion' | 'importante' | 'otro';

export const TAREA_TIPO_LABEL: Record<TareaTipo, string> = {
  tema: 'Tema',
  caso: 'Caso práctico',
  programacion: 'Programación',
  importante: 'Importante',
  otro: 'Otro',
};

export interface Tarea {
  id: string;
  titulo: string;
  tipo: TareaTipo;
  fecha: string; // YYYY-MM-DD
  hecha: boolean;
  fichaId?: string;
}

export type RequisitoGrupo = 'contenido' | 'formato';

export interface Requisito {
  id: string;
  grupo: RequisitoGrupo;
  texto: string;
  cumplido: boolean;
  orden: number;
}

export interface SeccionConvocatoria {
  id: string;
  titulo: string;
  texto: string;
  orden: number;
}

export interface Ajustes {
  tema: 'claro' | 'oscuro';
  /** Último día de estudio de contenido nuevo; después, repaso. */
  finEstudio: string; // YYYY-MM-DD
  /** Fecha aproximada del examen. */
  fechaExamen: string; // YYYY-MM-DD
}

/** Agregado raíz: todos los datos de la aplicación. */
/** Página de la sección Normativa: título, texto libre, esquemas y enlaces. */
export interface PaginaNormativa {
  id: string;
  titulo: string;
  texto: string; // mismo formato que las notas: **negrita** y "- " viñetas
  enlaces: Enlace[];
  orden: number;
  creada: string; // ISO datetime
  /** 'consulta': la página está en «Consulta» (Programación) y no en Normativa. */
  seccion?: 'consulta';
}

/** Documento que se consulta para hacer la programación (instrucciones, orientaciones…). */
export interface DocumentoConsulta {
  id: string;
  titulo: string;
  url: string;
  explicacion: string;
  orden: number;
}

export interface AppData {
  version: 1;
  fichas: Ficha[];
  normativa: PaginaNormativa[];
  documentos: DocumentoConsulta[];
  tareas: Tarea[];
  requisitos: Requisito[];
  convocatoria: SeccionConvocatoria[];
  ajustes: Ajustes;
  /** Enlaces que la usuaria añade a «Consulta» en Programación (páginas de la app, Drive, webs…). */
  consulta?: Enlace[];
}
