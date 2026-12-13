// Клиентская часть покупки, расписания и кабинета: запросы к /api/v1, вход по SMS, форматирование.
// Те же запросы будет делать мобильное приложение (с токеном в Authorization вместо cookie).

export type ApiError = { error: string; message: string; status: number };

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const url = `/api/v1/${path.replace(/^\//, '')}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method || (opts.body ? 'POST' : 'GET'),
      headers: opts.body ? { 'content-type': 'application/json' } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw { error: 'network', message: 'Нет связи. Проверьте интернет и попробуйте ещё раз.', status: 0 } as ApiError;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw { error: data.error || 'server', message: data.message || 'Ошибка сервера', status: res.status } as ApiError;
  return data as T;
}

export const rub = (n: number) => `${n.toLocaleString('ru-RU').replace(/ | /g, ' ')} ₽`;
export const fmtPhone = (d: string) => `+7 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7, 9)}-${d.slice(9, 11)}`;
export const digits = (v: string) => v.replace(/\D/g, '');

// Маска телефона в поле: +7 (XXX) XXX-XX-XX
export function maskPhone(input: HTMLInputElement) {
  input.addEventListener('input', () => {
    let d = digits(input.value);
    if (d.startsWith('8')) d = '7' + d.slice(1);
    if (!d.startsWith('7')) d = '7' + d;
    d = d.slice(0, 11);
    const p = [d.slice(1, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)];
    input.value = '+7' + (p[0] ? ` (${p[0]}` : '') + (p[0].length === 3 ? ')' : '') + (p[1] ? ` ${p[1]}` : '') + (p[2] ? `-${p[2]}` : '') + (p[3] ? `-${p[3]}` : '');
  });
}

const DOW = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
export const dParts = (date: string) => {
  const d = new Date(`${date}T12:00:00Z`);
  return { dow: DOW[d.getUTCDay()], day: d.getUTCDate(), mon: MON[d.getUTCMonth()] };
};
export const dHuman = (date: string) => {
  const p = dParts(date);
  return `${p.day} ${p.mon}`;
};

// Кто вошёл: null, если нет сессии
export async function me() {
  try {
    return await api('me/');
  } catch (e) {
    if ((e as ApiError).status === 401) return null;
    throw e;
  }
}

// Открыть окно входа (компонент AuthDialog). Возвращает true, если клиент вошёл.
export function login(reason?: string): Promise<boolean> {
  const dlg = document.querySelector<HTMLDialogElement>('dialog[data-auth]');
  if (!dlg) return Promise.resolve(false);
  return new Promise((resolve) => {
    const why = dlg.querySelector<HTMLElement>('[data-auth-why]');
    if (why) why.textContent = reason || 'Введите номер телефона, который вы указывали в клубе. Пришлём код в SMS.';
    let ok = false;
    const done = () => {
      ok = true;
      dlg.close();
    };
    dlg.addEventListener('u210:auth', done, { once: true });
    dlg.addEventListener('close', () => {
      dlg.removeEventListener('u210:auth', done);
      resolve(ok);
    }, { once: true });
    dlg.showModal();
    dlg.querySelector<HTMLInputElement>('input[name=phone]')?.focus();
  });
}

export function msg(el: HTMLElement | null, text: string, kind: 'err' | 'ok' = 'err') {
  if (!el) return;
  el.textContent = text;
  el.className = `sh-msg ${text ? `is-${kind}` : ''}`;
}
