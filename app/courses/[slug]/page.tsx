"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useSession, type AuthMode, type SessionUser } from "../../../components/Session";
import { label, lessonCount, Notice, ProgressMeter, useRead } from "../../../components/learning/LearningTools";
import styles from "../../../components/learning/Learning.module.css";
import { api, formatPrice } from "../../../lib/client";

interface Lesson {
  id: string;
  title: string;
  content?: string | null;
  videoUrl?: string | null;
  resourceUrl?: string | null;
  type?: string | null;
  durationInSeconds?: number | null;
  freePreview?: boolean;
}

interface Module {
  id: string;
  title: string;
  description?: string | null;
  position: number;
  lessons?: Lesson[];
}

interface Course {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  image?: string | null;
  thumbnailUrl?: string | null;
  category?: string | null;
  categorySlug?: string | null;
  subcategory?: string | null;
  tags?: string[];
  level?: string | null;
  duration?: string | null;
  rating?: number | null;
  students?: number | null;
  price?: number | null;
  modules?: Module[];
}

interface Enrollment {
  id: string;
  courseId: string;
  status: string;
  enrolledAt?: string | null;
  expiresAt?: string | null;
}

interface Progress {
  completedLessons: number;
  totalLessons: number;
  percentage: number;
}

interface LessonProgress extends Progress {
  completed: boolean;
}

function materialUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password && !url.hostname.endsWith(".invalid")) {
      return url.href;
    }
  } catch {
    // An omitted or invalid URL has no playable or downloadable material.
  }
  return null;
}

function LessonMaterial({ lesson }: { lesson: Lesson }) {
  const video = materialUrl(lesson.videoUrl);
  const resource = materialUrl(lesson.resourceUrl);
  const playable = video && /\.(mp4|webm|ogg|ogv)$/i.test(new URL(video).pathname);
  return (
    <div className={styles.material}>
      {lesson.content && <p className={styles.lessonText}>{lesson.content}</p>}
      {playable && <video controls preload="none" aria-label={lesson.title} src={video} />}
      {video && <a href={video} target="_blank" rel="noopener noreferrer">Open video ↗</a>}
      {resource && <a href={resource} target="_blank" rel="noopener noreferrer">Open lesson resource ↗</a>}
      {!lesson.content && !video && !resource && <p>Lesson material is currently unavailable.</p>}
    </div>
  );
}

function CourseExperience({ course, user, loadingSession, openAuth }: {
  course: Course;
  user: SessionUser | null;
  loadingSession: boolean;
  openAuth: (mode: AuthMode) => void;
}) {
  const enrollments = useRead<Enrollment[]>(user ? "/orders/enrollments/me" : null, user?.id ?? "");
  const enrollment = enrollments.data?.find((record) => record.courseId === course.id);
  const enrollmentError = enrollments.error;
  const signInRequired = enrollmentError && "status" in enrollmentError && enrollmentError.status === 401;
  const canStudy = Boolean(enrollment && ["ACTIVE", "COMPLETED"].includes(enrollment.status) &&
    (!enrollment.expiresAt || Date.parse(enrollment.expiresAt) > Date.now()));
  const canWrite = Boolean(user?.roles?.some((role) => role === "ROLE_TRAINEE" || role === "ROLE_ADMIN"));
  const progress = useRead<Progress>(canStudy ? `/orders/courses/${course.id}/progress` : null, user?.id ?? "");
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>({});
  const [updatedProgress, setUpdatedProgress] = useState<Progress | null>(null);
  const [openLesson, setOpenLesson] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const modules = course.modules || [];
  const heroImage = course.image || course.thumbnailUrl;
  const count = lessonCount(course);
  const officialCount = useRead<{ lessonCount: number }>(`/courses/${course.id}/lesson-count`);
  const displayedCount = officialCount.data?.lessonCount ?? count;
  const currentProgress = updatedProgress || progress.data;

  async function enroll() {
    if (!user) return openAuth("login");
    setBusy("enroll");
    setError("");
    setMessage("");
    try {
      await api("/orders/enrollments", { method: "POST", body: { courseId: course.id } });
      setMessage("You are enrolled in this course.");
      enrollments.retry();
    } catch (err) {
      const failure = err as { status?: number; message?: string };
      if (failure.status === 409) {
        setMessage("You already have an enrollment in this course.");
        enrollments.retry();
      } else {
        setError(failure.message || "Enrollment could not be saved.");
      }
    } finally {
      setBusy("");
    }
  }

  async function saveCompletion(lessonId: string, completed: boolean) {
    setBusy(lessonId);
    setError("");
    setMessage("");
    try {
      const saved = await api(`/orders/lessons/${lessonId}/progress`, {
        method: "POST", body: { courseId: course.id, completed },
      }) as LessonProgress;
      setUpdatedProgress(saved);
      setConfirmed((previous) => ({ ...previous, [lessonId]: saved.completed }));
      setMessage(saved.completed ? "Lesson marked complete." : "Lesson marked incomplete.");
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Lesson progress could not be saved.");
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <div className={styles.courseHero}>
        <div>
          {heroImage && <div className={styles.heroImage}>
            <Image src={heroImage} alt="" fill sizes="(max-width: 850px) 100vw, 70vw" style={{ objectFit: "cover" }} />
          </div>}
          {(course.category || course.categorySlug) && <p className={styles.category}>{course.category || label(course.categorySlug)}</p>}
          <h1>{course.title}</h1>
          {course.subcategory && <p className={styles.category}>{course.subcategory}</p>}
          {course.description && <p className={styles.description}>{course.description}</p>}
          {(course.tags?.length ?? 0) > 0 && <div className={styles.tags}>{course.tags?.map((tag) => <span key={tag}>#{tag}</span>)}</div>}
          <ul className={styles.facts}>
            {course.level && <li>{label(course.level)}</li>}
            {course.duration && <li>{course.duration}</li>}
            {course.rating != null && <li>{course.rating} ★</li>}
            {course.students != null && <li>{course.students.toLocaleString()} learners</li>}
            <li>{modules.length} {modules.length === 1 ? "module" : "modules"}</li>
            <li>{displayedCount} {displayedCount === 1 ? "lesson" : "lessons"}</li>
            {course.price != null && <li>{formatPrice(course.price)}</li>}
          </ul>
        </div>
        <aside className={styles.joinBox}>
          {loadingSession || enrollments.loading ? <Notice loading>Checking enrollment…</Notice> :
            signInRequired ? <button className={styles.button} onClick={() => openAuth("login")}>Sign in again to continue</button> :
            enrollmentError ? <Notice error retry={enrollments.retry}>{enrollmentError.message || "Enrollment information is unavailable."}</Notice> :
            canStudy ? <>
              <h2>Your progress</h2>
              {currentProgress ? <ProgressMeter progress={currentProgress} /> : progress.error ? <Notice error retry={progress.retry}>Progress is unavailable.</Notice> : <Notice loading>Loading progress…</Notice>}
              <a className={styles.button} href="#curriculum">Go to curriculum ↓</a>
            </> : enrollment ? <Notice>Enrollment status: {label(enrollment.status)}{enrollment.expiresAt && Date.parse(enrollment.expiresAt) <= Date.now() ? " · Access expired" : ""}.</Notice> :
            !user || canWrite ? <button className={styles.button} disabled={Boolean(busy)} onClick={enroll}>{busy === "enroll" ? "Enrolling…" : !user ? "Sign in to enroll" : "Enroll in course"} <span aria-hidden="true">↗</span></button> :
            <Notice>Enrollment is available to trainees and admins.</Notice>}
        </aside>
      </div>
      <div aria-live="polite">{message && <p className={styles.confirm}>{message}</p>}</div>
      {error && <Notice error>{error}</Notice>}
      <section id="curriculum" className={styles.curriculum}>
        <h2>Curriculum</h2>
        {!modules.length && <Notice>No modules have been added to this course.</Notice>}
        {modules.map((module) => (
          <section className={styles.module} key={module.id}>
            <header className={styles.moduleHead}>
              <div><span className={styles.moduleNumber}>Module {module.position}</span><h3>{module.title}</h3></div>
              {module.description && <p>{module.description}</p>}
            </header>
            {!(module.lessons || []).length && <p className={styles.emptyLesson}>No lessons have been added to this module.</p>}
            {(module.lessons || []).map((lesson) => {
              const expanded = openLesson === lesson.id;
              const accessible = canStudy || lesson.freePreview;
              return (
                <div className={styles.lesson} key={lesson.id}>
                  <button className={styles.lessonToggle} aria-expanded={expanded} aria-controls={`lesson-${lesson.id}`}
                    onClick={() => setOpenLesson(expanded ? null : lesson.id)}>
                    <span className={styles.lessonIcon} aria-hidden="true">{confirmed[lesson.id] === true ? "✓" : lesson.type === "VIDEO" ? "▷" : "≡"}</span>
                    <span className={styles.lessonTitle}>{lesson.title}<small>{[label(lesson.type), lesson.durationInSeconds && lesson.durationInSeconds > 0 && `${Math.ceil(lesson.durationInSeconds / 60)} min`, lesson.freePreview && "Free preview"].filter(Boolean).join(" · ")}</small></span>
                    <span className={styles.expand} aria-hidden="true">{expanded ? "−" : "+"}</span>
                  </button>
                  <div hidden={!expanded} id={`lesson-${lesson.id}`} className={styles.lessonBody}>
                    {expanded && (accessible ? <>
                      <LessonMaterial lesson={lesson} />
                      {canStudy && canWrite && <div className={styles.controls}>
                        {confirmed[lesson.id] !== true && <button className={styles.smallButton} disabled={Boolean(busy)} onClick={() => saveCompletion(lesson.id, true)}>Mark complete</button>}
                        {confirmed[lesson.id] === true && <span className={styles.completed}>✓ Complete</span>}
                        {confirmed[lesson.id] !== false && <button className={styles.textButton} disabled={Boolean(busy)} onClick={() => saveCompletion(lesson.id, false)}>Mark incomplete</button>}
                      </div>}
                    </> : <p>Enroll in this course to open this lesson.</p>)}
                  </div>
                </div>
              );
            })}
          </section>
        ))}
      </section>
    </>
  );
}

export default function CoursePage() {
  const { slug } = useParams<{ slug: string }>();
  const course = useRead<Course>(slug ? `/courses/${encodeURIComponent(slug)}` : null);
  const session = useSession();
  return (
    <div className={styles.page}>
      <nav aria-label="Breadcrumb" className={styles.crumb}><Link href="/">Course catalog</Link><span aria-hidden="true">/</span> Course details</nav>
      {course.loading && <Notice loading>Loading course…</Notice>}
      {course.error && <Notice error retry={course.retry}>{course.error.message || "This course could not be loaded."}</Notice>}
      {course.data && <CourseExperience key={`${course.data.id}:${session.user?.id || "guest"}`} course={course.data} user={session.user} loadingSession={session.loading} openAuth={session.openAuth} />}
    </div>
  );
}
