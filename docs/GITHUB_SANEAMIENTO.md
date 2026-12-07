# Saneamiento de GitHub

Estado comprobado el 2026-12-07. Lo que no se pudo comprobar figura como **NO_VERIFICADO**.

## 1. Estado del repositorio

| Elemento | Estado | Cómo se comprobó |
|---|---|---|
| `develop` | `d5b91249c564aa883958c7150ec82515fbff10aa` (8 commits sobre `main`) | `git ls-remote` |
| `main` | `a361212a83f49336bef41fab53181c5ae3bf50cf` (solo `README.md`) | `git ls-remote` |
| Visibilidad | No accesible sin autenticación (la web y la API devuelven 404); accesible con credenciales de Git | `curl` anónimo y `git ls-remote` sin y con credenciales |
| Rama predeterminada | NO_VERIFICADO (la API exige autenticación) | — |
| Protección de ramas / rulesets | NO_VERIFICADO | — |
| Permisos de la cuenta local (push, admin) | NO_VERIFICADO | `gh` sin sesión |
| Ejecuciones del CI | NO_VERIFICADO | — |
| Licencia | Sin archivo `LICENSE` | árbol de `develop` |

## 2. PR #1 (`develop` → `main`)

| Medida | Valor |
|---|---|
| Commits | 8 |
| Archivos | 146 |
| Líneas añadidas | 61.781 |
| De ellas, 4 JSON de Lighthouse en `docs/evidence/` | ≈ 41.000 (66 %) |
| Código de aplicación (`src/`) | 13.712 |
| Tests (`tests/`) | 1.181 |
| Base de datos (`database/`) | 434 |
| `package-lock.json` | 3.215 |
| Binarios | 2 fuentes `.woff2` y 5 imágenes de producto (procedencia en `public/images/PROVENANCE.md`) |

Escaneo de secretos por patrones sobre todo el historial (claves de nube, tokens de GitHub, Stripe y Slack, claves privadas, URLs de PostgreSQL con contraseña): solo aparecen la credencial efímera del CI (`ci-only-ephemeral`) y el archivo de ejemplo `.env.example`, cuyo contenido debe revisar una persona antes de abrir el repositorio al público.

### Recomendación: no fusionar el PR #1 en bloque

1. Fusionar primero en `develop`, mediante PRs pequeños y revisados, las correcciones de seguridad, el CI endurecido y la normalización de finales de línea.
2. Sacar del árbol los JSON de Lighthouse (subirlos como artefacto del CI o adjunto de release) en un PR aparte. El PR #1 baja a unas 20.000 líneas.
3. Revisar el PR #1 por áreas, con la lista de control de la plantilla de PR: base de datos y migraciones; autenticación y seguridad; comercio y checkout; academia; administración; interfaz.
4. Con el CI en verde y la aprobación de la otra persona del equipo, el titular del repositorio fusiona el PR #1. Ningún agente fusiona ni cambia la rama predeterminada.
5. Después, activar las reglas de la sección 3 en `main` y `develop`.

## 3. Reglas recomendadas para `main` y `develop`

Requieren permisos de administración (Settings → Rules → Rulesets). Estado: **NO_APLICADO**.

- Sin push directo; todo cambio entra por PR.
- Al menos 1 aprobación de una persona distinta del autor; las aprobaciones se descartan con nuevos commits.
- Check obligatorio: `verify` del workflow *Verify platform*, con la rama actualizada.
- Sin force push ni borrado de la rama.
- Conversaciones resueltas antes de fusionar.
- Activar *secret scanning* y *push protection* (Settings → Code security).
- Activar Dependabot alerts; `.github/dependabot.yml` ya propone actualizaciones semanales.

## 4. CODEOWNERS (pendiente)

El reparto acordado es A = base de datos, autenticación, identidad, permisos e infraestructura; B = interfaz, formularios, documentos, calidad e informes. El archivo `.github/CODEOWNERS` se creará cuando se confirmen los usuarios de GitHub de ambas personas: un usuario inexistente invalida la regla.

```
# Borrador: sustituir @usuario-a y @usuario-b
database/                @usuario-a
src/lib/server/          @usuario-a
.github/                 @usuario-a
src/app/                 @usuario-b
src/components/          @usuario-b
tests/e2e/               @usuario-b
```

## 5. Cambios de gobernanza incluidos en este PR

- `verify.yml`: permisos mínimos (`contents: read`), acciones fijadas por SHA, `persist-credentials: false`, concurrencia, tiempo máximo, `npm audit --audit-level=high` y `format:check`. `zizmor` pasa de 5 hallazgos (3 altos) a 0, y `actionlint` queda sin avisos.
- `dependabot.yml` para npm y GitHub Actions.
- Plantillas de PR y de issues.
- `docs/FLUJO_EQUIPO.md`: flujo de trabajo para dos personas.
