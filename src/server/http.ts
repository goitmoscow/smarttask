import "server-only";
import type { ZodType } from "zod";
import { Prisma } from "@/generated/prisma/client";

type ErrorInfo = { status: number; code: string; message: string };

const invalidJson = { status: 400, code: "INVALID_JSON", message: "Некорректный JSON." };
const invalidInput = { status: 400, code: "INVALID_INPUT", message: "Некорректные данные запроса." };
const notFound = { status: 404, code: "TASK_NOT_FOUND", message: "Задача не найдена." };
const internalError = { status: 500, code: "INTERNAL_ERROR", message: "Не удалось выполнить запрос." };

class ApiError extends Error {
  constructor(readonly info: ErrorInfo) {
    super(info.code);
  }
}

export function errorResponse({ status, code, message }: ErrorInfo) {
  return Response.json({ error: { code, message } }, { status });
}

export function validate<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new ApiError(invalidInput);
  return result.data;
}

export async function readJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    throw new ApiError(invalidJson);
  }
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    throw new ApiError(invalidJson);
  }
  return validate(schema, input);
}

export async function handleApi(action: () => Promise<Response>): Promise<Response> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof ApiError) return errorResponse(error.info);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return errorResponse(notFound);
    }
    console.error("SmartTask API: unexpected request failure");
    return errorResponse(internalError);
  }
}
