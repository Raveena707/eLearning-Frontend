export const sessionRejectedEvent = 'lms:session-rejected';

export async function request(path, { body, ...options } = {}) {
  const response = await fetch(path, {
    ...options,
    cache: 'no-store',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw Object.assign(new Error(data?.message || 'The learning service could not respond. Try again.'), {
      status: response.status,
      code: data?.code,
    });
  }
  return data;
}

export function api(path, options) {
  return request('/api/lms' + path, options).catch(error => {
    if (error.status === 401 && !options?.signal?.aborted) {
      window.dispatchEvent(new Event(sessionRejectedEvent));
    }
    throw error;
  });
}

export function formatPrice(amount) {
  if (Number(amount) === 0) return 'Free';
  const currency = process.env.NEXT_PUBLIC_COURSE_CURRENCY;
  const options = /^[A-Z]{3}$/.test(currency || '') ? { style: 'currency', currency } : { maximumFractionDigits: 2 };
  return new Intl.NumberFormat('en', options).format(amount);
}
