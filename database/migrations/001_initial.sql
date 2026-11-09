CREATE TABLE markets (
 code text PRIMARY KEY CHECK (code IN ('us','do','ve')), name text NOT NULL,
 locale text NOT NULL, currency char(3) NOT NULL, shipping_minor integer NOT NULL DEFAULT 0 CHECK(shipping_minor >= 0),
 tax_bps integer NOT NULL DEFAULT 0 CHECK(tax_bps BETWEEN 0 AND 10000), contact_email text NOT NULL, demo boolean NOT NULL DEFAULT true
);
CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text NOT NULL UNIQUE CHECK(email = lower(email)),
 name text NOT NULL, password_hash text NOT NULL,
 role text NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','distributor','regional_admin','superadmin','academy_manager','warehouse','catalog_manager','order_manager','instructor','sales_support')),
 market text NOT NULL REFERENCES markets(code), active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_expiry_idx ON sessions(expires_at);
CREATE TABLE rate_limits (key text PRIMARY KEY, count integer NOT NULL DEFAULT 1, reset_at timestamptz NOT NULL);
CREATE TABLE products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), market text NOT NULL REFERENCES markets(code), slug text NOT NULL,
 name text NOT NULL, name_en text, description text NOT NULL, category text NOT NULL,
 image text NOT NULL, images jsonb NOT NULL DEFAULT '[]', featured boolean NOT NULL DEFAULT false,
 active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(market,slug), UNIQUE(id,market)
);
CREATE TABLE variants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES products(id),
 sku text NOT NULL UNIQUE, name text NOT NULL DEFAULT 'Original', color text, size text,
 price_minor integer NOT NULL CHECK(price_minor >= 0), wholesale_price_minor integer CHECK(wholesale_price_minor >= 0),
 stock integer NOT NULL DEFAULT 0 CHECK(stock >= 0), active boolean NOT NULL DEFAULT true
);
CREATE INDEX variants_product_idx ON variants(product_id);
CREATE TABLE carts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_key text NOT NULL, market text NOT NULL REFERENCES markets(code),
 updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(owner_key,market)
);
CREATE TABLE cart_items (
 cart_id uuid NOT NULL REFERENCES carts(id) ON DELETE CASCADE, variant_id uuid NOT NULL REFERENCES variants(id),
 quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 99), PRIMARY KEY(cart_id,variant_id)
);
CREATE TABLE favorites (
 owner_key text NOT NULL, market text NOT NULL REFERENCES markets(code), product_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_key,market,product_id),
 FOREIGN KEY(product_id,market) REFERENCES products(id,market)
);
CREATE TABLE coupons (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), market text NOT NULL REFERENCES markets(code), code text NOT NULL,
 percent integer NOT NULL CHECK(percent BETWEEN 1 AND 100), active boolean NOT NULL DEFAULT true,
 max_uses integer NOT NULL CHECK(max_uses > 0), uses integer NOT NULL DEFAULT 0 CHECK(uses >= 0 AND uses <= max_uses),
 expires_at timestamptz, UNIQUE(market,code)
);
CREATE TABLE orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), number text NOT NULL UNIQUE,
 user_id uuid REFERENCES users(id), owner_key text NOT NULL, market text NOT NULL REFERENCES markets(code), currency char(3) NOT NULL,
 status text NOT NULL DEFAULT 'paid' CHECK(status IN ('paid','processing','shipped','delivered','cancelled')),
 payment_mode text NOT NULL DEFAULT 'test' CHECK(payment_mode = 'test'), payment_status text NOT NULL DEFAULT 'test_paid',
 customer_name text NOT NULL, email text NOT NULL, address jsonb NOT NULL,
 subtotal_minor integer NOT NULL CHECK(subtotal_minor >= 0), discount_minor integer NOT NULL DEFAULT 0 CHECK(discount_minor >= 0),
 shipping_minor integer NOT NULL CHECK(shipping_minor >= 0), tax_minor integer NOT NULL CHECK(tax_minor >= 0),
 total_minor integer NOT NULL CHECK(total_minor = subtotal_minor - discount_minor + shipping_minor + tax_minor AND total_minor >= 0),
 coupon_id uuid REFERENCES coupons(id), idempotency_key text NOT NULL, request_hash text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(owner_key,idempotency_key)
);
CREATE INDEX orders_market_created_idx ON orders(market,created_at DESC);
CREATE INDEX orders_user_idx ON orders(user_id);
CREATE TABLE order_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 variant_id uuid NOT NULL REFERENCES variants(id), product_id uuid NOT NULL REFERENCES products(id),
 name text NOT NULL, variant_name text NOT NULL, sku text NOT NULL, image text NOT NULL,
 quantity integer NOT NULL CHECK(quantity > 0), price_minor integer NOT NULL CHECK(price_minor >= 0)
);
CREATE TABLE inventory_movements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), market text NOT NULL REFERENCES markets(code), variant_id uuid NOT NULL REFERENCES variants(id),
 delta integer NOT NULL CHECK(delta <> 0), reason text NOT NULL, actor_id uuid REFERENCES users(id), order_id uuid REFERENCES orders(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE courses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), market text NOT NULL REFERENCES markets(code), slug text NOT NULL,
 title text NOT NULL, description text NOT NULL, image text NOT NULL, level text NOT NULL, modality text NOT NULL, duration text NOT NULL,
 price_minor integer NOT NULL CHECK(price_minor >= 0), access_duration_days integer NOT NULL DEFAULT 365 CHECK(access_duration_days BETWEEN 1 AND 3650), active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(market,slug), UNIQUE(id,market)
);
CREATE TABLE course_modules (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE, title text NOT NULL, position integer NOT NULL DEFAULT 0, UNIQUE(course_id,position)
);
CREATE TABLE lessons (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), module_id uuid NOT NULL REFERENCES course_modules(id) ON DELETE CASCADE,
 title text NOT NULL, content text NOT NULL, position integer NOT NULL DEFAULT 0, UNIQUE(module_id,position)
);
CREATE TABLE enrollments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id), course_id uuid NOT NULL,
 market text NOT NULL REFERENCES markets(code), created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz, expires_at timestamptz,
 UNIQUE(user_id,course_id), FOREIGN KEY(course_id,market) REFERENCES courses(id,market)
);
CREATE TABLE lesson_progress (
 enrollment_id uuid NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE, lesson_id uuid NOT NULL REFERENCES lessons(id),
 completed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(enrollment_id,lesson_id)
);
CREATE TABLE certificates (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), enrollment_id uuid NOT NULL UNIQUE REFERENCES enrollments(id),
 student_name text NOT NULL, course_title text NOT NULL, issued_at timestamptz NOT NULL DEFAULT now(), demo boolean NOT NULL DEFAULT true
);
CREATE TABLE distributor_applications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES users(id), market text NOT NULL REFERENCES markets(code),
 business_name text NOT NULL, name text NOT NULL, email text NOT NULL, phone text NOT NULL, message text NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')), tier text,
 reviewed_by uuid REFERENCES users(id), reviewed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX distributor_user_market_idx ON distributor_applications(user_id,market) WHERE user_id IS NOT NULL;
CREATE TABLE distributor_accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), application_id uuid NOT NULL UNIQUE REFERENCES distributor_applications(id),
 user_id uuid NOT NULL REFERENCES users(id), market text NOT NULL REFERENCES markets(code), tier text NOT NULL DEFAULT 'standard',
 active boolean NOT NULL DEFAULT true, min_order_quantity integer NOT NULL DEFAULT 6 CHECK(min_order_quantity BETWEEN 1 AND 1000), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,market)
);
CREATE TABLE newsletter_subscriptions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text NOT NULL, market text NOT NULL REFERENCES markets(code),
 consent_at timestamptz NOT NULL DEFAULT now(), status text NOT NULL DEFAULT 'subscribed', UNIQUE(email,market)
);
CREATE TABLE contact_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), market text NOT NULL REFERENCES markets(code), name text NOT NULL, email text NOT NULL,
 message text NOT NULL, consent_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE outbox_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), market text NOT NULL REFERENCES markets(code), type text NOT NULL,
 payload jsonb NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','delivered','failed')),
 attempts integer NOT NULL DEFAULT 0, available_at timestamptz NOT NULL DEFAULT now(), delivered_at timestamptz, last_error text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX outbox_pending_idx ON outbox_events(available_at) WHERE status = 'pending';
CREATE TABLE audit_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid REFERENCES users(id), market text REFERENCES markets(code),
 action text NOT NULL, entity_type text NOT NULL, entity_id text NOT NULL, changes jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
