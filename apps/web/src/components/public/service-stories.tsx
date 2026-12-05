import { ArrowLeft, ArrowRight, Boxes, Compass, Layers, Shapes, Video } from 'lucide-react';

const icons = [Layers, Boxes, Compass, Shapes, Video];

export type ServiceStory = {
  id: string;
  slug: string;
  name?: string;
  title?: string;
  summary?: string;
  description?: string;
  publishedAt?: string | null;
  image?: { url: string; alt: string } | null;
};

export function ServiceStories({ locale, items }: { locale: 'ar' | 'en'; items: ServiceStory[] }) {
  const more = locale === 'ar' ? 'تابع القراءة' : 'Continue reading';
  const kicker = locale === 'ar' ? 'خدمة' : 'Service';
  const Forward = locale === 'ar' ? ArrowLeft : ArrowRight;
  return (
    <div className="story-grid">
      {items.map((item, index) => {
        const Icon = icons[index % icons.length] ?? Layers;
        const name = item.name ?? item.title ?? '';
        const when = item.publishedAt ? storyDate(item.publishedAt, locale) : null;
        return (
          <a key={item.id} className="story-card" href={`/${locale}/services/${item.slug}`}>
            <span className="story-media">
              {item.image?.url ? (
                <img src={item.image.url} alt={item.image.alt || ''} />
              ) : (
                <span className="story-fallback" aria-hidden="true">
                  <Icon className="icon icon-lg" />
                </span>
              )}
              {when ? (
                <span className="story-date">
                  <strong>{when.day}</strong>
                  <span>{when.month}</span>
                </span>
              ) : null}
            </span>
            <span className="story-body">
              <span className="story-kicker">{kicker}</span>
              <h3>{name}</h3>
              <span className="story-more">
                {more}
                <Forward className="icon icon-sm" aria-hidden="true" />
              </span>
            </span>
          </a>
        );
      })}
    </div>
  );
}

function storyDate(value: string, locale: 'ar' | 'en') {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const lang = locale === 'ar' ? 'ar-EG' : 'en';
  return {
    day: new Intl.DateTimeFormat(lang, { day: '2-digit', numberingSystem: 'latn' }).format(date),
    month: new Intl.DateTimeFormat(lang, { month: 'long', numberingSystem: 'latn' }).format(date),
  };
}
