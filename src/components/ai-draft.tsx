"use client";

import { useRef, useState, type FormEvent } from "react";
import { taskBulkSchema, type TaskInput } from "@/lib/tasks/validation";
import { quadrants } from "@/lib/tasks/quadrants";

type Props<T> = {
  priorities: Record<string, string>;
  blocked: boolean;
  onSaved: (tasks: T[]) => void;
};

async function post<T>(url: string, data: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error?.message ?? "Не удалось выполнить запрос.");
  return result;
}

export default function AiDraft<T>({ priorities, blocked, onSaved }: Props<T>) {
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<{ id: number; task: TaskInput }[]>([]);
  const [pending, setPending] = useState<"parse" | "save" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const lock = useRef(false);

  async function run(mode: "parse" | "save", action: () => Promise<void>) {
    if (lock.current || (mode === "save" && blocked)) return;
    lock.current = true;
    setPending(mode);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось выполнить запрос.");
    } finally {
      lock.current = false;
      setPending(null);
    }
  }

  function parse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim()) return;
    void run("parse", async () => {
      setDraft([]);
      const { tasks } = await post<{ tasks: TaskInput[] }>("/api/ai/parse", { text });
      setDraft(tasks.map((task, id) => ({ id, task })));
      setNotice(tasks.length ? "Проверьте предложения перед сохранением." : "В этом тексте задачи не найдены.");
    });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void run("save", async () => {
      const payload = taskBulkSchema.safeParse({ tasks: draft.map(({ id }) => ({
        title: fields.get(`title-${id}`), description: fields.get(`description-${id}`) || null,
        quadrant: fields.get(`quadrant-${id}`), priority: fields.get(`priority-${id}`), dueDate: fields.get(`dueDate-${id}`) || null,
      })) });
      if (!payload.success) throw new Error("Проверьте названия, описания и сроки предложенных задач.");
      const saved = await post<T[]>("/api/tasks/bulk", payload.data);
      onSaved(saved);
      setDraft([]);
      setText("");
      setNotice(`Сохранено задач: ${saved.length}.`);
    });
  }

  return (
    <section className="panel ai-note" aria-labelledby="ai-heading">
      <p className="kicker">Из заметки в задачи</p>
      <h2 id="ai-heading">ИИ-помощник</h2>
      <form onSubmit={parse} className="form-fields">
        <label>Текст для разбора<textarea value={text} onChange={(event) => {
          setText(event.target.value);
          setDraft([]);
          setError("");
          setNotice("");
        }} rows={4} maxLength={4000} required disabled={pending !== null} placeholder="Например: завтра подготовить договор и записаться к врачу" /></label>
        <div><button type="submit" disabled={pending !== null || !text.trim()}>Разобрать текст</button></div>
      </form>
      <p role="status">{pending === "parse" ? "Разбираем текст…" : pending === "save" ? "Сохраняем задачи…" : notice}</p>
      {error && <p role="alert">{error}</p>}
      {draft.length > 0 && <form onSubmit={save} className="form-fields ai-preview">
        <h3>Предложения ИИ</h3>
        {draft.map(({ id, task }, index) => <fieldset key={id} className="form-fields" disabled={pending !== null}>
          <legend>Предложение {index + 1}</legend>
          <label>Название<input name={`title-${id}`} required maxLength={120} defaultValue={task.title} /></label>
          <label>Описание<textarea name={`description-${id}`} maxLength={1000} rows={2} defaultValue={task.description ?? ""} /></label>
          <div className="field-pair">
            <label>Квадрант<select name={`quadrant-${id}`} defaultValue={task.quadrant}>{Object.entries(quadrants).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>
            <label>Приоритет<select name={`priority-${id}`} defaultValue={task.priority}>{Object.entries(priorities).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>
          </div>
          <label>Срок<input name={`dueDate-${id}`} type="date" max="9999-12-31" defaultValue={task.dueDate ?? ""} /></label>
          <div><button type="button" onClick={() => {
            setDraft((current) => current.filter((entry) => entry.id !== id));
            setNotice(draft.length === 1 ? "Все предложения исключены." : "Предложение исключено.");
          }}>Исключить</button></div>
        </fieldset>)}
        <div><button type="submit" className="primary" disabled={pending !== null || blocked}>Сохранить выбранные</button></div>
      </form>}
    </section>
  );
}
