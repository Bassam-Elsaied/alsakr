import { ArrowLeft, ArrowRight, Building2, Calendar, MapPin, type LucideIcon } from 'lucide-react';
import { placeLabel } from './places';

export type ProjectListItem = {
  id: string;
  slug: string;
  title?: string;
  summary?: string;
  year?: number | null;
  location?: string | null;
  image?: { url: string; alt: string } | null;
};

function order(index: number) {
  return String(index + 1).padStart(2, '0');
}

export function workImageAlt(alt: string | undefined, title: string) {
  const value = alt?.trim() ?? '';
  if (!value || /^[a-z0-9][a-z0-9 ._-]*$/i.test(value)) return title;
  return value;
}

export function ProjectTile({
  locale,
  href,
  anchorId,
  item,
  index,
  featured = false,
  kicker,
  more,
  contain = false,
}: {
  locale: 'ar' | 'en';
  href: string;
  anchorId?: string;
  item: ProjectListItem;
  index: number;
  featured?: boolean;
  kicker: string;
  more: string;
  contain?: boolean;
}) {
  const Forward = locale === 'ar' ? ArrowLeft : ArrowRight;
  const name = item.title ?? '';
  const place = placeLabel(item.location, locale);
  const meta = [
    typeof item.year === 'number' ? { key: 'year', icon: Calendar, label: String(item.year), ltr: true } : null,
    place ? { key: 'place', icon: MapPin, label: place, ltr: false } : null,
  ].filter((entry): entry is { key: string; icon: LucideIcon; label: string; ltr: boolean } => Boolean(entry));

  return (
    <a id={anchorId} className={`project-card${featured ? ' is-lead' : ''}`} href={href}>
      <span className={`project-shot${contain ? ' is-contain' : ''}`}>
        {item.image?.url ? (
          <img src={item.image.url} alt={workImageAlt(item.image.alt, name)} />
        ) : (
          <span className="project-fallback" aria-hidden="true">
            <Building2 className="icon" />
          </span>
        )}
        <span className="project-badge">
          <bdi dir="ltr">{order(index)}</bdi>
        </span>
      </span>
      <span className="project-body">
        <span className="project-kicker">{kicker}</span>
        <h2>{name}</h2>
        {meta.length ? (
          <span className="project-meta">
            {meta.map((entry) => {
              const Icon = entry.icon;
              return (
                <span key={entry.key}>
                  <Icon className="icon icon-sm" aria-hidden="true" />
                  {entry.ltr ? <bdi dir="ltr">{entry.label}</bdi> : entry.label}
                </span>
              );
            })}
          </span>
        ) : null}
        {item.summary ? <p>{item.summary}</p> : null}
        <span className="project-more">
          {more}
          <Forward className="icon icon-sm" aria-hidden="true" />
        </span>
      </span>
    </a>
  );
}
