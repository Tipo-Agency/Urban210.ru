// Каталог для продажи собирается из того же src/data/pricing.ts, что и витрина тарифов,
// поэтому цены на сайте и в оплате не разъедутся. Когда подключим 1С, адаптер сверит цены
// с 1С и проставит externalId; расхождение — ошибка, продажа не начнётся.
import { plans, terms, startFee } from '../../data/pricing';
import type { PriceGroup, Product } from './types';

export function siteCatalog(): Product[] {
  const month: Product[] = plans.map((p) => ({
    id: p.id,
    kind: 'month',
    name: `${p.name}, 1 месяц`,
    hours: p.hours,
    days: 30,
    groups: p.id === 'all',
    freezeDays: 0,
    price: { fresh: p.month, former: p.month, member: p.month },
    fee: startFee,
    features: p.features,
  }));
  const term: Product[] = terms.map((t) => ({
    id: t.id,
    kind: 'term',
    name: t.name,
    hours: t.hours,
    days: t.days,
    groups: true,
    freezeDays: t.months === 12 ? 30 : t.months === 6 ? 15 : 0,
    price: { ...t.price },
    fee: 0,
    features: t.features,
  }));
  return [...term, ...month];
}

// Сумма к оплате: цена для группы клиента плюс взнос. Взнос не берём с действующих членов клуба
// при продлении (уточнить у клуба: вопрос «взнос при продлении» в docs/shop/QUESTIONS.md).
export function priceFor(p: Product, group: PriceGroup) {
  const fee = group === 'member' ? 0 : p.fee;
  return { price: p.price[group], fee, total: p.price[group] + fee };
}
