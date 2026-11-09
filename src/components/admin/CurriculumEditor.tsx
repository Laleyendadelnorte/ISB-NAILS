'use client';
import { useEffect, useRef, useState } from 'react';
import { X, Plus, BookOpen, Check, Pencil } from 'lucide-react';
import { adminApi, Row } from './api';
export default function CurriculumEditor({
  course,
  market,
  onClose,
  canManage,
}: {
  course: Row;
  market: string;
  onClose: () => void;
  canManage: boolean;
}) {
  const [data, setData] = useState<Row | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [tick, setTick] = useState(0),
    [lesson, setLesson] = useState<Row | null>(null),
    [teachers, setTeachers] = useState<Row[]>([]);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    adminApi<Row>(`admin/course-content?market=${market}&courseId=${course.id}`)
      .then(setData)
      .catch((e) => setError(e.message));
    adminApi<Row>(`admin/instructors?market=${market}`)
      .then((d) => setTeachers(d.items || []))
      .catch(() => {});
  }, [course.id, market, tick]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    ref.current?.querySelector<HTMLElement>('button')?.focus();
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') {
        const nodes = Array.from(
            ref.current?.querySelectorAll<HTMLElement>(
              'button:not(:disabled),input,select,textarea',
            ) || [],
          ),
          first = nodes[0],
          last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      previous?.focus();
    };
  }, [onClose]);
  async function save(path: string, body: Row, method = 'POST') {
    setBusy(true);
    setError('');
    try {
      await adminApi(path, body, method);
      setLesson(null);
      setTick((v) => v + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="admin-modal-backdrop">
      <section
        className="admin-modal admin-curriculum"
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="curriculum-title"
      >
        <header>
          <div>
            <p className="admin-eyebrow">ESPROU · CONTENIDO EDUCATIVO</p>
            <h2 id="curriculum-title">{course.title}</h2>
          </div>
          <button className="admin-icon" aria-label="Cerrar contenido" onClick={onClose}>
            <X />
          </button>
        </header>
        {error && (
          <p role="alert" className="admin-error">
            {error}
          </p>
        )}
        {data && (
          <>
            {canManage && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void save(
                    `admin/courses/${course.id}`,
                    {
                      market,
                      accessDurationDays: Number(f.get('accessDurationDays')),
                      ...(teachers.length ? { instructorId: f.get('instructorId') || null } : {}),
                    },
                    'PATCH',
                  );
                }}
              >
                <label>
                  Acceso al curso (días)
                  <input
                    type="number"
                    name="accessDurationDays"
                    min="1"
                    max="3650"
                    defaultValue={data.course?.accessDurationDays || 365}
                    required
                  />
                </label>
                {teachers.length > 0 && (
                  <label>
                    Instructor asignado
                    <select name="instructorId" defaultValue={data.course?.instructorId || ''}>
                      <option value="">Sin asignar</option>
                      {teachers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} · {u.email}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <button className="admin-secondary" disabled={busy}>
                  Guardar configuración <Check size={15} />
                </button>
              </form>
            )}
            <div className="admin-curriculum-list">
              {(data.modules || []).map((m: Row) => (
                <section key={m.id}>
                  <h3>
                    <BookOpen size={17} />
                    {m.title}
                  </h3>
                  {m.lessons?.map((l: Row) => (
                    <button
                      className="admin-lesson-row"
                      key={l.id}
                      onClick={() => setLesson({ ...l, moduleId: m.id })}
                    >
                      <span>{l.title}</span>
                      <Pencil size={14} />
                    </button>
                  ))}
                  <button
                    className="admin-text-button"
                    onClick={() => setLesson({ moduleId: m.id, position: m.lessons?.length || 0 })}
                  >
                    <Plus size={15} /> Agregar lección
                  </button>
                </section>
              ))}
            </div>
            {lesson ? (
              <form
                className="admin-lesson-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void save(
                    lesson.id ? `admin/lessons/${lesson.id}` : 'admin/lessons',
                    {
                      market,
                      courseId: course.id,
                      moduleId: lesson.moduleId,
                      title: f.get('title'),
                      content: f.get('content'),
                      position: Number(f.get('position')),
                    },
                    lesson.id ? 'PATCH' : 'POST',
                  );
                }}
              >
                <label>
                  Título de la lección
                  <input name="title" defaultValue={lesson.title || ''} required />
                </label>
                <label>
                  Posición
                  <input
                    name="position"
                    type="number"
                    min="0"
                    defaultValue={lesson.position || 0}
                    required
                  />
                </label>
                <label>
                  Contenido protegido
                  <textarea name="content" rows={7} defaultValue={lesson.content || ''} required />
                </label>
                <button disabled={busy} className="admin-primary">
                  Guardar lección <Check size={15} />
                </button>
              </form>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void save('admin/course-modules', {
                    market,
                    courseId: course.id,
                    title: f.get('title'),
                    position: data.modules?.length || 0,
                  });
                  e.currentTarget.reset();
                }}
              >
                <label>
                  Nuevo módulo
                  <input name="title" required placeholder="Título del módulo" />
                </label>
                <button disabled={busy} className="admin-secondary">
                  Agregar módulo <Plus size={16} />
                </button>
              </form>
            )}
          </>
        )}
        {!data && !error && <div className="admin-skeleton" />}
      </section>
    </div>
  );
}
