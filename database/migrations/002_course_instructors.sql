ALTER TABLE courses ADD COLUMN instructor_id uuid REFERENCES users(id);
CREATE INDEX courses_instructor_market_idx ON courses(instructor_id,market) WHERE instructor_id IS NOT NULL;
