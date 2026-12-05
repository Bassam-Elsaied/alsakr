import { Eye, ImageOff } from 'lucide-react';
import { money, type ProductCard as Product } from '@/lib/api';

export function ProductCard({
  locale,
  product,
  variant = 'band',
  heading,
}: {
  locale: 'ar' | 'en';
  product: Product;
  variant?: 'band' | 'shop';
  heading?: 'h2' | 'h3';
}) {
  const price = money(product.price, locale);
  const href = `/${locale}/products/${product.slug}`;
  const viewLabel = locale === 'ar' ? `عرض ${product.name}` : `View ${product.name}`;
  const askLabel = locale === 'ar' ? 'السعر عند الطلب' : 'Price on request';
  const Title = heading ?? (variant === 'shop' ? 'h2' : 'h3');
  return (
    <article className={variant === 'shop' ? 'product-card shop-card' : 'product-card'}>
      <a href={href} className="product-media">
        {product.image ? <img src={product.image.url} alt={product.image.alt || product.name} /> : <ImageOff className="icon icon-lg" aria-hidden="true" />}
      </a>
      <div className="product-body">
        {variant === 'shop' && product.categoryName ? (
          <p className="product-cat">
            {product.categorySlug ? (
              <a href={`/${locale}/products?category=${encodeURIComponent(product.categorySlug)}`}>{product.categoryName}</a>
            ) : (
              product.categoryName
            )}
          </p>
        ) : null}
        <Title><a href={href}>{product.name}</a></Title>
        {variant === 'shop' ? (
          <div className="shop-card-row">
            <p className={price ? 'price' : 'price is-ask'}>{price ? <bdi>{price}</bdi> : askLabel}</p>
            <a className="shop-open" href={href} aria-label={viewLabel}>
              <Eye className="icon icon-sm" aria-hidden="true" />
            </a>
          </div>
        ) : price ? (
          <p className="price"><bdi>{price}</bdi></p>
        ) : null}
      </div>
    </article>
  );
}
