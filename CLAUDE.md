# CLAUDE.md — Pequeños Exploradores

@AGENTS.md

## Contexto específico para Claude Code

- **Estado:** scaffolding, sistema de diseño, infraestructura de audio/catálogo los juegos de animales y de frutas la persistencia en `localStorage` y la PWA offline ([docs/PWA.md](docs/PWA.md)) (clave `pequenos-exploradores:save`) hechos ([docs/PERSISTENCE-REPORT.md](docs/PERSISTENCE-REPORT.md)). Memoria, desbloqueos, maestría, pegatinas y puerta de adultos siguen sin implementar: no los hagas hasta que se pida esa fase ([docs/ROADMAP.md](docs/ROADMAP.md)). Usa **pnpm**.
- **UI/UX (obligatorio):** antes de crear o cambiar cualquier pantalla, consulta [docs/UX-UI.md](docs/UX-UI.md) — paleta oficial (§5.1), tipografía Nunito ExtraBold / Fredoka (§5.2) — y las 10 maquetas de [docs/vistas/](docs/vistas/) (§13). Prevalecen sobre otros documentos en los puntos C1–C12 de UX-UI §13.2; no uses colores fuera de la paleta.
- **Idioma:** responde y documenta en español. Identificadores de código y claves de contenido en inglés (`cow`, `apple`), tal como define el [ASSET-MANIFEST](docs/ASSET-MANIFEST.md).
- **Librerías:** usa Context7 para consultar la documentación vigente de React, Vite, Phaser, Zustand, Tailwind, Zod y `vite-plugin-pwa` antes de escribir o actualizar código que dependa de su API. Fija las versiones resultantes en F0.
- **Planifica antes de editar** si el cambio afecta a más de un módulo o a un documento de diseño; resume el plan en pocas líneas.
- **Docs primero:** si una petición contradice un documento, señálalo y propón actualizar el documento en lugar de divergir.
- **Datos y privacidad:** ante cualquier duda sobre si algo recoge información del niño, la respuesta por defecto es **no lo hagas**.
- **Git:** no crees commits, ramas ni PRs salvo petición explícita.
- **Verificación:** al terminar, ejecuta los comandos de AGENTS.md §6 que apliquen y reporta resultados reales.
- **Contenido infantil:** cualquier texto de voz nuevo debe seguir las reglas de [GDD §8](docs/GDD.md) y [ASSET-MANIFEST §6](docs/ASSET-MANIFEST.md) (frases cortas, positivas, sin «mal»/«error»).
- **Memoria de trabajo:** al cerrar una fase, actualiza el estado en [docs/ROADMAP.md](docs/ROADMAP.md) y la sección «Estado» de este archivo.
