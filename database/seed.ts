import { pool, rows, transaction } from '../src/lib/server/db';
import { hashPassword } from '../src/lib/server/security';
import { base32Decode, mfaKey, sealSecret } from '../src/lib/server/totp';
import { loadEnvironment } from './env';
loadEnvironment();
const regions = [
  {
    code: 'do',
    name: 'República Dominicana',
    locale: 'es-DO',
    currency: 'DOP',
    shipping: 25000,
    prices: [45000, 39000, 125000, 89000, 95000],
    coursePrice: 350000,
  },
  {
    code: 'us',
    name: 'United States',
    locale: 'en-US',
    currency: 'USD',
    shipping: 700,
    prices: [1400, 1200, 3200, 2800, 2600],
    coursePrice: 9900,
  },
  {
    code: 've',
    name: 'Venezuela',
    locale: 'es-VE',
    currency: 'VES',
    shipping: 50000,
    prices: [420000, 350000, 980000, 760000, 810000],
    coursePrice: 2400000,
  },
];
const catalog = [
  {
    slug: 'ultra-bond',
    name: 'Ultra Bond',
    nameEn: 'Ultra Bond',
    category: 'Líquidos',
    image: '/images/ultra-bond.jpg',
    size: '15 ml',
  },
  {
    slug: 'nail-prep',
    name: 'Nail Prep',
    nameEn: 'Nail Prep',
    category: 'Líquidos',
    image: '/images/nail-prep.jpg',
    size: '15 ml',
  },
  {
    slug: 'monomero-premium',
    name: 'Monómero Premium',
    nameEn: 'Premium Monomer',
    category: 'Líquidos',
    image: '/images/monomer.jpg',
    size: '120 ml',
  },
  {
    slug: 'acrygel',
    name: 'Acrygel',
    nameEn: 'Acrygel',
    category: 'Geles',
    image: '/images/acrygel.jpg',
    size: '30 g',
  },
  {
    slug: 'crystal-clear',
    name: 'Crystal Clear',
    nameEn: 'Crystal Clear',
    category: 'Polvos acrílicos',
    image: '/images/product-placeholder.svg',
    size: '30 g',
  },
];
async function seed() {
  await transaction(async (db) => {
    await db.query('SELECT pg_advisory_xact_lock(291118008)');
    for (const region of regions) {
      await db.query(
        'INSERT INTO markets(code,name,locale,currency,shipping_minor,tax_bps,contact_email) VALUES($1,$2,$3,$4,$5,0,$6) ON CONFLICT(code) DO NOTHING',
        [
          region.code,
          region.name,
          region.locale,
          region.currency,
          region.shipping,
          'demo@example.invalid',
        ],
      );
      for (const [index, item] of catalog.entries()) {
        const description =
          region.code === 'us'
            ? 'Demonstration catalog entry. Price, pack size, availability and stock are sample data, pending commercial confirmation. Product name is based on the public reference catalog.'
            : 'Ficha de demostración. Precio, presentación, disponibilidad e inventario son datos de ejemplo pendientes de confirmación comercial. Nombre basado en el catálogo público de referencia.';
        const [inserted] = await rows(
          db,
          'INSERT INTO products(market,slug,name,name_en,description,category,image,images,featured) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(market,slug) DO NOTHING RETURNING id',
          [
            region.code,
            item.slug,
            item.name,
            item.nameEn,
            description,
            region.code === 'us'
              ? index < 3
                ? 'Liquids'
                : index === 3
                  ? 'Gels'
                  : 'Acrylic powders'
              : item.category,
            item.image,
            JSON.stringify([item.image]),
            index < 3,
          ],
        );
        if (inserted) {
          const [variant] = await rows(
            db,
            'INSERT INTO variants(product_id,sku,name,size,price_minor,wholesale_price_minor,stock) VALUES($1,$2,$3,$4,$5,$6,24) RETURNING id',
            [
              inserted.id,
              'DEMO-' + region.code.toUpperCase() + '-' + item.slug.toUpperCase(),
              item.size + ' · demo',
              item.size,
              region.prices[index],
              Math.floor(region.prices[index] * 0.8),
            ],
          );
          await db.query(
            'INSERT INTO inventory_movements(market,variant_id,delta,reason) VALUES($1,$2,24,$3)',
            [region.code, variant.id, 'seed.demo_initial'],
          );
        }
      }
      await db.query(
        "INSERT INTO coupons(market,code,percent,max_uses) VALUES($1,'DEMO10',10,1000) ON CONFLICT(market,code) DO NOTHING",
        [region.code],
      );
      const english = region.code === 'us';
      for (let courseIndex = 0; courseIndex < 2; courseIndex++) {
        const courseSlug =
          courseIndex === 0 ? 'fundamentos-de-manicura' : 'introduccion-al-acrygel';
        const title = english
          ? courseIndex === 0
            ? 'Manicure foundations'
            : 'Introduction to Acrygel'
          : courseIndex === 0
            ? 'Fundamentos de manicura'
            : 'Introducción al Acrygel';
        const [created] = await rows(
          db,
          `INSERT INTO courses(market,slug,title,description,image,level,modality,duration,price_minor) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)
     ON CONFLICT(market,slug) DO NOTHING RETURNING id`,
          [
            region.code,
            courseSlug,
            title,
            english
              ? 'Demo course with sample lessons to explore the learning platform. This is not professional training or an accredited qualification.'
              : 'Curso de demostración con lecciones de ejemplo para explorar la plataforma. No constituye formación profesional ni una acreditación.',
            courseIndex === 0 ? '/images/nail-prep.jpg' : '/images/acrygel.jpg',
            english ? 'Introductory' : 'Inicial',
            english ? 'Online · demo' : 'Online · demo',
            english ? '4 sample lessons' : '4 lecciones de ejemplo',
            region.coursePrice + courseIndex * Math.round(region.coursePrice * 0.2),
          ],
        );
        if (created) {
          for (let moduleIndex = 0; moduleIndex < 2; moduleIndex++) {
            const [module] = await rows(
              db,
              'INSERT INTO course_modules(course_id,title,position) VALUES($1,$2,$3) RETURNING id',
              [
                created.id,
                english
                  ? moduleIndex === 0
                    ? 'Explore the platform'
                    : 'Practice and review'
                  : moduleIndex === 0
                    ? 'Explora la plataforma'
                    : 'Práctica y repaso',
                moduleIndex,
              ],
            );
            const titles = english
              ? [
                  ['Welcome and course navigation', 'Organizing your learning'],
                  ['Tracking progress', 'Course review and demonstration certificate'],
                ]
              : [
                  ['Bienvenida y navegación', 'Organiza tu aprendizaje'],
                  ['Registra tu progreso', 'Repaso y certificado de demostración'],
                ];
            for (let lessonIndex = 0; lessonIndex < 2; lessonIndex++) {
              const content = english
                ? `DEMONSTRATION LESSON\n\n${titles[moduleIndex][lessonIndex]}. This sample content explains the platform only. Open each lesson, read its text and mark it complete to save your progress. After all lessons are complete, a public demonstration certificate becomes available. Product techniques, safety protocols and professional instruction must be supplied and reviewed by the academy before commercial launch.`
                : `LECCIÓN DE DEMOSTRACIÓN\n\n${titles[moduleIndex][lessonIndex]}. Este contenido de ejemplo presenta únicamente el funcionamiento de la plataforma. Abre cada lección, lee el texto y márcala como completada para guardar tu progreso. Cuando termines todas las lecciones, podrás consultar un certificado público de demostración. La academia debe aportar y revisar las técnicas, protocolos e instrucción profesional antes del lanzamiento comercial.`;
              await db.query(
                'INSERT INTO lessons(module_id,title,content,position) VALUES($1,$2,$3,$4)',
                [module.id, titles[moduleIndex][lessonIndex], content, lessonIndex],
              );
            }
          }
        }
      }
    }
    if (process.env.SEED_ADMIN_PASSWORD) {
      if (process.env.SEED_ADMIN_PASSWORD.length < 12)
        throw new Error('SEED_ADMIN_PASSWORD must be at least 12 characters');
      const address = (process.env.SEED_ADMIN_EMAIL || 'admin@example.invalid')
        .trim()
        .toLowerCase();
      const existing = await rows(db, 'SELECT id FROM users WHERE email=$1', [address]);
      if (!existing.length) {
        const passwordHash = await hashPassword(process.env.SEED_ADMIN_PASSWORD);
        // Optional, for automated test environments: enrol the new administrator in TOTP with a
        // known secret. Without it the administrator enrols from the panel on first sign-in.
        const totp = process.env.SEED_ADMIN_TOTP_SECRET;
        const key = totp ? mfaKey() : null;
        if (totp && !key) throw new Error('SEED_ADMIN_TOTP_SECRET requires MFA_ENCRYPTION_KEY');
        await db.query(
          "INSERT INTO users(email,name,password_hash,role,market,totp_secret,totp_enabled_at) VALUES($1,$2,$3,'superadmin','do',$4,$5)",
          [
            address,
            'Administración de demostración',
            passwordHash,
            totp && key ? sealSecret(base32Decode(totp), key) : null,
            totp ? new Date() : null,
          ],
        );
        console.log('Seed administrator created from environment credentials.');
      } else
        console.log(
          'Existing administrator email retained; seed does not reset passwords or elevate accounts.',
        );
    } else console.log('SEED_ADMIN_PASSWORD absent: no administrator created.');
  });
  console.log(
    'Demo catalog ready: 3 independent markets, 15 products, 6 courses. Existing records and inventory were preserved.',
  );
}
seed()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : 'Seed failed');
    process.exitCode = 1;
  })
  .finally(() => pool().end());
