import { ArrowLeft, ArrowRight, Cable, Cctv, Layers, Phone, Shield, Wifi, type LucideIcon } from 'lucide-react';

export type ServiceListItem = {
  id: string;
  slug: string;
  name?: string;
  summary?: string;
  image?: { url: string; alt: string } | null;
};

const copy = {
  ar: {
    home: 'الرئيسية',
    crumb: 'مسار الصفحة',
    kicker: 'الحلول',
    title: 'الخدمات',
    lead: 'من الكابلات إلى الحماية والاتصالات. اختر الخدمة واطّلع على ما تشمله.',
    ask: 'اطلب الخدمة',
    products: 'المنتجات',
    index: 'فهرس الخدمات',
    service: 'خدمة',
    more: 'تفاصيل الخدمة',
    empty: 'لا يوجد محتوى منشور بعد.',
    closeTitle: 'تحتاج مساعدة في الاختيار؟',
    closeBody: 'صف الموقع أو الاحتياج، ونعود إليك بالخدمة الأنسب.',
    closeCta: 'تواصل معنا',
  },
  en: {
    home: 'Home',
    crumb: 'Breadcrumb',
    kicker: 'Solutions',
    title: 'Services',
    lead: 'From cabling to security and telephony. Choose a service and see what it covers.',
    ask: 'Request a service',
    products: 'Products',
    index: 'Service index',
    service: 'Service',
    more: 'Service details',
    empty: 'Nothing has been published yet.',
    closeTitle: 'Need help choosing?',
    closeBody: 'Describe the site or the need, and we will point you to the right service.',
    closeCta: 'Contact us',
  },
} as const;

const fallbacks = [Cable, Wifi, Shield, Phone, Cctv];

function iconFor(slug: string, index: number): LucideIcon {
  const key = slug.toLowerCase();
  if (key.includes('cabl') || key.includes('fiber')) return Cable;
  if (key.includes('wifi') || key.includes('switch')) return Wifi;
  if (key.includes('secur') || key.includes('firewall')) return Shield;
  if (key.includes('phone') || key.includes('tele')) return Phone;
  if (key.includes('video') || key.includes('camera') || key.includes('surveil')) return Cctv;
  return fallbacks[index % fallbacks.length] ?? Layers;
}

function order(index: number) {
  return String(index + 1).padStart(2, '0');
}

export function ServicesCatalog({ locale, items }: { locale: 'ar' | 'en'; items: ServiceListItem[] }) {
  const text = copy[locale];
  const Forward = locale === 'ar' ? ArrowLeft : ArrowRight;
  const lead = items.length >= 3;

  return (
    <article className="services-page">
      <header className="services-hero">
        <div className="container-page services-hero-grid">
          <div>
            <nav className="about-crumbs" aria-label={text.crumb}>
              <a href={`/${locale}`}>{text.home}</a>
              <span />
              <strong>{text.title}</strong>
            </nav>
            <p className="about-kicker">
              <span />
              {text.kicker}
            </p>
            <h1>{text.title}</h1>
            <p className="services-lead">{text.lead}</p>
            <div className="services-actions">
              <a className="btn btn-gold" href={`/${locale}/contact`}>
                {text.ask}
                <Forward className="icon icon-sm" aria-hidden="true" />
              </a>
              <a className="btn btn-outline" href={`/${locale}/products`}>
                {text.products}
              </a>
            </div>
          </div>
          {items.length > 1 ? (
            <nav className="services-index" aria-label={text.index}>
              <p>{text.index}</p>
              <ol>
                {items.map((item, index) => (
                  <li key={item.id}>
                    <a href={`#service-${item.id}`}>
                      <bdi dir="ltr">{order(index)}</bdi>
                      <span>{item.name}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
        </div>
      </header>

      <section className="services-catalog" aria-label={text.title}>
        <div className="container-page">
          {items.length === 0 ? <p className="empty-state">{text.empty}</p> : null}
          {items.length ? (
            <div className="services-list">
              {items.map((item, index) => {
                const Icon = iconFor(item.slug, index);
                const name = item.name ?? '';
                return (
                  <a
                    key={item.id}
                    id={`service-${item.id}`}
                    className={`service-card${lead && index === 0 ? ' is-lead' : ''}`}
                    href={`/${locale}/services/${item.slug}`}
                  >
                    <span className="service-shot">
                      {item.image?.url ? (
                        <img src={item.image.url} alt={item.image.alt || name} />
                      ) : (
                        <span className="service-fallback" aria-hidden="true">
                          <Icon className="icon" />
                        </span>
                      )}
                      <span className="service-badge">
                        <bdi dir="ltr">{order(index)}</bdi>
                      </span>
                    </span>
                    <span className="service-body">
                      <span className="service-kicker">{text.service}</span>
                      <h2>{name}</h2>
                      {item.summary ? <p>{item.summary}</p> : null}
                      <span className="service-more">
                        {text.more}
                        <Forward className="icon icon-sm" aria-hidden="true" />
                      </span>
                    </span>
                  </a>
                );
              })}
            </div>
          ) : null}
        </div>
      </section>

      {items.length ? (
        <section className="services-close">
          <div className="container-page">
            <div className="services-close-inner">
              <div>
                <h2>{text.closeTitle}</h2>
                <p>{text.closeBody}</p>
              </div>
              <a className="btn btn-gold" href={`/${locale}/contact`}>
                {text.closeCta}
                <Forward className="icon icon-sm" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      ) : null}
    </article>
  );
}
