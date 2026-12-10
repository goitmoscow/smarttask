BEGIN;
CREATE TYPE "Quadrant" AS ENUM ('Q1', 'Q2', 'Q3', 'Q4');

-- Сохраняем исходные категории старых задач: они не определяют квадрант.
ALTER TABLE "Task"
  ALTER COLUMN "category" DROP NOT NULL,
  ADD COLUMN "quadrant" "Quadrant";
COMMIT;
