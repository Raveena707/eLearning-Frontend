"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession, type SessionUser } from "../../components/Session";
import { label, Notice, ProgressMeter, useRead } from "../../components/learning/LearningTools";
import styles from "../../components/learning/Learning.module.css";

interface Course {
  id: string;
  slug?: string | null;
  title: string;
  description?: string | null;
  categorySlug?: string | null;
}

interface Enrollment {
  id: string;
  courseId: string;
  status: string;
  enrolledAt?: string | null;
}

interface Progress {
  completedLessons: number;
  totalLessons: number;
  percentage: number;
}

function EnrollmentCard({ enrollment, course, userId }: { enrollment: Enrollment; course?: Course; userId: string }) {
  const progress = useRead<Progress>(`/orders/courses/${enrollment.courseId}/progress`, userId);
  const link = course?.slug ? `/courses/${encodeURIComponent(course.slug)}` : null;
  const date = enrollment.enrolledAt && new Date(enrollment.enrolledAt);
  return (
    <article className={styles.enrollmentCard}>
      <header className={styles.cardTop}>
        <span className={styles.category}>{course?.categorySlug ? label(course.categorySlug) : "Course"}</span>
        <span className={styles.status}>{label(enrollment.status)}</span>
      </header>
      <h2>{link ? <Link href={link}>{course?.title}</Link> : "Course details unavailable"}</h2>
      {course?.description && <p className={styles.cardSummary}>{course.description}</p>}
      {!course && <p className={styles.cardId}>Course ID: {enrollment.courseId}</p>}
      <div className={styles.cardFooter}>
        {progress.loading && <Notice loading>Loading progress…</Notice>}
        {progress.error && <Notice error retry={progress.retry}>Progress is unavailable.</Notice>}
        {progress.data && <ProgressMeter progress={progress.data} />}
        <div className={styles.cardActions}>
          {date && Number.isFinite(date.valueOf()) && <small>Enrolled {date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</small>}
          {link && <Link className={styles.textLink} href={link}>Open course <span aria-hidden="true">↗</span></Link>}
        </div>
      </div>
    </article>
  );
}

function Enrollments({ user }: { user: SessionUser }) {
  const records = useRead<Enrollment[]>("/orders/enrollments/me", user.id);
  const catalog = useRead<Course[]>(records.data?.length ? "/courses" : null);
  const [filter, setFilter] = useState("");
  if (records.loading) return <Notice loading>Loading your enrollments…</Notice>;
  if (records.error) return <Notice error retry={records.retry}>{records.error.message || "Your enrollments could not be loaded."}</Notice>;
  if (!records.data?.length) return (
    <section className={styles.empty}>
      <h2>No courses yet</h2><p>Find a course in the catalog to start learning.</p>
      <Link href="/" className={styles.button}>Browse courses <span aria-hidden="true">↗</span></Link>
    </section>
  );
  const coursesById = new Map<string, Course>((catalog.data || []).map((course) => [course.id, course]));
  const statuses = [...new Set(records.data.map((item) => item.status))];
  const visible = filter ? records.data.filter((item) => item.status === filter) : records.data;
  return (
    <>
      <div className={styles.libraryTools}>
        <p>{records.data.length} enrolled {records.data.length === 1 ? "course" : "courses"}</p>
        {statuses.length > 1 && <label>Status
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((status) => <option key={status} value={status}>{label(status)}</option>)}
          </select>
        </label>}
      </div>
      {catalog.error && <Notice error retry={catalog.retry}>Course titles could not be loaded from the catalog.</Notice>}
      {catalog.loading ? <Notice loading>Loading course details…</Notice> : <section className={styles.cards} aria-label="Enrolled courses">
        {visible.map((enrollment) => <EnrollmentCard key={enrollment.id} enrollment={enrollment} course={coursesById.get(enrollment.courseId)} userId={user.id} />)}
      </section>}
    </>
  );
}

export default function LearningPage() {
  const { user, loading, openAuth } = useSession();
  return (
    <div className={styles.page}>
      <nav aria-label="Breadcrumb" className={styles.crumb}><Link href="/">Course catalog</Link><span aria-hidden="true">/</span> My learning</nav>
      <header className={styles.libraryHeader}><h1>My learning</h1></header>
      {loading ? <Notice loading>Checking your session…</Notice> : user ? <Enrollments key={user.id} user={user} /> :
        <section className={styles.empty}>
          <h2>Sign in to see your courses</h2><p>Your enrollments and lesson progress appear here.</p>
          <button className={styles.button} onClick={() => openAuth("login")}>Sign in <span aria-hidden="true">↗</span></button>
        </section>}
    </div>
  );
}
