# KAIZEN · Plataforma de crecimiento personal

Convierte objetivos ambiciosos en pequeñas acciones diarias. Basada en la filosofía japonesa
*kaizen* (改善, mejora continua): los grandes resultados se construyen con pequeñas mejoras constantes.

## Qué hace

- **Panel de inicio**: saludo, progreso del día, racha, cumplimiento semanal con comparación justa, siguiente paso, próximos hitos y actividad reciente.
- **Asistente de objetivos en 6 pasos**: qué, por qué, plazo, tiempo diario, nivel actual y generación del plan.
- **Desglose del objetivo**: plan jerárquico Objetivo → Fases → Hitos, hábitos y acciones. Editable antes y después de activarlo (añadir, borrar, cambiar frecuencia, dificultad, duración, reordenar fases, suavizar o endurecer todo el plan, regenerar).
- **Hábitos diarios**: marcar y desmarcar con microanimación, registrar días anteriores, rachas por hábito, pausar, editar, eliminar con «Deshacer», historial individual.
- **Seguimiento por objetivo**: progreso total, fases, hitos, constancia de 30 días, evolución semanal y fecha estimada (sólo cuando hay datos suficientes).
- **Fases progresivas**: los hábitos de cada fase se activan al llegar a ella; al cerrarla eliges cuáles mantener.
- **Calendario** mensual de actividad con edición de cualquier día pasado.
- **Estadísticas** reales: cumplimiento, tendencia (media móvil 7 días), mapa de 6 meses, récords, día de la semana, tiempo invertido y progreso por objetivo.
- **Revisión semanal Kaizen**: resumen automático, sugerencias de ajuste (reducir lo que cuesta, subir poco a poco lo automático) aplicables con un clic, y reflexión guardada.
- **Modo claro / oscuro / sistema**, diseño específico para móvil (barra inferior, hojas inferiores), navegación por teclado y lector de pantalla.
- **Datos**: exportar e importar copia JSON, datos de ejemplo, borrado total.

## Puesta en marcha

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # producción
```

Requiere Node 20 o superior.

## Arquitectura

| Capa | Tecnología |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Estilos | Tailwind CSS v4 con tokens propios (`src/app/globals.css`) |
| Componentes | Primitivas estilo shadcn/ui sobre Radix (`src/components/ui`) |
| Iconos / gráficos | Lucide, Recharts |
| Estado y persistencia | Zustand + `localStorage` versionado (`src/lib/store`) |
| IA (opcional) | API de Anthropic, salida estructurada validada con Zod (`src/lib/ai`, `src/app/api/plan`) |
| Cuentas (opcional) | Supabase Auth + Postgres con RLS (`src/lib/supabase`, `supabase/migrations`) |

```
src/
  app/(app)/        páginas: inicio, objetivos, hábitos, calendario, estadísticas, revisión, configuración
  app/(auth)/login  acceso con Supabase
  app/api/plan      estado y generación de planes con IA
  components/       ui, layout, goals, habits, charts
  lib/
    types.ts        modelo de dominio (entidades normalizadas = tablas)
    store/          estado, acciones y persistencia
    stats.ts        cálculos derivados (rachas, cumplimiento, progreso, estimaciones)
    planner/        generador por plantillas + cliente de generación
    ai/             integración con el modelo de lenguaje (servidor)
    supabase/       cliente y sincronización
supabase/migrations/0001_init.sql   esquema relacional con RLS
```

Las estadísticas no se almacenan: se calculan siempre a partir de los registros, así reflejan los datos reales.

### Generación de planes

- **Plantillas Kaizen (por defecto, sin IA)**: detecta el tipo de objetivo (idiomas, programación, forma física, carrera, ahorro, lectura, negocio, escritura, música, bienestar, carrera profesional, relaciones o genérico), extrae cifras del texto (p. ej. «10.000 €», «24 libros») y escala los minutos al tiempo disponible: la fase 1 usa ~70 % del tiempo, la 2 ~85 % y la 3 el 100 %. La interfaz indica siempre que el plan viene de plantillas.
- **IA**: si el servidor tiene `ANTHROPIC_API_KEY`, el asistente ofrece generar el plan con Claude. Si no, la opción aparece desactivada y explicada. Nunca se simula.

## Activar servicios externos

Copia `.env.example` como `.env.local`.

### IA (Anthropic)
1. Crea una clave en la consola de Anthropic.
2. Define `ANTHROPIC_API_KEY` en el entorno del servidor y reinicia.
3. Comprueba el estado en Configuración → Integraciones (o `GET /api/plan`).

### Supabase (cuentas y sincronización)
1. Crea un proyecto en Supabase.
2. Ejecuta `supabase/migrations/0001_init.sql` en el SQL Editor.
3. Define `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. En Authentication → URL Configuration añade la URL de la app como *Site URL* / *Redirect URL*.

Con sesión iniciada, al entrar se descargan los datos remotos (o se suben los locales si la cuenta está vacía) y cada cambio se sube con 1,5 s de retardo. Sin Supabase todo funciona en local.

> La sincronización con Supabase está implementada pero **no se ha probado contra un proyecto real** en este entorno (no había credenciales). La parte local, la IA desactivada y todas las páginas sí se han probado en navegador.
