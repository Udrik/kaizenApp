# KAIZEN · Plataforma de crecimiento personal

Convierte objetivos ambiciosos en pequeñas acciones diarias. Basada en la filosofía japonesa
*kaizen* (改善, mejora continua): los grandes resultados se construyen con pequeñas mejoras constantes.

## Qué hace

- **Panel de inicio**: saludo, progreso del día, racha, cumplimiento semanal con comparación justa, siguiente paso, próximos hitos y actividad reciente.
- **Asistente de objetivos en 5 pasos**: qué, por qué, plazo, preguntas adaptadas a ese objetivo (las genera la IA) y plan.
- **Desglose del objetivo con IA**: plan jerárquico Objetivo → Fases → Hitos, hábitos y acciones. Editable antes y después de activarlo (añadir, borrar, cambiar frecuencia, dificultad, duración opcional, reordenar fases, regenerar). Sin IA, el plan se crea a mano.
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
| IA | Google Gemini (gratis) o Claude (de pago), salida estructurada validada con Zod (`src/lib/ai`, `src/app/api/plan`) |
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
    planner/        esquemas y cliente de generación
    ai/             instrucciones, proveedores y casos de uso de IA (servidor)
    supabase/       cliente y sincronización
supabase/migrations/0001_init.sql   esquema relacional con RLS
```

Las estadísticas no se almacenan: se calculan siempre a partir de los registros, así reflejan los datos reales.

### Generación de planes

1. La persona escribe el objetivo, el porqué y el plazo.
2. La IA hace 2-4 preguntas pensadas para ese objetivo concreto (no hay preguntas fijas de nivel ni de tiempo diario).
3. La IA genera el plan; la app valida la estructura y ajusta las semanas al plazo.
4. La persona lo revisa y edita antes de activarlo.

Los hábitos pueden no tener duración (p. ej. «beber un vaso de agua al despertar»). Sin IA configurada no se simula nada: la app lo indica y permite crear el plan a mano.

Las instrucciones del modelo están en `src/lib/ai/prompts.ts`. Cualquier cambio debe pasar la batería de pruebas:

```bash
GEMINI_API_KEY=... npm run eval:ia     # 8 objetivos variados → docs/evaluacion-ia.md
```

## Activar servicios externos

Copia `.env.example` como `.env.local`.

### IA (Google Gemini, gratis)
1. Entra en Google AI Studio → «Get API key» → «Create API key».
2. Define `GEMINI_API_KEY` en el servidor (en Vercel: Settings → Environment Variables) y vuelve a desplegar.
3. Comprueba el estado en Configuración → Integraciones (o `GET /api/plan`).

Modelo por defecto: `gemini-3.6-flash` (cámbialo con `GEMINI_MODEL`); si está saturado o sin cuota se prueban `gemini-flash-latest` y `gemini-3.5-flash` (`GEMINI_FALLBACK_MODELS`). Cada modelo tiene su propia cuota gratuita diaria (Gemini 3.8 Flash: 20 peticiones/día, según la respuesta de la propia API); crear un objetivo gasta 2.

Alternativa de pago: `ANTHROPIC_API_KEY` (Claude). Si hay dos claves, `AI_PROVIDER=gemini|anthropic` decide.

### Supabase (cuentas y sincronización)
1. Crea un proyecto en Supabase.
2. Ejecuta `supabase/migrations/0001_init.sql` en el SQL Editor.
3. Define `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. En Authentication → URL Configuration añade la URL de la app como *Site URL* / *Redirect URL*.

Con sesión iniciada, al entrar se descargan los datos remotos (o se suben los locales si la cuenta está vacía) y cada cambio se sube con 1,5 s de retardo. Sin Supabase todo funciona en local.

> La sincronización con Supabase está implementada pero **no se ha probado contra un proyecto real** en este entorno (no había credenciales). La parte local, el modo sin IA y todas las páginas sí se han probado en navegador.
