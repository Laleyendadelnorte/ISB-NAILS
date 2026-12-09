# Flujo de trabajo del equipo

Dos personas (A y B) y agentes de apoyo. Todo cambio entra por PR revisado por la otra persona. Ningún agente aprueba ni fusiona su propio trabajo.

## Cómo se ve el trabajo del otro

GitHub muestra lo que cada persona sube con `git push`. Los archivos de tu disco **no** se actualizan solos: para traer lo que subió la otra persona hay que ejecutar `git fetch` y `git pull`.

## Primera vez

```bash
git clone https://github.com/Laleyendadelnorte/ISB-NAILS.git
cd ISB-NAILS
git switch develop
```

En Windows no hace falta tocar `core.autocrlf`: `.gitattributes` fija LF para todo el texto. Si ya tenías un clon anterior con CRLF, ejecuta una vez `git add --renormalize .` en una rama y revisa el resultado.

## Cada tarea

```bash
git fetch --all --prune
git switch develop
git pull --ff-only origin develop
git switch -c fix/sec-02-descripcion      # o feature/area-descripcion, chore/...
# cambios + tests
npm run format:check && npm run typecheck && npm test
git add ruta/al/archivo1 ruta/al/archivo2  # archivos concretos, nunca .env
git commit -m "fix(academia): descripcion breve"
git push -u origin fix/sec-02-descripcion
# abrir el PR hacia develop; pedir revisión a la otra persona; esperar el CI en verde
```

Mensajes de commit con *conventional commits*: `feat`, `fix`, `docs`, `test`, `build`, `ci`, `chore`, `refactor`, con el área entre paréntesis.

## Mantener una rama al día mientras se revisa

```bash
git fetch origin
git switch fix/sec-02-descripcion
git merge origin/develop          # en ramas compartidas, merge; nunca rebase de una rama ya publicada
# resolver conflictos, ejecutar los tests
git push
```

Una rama que solo has usado tú y que nadie ha revisado todavía puede rebasarse (`git rebase origin/develop`) y subirse con `git push --force-with-lease`. Nunca uses `--force` sobre `develop`, `main` ni una rama en la que trabaje otra persona.

## Conflictos

1. `git status` muestra los archivos en conflicto.
2. Edita cada archivo y deja la versión correcta (busca `<<<<<<<`, `=======`, `>>>>>>>`).
3. `git add` de esos archivos y `git commit` (o `git merge --continue`).
4. Ejecuta los tests antes de subir.
5. Si el conflicto toca código de la otra persona, resuélvelo con ella.

## Revisión

- PRs pequeños y de un solo tema; un PR de miles de líneas no se puede revisar.
- La persona revisora ejecuta la rama en local si el cambio afecta a seguridad, datos o migraciones.
- Una corrección de seguridad necesita un test que falle antes del cambio y pase después.
- Los hallazgos de seguridad y sus pruebas de explotación no se publican en issues ni en descripciones de PR si el repositorio es público.
