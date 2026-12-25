import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon.jsx';

const collections = [
  { image: 'clay', alt: 'Terracotta pottery in warm afternoon light', category: 'Home Decoration', title: 'Earth to', accent: 'home.', copy: 'Handmade pottery from Bangladesh, shaped for everyday life and the spaces you love.' },
  { image: 'tea', alt: 'A steaming cup of tea among ribbed clay cups', category: 'Tableware', title: 'Time for', accent: 'tea.', copy: 'Bring everyone to the table with warm clay cups made for sharing a fresh pot of cha.' },
  { image: 'jar', alt: 'Two lidded jars in late sunlight', category: 'Storage', title: 'Room for', accent: 'ritual.', copy: 'Give everyday essentials a place on the shelf with lidded jars in natural earthen tones.' },
];

export function CollectionHero() {
  const [index, setIndex] = useState(0);
  const start = useRef(null);
  const item = collections[index];
  const move = by => setIndex(i => (i + by + collections.length) % collections.length);
  const link = '/shop?category=' + encodeURIComponent(item.category);
  return (
    <section aria-label="Pottery collections" aria-roledescription="carousel" className="collection-hero"
      onTouchStart={e => { start.current = e.touches.length === 1 ? e.touches[0] : null; }}
      onTouchCancel={() => { start.current = null; }}
      onTouchEnd={e => {
        if (!start.current) return;
        const dx = e.changedTouches[0].clientX - start.current.clientX;
        const dy = e.changedTouches[0].clientY - start.current.clientY;
        if (Math.abs(dx) > Math.max(55, Math.abs(dy) * 2)) move(dx < 0 ? 1 : -1);
        start.current = null;
      }}>
      {collections.map((slide, i) => (
        <img key={slide.image} aria-hidden={i !== index} alt={slide.alt} src={'/images/' + slide.image + '-studio.jpg'}
          fetchPriority={i === 0 ? 'high' : 'low'} className={'studio-photo' + (i === index ? ' current' : '')} />
      ))}
      <div className="hero-inner">
        <div className="hero-copy">
          <p className="hero-kicker">Handmade in Bangladesh</p>
          <div aria-live="polite" aria-atomic="true">
            <div key={index} className="animate-fade-up">
              <h1>{item.title} <em>{item.accent}</em></h1>
              <p className="hero-description">{item.copy}</p>
            </div>
          </div>
          <div className="hero-actions">
            <Link to="/shop" className="shop-cta">Shop all pottery <Icon name="arrow" className="h-5 w-5" /></Link>
            <Link to="/#craft" className="story-link">Our craft</Link>
          </div>
        </div>
        <div className="slide-controls">
          <span className="slide-index" aria-label={'Slide ' + (index+1) + ' of 3'}>0{index+1}<span><i style={{width: (index+1)*100/collections.length+'%'}} /></span>03</span>
          <Link to={link}>{item.category} ↗</Link>
          <button type="button" aria-label="Previous collection" onClick={() => move(-1)}><Icon name="arrow" className="h-5 w-5 rotate-180" /></button>
          <button type="button" aria-label="Next collection" onClick={() => move(1)}><Icon name="arrow" className="h-5 w-5" /></button>
        </div>
      </div>
    </section>
  );
}
