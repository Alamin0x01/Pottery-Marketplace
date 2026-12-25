import { Link } from 'react-router-dom';
import { Container } from '../components/layout/Layout.jsx';
import { CollectionHero } from '../components/shop/CollectionHero.jsx';

import { Icon } from '../components/ui/Icon.jsx';
import { EmptyState, ErrorState } from '../components/ui/States.jsx';
import { ProductCard, ProductCardSkeleton, ProductGrid } from '../components/shop/ProductCard.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { storeApi } from '../services/storeApi.js';
const categoryImages = {
  Kitchenware: 'lidded-clay-pot', Tableware: 'clay-tea-cups', Storage: 'water-storage-jar',
  'Home Decoration': 'clay-vase', Garden: 'leaf-pattern-pot',
};

function SectionHeading({ eyebrow, title, action }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta-600">{eyebrow}</p>}
        <h2 className="mt-1 text-3xl text-clay-brown sm:text-4xl">{title}</h2>
      </div>
      {action}
    </div>
  );
}

const ViewAll = ({ to, children = 'View all' }) => (
  <Link to={to} className="inline-flex items-center gap-1.5 text-sm font-medium text-terracotta-700 hover:text-terracotta-600">
    {children} <Icon name="arrow" className="h-4 w-4" />
  </Link>
);

function FeaturedProducts() {
  // Fill a short featured row with recent listings without repeating pieces.
  const state = useAsync(async (signal) => {
    const featured = await storeApi.products({ featured: 'true', limit: 4 }, signal);
    if (featured.items.length === 4) return { items: featured.items, featured: true };
    const newest = await storeApi.products({ limit: 4 }, signal);
    const items = [...new Map([...featured.items, ...newest.items].map(p => [p.id, p])).values()];
    return { items: items.slice(0, 4), featured: featured.items.length > 0 };
  }, []);
  const { data, error, loading, reload } = state;
  return (
    <section className="py-9 sm:py-12" aria-labelledby="featured-heading">
      <Container>
        <SectionHeading eyebrow={data?.featured === false ? 'Fresh from the kiln' : 'The Mati selection'} title={data?.featured === false ? 'New arrivals' : 'Featured pieces'} action={<ViewAll to="/shop">Shop all pottery</ViewAll>} />
        <span id="featured-heading" className="sr-only">Featured pottery</span>
        {error && !data ? (
          <ErrorState error={error} onRetry={reload} />
        ) : loading && !data ? (
          <ProductGrid>{Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)}</ProductGrid>
        ) : data.items.length === 0 ? (
          <EmptyState icon="box" title="New pieces are on their way" description="Potters are preparing their first listings. Please check back soon." />
        ) : (
          <ProductGrid>{data.items.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</ProductGrid>
        )}
      </Container>
    </section>
  );
}

function PopularCategories() {
  const { data, error, loading, reload } = useAsync((signal) => storeApi.categories(signal), []);
  const shown = (data ?? []).filter((c) => c.count > 0);
  return (
    <section className="bg-beige/50 py-16">
      <Container>
        <SectionHeading eyebrow="Collections" title="Shop by category" />
        {error && !data ? (
          <ErrorState error={error} onRetry={reload} compact />
        ) : loading && !data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <div key={i} className="h-32 animate-pulse rounded-3xl bg-sand/50" />)}</div>
        ) : shown.length === 0 ? (
          <p className="text-clay-soft">Categories appear here as soon as pieces are listed.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {shown.map(c => (
              <li key={c.name}>
                <Link to={'/shop?category=' + encodeURIComponent(c.name)} className="collection-tile">
                  <img loading="lazy" alt="" src={'/images/products/' + (categoryImages[c.name] ?? 'tableware-collection') + '.jpg'} />
                  <div>
                    <h3>{c.name}<Icon name="arrow" className="h-5 w-5 shrink-0" /></h3>
                    <p>{c.count} {c.count === 1 ? 'piece' : 'pieces'}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </section>
  );
}

function FeaturedPotters() {
  const { data, error, loading, reload } = useAsync((signal) => storeApi.featuredPotters(signal), []);
  if (!loading && !error && (data ?? []).length === 0) return null; // nothing real to show: no empty section
  return (
    <section className="py-16">
      <Container>
        <SectionHeading eyebrow="The makers" title="Meet our potters" />
        {error && !data ? (
          <ErrorState error={error} onRetry={reload} compact />
        ) : loading && !data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <div key={i} className="h-40 animate-pulse rounded-3xl bg-sand/50" />)}</div>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((p, i) => (
              <li key={p.id} className="animate-fade-up rounded-3xl border border-sand bg-white/70 p-6" style={{ animationDelay: `${i * 60}ms` }}>
                <div className="flex items-center gap-4">
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-terracotta-100 font-display text-2xl text-terracotta-700">{p.name[0]}</span>
                  <div>
                    <h3 className="text-xl text-clay-brown">{p.name}</h3>
                    <p className="flex items-center gap-1 text-sm text-clay-soft"><Icon name="pin" className="h-4 w-4" />{p.village}, {p.district}</p>
                  </div>
                </div>
                {p.bio && <p className="mt-4 text-sm leading-relaxed text-clay-soft">{p.bio}</p>}
                <Link to={`/shop?potter=${p.id}`} className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-terracotta-700 hover:text-terracotta-600">
                  See {p.productCount} {p.productCount === 1 ? 'piece' : 'pieces'} <Icon name="arrow" className="h-4 w-4" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </section>
  );
}

const STEPS = [
  ['Choose your pieces', 'Browse the shop and add what you like. Nothing is charged online.'],
  ['Send an order request', 'Tell us who you are and where to deliver. We pass your request to the potter.'],
  ['The potter calls you', 'You agree the final price directly with the person who made the piece.'],
  ['Delivery', 'Once the order is confirmed the piece is prepared and sent to you. You can follow every step.'],
];

export function HomePage() {
  return (
    <div className="shop-front">
      <CollectionHero />
      <FeaturedProducts />
      <PopularCategories />
      <FeaturedPotters />

      <section id="craft" className="scroll-mt-20 bg-clay-brown py-12 md:py-20 text-cream">
        <Container className="grid gap-12 md:grid-cols-2 md:items-center">
          <img loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover" src="/images/products/tableware-collection.jpg" alt="A collection of terracotta cups, plates and lidded pots" />
          <div className="space-y-4 text-base leading-relaxed text-sand sm:text-lg">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-terracotta-200">Our craft</p>
            <h2 className="mt-3 text-4xl text-cream sm:text-5xl">A tradition shaped by hand</h2>
            <p>Pottery has been part of village life in Bangladesh for generations. Clay is dug from the riverbank, shaped on the wheel or by hand, dried in the sun and fired in a kiln.</p>
            <p>Follow the curves of a rim or the grooves along a cup. Each small variation tells you something about the hands that shaped it.</p>
          </div>
        </Container>
      </section>

      <section className="py-12 md:py-20" aria-labelledby="why-heading">
        <Container>
          <SectionHeading eyebrow="Why handmade" title="Why choose handmade pottery" />
          <span id="why-heading" className="sr-only">Why choose handmade pottery</span>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['hand', 'One of a kind', 'Every piece is shaped by hand, so no two are exactly alike.'],
              ['leaf', 'Natural material', 'Ask the maker about the finish and how to care for your piece.'],
              ['flame', 'Made to be used', 'Traditional forms for cooking, storing water and serving at the table.'],
              ['heart', 'Supports the maker', 'You deal with the potter directly, so your purchase reaches the person who made it.'],
            ].map(([icon, title, text], i) => (
              <li key={title} className="animate-fade-up rounded-3xl border border-sand bg-white/60 p-6" style={{ animationDelay: `${i * 70}ms` }}>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-terracotta-50 text-terracotta-600"><Icon name={icon} className="h-6 w-6" /></span>
                <h3 className="mt-4 text-xl text-clay-brown">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-clay-soft">{text}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section id="how-it-works" className="scroll-mt-20 bg-beige/60 py-12 md:py-20">
        <Container>
          <SectionHeading eyebrow="Simple and personal" title="How ordering works" />
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="relative rounded-3xl bg-cream p-6 shadow-sm ring-1 ring-sand/70">
                <span className="font-display text-5xl text-terracotta-200">{i + 1}</span>
                <h3 className="mt-2 text-xl text-clay-brown">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-clay-soft">{text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 flex items-start gap-2 text-sm text-clay-soft"><Icon name="phone" className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-600" />Orders are requests, not purchases: the potter is never assumed to have accepted until you hear from them.</p>
        </Container>
      </section>
    </div>
  );
}
