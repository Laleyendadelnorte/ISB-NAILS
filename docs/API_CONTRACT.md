# Contrato de integración (coordinación)
Todas las respuestas JSON. Errores `{error: string}` con HTTP apropiado. GET listas usa `{items: []}`. Mutaciones devuelven entidad envuelta según especificación. market siempre us|do|ve. Nombres de propiedades camelCase. Dinero integer minor units.
- GET /api/markets -> {items: Market[]} Market {code,name,locale,currency,shippingMinor,taxBps,demo,contactEmail}
- GET /api/products?market=do&q=&category=&sort= -> {items: Product[]} Product {id,slug,name,description,category,image,images:string[],priceMinor,currency,stock,featured,variants: Variant[]} Variant {id,sku,name,color,size,priceMinor,stock}. image local /images/*.
- GET /api/products/[slug]?market=do -> {product: Product}
- GET /api/courses?market=do -> {items: Course[]} Course {id,slug,title,description,image,level,modality,duration,priceMinor,currency,modules: [{id,title,lessons:[{id,title}]}]}
- GET /api/courses/[slug]?market=do -> {course: Course}
- POST /api/auth/register {name,email,password,market} -> {user}; POST /api/auth/login {email,password} -> {user}; POST /api/auth/logout {}; GET /api/auth/me -> {user: User|null}. User {id,name,email,role,market}.
- GET /api/cart?market=do -> {cart: Cart}; POST /api/cart {market,variantId,quantity} adds; PATCH /api/cart {market,variantId,quantity} sets, 0 removes. Cart {items:[{variantId,productId,name,image,variantName,priceMinor,quantity,stock}],subtotalMinor,currency}. Persist anonymous via HttpOnly cart cookie.
- POST /api/checkout {market,name,email,address:{line1,city,postalCode,country},coupon?,idempotencyKey} -> {order: Order}; Order {id,number,status,totalMinor,currency,market,createdAt,items}. TEST ONLY. Reject live mode absent provider. Server computes totals, locks inventory, validates coupon/address.
- GET /api/orders -> {items: Order[]} authenticated own.
- GET/POST /api/favorites?market=do POST {productId,market}; DELETE same body -> {items: Product[]}. authenticated or anonymous cookie persistent.
- POST /api/distributors/apply {market,businessName,name,email,phone,message} -> {application}; GET /api/distributors/me -> {application,account}; GET /api/distributors/catalog?market=do -> protected {items: Product[]}.
- POST /api/enrollments {courseId,market} -> {enrollment} demo assigned, authenticated. GET /api/learn -> {items: Enrollment[]} Enrollment {id,courseId,courseTitle,courseSlug,image,progress,completedAt,expiresAt,lessons:[{id,title,content,completed}],certificateId?}; POST /api/learn/progress {enrollmentId,lessonId} -> {enrollment}; GET /api/certificates/[id] -> public {certificate} demo labelled.
- POST /api/newsletter {email,market,consent:true}; POST /api/contact {name,email,market,message,consent:true}.
- GET /api/admin/overview?market=do (global superadmin optional all) -> {metrics:{orders,revenueMinor,customers,products,lowStock,distributors,enrollments},markets:[],activity:[],recentOrders:[]}. Multi-currency revenue NEVER summed into one currency.
- GET /api/admin/products?market=do -> {items}; POST /api/admin/products {market,name,nameEn,slug,category,description,image,priceMinor,stock,sku} -> {product}; PATCH /api/admin/products/[id] {market,name?,description?,priceMinor?,active?} -> {product}.
- POST /api/admin/inventory {market,variantId,delta,reason}; GET /api/admin/inventory?market=do -> {items: movements}
- GET /api/admin/orders?market=do -> {items}; PATCH /api/admin/orders/[id] {status} allowed transitions.
- GET /api/admin/distributors?market=do -> {items}; PATCH /api/admin/distributors/[id] {status:'approved'|'rejected',tier?}.
- GET /api/admin/courses?market=do -> {items}; POST /api/admin/courses {market,title,slug,description,priceMinor,modality,level,duration}; POST /api/admin/enrollments {email,courseId,market}; GET /api/admin/enrollments?market=do -> {items}.
- GET /api/admin/events?market=do -> {items}; GET /api/admin/audit?market=do -> {items}; GET /api/admin/settings?market=do -> {market}; PATCH same {market,shippingMinor,taxBps,contactEmail}.
Extend consistently and document any deviations immediately.
