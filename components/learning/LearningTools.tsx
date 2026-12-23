"use client";

import { useEffect, useState, type ReactNode } from "react";
import { api } from "../../lib/client";
import styles from "./Learning.module.css";

interface ReadResult<T> {
  data: T | undefined;
  error: Error | undefined;
  loading: boolean;
  retry: () => void;
}

/** A response is displayed only for the account and path that requested it. */
export function useRead<T = unknown>(path: string | null, scope: string | number = ""): ReadResult<T> {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: T; error?: Error } | null>(null);
  const key = JSON.stringify([path, scope, version]);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api(path, { signal: controller.signal }).then(
      (data: T) => {
        if (!controller.signal.aborted) setResult({ key, data });
      },
      (error: Error) => {
        if (!controller.signal.aborted) setResult({ key, error });
      },
    );
    return () => controller.abort();
  }, [path, key]);

  return {
    data: result?.key === key ? result.data : undefined,
    error: result?.key === key ? result.error : undefined,
    loading: Boolean(path && result?.key !== key),
    retry: () => setVersion((value) => value + 1),
  };
}

export function label(value: unknown) {
  const text = String(value || "").toLowerCase().replace(/[_-]+/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function lessonCount(course: { modules?: { lessons?: unknown[] }[] }) {
  return (course.modules || []).reduce((count, module) => count + (module.lessons || []).length, 0);
}

export function ProgressMeter({ progress }: { progress: { completedLessons: number; totalLessons: number; percentage: number } }) {
  return (
    <div className={styles.meter}>
      <div><span>{progress.completedLessons} of {progress.totalLessons} lessons complete</span><strong>{progress.percentage}%</strong></div>
      <progress aria-label="Course completion" max="100" value={progress.percentage} />
    </div>
  );
}

export function Notice({ children, retry, error = false, loading = false }: { children: ReactNode; retry?: () => void; error?: boolean; loading?: boolean }) {
  const classes = [error ? styles.error : styles.notice, loading ? "loading" : ""].filter(Boolean).join(" ");
  return (
    <div className={classes} role={error ? "alert" : "status"}>
      <span>{children}</span>
      {retry && <button className={styles.textButton} onClick={retry}>Try again</button>}
    </div>
  );
}
