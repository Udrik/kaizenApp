/**
 * Generador de planes por plantillas (sin IA).
 *
 * Detecta el dominio del objetivo por palabras clave y categoría, y construye
 * un plan en 3 fases con hitos medibles, hábitos pequeños y acciones concretas.
 * Escala los minutos al tiempo disponible y aplica el principio Kaizen de
 * empezar por debajo de la capacidad (70 % → 85 % → 100 %).
 */
import type {
  Category,
  Difficulty,
  Frequency,
  Level,
  PlanDraft,
  PlanHabitDraft,
  PlanInput,
  PlanPhaseDraft,
} from "../types";
import { uid } from "../utils";

/* ------------------------------------------------------------------ */

const DAILY: Frequency = { type: "daily", days: [] };
const WEEKDAYS: Frequency = { type: "weekdays", days: [] };
const days = (...d: number[]): Frequency => ({ type: "custom", days: d });
const SUNDAY = days(0);
const MWF = days(1, 3, 5);
const TT = days(2, 4);
const TTS = days(2, 4, 6);

interface HabitSpec {
  title: string | ((m: number) => string);
  description: string | ((m: number) => string);
  /** Peso relativo dentro del presupuesto diario de la fase */
  weight?: number;
  /** Minutos fijos (no escalan con el presupuesto) */
  fixed?: number;
  frequency?: Frequency;
  difficulty?: Difficulty;
}

interface PhaseSpec {
  title: string;
  description: string;
  milestones: (string | { title: string; description?: string })[];
  habits: HabitSpec[];
  actions: string[];
}

interface Ctx {
  input: PlanInput;
  text: string;
  level: Level;
  minutes: number;
  totalWeeks: number;
  months: number;
}

interface Template {
  id: string;
  match: (text: string, category: Category) => boolean;
  build: (ctx: Ctx) => PhaseSpec[];
  focus: (ctx: Ctx) => string;
}

/* ------------------------------------------------------------------
   Utilidades
------------------------------------------------------------------- */

function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

const has = (text: string, ...words: string[]) => words.some((w) => text.includes(w));

function roundMinutes(m: number) {
  if (m <= 3) return Math.max(2, Math.round(m));
  if (m < 12) return Math.round(m);
  return Math.round(m / 5) * 5;
}

const nf = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });
const eur = (n: number) => `${nf.format(Math.round(n))} €`;

function parseAmount(raw: string): number | null {
  const text = raw.toLowerCase();
  const re = /(\d{1,3}(?:[.\s]\d{3})+|\d+(?:,\d+)?)\s*(k|mil)?\s*(€|euros?|eur)?/g;
  let best: number | null = null;
  for (const m of text.matchAll(re)) {
    const n = parseFloat(m[1].replace(/[.\s]/g, "").replace(",", "."));
    if (!Number.isFinite(n)) continue;
    const value = m[2] ? n * 1000 : n;
    if (m[3] || m[2]) return value;
    if (value >= 100 && (best === null || value > best)) best = value;
  }
  return best;
}

function parseCount(text: string, nouns: string[]): number | null {
  for (const noun of nouns) {
    const m = text.match(new RegExp(`(\\d+)\\s*${noun}`));
    if (m) return parseInt(m[1], 10);
  }
  return null;
}

const LANGUAGES: [string[], string][] = [
  [["ingles", "english"], "inglés"],
  [["frances", "french"], "francés"],
  [["aleman", "german"], "alemán"],
  [["italiano"], "italiano"],
  [["portugues"], "portugués"],
  [["japones"], "japonés"],
  [["chino", "mandarin"], "chino"],
  [["coreano"], "coreano"],
  [["arabe"], "árabe"],
  [["ruso"], "ruso"],
  [["catalan"], "catalán"],
  [["euskera"], "euskera"],
  [["neerlandes", "holandes"], "neerlandés"],
];

const PROG_LANGS: [string[], string][] = [
  [["python"], "Python"],
  [["typescript"], "TypeScript"],
  [["javascript", " js"], "JavaScript"],
  [["react"], "React"],
  [["java "], "Java"],
  [["sql"], "SQL"],
  [["swift"], "Swift"],
  [["kotlin"], "Kotlin"],
  [["rust"], "Rust"],
  [["golang", " go "], "Go"],
  [["c#", "csharp"], "C#"],
  [["php"], "PHP"],
];

function pick(text: string, table: [string[], string][], fallback: string) {
  for (const [keys, name] of table) if (keys.some((k) => text.includes(k))) return name;
  return fallback;
}

/* ------------------------------------------------------------------
   Plantillas por dominio
------------------------------------------------------------------- */

const language: Template = {
  id: "language",
  match: (t) =>
    has(t, "idioma", "hablar ", "fluido", "fluidez", "b1", "b2", "c1", "toefl", "ielts", "first certificate") ||
    LANGUAGES.some(([k]) => k.some((w) => t.includes(w))),
  focus: (c) => `aprender ${pick(c.text, LANGUAGES, "el idioma")}`,
  build: (c) => {
    const lang = pick(c.text, LANGUAGES, "el idioma");
    const advanced = c.level === "advanced";
    const beginner = c.level === "beginner";
    return [
      {
        title: beginner ? "Construir una base" : advanced ? "Pulir la base" : "Consolidar la base",
        description: `Vocabulario esencial, gramática básica y oído para ${lang}. Sesiones cortas para crear el hábito sin esfuerzo.`,
        milestones: [
          { title: "300 palabras de uso frecuente aprendidas", description: "Medido con tu app o mazo de tarjetas." },
          { title: `Presentarte durante 1 minuto en ${lang} sin leer` },
        ],
        habits: [
          {
            title: (m) => `Aprender ${Math.max(3, Math.min(15, Math.round(m / 2)))} palabras nuevas`,
            description: "Tarjetas con repetición espaciada (Anki o similar). Repasa antes de añadir nuevas.",
            weight: 1,
            difficulty: 1,
          },
          {
            title: (m) => `Estudiar gramática ${m} min`,
            description: "Un solo punto gramatical por sesión, con 5 frases de ejemplo propias.",
            weight: 1.2,
            frequency: WEEKDAYS,
            difficulty: 2,
          },
          {
            title: (m) => `Escuchar ${m} min de ${lang}`,
            description: "Podcast para estudiantes o canciones con letra. Vale en el transporte.",
            weight: 0.8,
            difficulty: 1,
          },
        ],
        actions: [
          "Instalar una app de tarjetas y crear tu mazo",
          `Hacer una prueba de nivel gratuita de ${lang} y anotar el resultado`,
          "Elegir un podcast para estudiantes y suscribirte",
        ],
      },
      {
        title: "Mejorar la comprensión",
        description: "Más exposición real: vídeo, lectura y escucha activa con contenido que te interese.",
        milestones: [
          { title: "Ver un capítulo de una serie sin subtítulos en tu idioma" },
          { title: "Leer un artículo corto entendiendo la idea principal" },
          { title: "1.000 palabras en tu vocabulario activo" },
        ],
        habits: [
          {
            title: (m) => `Ver ${m} min de contenido en ${lang}`,
            description: "Con subtítulos en el propio idioma. Apunta 3 expresiones nuevas.",
            weight: 1.3,
            difficulty: 2,
          },
          {
            title: "Leer un texto breve",
            description: "Una noticia, un post o una página de libro graduado. Subraya lo que no entiendas.",
            weight: 0.9,
            frequency: WEEKDAYS,
            difficulty: 2,
          },
          {
            title: (m) => `Repasar vocabulario ${m} min`,
            description: "Sólo repaso de tarjetas pendientes: mantiene lo aprendido.",
            weight: 0.6,
            difficulty: 1,
          },
        ],
        actions: ["Elegir una serie para ver con subtítulos en el idioma", "Conseguir un libro graduado de tu nivel"],
      },
      {
        title: "Mejorar la comunicación",
        description: "Producir: hablar y escribir con regularidad para ganar fluidez y confianza.",
        milestones: [
          { title: "Mantener una conversación de 15 minutos" },
          { title: "Escribir un texto de 250 palabras con correcciones aplicadas" },
          { title: c.input.outcome ? `Resultado final: ${c.input.outcome}` : "Repetir la prueba de nivel y comparar" },
        ],
        habits: [
          {
            title: (m) => `Hablar ${m} min en ${lang}`,
            description: "Intercambio de idiomas, profesor online o hablar en voz alta grabándote.",
            weight: 1.2,
            frequency: TTS,
            difficulty: 3,
          },
          {
            title: "Escribir un pequeño texto",
            description: "5-8 frases sobre tu día. Corrígelo con un nativo, profesor o herramienta.",
            weight: 0.8,
            frequency: MWF,
            difficulty: 2,
          },
          {
            title: (m) => `Escucha activa ${m} min`,
            description: "Escucha un fragmento, pausa y repite en voz alta (shadowing).",
            weight: 0.8,
            difficulty: 2,
          },
        ],
        actions: ["Reservar tu primera sesión de conversación", "Unirte a un intercambio de idiomas local u online"],
      },
    ];
  },
};

const programming: Template = {
  id: "programming",
  match: (t) =>
    has(t, "program", "codigo", "desarroll", "software", "web ", "frontend", "backend", "full stack", "app ") ||
    PROG_LANGS.some(([k]) => k.some((w) => t.includes(w))),
  focus: (c) => `aprender ${pick(c.text, PROG_LANGS, "programación")}`,
  build: (c) => {
    const tech = pick(c.text, PROG_LANGS, "tu lenguaje elegido");
    return [
      {
        title: c.level === "beginner" ? "Fundamentos" : "Repaso de fundamentos",
        description: `Sintaxis, variables, condicionales, bucles y funciones en ${tech}. Practicar a diario aunque sea poco.`,
        milestones: [
          { title: "Completar la sección de fundamentos de un curso" },
          { title: "Resolver 20 ejercicios básicos", description: "Plataforma tipo Exercism, Codewars o similar." },
        ],
        habits: [
          {
            title: (m) => `Seguir el curso ${m} min`,
            description: "Una lección por sesión. Escribe el código tú mismo, no lo copies.",
            weight: 1.4,
            frequency: WEEKDAYS,
            difficulty: 2,
          },
          {
            title: "Resolver 1 ejercicio",
            description: "Un ejercicio pequeño de lógica. Si te atascas 15 min, mira la solución y repítelo mañana.",
            weight: 0.8,
            difficulty: 2,
          },
          {
            title: "Anotar 1 concepto aprendido",
            description: "Una línea en tu cuaderno de aprendizaje: qué es y un ejemplo.",
            fixed: 3,
            difficulty: 1,
          },
        ],
        actions: [
          `Instalar el entorno de desarrollo para ${tech}`,
          "Elegir un curso y bloquearlo como recurso principal",
          "Crear una cuenta en GitHub",
        ],
      },
      {
        title: "Proyectos guiados",
        description: "Aplicar lo aprendido en proyectos pequeños y completos, con control de versiones.",
        milestones: [
          { title: "Primer proyecto pequeño terminado y subido a GitHub" },
          { title: "Usar Git a diario: 30 commits" },
          { title: "Segundo proyecto con una API o base de datos" },
        ],
        habits: [
          {
            title: (m) => `Programar en tu proyecto ${m} min`,
            description: "Define antes de empezar una tarea de 1 sola cosa (p. ej. «añadir botón de borrar»).",
            weight: 1.6,
            frequency: WEEKDAYS,
            difficulty: 2,
          },
          {
            title: "Hacer commit con mensaje claro",
            description: "Aunque el avance sea pequeño: registra el progreso.",
            fixed: 2,
            frequency: WEEKDAYS,
            difficulty: 1,
          },
          {
            title: (m) => `Leer código o documentación ${m} min`,
            description: "Documentación oficial o código de un proyecto open source.",
            weight: 0.6,
            frequency: TT,
            difficulty: 2,
          },
        ],
        actions: ["Elegir 2 ideas de proyecto sencillas", "Aprender los 6 comandos básicos de Git"],
      },
      {
        title: "Proyecto propio y portfolio",
        description: "Un proyecto con valor real que puedas enseñar, y hábito de aprendizaje autónomo.",
        milestones: [
          { title: "Proyecto final publicado online" },
          { title: "README con capturas y explicación técnica" },
          { title: c.input.outcome ? `Resultado final: ${c.input.outcome}` : "Explicar tu proyecto en 5 minutos a otra persona" },
        ],
        habits: [
          {
            title: (m) => `Construir tu proyecto ${m} min`,
            description: "Trabaja sobre la lista de tareas priorizada. Termina el día dejando escrita la siguiente.",
            weight: 1.6,
            difficulty: 3,
          },
          {
            title: "Revisar y refactorizar 1 función",
            description: "Mejora nombres, elimina duplicados, añade un test si puedes.",
            weight: 0.6,
            frequency: TTS,
            difficulty: 2,
          },
        ],
        actions: ["Definir el alcance mínimo del proyecto final (máx. 5 funcionalidades)", "Desplegar el proyecto en un hosting gratuito"],
      },
    ];
  },
};

const fitness: Template = {
  id: "fitness",
  match: (t, cat) =>
    has(t, "fisico", "peso", "kilo", "kg", "adelgaz", "muscul", "gimnasio", "gym", "correr", "running", "maraton", "km", "forma fisica", "abdominal", "fuerza", "entrenar") ||
    (cat === "health" && !has(t, "dormir", "meditar", "estres", "ansiedad")),
  focus: (c) => (isRunning(c.text) ? "mejorar en la carrera" : "mejorar tu forma física"),
  build: (c) => {
    const run = isRunning(c.text);
    const beginner = c.level === "beginner";
    const km = parseCount(c.text, ["km", "kilometros"]);
    if (run) {
      return [
        {
          title: "Adaptación",
          description: "Crear el hábito de moverte sin lesionarte. Correr suave y alternar con caminar.",
          milestones: [
            { title: beginner ? "Correr 10 minutos seguidos" : "Correr 30 minutos seguidos a ritmo cómodo" },
            { title: "3 semanas seguidas con 3 sesiones" },
          ],
          habits: [
            {
              title: (m) => `${beginner ? "Caminar y trotar" : "Rodaje suave"} ${Math.max(15, m)} min`,
              description: beginner ? "Alterna 1 min trotando / 2 min caminando. Debes poder hablar." : "Ritmo conversacional.",
              weight: 2,
              frequency: TTS,
              difficulty: 2,
            },
            {
              title: "Movilidad y estiramientos 5 min",
              description: "Caderas, gemelos e isquiotibiales tras cada sesión o al despertar.",
              fixed: 5,
              difficulty: 1,
            },
            { title: "Dar 7.000 pasos", description: "Usa el contador del móvil. Sube por escaleras cuando puedas.", fixed: 0, difficulty: 1 },
          ],
          actions: ["Conseguir zapatillas adecuadas para correr", "Registrar tu tiempo actual en 2 km"],
        },
        {
          title: "Progresión",
          description: "Aumentar el volumen como máximo un 10 % por semana y añadir fuerza para prevenir lesiones.",
          milestones: [{ title: `Correr ${km ? Math.max(5, Math.round(km / 2)) : 5} km sin parar` }, { title: "Mejorar 1 min tu tiempo en 2 km" }],
          habits: [
            {
              title: (m) => `Rodaje ${Math.max(20, m)} min`,
              description: "Aumenta 5 min cada semana si terminas la sesión con energía.",
              weight: 2,
              frequency: TTS,
              difficulty: 2,
            },
            {
              title: (m) => `Fuerza para corredores ${Math.min(20, Math.max(10, m))} min`,
              description: "Sentadillas, zancadas, puente de glúteo y plancha. 3 series.",
              weight: 1,
              frequency: days(1, 5),
              difficulty: 2,
            },
          ],
          actions: ["Planificar una ruta fija de 5 km"],
        },
        {
          title: "Consolidación",
          description: "Tirada larga semanal, ritmo y preparación del objetivo final.",
          milestones: [
            { title: km ? `Completar ${km} km` : "Completar tu distancia objetivo" },
            { title: c.input.outcome ? `Resultado final: ${c.input.outcome}` : "Participar en una carrera popular" },
          ],
          habits: [
            { title: (m) => `Rodaje ${Math.max(25, m)} min`, description: "Ritmo cómodo.", weight: 1.5, frequency: TT, difficulty: 2 },
            { title: "Tirada larga", description: "La sesión más larga de la semana, a ritmo suave.", fixed: 50, frequency: days(6), difficulty: 3 },
            { title: "Movilidad 10 min", description: "Rutina completa de estiramientos.", fixed: 10, frequency: days(0, 3), difficulty: 1 },
          ],
          actions: ["Inscribirte en una carrera popular", "Planificar la semana previa: descanso y alimentación"],
        },
      ];
    }
    const lose = has(c.text, "adelgaz", "perder", "peso", "kilo", "kg", "grasa");
    return [
      {
        title: "Base y hábitos",
        description: "Moverte a diario, aprender la técnica básica y ordenar la alimentación con cambios mínimos.",
        milestones: [
          { title: "Completar 12 sesiones de fuerza" },
          { title: lose ? "Registrar peso y perímetro de cintura cada semana durante 4 semanas" : "Hacer 10 flexiones seguidas (o desde rodillas)" },
        ],
        habits: [
          {
            title: (m) => `Rutina de fuerza ${Math.max(15, m)} min`,
            description: "Cuerpo completo: sentadilla, flexión, remo, puente y plancha. Técnica antes que peso.",
            weight: 2,
            frequency: MWF,
            difficulty: 2,
          },
          { title: "Caminar 20 min", description: "Paseo a paso vivo. Puede ser ida o vuelta del trabajo.", fixed: 20, frequency: TTS, difficulty: 1 },
          { title: "Beber 2 litros de agua", description: "Ten una botella siempre a la vista.", fixed: 0, difficulty: 1 },
          ...(lose
            ? [{ title: "Verdura en comida y cena", description: "Media ración de verdura en cada plato principal.", fixed: 0, difficulty: 1 as Difficulty }]
            : []),
        ],
        actions: ["Medir tu punto de partida: peso, cintura y una foto", "Elegir una rutina de cuerpo completo de 3 días"],
      },
      {
        title: "Progresión",
        description: "Sobrecarga progresiva: más repeticiones, peso o series cada semana.",
        milestones: [
          { title: "Aumentar un 20 % las cargas o repeticiones iniciales" },
          { title: lose ? "Perder el primer 3 % del peso inicial" : "Completar 24 sesiones de fuerza" },
        ],
        habits: [
          {
            title: (m) => `Entrenamiento de fuerza ${Math.max(25, m)} min`,
            description: "Anota pesos y repeticiones. Sube cuando completes todas las series con buena técnica.",
            weight: 2,
            frequency: days(1, 3, 5),
            difficulty: 3,
          },
          { title: (m) => `Cardio ${Math.max(20, Math.round(m * 0.8))} min`, description: "Bici, carrera suave o elíptica.", weight: 1, frequency: TT, difficulty: 2 },
          { title: "Proteína en cada comida", description: "Huevos, legumbres, lácteos, carne o pescado.", fixed: 0, difficulty: 1 },
        ],
        actions: ["Preparar una lista de la compra semanal tipo"],
      },
      {
        title: "Consolidación",
        description: "Mantener el sistema que funciona y afinar hacia tu resultado concreto.",
        milestones: [
          { title: "8 semanas seguidas con al menos 3 entrenamientos" },
          { title: c.input.outcome ? `Resultado final: ${c.input.outcome}` : "Repetir la medición inicial y comparar" },
        ],
        habits: [
          { title: (m) => `Entrenamiento ${Math.max(30, m)} min`, description: "Rutina dividida o cuerpo completo según progreso.", weight: 2, frequency: days(1, 2, 4, 5), difficulty: 3 },
          { title: "Dormir 7 horas", description: "Acostarte a una hora fija. La recuperación también es entrenamiento.", fixed: 0, difficulty: 2 },
        ],
        actions: ["Revisar la rutina con un profesional o comunidad"],
      },
    ];
  },
};

function isRunning(t: string) {
  return has(t, "correr", "running", "maraton", "km", "carrera", "trail", "10k", "5k");
}

const savings: Template = {
  id: "savings",
  match: (t, cat) => has(t, "ahorr", "€", "euro", "deuda", "invert", "presupuesto", "dinero") || cat === "finance",
  focus: () => "mejorar tus finanzas",
  build: (c) => {
    const amount = parseAmount(c.input.title + " " + c.input.outcome + " " + c.input.description);
    const months = Math.max(1, c.months);
    const monthly = amount ? amount / months : null;
    const debt = has(c.text, "deuda", "prestamo", "tarjeta");
    const goalLabel = amount ? eur(amount) : "tu objetivo";
    return [
      {
        title: "Claridad financiera",
        description: "Saber exactamente cuánto entra, cuánto sale y en qué. Sin esto, cualquier plan es una suposición.",
        milestones: [
          { title: "Un mes completo de gastos registrados" },
          { title: "Presupuesto mensual escrito con categorías y límites" },
          ...(monthly ? [{ title: `Primer mes ahorrando ${eur(monthly)}` }] : []),
        ],
        habits: [
          { title: "Registrar los gastos del día", description: "2 minutos por la noche en una app o una hoja de cálculo.", fixed: 3, difficulty: 1 },
          { title: "Revisión semanal del presupuesto", description: "Compara lo gastado con lo previsto en cada categoría.", fixed: 15, frequency: SUNDAY, difficulty: 2 },
          { title: "Regla de las 48 horas", description: "Antes de una compra no planificada de más de 30 €, espera 48 h.", fixed: 0, difficulty: 2 },
        ],
        actions: [
          "Descargar los movimientos de los últimos 3 meses y clasificarlos",
          "Abrir una cuenta separada para el ahorro",
          monthly ? `Programar una transferencia automática de ${eur(monthly)} el día de cobro` : "Programar una transferencia automática el día de cobro",
        ],
      },
      {
        title: debt ? "Reducir deudas y gastos" : "Optimizar gastos",
        description: "Recortar gastos fijos y variables que no aportan, sin sacrificar lo que de verdad importa.",
        milestones: [
          { title: "Reducir un 10 % los gastos variables" },
          { title: amount ? `${eur(amount * 0.25)} ahorrados (25 %)` : "Fondo de emergencia de 1 mes de gastos" },
          ...(amount ? [{ title: `${eur(amount * 0.5)} ahorrados (50 %)` }] : []),
        ],
        habits: [
          { title: "Registrar los gastos del día", description: "Mantener el registro diario.", fixed: 3, difficulty: 1 },
          { title: "Revisar 1 gasto fijo", description: "Seguros, suscripciones, tarifas: compara y negocia uno cada semana.", fixed: 20, frequency: days(6), difficulty: 2 },
          { title: "Cocinar en casa", description: "Prepara la comida del día siguiente para evitar comer fuera.", fixed: 0, frequency: WEEKDAYS, difficulty: 2 },
        ],
        actions: ["Cancelar las suscripciones que no hayas usado en 30 días", "Pedir presupuesto de otra compañía de luz, móvil o seguro"],
      },
      {
        title: "Acelerar y consolidar",
        description: "Aumentar la tasa de ahorro y blindar el sistema para que funcione en piloto automático.",
        milestones: [
          { title: amount ? `${eur(amount * 0.75)} ahorrados (75 %)` : "Tasa de ahorro del 15 % de tus ingresos" },
          { title: c.input.outcome ? `Resultado final: ${c.input.outcome}` : `Objetivo conseguido: ${goalLabel}` },
        ],
        habits: [
          { title: "Revisión semanal del presupuesto", description: "Ajusta límites según lo aprendido.", fixed: 15, frequency: SUNDAY, difficulty: 2 },
          { title: "Aprender finanzas personales 10 min", description: "Un capítulo de un libro o un artículo sobre ahorro e inversión.", fixed: 10, frequency: TTS, difficulty: 1 },
        ],
        actions: ["Subir la transferencia automática un 5 %", "Destinar cualquier ingreso extra al objetivo en cuanto llegue"],
      },
    ];
  },
};

const reading: Template = {
  id: "reading",
  match: (t) => has(t, "leer", "libro", "lectura"),
  focus: () => "leer más",
  build: (c) => {
    const books = parseCount(c.text, ["libros", "libro"]) ?? Math.max(4, Math.round(c.months * 1.5));
    const pagesDay = Math.max(5, Math.round((books * 280) / Math.max(30, c.totalWeeks * 7)));
    const q = (f: number) => Math.max(1, Math.round(books * f));
    return [
      {
        title: "Crear el hábito lector",
        description: "Leer un poco cada día, siempre a la misma hora y en el mismo sitio.",
        milestones: [{ title: `${q(0.25)} ${q(0.25) === 1 ? "libro terminado" : "libros terminados"}` }, { title: "21 días seguidos leyendo" }],
        habits: [
          { title: `Leer ${Math.max(5, Math.round(pagesDay * 0.7))} páginas`, description: "Ancla la lectura a algo diario: después del café o antes de dormir.", weight: 1, difficulty: 1 },
          { title: "Anotar 1 idea del día", description: "Una frase sobre lo leído en tu cuaderno o en el móvil.", fixed: 2, frequency: WEEKDAYS, difficulty: 1 },
        ],
        actions: [`Elegir los primeros ${Math.min(5, books)} libros de tu lista`, "Dejar el libro siempre visible (mesilla o bolso)"],
      },
      {
        title: "Ritmo constante",
        description: "Alcanzar el ritmo necesario para cumplir tu objetivo anual.",
        milestones: [{ title: `${q(0.5)} libros terminados` }, { title: `${q(0.75)} libros terminados` }],
        habits: [
          { title: `Leer ${pagesDay} páginas`, description: "Si un libro no te engancha en 50 páginas, cámbialo.", weight: 1, difficulty: 2 },
          { title: "Resumen de libro terminado", description: "5 líneas: idea principal, lo que aplicarás y valoración.", fixed: 10, frequency: SUNDAY, difficulty: 1 },
        ],
        actions: ["Activar un servicio de préstamo digital de tu biblioteca"],
      },
      {
        title: "Lectura profunda",
        description: "Mantener el ritmo y sacar más partido a lo que lees.",
        milestones: [{ title: c.input.outcome ? `Resultado final: ${c.input.outcome}` : `${books} libros terminados` }],
        habits: [
          { title: `Leer ${Math.round(pagesDay * 1.1)} páginas`, description: "Alterna géneros para mantener la motivación.", weight: 1, difficulty: 2 },
          { title: "Compartir una recomendación", description: "Cuéntale a alguien un libro que te haya aportado.", fixed: 5, frequency: days(6), difficulty: 1 },
        ],
        actions: ["Preparar la lista de lectura del año siguiente"],
      },
    ];
  },
};

const business: Template = {
  id: "business",
  match: (t) => has(t, "negocio", "empresa", "emprend", "startup", "clientes", "rentable", "vender", "ingresos", "facturar", "freelance", "tienda online"),
  focus: () => "crear un negocio",
  build: (c) => [
    {
      title: "Validar el problema",
      description: "Antes de construir, confirmar que hay personas con un problema real dispuestas a pagar.",
      milestones: [
        { title: "10 entrevistas con clientes potenciales" },
        { title: "Propuesta de valor escrita en una frase" },
        { title: "Primeras 3 personas interesadas en pagar" },
      ],
      habits: [
        { title: "Contactar con 2 clientes potenciales", description: "Mensaje personalizado pidiendo 15 minutos de conversación.", weight: 0.8, frequency: WEEKDAYS, difficulty: 3 },
        { title: (m) => `Investigar mercado ${m} min`, description: "Competidores, precios y dónde se reúnen tus clientes.", weight: 1, frequency: WEEKDAYS, difficulty: 2 },
        { title: "Anotar aprendizajes del día", description: "Qué has descubierto y qué hipótesis cambia.", fixed: 5, frequency: WEEKDAYS, difficulty: 1 },
      ],
      actions: ["Escribir tu hipótesis: cliente, problema y solución", "Preparar un guion de entrevista de 5 preguntas"],
    },
    {
      title: "Producto mínimo y primeras ventas",
      description: "Lanzar la versión más simple que resuelva el problema y conseguir los primeros ingresos.",
      milestones: [{ title: "Producto mínimo lanzado" }, { title: "Primera venta" }, { title: "10 clientes de pago" }],
      habits: [
        { title: (m) => `Construir el producto ${m} min`, description: "Una tarea concreta del backlog por sesión.", weight: 1.5, frequency: WEEKDAYS, difficulty: 3 },
        { title: "1 acción de venta", description: "Una llamada, un mensaje o una publicación orientada a vender.", weight: 0.7, frequency: WEEKDAYS, difficulty: 3 },
        { title: "Revisión semanal de métricas", description: "Contactos, conversiones, ventas e ingresos.", fixed: 20, frequency: days(5), difficulty: 2 },
      ],
      actions: ["Crear una página de aterrizaje con forma de pago", "Definir tu precio inicial"],
    },
    {
      title: "Rentabilidad",
      description: "Sistematizar la captación y mejorar márgenes hasta que el negocio sea rentable.",
      milestones: [{ title: "Ingresos que cubren los costes del mes" }, { title: c.input.outcome ? `Resultado final: ${c.input.outcome}` : "3 meses seguidos con beneficios" }],
      habits: [
        { title: (m) => `Trabajo en captación ${m} min`, description: "Contenido, alianzas o anuncios: el canal que mejor funcione.", weight: 1.2, frequency: WEEKDAYS, difficulty: 3 },
        { title: "Hablar con 1 cliente", description: "Pide feedback y detecta oportunidades de mejora.", weight: 0.5, frequency: TT, difficulty: 2 },
        { title: "Revisión semanal de métricas", description: "Ingresos, costes y margen.", fixed: 20, frequency: days(5), difficulty: 2 },
      ],
      actions: ["Documentar el proceso de venta paso a paso", "Calcular el coste de adquisición de cliente"],
    },
  ],
};

const writing: Template = {
  id: "writing",
  match: (t) => has(t, "escribir", "novela", "blog", "escritura", "publicar un libro"),
  focus: () => "escribir",
  build: (c) => [
    {
      title: "Hábito de escritura",
      description: "Escribir cada día, aunque sean pocas palabras. La constancia antes que la calidad.",
      milestones: [{ title: "10.000 palabras escritas" }, { title: "Esquema completo del proyecto" }],
      habits: [
        { title: (m) => `Escribir ${Math.max(100, m * 15)} palabras`, description: "Sin editar. Sólo avanzar.", weight: 1.5, difficulty: 2 },
        { title: "Leer 10 páginas del género", description: "Lee como escritor: fíjate en estructura y estilo.", fixed: 10, frequency: TTS, difficulty: 1 },
      ],
      actions: ["Definir la idea en un párrafo", "Elegir hora y lugar fijo para escribir"],
    },
    {
      title: "Primer borrador",
      description: "Completar el borrador entero, sin perfeccionismo.",
      milestones: [{ title: "Mitad del borrador" }, { title: "Borrador completo" }],
      habits: [
        { title: (m) => `Escribir ${Math.max(200, m * 18)} palabras`, description: "Continúa donde lo dejaste ayer.", weight: 1.6, difficulty: 3 },
        { title: "Planificar la sesión de mañana", description: "Una línea con lo que escribirás.", fixed: 2, difficulty: 1 },
      ],
      actions: ["Compartir un capítulo con un lector de confianza"],
    },
    {
      title: "Revisión y publicación",
      description: "Reescribir, pedir feedback y publicar.",
      milestones: [{ title: "Segunda versión revisada" }, { title: c.input.outcome ? `Resultado final: ${c.input.outcome}` : "Texto publicado" }],
      habits: [
        { title: (m) => `Revisar ${m} min`, description: "Un capítulo o sección por sesión.", weight: 1.5, frequency: WEEKDAYS, difficulty: 2 },
        { title: "Aplicar 1 comentario de feedback", description: "Elige el más importante.", fixed: 15, frequency: days(6), difficulty: 2 },
      ],
      actions: ["Elegir plataforma o editorial", "Preparar la portada o presentación"],
    },
  ],
};

const music: Template = {
  id: "music",
  match: (t) => has(t, "guitarra", "piano", "instrumento", "cantar", "bateria", "ukelele", "violin", "musica"),
  focus: () => "aprender música",
  build: (c) => [
    {
      title: "Fundamentos técnicos",
      description: "Postura, primeros acordes o escalas y lectura básica.",
      milestones: [{ title: "Tocar 4 acordes o escalas básicas con limpieza" }, { title: "Primera canción completa" }],
      habits: [
        { title: (m) => `Práctica técnica ${m} min`, description: "Ejercicios lentos con metrónomo. Mejor poco y bien.", weight: 1.3, difficulty: 2 },
        { title: "Escuchar activamente 1 canción", description: "Identifica ritmo, estructura e instrumentos.", fixed: 4, difficulty: 1 },
      ],
      actions: ["Afinar el instrumento y descargar un metrónomo", "Elegir un método o curso"],
    },
    {
      title: "Repertorio",
      description: "Aprender canciones completas que te motiven.",
      milestones: [{ title: "3 canciones completas" }, { title: "Tocar a 80 bpm sin errores" }],
      habits: [
        { title: (m) => `Practicar repertorio ${m} min`, description: "Divide la canción en secciones.", weight: 1.3, difficulty: 2 },
        { title: "Calentamiento 5 min", description: "Escalas o ejercicios de dedos.", fixed: 5, difficulty: 1 },
      ],
      actions: ["Hacer una lista de 5 canciones objetivo"],
    },
    {
      title: "Interpretación",
      description: "Tocar con soltura y compartirlo.",
      milestones: [{ title: "Grabarte tocando una canción entera" }, { title: c.input.outcome ? `Resultado final: ${c.input.outcome}` : "Tocar delante de alguien" }],
      habits: [
        { title: (m) => `Práctica ${m} min`, description: "Combina técnica y repertorio.", weight: 1.3, difficulty: 3 },
        { title: "Grabarte y escucharte", description: "Detecta 1 cosa a mejorar.", fixed: 10, frequency: days(6), difficulty: 2 },
      ],
      actions: ["Buscar un grupo, profesor o jam session"],
    },
  ],
};

const wellbeing: Template = {
  id: "wellbeing",
  match: (t) => has(t, "meditar", "meditacion", "estres", "ansiedad", "dormir", "descansar", "mindfulness", "bienestar"),
  focus: () => "mejorar tu bienestar",
  build: (c) => [
    {
      title: "Pequeñas pausas",
      description: "Introducir prácticas breves de calma en momentos fijos del día.",
      milestones: [{ title: "14 días seguidos meditando" }, { title: "Identificar tus 3 principales fuentes de estrés" }],
      habits: [
        { title: (m) => `Meditar ${Math.min(10, Math.max(3, Math.round(m / 3)))} min`, description: "Respiración consciente, sentado, al despertar.", weight: 1, difficulty: 1 },
        { title: "Sin pantallas 30 min antes de dormir", description: "Deja el móvil fuera del dormitorio.", fixed: 0, difficulty: 2 },
        { title: "Escribir 3 cosas buenas del día", description: "Diario breve por la noche.", fixed: 3, difficulty: 1 },
      ],
      actions: ["Elegir una app o audio de meditación guiada", "Fijar tu hora de dormir"],
    },
    {
      title: "Rutinas estables",
      description: "Consolidar sueño, movimiento y descanso mental.",
      milestones: [{ title: "Dormir 7 h al menos 5 noches por semana" }, { title: "Meditar 30 sesiones" }],
      habits: [
        { title: (m) => `Meditar ${Math.min(15, Math.max(5, Math.round(m / 2)))} min`, description: "Alterna guiada y en silencio.", weight: 1, difficulty: 2 },
        { title: "Paseo de 15 min al aire libre", description: "Sin auriculares.", fixed: 15, frequency: WEEKDAYS, difficulty: 1 },
      ],
      actions: ["Preparar el dormitorio: oscuridad, temperatura y silencio"],
    },
    {
      title: "Autonomía",
      description: "Que las prácticas sean parte natural de tu día.",
      milestones: [{ title: c.input.outcome ? `Resultado final: ${c.input.outcome}` : "Valorar tu bienestar 1-10 y comparar con el inicio" }],
      habits: [
        { title: (m) => `Meditar ${Math.min(20, Math.max(8, Math.round(m / 2)))} min`, description: "A tu ritmo.", weight: 1, difficulty: 2 },
        { title: "Revisión semanal de energía", description: "Qué te ha dado y qué te ha quitado energía.", fixed: 10, frequency: SUNDAY, difficulty: 1 },
      ],
      actions: ["Diseñar tu rutina ideal de mañana y noche"],
    },
  ],
};

const career: Template = {
  id: "career",
  match: (t, cat) => has(t, "trabajo", "empleo", "ascenso", "entrevista", "linkedin", "curriculum", "cv ", "promocion", "certificacion") || cat === "career",
  focus: () => "avanzar en tu carrera",
  build: (c) => [
    {
      title: "Diagnóstico y posicionamiento",
      description: "Saber dónde estás, qué te falta y cómo te presentas.",
      milestones: [{ title: "Lista de 3 habilidades clave a mejorar" }, { title: "CV y perfil profesional actualizados" }],
      habits: [
        { title: (m) => `Formación ${m} min`, description: "Curso o libro sobre la habilidad prioritaria.", weight: 1.3, frequency: WEEKDAYS, difficulty: 2 },
        { title: "Anotar 1 logro del día", description: "Registro de resultados para tu CV o evaluación.", fixed: 3, frequency: WEEKDAYS, difficulty: 1 },
      ],
      actions: ["Pedir feedback a tu responsable o a 2 compañeros", "Analizar 5 ofertas o perfiles del puesto al que aspiras"],
    },
    {
      title: "Desarrollo y visibilidad",
      description: "Mejorar habilidades y hacer visible tu trabajo.",
      milestones: [{ title: "Terminar un curso o certificación" }, { title: "10 conversaciones de networking" }],
      habits: [
        { title: (m) => `Practicar la habilidad clave ${m} min`, description: "Aplícala en un proyecto real.", weight: 1.3, frequency: WEEKDAYS, difficulty: 2 },
        { title: "Contactar con 1 profesional", description: "Mensaje breve y personalizado.", fixed: 10, frequency: TT, difficulty: 2 },
      ],
      actions: ["Publicar un caso o aprendizaje en tu red profesional"],
    },
    {
      title: "Dar el salto",
      description: "Postular, negociar o presentar tu candidatura.",
      milestones: [{ title: "5 candidaturas o propuestas enviadas" }, { title: c.input.outcome ? `Resultado final: ${c.input.outcome}` : "Conseguir el nuevo puesto" }],
      habits: [
        { title: (m) => `Preparar entrevistas ${m} min`, description: "Respuestas con método STAR y simulacros.", weight: 1.2, frequency: WEEKDAYS, difficulty: 3 },
        { title: "Revisión semanal de candidaturas", description: "Estado, próximos pasos y seguimiento.", fixed: 15, frequency: days(5), difficulty: 1 },
      ],
      actions: ["Preparar tu argumento de valor y rango salarial"],
    },
  ],
};

const relationships: Template = {
  id: "relationships",
  match: (t, cat) => cat === "relationships" || has(t, "pareja", "amigos", "familia", "relacion", "conocer gente"),
  focus: () => "cuidar tus relaciones",
  build: (c) => [
    {
      title: "Atención consciente",
      description: "Pequeños gestos diarios de presencia y contacto.",
      milestones: [{ title: "Lista de 5 personas importantes a cuidar" }, { title: "2 semanas con contacto semanal con cada una" }],
      habits: [
        { title: "Enviar un mensaje sincero", description: "A alguien de tu lista: pregunta, agradece o comparte algo.", fixed: 5, difficulty: 1 },
        { title: "Conversación sin móvil 15 min", description: "Con tu pareja, familia o amigos. Escucha activa.", fixed: 15, frequency: WEEKDAYS, difficulty: 2 },
      ],
      actions: ["Escribir tu lista de personas importantes", "Anotar fechas importantes en el calendario"],
    },
    {
      title: "Tiempo de calidad",
      description: "Planes compartidos y conversaciones más profundas.",
      milestones: [{ title: "4 planes compartidos" }],
      habits: [
        { title: "Llamada o encuentro", description: "Una llamada o café con alguien de tu lista.", fixed: 30, frequency: days(3, 6), difficulty: 2 },
        { title: "Gesto de agradecimiento", description: "Reconoce algo concreto que alguien haya hecho.", fixed: 3, difficulty: 1 },
      ],
      actions: ["Organizar un plan con un grupo de amigos"],
    },
    {
      title: "Relaciones sólidas",
      description: "Rituales estables que mantengan la conexión.",
      milestones: [{ title: c.input.outcome ? `Resultado final: ${c.input.outcome}` : "Ritual semanal estable con las personas clave" }],
      habits: [{ title: "Ritual semanal compartido", description: "Comida, paseo o actividad fija.", fixed: 60, frequency: SUNDAY, difficulty: 2 }],
      actions: ["Proponer un ritual fijo semanal o mensual"],
    },
  ],
};

/** Plantilla genérica: estructura sólida para cualquier objetivo. */
const generic: Template = {
  id: "generic",
  match: () => true,
  focus: (c) => c.input.title.toLowerCase(),
  build: (c) => [
    {
      title: "Claridad y primeros pasos",
      description: "Definir qué significa exactamente conseguirlo y empezar con pasos muy pequeños.",
      milestones: [
        { title: "Resultado medible definido", description: "Qué, cuánto y para cuándo." },
        { title: "Lista de las 10 primeras tareas" },
      ],
      habits: [
        { title: (m) => `Trabajar en el objetivo ${m} min`, description: "Elige una sola tarea de tu lista y trabaja con temporizador.", weight: 1.4, frequency: WEEKDAYS, difficulty: 2 },
        { title: "Anotar avance y siguiente paso", description: "Dos líneas: qué hiciste hoy y qué harás mañana.", fixed: 2, frequency: WEEKDAYS, difficulty: 1 },
      ],
      actions: ["Escribir por qué este objetivo es importante para ti", "Identificar el primer obstáculo y cómo evitarlo", "Bloquear en tu calendario la hora diaria"],
    },
    {
      title: "Avance constante",
      description: "Acumular progreso visible con sesiones regulares.",
      milestones: [{ title: "Primer resultado tangible" }, { title: "Mitad del camino" }],
      habits: [
        { title: (m) => `Sesión de trabajo ${m} min`, description: "Una tarea concreta y terminada por sesión.", weight: 1.5, frequency: WEEKDAYS, difficulty: 2 },
        { title: "Revisión semanal", description: "Qué ha funcionado, qué no y qué cambias.", fixed: 15, frequency: SUNDAY, difficulty: 1 },
      ],
      actions: ["Pedir consejo a alguien que ya lo haya conseguido"],
    },
    {
      title: "Consolidación",
      description: "Rematar y asegurar el resultado final.",
      milestones: [{ title: c.input.outcome ? `Resultado final: ${c.input.outcome}` : "Objetivo conseguido" }],
      habits: [
        { title: (m) => `Sesión de trabajo ${m} min`, description: "Prioriza lo que más acerca al resultado.", weight: 1.5, frequency: WEEKDAYS, difficulty: 3 },
        { title: "Revisión semanal", description: "Ajusta el plan con lo aprendido.", fixed: 15, frequency: SUNDAY, difficulty: 1 },
      ],
      actions: ["Preparar cómo mantener el resultado una vez conseguido"],
    },
  ],
};

const TEMPLATES: Template[] = [
  language,
  programming,
  reading,
  writing,
  music,
  wellbeing,
  savings,
  business,
  fitness,
  career,
  relationships,
  generic,
];

/* ------------------------------------------------------------------
   Escalado y ensamblado
------------------------------------------------------------------- */

const PHASE_LOAD = [0.7, 0.85, 1];

export function splitWeeks(total: number): number[] {
  const t = Math.max(3, Math.round(total));
  const a = Math.max(1, Math.round(t * 0.25));
  const b = Math.max(1, Math.round(t * 0.35));
  return [a, b, Math.max(1, t - a - b)];
}

function scaleHabits(specs: HabitSpec[], budget: number): PlanHabitDraft[] {
  // Los hábitos diarios/laborables comparten el presupuesto diario.
  // Los de pocos días a la semana pueden ser más largos (se reparte por semana).
  const fixedDaily = specs
    .filter((s) => s.fixed !== undefined && (s.frequency?.type ?? "daily") !== "custom")
    .reduce((a, s) => a + (s.fixed ?? 0), 0);
  const flexible = specs.filter((s) => s.fixed === undefined);
  const weightSum = flexible.reduce((a, s) => a + (s.weight ?? 1), 0) || 1;
  const pool = Math.max(5, budget - fixedDaily);

  return specs.map((s) => {
    let minutes: number;
    if (s.fixed !== undefined) {
      minutes = s.fixed;
    } else {
      const share = (pool * (s.weight ?? 1)) / weightSum;
      const f = s.frequency ?? DAILY;
      const perWeek = f.type === "daily" ? 7 : f.type === "weekdays" ? 5 : Math.max(1, f.days.length);
      // Concentra el tiempo semanal en menos días, con un tope razonable.
      const boost = Math.min(2, 5 / perWeek);
      minutes = roundMinutes(Math.max(2, share * (perWeek < 5 ? boost : 1)));
    }
    const title = typeof s.title === "function" ? s.title(minutes) : s.title;
    const description = typeof s.description === "function" ? s.description(minutes) : s.description;
    return {
      key: uid(),
      title,
      description,
      // hábitos sin duración explícita (p. ej. "beber agua") cuentan como 1 min
      minutes: Math.max(1, minutes),
      frequency: s.frequency ?? DAILY,
      difficulty: s.difficulty ?? 2,
    };
  });
}

export function detectTemplate(input: Pick<PlanInput, "title" | "description" | "outcome" | "category">) {
  const text = ` ${normalize(`${input.title} ${input.description} ${input.outcome}`)} `;
  return TEMPLATES.find((t) => t.match(text, input.category)) ?? generic;
}

export function generateTemplatePlan(input: PlanInput): PlanDraft {
  const text = ` ${normalize(`${input.title} ${input.description} ${input.outcome}`)} `;
  const template = TEMPLATES.find((t) => t.match(text, input.category)) ?? generic;
  const ctx: Ctx = {
    input,
    text,
    level: input.level,
    minutes: input.dailyMinutes,
    totalWeeks: input.totalWeeks,
    months: Math.max(1, Math.round(input.totalWeeks / 4.345)),
  };
  const weeks = splitWeeks(input.totalWeeks);
  const specs = template.build(ctx);

  const phases: PlanPhaseDraft[] = specs.map((p, i) => ({
    key: uid(),
    title: p.title,
    description: p.description,
    durationWeeks: weeks[i] ?? 2,
    milestones: p.milestones.map((m) => (typeof m === "string" ? { title: m } : m)).map((m) => ({ key: uid(), ...m })),
    habits: scaleHabits(p.habits, input.dailyMinutes * (PHASE_LOAD[i] ?? 1)),
    actions: p.actions.map((title) => ({ key: uid(), title })),
  }));

  const firstDaily = Math.round(dailyLoad(phases[0]));
  const summary =
    `Plan de ${input.totalWeeks} semanas en ${phases.length} fases para ${template.focus(ctx)}. ` +
    `Empiezas con unos ${firstDaily} min al día, por debajo de tus ${input.dailyMinutes} min disponibles, ` +
    `para que empezar cueste poco; la carga sube de forma gradual en cada fase.`;

  return { summary, source: "template", phases };
}

/** Minutos medios por día de una fase (según frecuencia semanal). */
export function dailyLoad(phase: Pick<PlanPhaseDraft, "habits">): number {
  return phase.habits.reduce((acc, h) => {
    const perWeek = h.frequency.type === "daily" ? 7 : h.frequency.type === "weekdays" ? 5 : h.frequency.days.length;
    return acc + (h.minutes * perWeek) / 7;
  }, 0);
}

/** Ajusta todas las duraciones del plan (p. ej. ×0.75 para suavizar). */
export function scalePlan(plan: PlanDraft, factor: number): PlanDraft {
  return {
    ...plan,
    phases: plan.phases.map((p) => ({
      ...p,
      habits: p.habits.map((h) => ({
        ...h,
        minutes: Math.max(1, h.minutes <= 3 ? h.minutes : roundMinutes(h.minutes * factor)),
        title: h.title.replace(/(\d+)\s*min\b/, (_, n) => `${Math.max(1, roundMinutes(parseInt(n, 10) * factor))} min`),
      })),
    })),
  };
}

const TEMPLATE_CATEGORY: Record<string, Category | null> = {
  language: "learning",
  programming: "learning",
  reading: "personal",
  writing: "projects",
  music: "learning",
  wellbeing: "health",
  savings: "finance",
  business: "projects",
  fitness: "health",
  career: "career",
  relationships: "relationships",
  generic: null,
};

/** Sugerencia de categoría a partir del texto del objetivo. */
export function suggestCategory(title: string): Category | null {
  if (title.trim().length < 4) return null;
  const text = ` ${normalize(title)} `;
  // "other" evita que la categoría actual condicione la detección
  const t = TEMPLATES.find((tpl) => tpl.id !== "generic" && tpl.match(text, "other"));
  return t ? TEMPLATE_CATEGORY[t.id] : null;
}
