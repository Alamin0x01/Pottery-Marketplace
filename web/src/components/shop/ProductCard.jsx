import { useState } from 'react';
import { useCart } from '../../context/CartContext.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Link } from 'react-router-dom';
import { ProductImage } from './ProductImage.jsx';
import { Skeleton } from '../ui/States.jsx';
import { formatBdt, stockLabel } from '../../utils/format.js';

export function ProductCard({ product, index = 0 }) {
  const cart = useCart();
  const [notice, setNotice] = useState('');
  function addPiece() {
    const result = cart.add(product.id, 1, product.stock);
    setNotice(result === 'cart-full' ? 'Cart full' : result === 'at-limit' ? 'Stock limit reached' : 'Added to cart');
  }
  const stock = stockLabel(product);
  return (
    <article className="product-tile group relative min-w-0 animate-fade-up" style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}>
      <Link to={`/shop/${product.id}`} className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-500 focus-visible:ring-offset-4 focus-visible:ring-offset-cream">
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-beige ring-1 ring-sand/60 transition duration-300 group-hover:shadow-lg group-hover:ring-terracotta-200">
          <ProductImage src={product.thumbUrl ?? product.imageUrl} alt={product.name} className="transition duration-700 ease-out group-hover:scale-105" />
          <span className="absolute left-2 top-4 hidden sm:block max-w-[calc(100%-4rem)] truncate rounded-full bg-cream/90 px-3 py-1 text-xs font-medium text-clay-brown backdrop-blur">{product.category}</span>
          {stock.tone === 'low' && <span className="absolute bottom-3 left-2 rounded-full bg-terracotta-600 px-3 py-1 text-xs font-medium text-white">{stock.text}</span>}
        </div>
        <div className="px-1 pt-3">
          <h3 className="text-lg sm:text-xl wrap-anywhere leading-snug text-clay-brown transition-colors group-hover:text-terracotta-700">{product.name}</h3>
          <p className="mt-0.5 text-xs sm:text-sm wrap-anywhere text-clay-soft">{product.seller.name} · {product.seller.village}, {product.seller.district}</p>
          <p className="mt-1.5 text-base font-semibold text-terracotta-700">{formatBdt(product.price)}</p>
        </div>
      </Link>
      {stock.tone !== 'out' && (
        <button type="button" onClick={addPiece} aria-label={'Add ' + product.name + ' to cart'}
          className="absolute right-2 top-2 grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-cream text-clay-brown shadow-sm transition hover:bg-[#284e40] hover:text-white active:scale-95">
          <Icon name="bag" className="h-5 w-5" />
        </button>
      )}
      <div role="status" className="text-xs text-[#284e40]">
        {notice && <>{notice} · <Link to="/cart" className="underline">View cart</Link></>}
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden="true">
      <Skeleton className="aspect-square w-full !rounded-2xl" />
      <Skeleton className="mt-3 h-5 w-3/4" />
      <Skeleton className="mt-2 h-4 w-1/2" />
      <Skeleton className="mt-2 h-5 w-1/4" />
    </div>
  );
}

export function ProductGrid({ children }) {
  return <div className="grid gap-x-3 gap-y-6 min-[375px]:grid-cols-2 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-3 xl:grid-cols-4">{children}</div>;
}
