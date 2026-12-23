'use client';

import Link from 'next/link';
import { useEffect, useState, type FocusEvent, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { useSession } from '../../components/Session';
import { api } from '../../lib/client';
import styles from '../../components/studio/studio.module.css';

type Tool = 'Course' | 'Module' | 'Lesson' | 'Category';

interface Lesson {
  id: string;
  title: string;
  position?: number;
}

interface Module {
  id: string;
  title: string;
  position: number;
  lessons?: Lesson[];
}

interface Course {
  id: string;
  title: string;
  slug: string;
  modules?: Module[];
}

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface SavedItem {
  id: string;
  title?: string;
  name?: string;
}

type Payload = Record<string, string | number | boolean | null>;

const tools: Tool[] = ['Course', 'Module', 'Lesson', 'Category'];
const headings: Record<Tool, string> = { Course: 'Create a course', Module: 'Add a module', Lesson: 'Add a lesson', Category: 'Create a category' };
const levels = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL_LEVELS'];
const statuses = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];
const lessonTypes = ['ARTICLE', 'VIDEO', 'QUIZ', 'ASSIGNMENT', 'LIVE_SESSION'];

function messageOf(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

type FieldProps = {
  label: string;
  name?: string;
  wide?: boolean;
  children?: ReactNode;
} & InputHTMLAttributes<HTMLInputElement>;

function Field({ label, name, wide = false, children, ...props }: FieldProps) {
  return (
    <label className={wide ? styles.fullField : styles.field}>
      <span>{label}{props.required && <small aria-hidden="true"> *</small>}</span>
      {children || <input name={name} {...props} />}
    </label>
  );
}

function Choice({ label, name, options, initial }: { label: string; name: string; options: string[]; initial: string }) {
  return (
    <Field label={label}>
      <select name={name} defaultValue={initial}>
        {options.map(value => <option key={value} value={value}>{value.toLowerCase().replaceAll('_', ' ')}</option>)}
      </select>
    </Field>
  );
}

function TitleAndSlug({ category = false }: { category?: boolean }) {
  const titleName = category ? 'name' : 'title';
  function suggestSlug(event: FocusEvent<HTMLInputElement>) {
    const form = event.currentTarget.form;
    const input = form?.elements.namedItem('slug');
    if (!(input instanceof HTMLInputElement) || input.value) return;
    input.value = event.currentTarget.value.toLowerCase().normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      .slice(0, input.maxLength);
  }
  return (
    <>
      <Field label={category ? 'Category name' : 'Course title'} name={titleName} maxLength={category ? 100 : 200} required onBlur={suggestSlug} />
      <Field label="URL slug" name="slug" maxLength={category ? 150 : 200} required placeholder="e.g. backend-engineering" />
    </>
  );
}

function Description({ maxLength }: { maxLength: number }) {
  return <Field label="Description" wide><textarea name="description" rows={3} maxLength={maxLength} /></Field>;
}

function nextPosition(items: { position?: number }[] | undefined) {
  return (items || []).reduce((highest, item) => Math.max(highest, item.position || 0), 0) + 1;
}

function payload(tool: Tool, data: FormData): Payload {
  const value = (key: string) => String(data.get(key) || '').trim();
  const optional = (key: string) => value(key) || null;
  if (tool === 'Category') return {
    name: value('name'), slug: value('slug'), description: optional('description'),
    imageUrl: optional('imageUrl'), active: data.has('active'),
  };
  if (tool === 'Course') return {
    categoryId: value('categoryId'), title: value('title'), slug: value('slug'),
    description: optional('description'), thumbnailUrl: optional('thumbnailUrl'),
    price: Number(data.get('price')), level: value('level'), status: value('status'),
  };
  if (tool === 'Module') return {
    title: value('title'), description: optional('description'), position: Number(data.get('position')),
  };
  return {
    title: value('title'), content: optional('content'), videoUrl: optional('videoUrl'),
    resourceUrl: optional('resourceUrl'), durationInSeconds: Number(data.get('durationInSeconds')),
    position: Number(data.get('position')), freePreview: data.has('freePreview'), type: value('type'),
  };
}

function Workspace() {
  const [tool, setTool] = useState<Tool>('Course');
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [courseId, setCourseId] = useState('');
  const [moduleId, setModuleId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const [success, setSuccess] = useState('');
  const [formVersion, setFormVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    Promise.all([api('/courses') as Promise<Course[]>, api('/courses/categories') as Promise<Category[]>]).then(([courseList, categoryList]) => {
      if (!active) return;
      setCourses(courseList);
      setCategories(categoryList);
      setCourseId(current => courseList.some(c => c.id === current) ? current : courseList[0]?.id || '');
      setCategoryId(current => categoryList.some(c => c.id === current) ? current : categoryList[0]?.id || '');
    }).catch((error: unknown) => {
      if (active) setLoadError(messageOf(error, 'The catalog could not be loaded.'));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [version]);

  const course = courses.find(item => item.id === courseId);
  const modules = course?.modules || [];
  const module = modules.find(item => item.id === moduleId) || modules[0];
  const needsCourse = tool === 'Module' || tool === 'Lesson';
  const blocked = (tool === 'Course' && !categories.length) || (needsCourse && !course) || (tool === 'Lesson' && !module);

  function changeTool(value: Tool) {
    setFailure('');
    setSuccess('');
    setTool(value);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || blocked) return;
    const body = payload(tool, new FormData(event.currentTarget));
    const title = String(body.name ?? body.title ?? '');
    if (!title || ('slug' in body && !body.slug)) {
      setFailure('Enter a name or title and complete the required fields.');
      return;
    }
    if (tool === 'Lesson' && !module) return;
    const selectedModule = module;
    const path = tool === 'Category' ? '/courses/categories' : tool === 'Course' ? '/courses'
      : tool === 'Module' ? `/courses/${courseId}/modules` : `/courses/${courseId}/modules/${selectedModule!.id}/lessons`;
    setSaving(true);
    setFailure('');
    setSuccess('');
    try {
      const result = await api(path, { method: 'POST', body }) as SavedItem;
      if (tool === 'Category') {
        const saved = result as Category;
        setCategories(current => [...current, saved]);
        setCategoryId(saved.id);
      } else if (tool === 'Course') {
        const saved = result as Course;
        setCourses(current => [saved, ...current]);
        setCourseId(saved.id);
        setModuleId('');
      } else if (tool === 'Module') {
        const saved = result as Module;
        setCourses(current => current.map(c => c.id === courseId ? { ...c, modules: [...(c.modules || []), saved] } : c));
        setModuleId(saved.id);
      } else {
        const saved = result as Lesson;
        setCourses(current => current.map(c => c.id === courseId ? {
          ...c, modules: (c.modules || []).map(m => m.id === selectedModule!.id ? { ...m, lessons: [...(m.lessons || []), saved] } : m),
        } : c));
      }
      setFormVersion(v => v + 1);
      setSuccess(`${tool} “${result.title || result.name || title}” saved.`);
    } catch (error: unknown) {
      setFailure(messageOf(error, 'The change could not be saved. Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.workspace}>
      <section className={styles.editor} aria-label="Catalog authoring">
        <div className={styles.tools} aria-label="Choose what to create" role="group">
          {tools.map(value => <button key={value} type="button" disabled={saving} aria-pressed={tool === value} onClick={() => changeTool(value)}>{value}</button>)}
        </div>
        <div className={styles.editorBody}>
          <h2>{headings[tool]}</h2>
          {loading ? <p className="loading" role="status">Loading catalog…</p> : loadError ? <div className={styles.notice} role="alert">
            <p>{loadError}</p><button type="button" onClick={() => setVersion(v => v + 1)}>Retry</button>
          </div> : <>
            {success && <p role="status" className={styles.success}>{success}</p>}
            {failure && <p role="alert" className={styles.failure}>{failure}</p>}
            <form onSubmit={submit}>
              <fieldset className={styles.formGrid} disabled={saving}>
                {needsCourse && courses.length > 0 && <Field label="Course" wide>
                  <select value={courseId} onChange={e => { setCourseId(e.target.value); setModuleId(''); setFailure(''); setSuccess(''); }}>
                    {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                </Field>}
                {tool === 'Lesson' && modules.length > 0 && module && <Field label="Module" wide>
                  <select value={module.id} onChange={e => { setModuleId(e.target.value); setFailure(''); setSuccess(''); }}>
                    {modules.map(m => <option key={m.id} value={m.id}>{m.position}. {m.title}</option>)}
                  </select>
                </Field>}
                {blocked ? <div className={styles.notice}>
                  {tool === 'Course' ? <><p>A course needs a category.</p><button type="button" onClick={() => changeTool('Category')}>Create a category</button></>
                    : !course ? <><p>Create a course before adding its curriculum.</p><button type="button" onClick={() => changeTool('Course')}>Create a course</button></>
                    : <><p>Add a module to this course first.</p><button type="button" onClick={() => changeTool('Module')}>Add a module</button></>}
                </div> : <div key={`${tool}-${formVersion}-${needsCourse ? courseId : ''}-${tool === 'Lesson' ? module?.id : ''}`} className={styles.fields}>
                  {tool === 'Category' && <>
                    <TitleAndSlug category /><Description maxLength={2000} />
                    <Field label="Category image URL" type="url" name="imageUrl" maxLength={2048} wide />
                    <label className={styles.checkbox}><input type="checkbox" name="active" defaultChecked />Active category</label>
                  </>}
                  {tool === 'Course' && <>
                    <TitleAndSlug /><Description maxLength={10000} />
                    <Field label="Category" required>
                      <select name="categoryId" required value={categoryId} onChange={e => setCategoryId(e.target.value)}>
                        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </Field>
                    <Field label="Price" name="price" type="number" required min="0" max="9999999999.99" step="0.01" defaultValue="0" />
                    <Choice label="Level" name="level" options={levels} initial="BEGINNER" />
                    <Choice label="Status" name="status" options={statuses} initial="DRAFT" />
                    <Field label="Thumbnail URL" type="url" name="thumbnailUrl" maxLength={2048} wide />
                  </>}
                  {tool === 'Module' && <>
                    <Field label="Module title" name="title" maxLength={200} required />
                    <Field label="Position" name="position" type="number" min="1" max="2147483647" step="1" defaultValue={nextPosition(modules)} required />
                    <Description maxLength={5000} />
                  </>}
                  {tool === 'Lesson' && <>
                    <Field label="Lesson title" name="title" maxLength={200} required />
                    <Choice label="Lesson type" name="type" options={lessonTypes} initial="ARTICLE" />
                    <Field label="Position" name="position" type="number" min="1" max="2147483647" step="1" defaultValue={nextPosition(module?.lessons)} required />
                    <Field label="Duration in seconds" name="durationInSeconds" type="number" min="0" max="2147483647" step="1" defaultValue="0" required />
                    <Field label="Lesson content" wide><textarea name="content" rows={5} /></Field>
                    <Field label="Video URL" type="url" name="videoUrl" maxLength={2048} />
                    <Field label="Resource URL" type="url" name="resourceUrl" maxLength={2048} />
                    <label className={styles.checkbox}><input type="checkbox" name="freePreview" />Free preview</label>
                  </>}
                </div>}
              </fieldset>
              {!blocked && <div className={styles.actions}>
                <button className={styles.primary} disabled={saving} type="submit">{saving ? 'Saving…' : headings[tool]}</button>
              </div>}
            </form>
          </>}
        </div>
      </section>
      <aside className={styles.aside}>
        <h2>Catalog overview</h2>
        {loading || loadError ? <p className={`${styles.asideText}${loading ? ' loading' : ''}`}>{loading ? 'Loading…' : 'Catalog unavailable'}</p> : <>
          <dl className={styles.stats}>
            <div><dt>Courses</dt><dd>{courses.length}</dd></div>
            <div><dt>Categories</dt><dd>{categories.length}</dd></div>
          </dl>
          {course && <div className={styles.outline}>
            <p>Course outline</p>
            <Link href={`/courses/${encodeURIComponent(course.slug)}`}>{course.title} <span aria-hidden="true">↗</span></Link>
            {modules.length ? <ol>{[...modules].sort((a, b) => a.position - b.position).map(m => (
              <li key={m.id}><span>{m.position}. {m.title}</span><small>{m.lessons?.length || 0} lessons</small></li>
            ))}</ol> : <p>No modules yet.</p>}
          </div>}
        </>}
      </aside>
    </div>
  );
}

export default function Studio() {
  const { user, loading, openAuth } = useSession();
  const allowed = user?.roles?.some(role => role === 'ROLE_ADMIN' || role === 'ROLE_INSTRUCTOR');
  return (
    <section className={styles.page} aria-labelledby="studio-heading">
      <div className={styles.pageHeader}>
        <Link href="/" className={styles.back}>← Course catalog</Link>
        <h1 id="studio-heading">Instructor studio</h1>
      </div>
      {loading ? <p className="loading" role="status">Checking access…</p> : allowed && user ? <Workspace key={user.id} /> : (
        <div className={styles.gate}>
          <h2>Instructor access</h2>
          <p>{user ? 'Your account needs an instructor or administrator role to create courses.' : 'Sign in with an instructor or administrator account to manage the catalog.'}</p>
          {user ? <Link className={styles.primary} href="/">Browse courses</Link> : <button className={styles.primary} type="button" onClick={() => openAuth('login')}>Sign in</button>}
        </div>
      )}
    </section>
  );
}
