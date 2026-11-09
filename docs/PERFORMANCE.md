# Rendimiento medido — 9 de noviembre de 2026

## Método

Lighthouse sobre el build de producción servido en `https://isb-global-28c8x2b.solid.site/do`, Chromium 156.0.8078.79, máquina de pruebas Linux 4 GB y relay de Solid. Perfil móvil predeterminado y preset desktop, ejecuciones secuenciales sin build ni otra suite de navegador simultánea. Las métricas incluyen las condiciones de esta infraestructura; no son un benchmark mundial ni datos de usuarios reales.

| Medida | Móvil, ejecución final | Escritorio, ejecución final |
| --- | ---: | ---: |
| Rendimiento Lighthouse | 74/100 | 100/100 |
| Accesibilidad Lighthouse | 100/100 | 100/100 |
| Buenas prácticas | 96/100 | 96/100 |
| SEO | 69/100 | 69/100 |
| LCP | 2.623 ms | 577 ms |
| FCP | 962 ms | 292 ms |
| CLS | 0 | 0 |
| Total Blocking Time (TBT) | 1.083 ms | 35 ms |
| Speed Index | 1.968 ms | 655 ms |

Los puntos son separadores de miles. El LCP móvil final equivale a **2,62 segundos**. El objetivo de hasta 2,5 segundos no se considera alcanzado. El TBT móvil requiere trabajo adicional; **TBT no es INP**. No existe muestra RUM para calcular INP ni percentiles75 por dispositivo. Un Lighthouse de accesibilidad100 no certifica WCAG completo. SEO se ve afectado por la exclusión deliberada de indexación de esta instalación de prueba.

## Evidencia y correcciones

La primera medición móvil dio rendimiento74, LCP2,82s, CLS0 y TBT961ms. Una ejecución intermedia tras optimizar recursos dio rendimiento76, LCP2,92s y TBT790ms. No se selecciona el mejor resultado como si fuera garantía: la tabla muestra el build final y los valores varían entre ejecuciones.

La primera medición desktop encontró CLS0,553 por el footer durante el montaje de contenido. Se retiró una frontera Suspense vacía del inicio y se reservó altura mínima del área principal. La nueva ejecución desktop dio CLS0. Los informes anteriores se conservan para que la corrección sea revisable.

Implementado: fuentes WOFF2 variables locales (una descarga por familia, sin duplicados de peso), precarga de tipografías críticas, prioridad de imagen hero, imágenes de producto con Next Image y tamaños responsivos, carga diferida secundaria, CSS reducido en lugar de bibliotecas de animación pesadas, navegación sin precarga especulativa masiva, skeletons reales y movimiento reducido. El contenido de producto/curso y sitemap usa datos persistentes; no se cachean datos privados de compradores.

El trabajo pendiente prioritario es reducir hidratación y JavaScript del área pública, ampliar renderizado de contenido de catálogo en servidor y evaluar caché pública con invalidación adecuada. Debe repetirse el benchmark con varios dispositivos/redes y tráfico representativo antes de asumir los objetivos de producción.

## Reproducción

```bash
lighthouse https://<dominio>/do --chrome-path=/usr/bin/chromium \
  --chrome-flags="--headless --no-sandbox" --output=json \
  --output-path=mobile.json --only-categories=performance,accessibility,best-practices,seo
# Añadir --preset=desktop para escritorio.
```

El entorno Solid usó además su relay SOCKS local. Informes completos: `docs/evidence/lighthouse-mobile.json` y `lighthouse-desktop.json`. La revisión de seguridad del navegador, los objetivos Core Web Vitals y la accesibilidad integral permanecen sujetos a sus propias pruebas; no se deducen de una única puntuación.
