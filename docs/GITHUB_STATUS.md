# Control de versiones y sincronización

Sincronización confirmada el 9 de noviembre de 2026 mediante la cuenta GitHub autorizada `Laleyendadelnorte` y el flujo oficial de dispositivo.

- Repositorio único: https://github.com/Laleyendadelnorte/ISB-NAILS
- Rama publicada: https://github.com/Laleyendadelnorte/ISB-NAILS/tree/develop
- Pull Request abierto: https://github.com/Laleyendadelnorte/ISB-NAILS/pull/1
- Base: `main`; origen: `develop`. No se ha hecho merge.
- Commit de referencia publicado y preservado: `4f8703cd5965723ebd482a2f5076b37adcf7bf92`.
- `main` permanece en `a361212a83f49336bef41fab53181c5ae3bf50cf`, con su README inicial.

## Verificaciones de la publicación

El árbol local estaba limpio y `git fsck --full` no encontró errores. Se revisaron los 8 commits originales y los 146 archivos versionados, incluidos código, recursos, lockfile, tres migraciones, pruebas y documentación.

Gitleaks 8.30.1 examinó todo el historial original sin detectar secretos. Una comprobación adicional de los valores privados del entorno examinó 174 blobs sin coincidencias. Solo `.env.example` está versionado; contiene placeholders y campos privados vacíos. No hay copias de bases de datos ni archivos de sesión en el repositorio. Los correos del código usan dominios de prueba.

Se ejecutaron `git fetch origin` y `git push -u origin develop`, sin force push. La API de GitHub confirmó el commit de referencia y la igualdad de los 146 archivos mediante sus hashes de blob. El seguimiento de la rama quedó establecido en `origin/develop`.

Después del primer push se añadió únicamente un commit documental para actualizar README, este estado y la matriz de implementación con los enlaces confirmados. El código de aplicación, sus pruebas, dependencias y migraciones se conservan sin cambios respecto a `4f8703c`.

La aplicación publicada siguió respondiendo HTTP200. Esta operación de sincronización no modificó el despliegue ni consultó o alteró la base de datos persistente. Los resultados de pruebas anteriores siguen documentados en TEST_REPORT.md; no se presentan como una nueva ejecución de pruebas durante esta sincronización.

## Revisiones posteriores

Antes de próximos pushes, hacer fetch e inspeccionar cambios remotos. Mantener la rama main protegida por revisión. El merge del PR corresponde a una aprobación posterior del usuario. No reescribir el historial ni forzar pushes.
