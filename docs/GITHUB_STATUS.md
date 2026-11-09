# Control de versiones y sincronización

Repositorio único: https://github.com/Laleyendadelnorte/ISB-NAILS.git

Se inspeccionó antes de desarrollar: `main` apuntaba a `a361212` y contenía únicamente README.md. Se conservó ese archivo como base del README ampliado y se creó `develop` localmente. No se modificó `main`, no se utilizó force push ni se sustituyó el historial.

Al preparar esta entrega, `gh auth status` no dispone de autenticación. Se abrió un flujo oficial de dispositivo, pero terminó sin autorización completada (servicio finalizó con código 1: `context deadline exceeded`). Tener la URL de un repositorio no concede permiso de escritura. Por este motivo no se declara recibido ningún commit en GitHub ni se inventa una URL de Pull Request.

La rama local y su historial se incluyen en la entrega editable. Una vez autenticada una cuenta con acceso al repositorio:

```bash
gh auth status
gh auth setup-git
git fetch origin
git log --oneline --graph --all -12
# Revisar main/develop remotos antes de integrar nuevos cambios.
git push -u origin develop
git ls-remote origin refs/heads/develop
# Confirmar que el hash remoto coincide con git rev-parse HEAD.
gh pr create --base main --head develop --title "ISB Nails Global: plataforma regional de validación" --body-file docs/PULL_REQUEST.md
```

Si aparece trabajo remoto posterior, integrarlo conservando el historial antes del push. No hacer merge a main automáticamente. El archivo PULL_REQUEST.md contiene una descripción preparada para revisión, no un PR publicado.
