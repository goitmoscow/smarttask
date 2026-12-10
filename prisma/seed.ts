import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const tasks: Prisma.TaskCreateManyInput[] = [
  {
    id: "2bbef061-e7c4-465f-b22b-4ebc04138ef1",
    title: "Подготовить макет для вымышленного магазина «Спектр»",
    quadrant: "Q1",
    priority: "HIGH",
  },
  {
    id: "2bbef061-e7c4-465f-b22b-4ebc04138ef2",
    title: "Прочитать главу о PostgreSQL",
    quadrant: "Q2",
    priority: "MEDIUM",
    status: "DONE",
  },
  {
    id: "2bbef061-e7c4-465f-b22b-4ebc04138ef3",
    title: "Выбрать маршрут для прогулки",
    quadrant: "Q2",
    priority: "LOW",
  },
];

try {
  const { count } = await prisma.task.createMany({ data: tasks, skipDuplicates: true });
  console.log(`Добавлено демонстрационных задач: ${count}`);
} finally {
  await prisma.$disconnect();
}
