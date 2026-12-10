"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { taskInputSchema, type TaskInput } from "@/lib/tasks/validation";
import AiDraft from "./ai-draft";

import { quadrants } from "@/lib/tasks/quadrants";
const priorities = { LOW: "Низкий", MEDIUM: "Средний", HIGH: "Высокий" };
const statuses = { TODO: "В работе", DONE: "Выполнено" };

type Task = Omit<TaskInput, "quadrant"> & { quadrant: TaskInput["quadrant"] | null; id: string; status: keyof typeof statuses; createdAt: string; updatedAt: string };

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/tasks${path}`, { cache: "no-store", ...options });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error?.message ?? "Не удалось выполнить запрос. Попробуйте ещё раз.");
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

function send<T>(path: string, method: string, body: unknown) {
  return request<T>(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

function options(labels: Record<string, string>) {
  return Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>);
}

export default function TaskBoard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [editing, setEditing] = useState<Task | null>(null);
  const [filters, setFilters] = useState({ status: "", quadrant: "", priority: "" });
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const lock = useRef(false);
  const title = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void request<Task[]>("", { signal })
      .then((result) => { if (!signal.aborted) setTasks(result); })
      .catch(() => { if (!signal.aborted) setLoadError(true); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [loadAttempt]);

  const blocked = loading || loadError || busy;
  const done = tasks.filter((task) => task.status === "DONE").length;
  const percent = tasks.length ? Math.round(done * 100 / tasks.length) : 0;
  const visible = tasks.filter((task) =>
    (!filters.status || task.status === filters.status) &&
    (!filters.quadrant || (task.quadrant ?? "unassigned") === filters.quadrant) &&
    (!filters.priority || task.priority === filters.priority));

  async function mutate(action: () => Promise<void>, message: string) {
    if (blocked || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось сохранить изменения.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blocked || lock.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const input = taskInputSchema.safeParse({
      title: fields.get("title"), description: fields.get("description") || null,
      quadrant: fields.get("quadrant"), priority: fields.get("priority"), dueDate: fields.get("dueDate") || null,
    });
    if (!input.success) {
      setNotice("");
      setError("Проверьте название, квадрант, описание и срок задачи.");
      return;
    }
    void mutate(async () => {
      const task = await send<Task>(editing ? `/${editing.id}` : "", editing ? "PATCH" : "POST", input.data);
      setTasks((items) => editing ? items.map((item) => item.id === task.id ? task : item) : [task, ...items]);
      form.reset();
      setEditing(null);
    }, editing ? "Изменения сохранены." : "Задача добавлена.");
  }

  function toggle(task: Task) {
    const status = task.status === "DONE" ? "TODO" : "DONE";
    void mutate(async () => {
      const updated = await send<Task>(`/${task.id}`, "PATCH", { status });
      setTasks((items) => items.map((item) => item.id === task.id ? updated : item));
    }, status === "DONE" ? "Задача выполнена." : "Задача возвращена в работу.");
  }

  function remove(task: Task) {
    if (blocked || lock.current || !window.confirm(`Удалить задачу «${task.title}»?`)) return;
    void mutate(async () => {
      await request(`/${task.id}`, { method: "DELETE" });
      setTasks((items) => items.filter((item) => item.id !== task.id));
      if (editing?.id === task.id) setEditing(null);
    }, "Задача удалена.");
  }

  return (
    <main className="board">
      <header className="board-header">
        <p className="kicker">Личный органайзер</p>
        <h1>SmartTask <span>AI</span></h1>
        <p>Дела, сроки и прогресс — на одной странице.</p>
      </header>

      <section aria-label="Статистика задач" className="overview">
        <dl className="stats">
          <div><dt>Всего задач</dt><dd>{loading || loadError ? "—" : tasks.length}</dd></div>
          <div><dt>В работе</dt><dd>{loading || loadError ? "—" : tasks.length - done}</dd></div>
          <div><dt>Выполнено</dt><dd>{loading || loadError ? "—" : done}</dd></div>
        </dl>
        {!loading && !loadError && <div className="progress"><label htmlFor="progress">Прогресс</label><progress id="progress" max={100} value={percent} /><span>{percent}%</span></div>}
      </section>

      <div className="board-columns">
        <div className="sidebar">
          <section className="panel" aria-labelledby="form-heading">
            <h2 id="form-heading">{editing ? "Редактирование" : "Новая задача"}</h2>
            <form key={editing?.id ?? "new"} onSubmit={submit}>
              <fieldset disabled={blocked} className="form-fields">
                <label>Название<input ref={title} name="title" required maxLength={120} defaultValue={editing?.title} autoFocus={Boolean(editing)} /></label>
                <label>Описание<textarea name="description" rows={3} maxLength={1000} defaultValue={editing?.description ?? ""} /></label>
                <div className="field-pair">
                  <label>Квадрант<select name="quadrant" required defaultValue={editing?.quadrant ?? ""}><option value="" disabled>Выберите квадрант</option>{options(quadrants)}</select></label>
                  <label>Приоритет<select name="priority" defaultValue={editing?.priority ?? "MEDIUM"}>{options(priorities)}</select></label>
                </div>
                <label>Срок<input type="date" name="dueDate" max="9999-12-31" defaultValue={editing?.dueDate ?? ""} /></label>
                <div className="actions">
                  <button className="primary" type="submit">{editing ? "Сохранить" : "Добавить задачу"}</button>
                  {editing && <button type="button" onClick={() => setEditing(null)}>Отмена</button>}
                </div>
              </fieldset>
            </form>
          </section>

          <AiDraft priorities={priorities} blocked={blocked} onSaved={(saved: Task[]) => {
            setTasks((current) => [...saved, ...current].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)));
          }} />
        </div>

        <section className="panel task-panel" aria-labelledby="tasks-heading" aria-busy={loading || busy}>
          <h2 id="tasks-heading">Задачи</h2>
          <div className="filters">
            <label>Статус<select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">Все статусы</option>{options(statuses)}</select></label>
            <label>Квадрант<select value={filters.quadrant} onChange={(event) => setFilters({ ...filters, quadrant: event.target.value })}><option value="">Все квадранты</option>{options(quadrants)}<option value="unassigned">Без квадранта</option></select></label>
            <label>Приоритет<select value={filters.priority} onChange={(event) => setFilters({ ...filters, priority: event.target.value })}><option value="">Все приоритеты</option>{options(priorities)}</select></label>
          </div>
          {loading ? <p role="status">Загружаем задачи…</p> : loadError ? (
            <div className="empty"><p role="alert">Не удалось загрузить задачи.</p><button onClick={() => { setLoadError(false); setLoading(true); setLoadAttempt((attempt) => attempt + 1); }}>Повторить</button></div>
          ) : visible.length === 0 ? (
            <p className="empty">{tasks.length ? "По этим фильтрам задач нет." : "Задач пока нет. Добавьте первую через форму."}</p>
          ) : (
            <ul className="task-list">
              {visible.map((task) => (
                <li key={task.id} className="task-row">
                  <div className="task-content">
                    <h3>{task.title}</h3>
                    {task.description && <p className="description">{task.description}</p>}
                    <div className="tags"><span>{statuses[task.status]}</span><span>{task.quadrant ? quadrants[task.quadrant] : "Без квадранта"}</span><span>{priorities[task.priority]} приоритет</span>{task.dueDate && <time dateTime={task.dueDate}>До {task.dueDate.split("-").reverse().join(".")}</time>}</div>
                  </div>
                  <div className="actions">
                    <button disabled={blocked} onClick={() => toggle(task)}>{task.status === "DONE" ? "Вернуть в работу" : "Выполнить"}</button>
                    <button disabled={blocked} onClick={() => { if (editing?.id === task.id) title.current?.focus(); else setEditing(task); }}>Изменить</button>
                    <button disabled={blocked} onClick={() => remove(task)}>Удалить</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <div className="feedback">
        <p role="alert">{error}</p>
        <p role="status">{busy ? "Сохраняем изменения…" : notice}</p>
      </div>
    </main>
  );
}
