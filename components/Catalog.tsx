'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, formatPrice } from '../lib/client';

const levels: Record<string, string> = { BEGINNER: 'Beginner', INTERMEDIATE: 'Intermediate', ADVANCED: 'Advanced', ALL_LEVELS: 'All levels' };

interface Lesson {
  id: string;
  title: string;
}

interface Module {
  id: string;
  title: string;
  lessons?: Lesson[];
}

interface Course {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  category?: string | null;
  categorySlug?: string | null;
  subcategory?: string | null;
  type?: string | null;
  level?: string | null;
  status?: string | null;
  duration?: string | null;
  rating?: number | null;
  students?: number | null;
  price?: number | null;
  image?: string | null;
  thumbnailUrl?: string | null;
  featured?: boolean;
  isGenerated?: boolean;
  tags?: string[];
  modules?: Module[];
}

interface Category {
  id: string;
  slug: string;
  name: string;
  active?: boolean;
}

function levelLabel(level?: string | null) {
  return (level && levels[level]) || 'All levels';
}

function messageOf(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function CourseCard({ course, category, index }: { course: Course; category?: string; index: number }) {
  const count = (course.modules || []).reduce((total, module) => total + (module.lessons?.length || 0), 0);
  const image = course.image || course.thumbnailUrl;
  const isArticle = course.type === 'BLOG';
  const stats = [
    course.duration,
    course.rating ? `${course.rating} ★` : null,
    course.students ? `${course.students.toLocaleString()} learners` : null,
  ].filter(Boolean);

  return <article className="course-card">
    <div className={`cover cover-${index % 3}`} aria-hidden="true">
      {image
        ? <Image src={image} alt="" fill sizes="(max-width: 585px) 100vw, (max-width: 850px) 50vw, 33vw" style={{ objectFit: 'cover' }} />
        : <><div className="cover-grid" /><span className="cover-symbol">{['</>', '⌘', '{ }'][index % 3]}</span></>}
    </div>
    <div className="card-content">
      <div className="card-badges">
        <span className={`card-badge${isArticle ? ' article' : ''}`}>{isArticle ? 'Article' : 'Course'}</span>
        {course.featured && <span className="card-badge featured">Featured</span>}
        {course.isGenerated && <span className="card-badge generated">Generated</span>}
      </div>
      <p className="eyebrow">{category || course.category || levelLabel(course.level)}</p>
      <h3><Link href={`/courses/${encodeURIComponent(course.slug)}`}>{course.title}</Link></h3>
      {course.description && <p className="course-summary">{course.description}</p>}
      {course.subcategory && <p className="card-subcategory">{course.subcategory}</p>}
      {(course.tags?.length ?? 0) > 0 && <div className="card-tags">{course.tags?.slice(0, 4).map(tag => <span key={tag}>#{tag}</span>)}</div>}
      {stats.length > 0 && <p className="card-stats">{stats.join(' · ')}</p>}
      <div className="card-meta"><span>{levelLabel(course.level)} · {count} {count === 1 ? 'lesson' : 'lessons'}</span>{course.price != null && <strong>{formatPrice(course.price)}</strong>}</div>
      <Link className="card-action" href={`/courses/${encodeURIComponent(course.slug)}`} aria-label={`View ${course.title}`}>{isArticle ? 'Read article' : 'View course'} <span aria-hidden="true">↗</span></Link>
    </div>
  </article>;
}

export default function Catalog() {
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    api('/courses', options).then(items => {
      if (!controller.signal.aborted) setCourses(items as Course[]);
    }).catch(err => { if (!controller.signal.aborted) setError(messageOf(err, 'The course library could not be loaded.')); });
    api('/courses/categories', options).then(items => {
      if (!controller.signal.aborted) setCategories(items as Category[]);
    }).catch(() => {});
    return () => controller.abort();
  }, [attempt]);

  const published = (courses || []).filter(course => course.status === 'PUBLISHED');
  const bySlug = new Map<string, string>(categories.map(item => [item.slug, item.name]));
  const categoryName = (slug?: string | null) => (slug ? bySlug.get(slug) : undefined);
  const shown = published.filter(course => {
    const searchable = [
      course.title,
      course.description,
      categoryName(course.categorySlug),
      course.category,
      course.subcategory,
      course.type,
      levelLabel(course.level),
      ...(course.tags || []),
    ].join(' ').toLowerCase();
    return (!category || course.categorySlug === category) && searchable.includes(query.trim().toLowerCase());
  });

  return <div className="container catalog-page">
    <section className="hero">
      <div className="hero-pattern" aria-hidden="true"><i/><i/><i/><b>{'{ }'}</b></div>
      <div className="hero-content">
        <p className="eyebrow hero-label">The technology course library</p>
        <h1>Put new skills<br /> <em>into practice.</em></h1>
        <p>Explore technology courses, work through lessons, and track what you’ve learned.</p>
        <a className="button hero-button" href="#catalog">Explore courses <span aria-hidden="true">↘</span></a>
      </div>
    </section>
    <section id="catalog" className="catalog" aria-labelledby="catalog-title">
      <div className="catalog-heading">
        <div><h2 id="catalog-title">Course library</h2>{courses && <p>{shown.length} {shown.length === 1 ? 'course' : 'courses'}</p>}</div>
        <label className="search"><span aria-hidden="true">⌕</span><input type="search" aria-label="Search courses" placeholder="Search courses…" value={query} onChange={e => setQuery(e.target.value)} /></label>
      </div>
      <div className="filters" aria-label="Course categories">
        <button aria-pressed={category === ''} onClick={() => setCategory('')}>All courses</button>
        {categories.filter(item => item.active !== false).map(item => <button key={item.id} aria-pressed={category === item.slug} onClick={() => setCategory(item.slug)}>{item.name}</button>)}
      </div>
      {error ? <div className="catalog-state" role="alert"><h3>Course library is unavailable</h3><p>{error}</p><button className="button primary" onClick={() => { setError(''); setAttempt(n => n + 1); }}>Try again</button></div>
        : !courses ? <div className="catalog-state loading" role="status">Loading courses…</div>
        : shown.length ? <div className="course-grid">{shown.map((course, index) => <CourseCard key={course.id} course={course} category={categoryName(course.categorySlug)} index={index} />)}</div>
        : <div className="catalog-state"><h3>{published.length ? 'No matching courses' : 'No published courses yet'}</h3>{published.length > 0 && <button className="button" onClick={() => { setQuery(''); setCategory(''); }}>Clear filters</button>}</div>}
    </section>
  </div>;
}
