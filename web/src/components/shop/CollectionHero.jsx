import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon.jsx';

const collections = [
  { image: 'clay-vase', alt: 'Round terracotta vase with a short neck', category: 'Home Decoration', title: 'Earth to', accent: 'home.', copy: 'Find a clay cup for your morning tea, a vase for the windowsill or a pot for the family table.' },
  { image: 'clay-tea-cups', alt: 'Stack of textured clay tea cups', category: 'Tableware', title: 'Time for', accent: 'tea.', copy: 'Gather around the table with small clay cups made for sharing a fresh pot of cha.' },
  { image: 'water-storage-jar', alt: 'Lidded jar with an incised pattern', category: 'Storage', title: 'Room for', accent: 'ritual.', copy: 'Bring a little texture to the kitchen shelf with the simple curves of a lidded earthen jar.' },
];

export function CollectionHero() {
  const [index, setIndex] = useState(0);
  const item = collections[index];
  const move = (by) => setIndex(i => (i + by + collections.length) % collections.length);
  const link = '/shop?category=' + encodeURIComponent(item.category);
  return (
    <section aria-label="Pottery collections" aria-roledescription="carousel" className="collection-hero">
      <div className="hero-inner">
        <div className="hero-copy" aria-live="polite">
          <div key={index} className="animate-fade-up">
            <p className="hero-kicker">Bangladesh · Handmade in clay</p>
            <h1>{item.title} <em>{item.accent}</em></h1>
            <p className="hero-description">{item.copy}</p>
          </div>
          <div className="hero-actions">
            <Link to="/shop" className="shop-cta">Shop all pottery <Icon name="arrow" className="h-5 w-5" /></Link>
            <Link to="/#craft" className="story-link">Our craft</Link>
          </div>
        </div>
        <div className="hero-stage">
          <Link to={link} aria-label={'Shop ' + item.category} className="hero-photo">
            <img key={item.image} src={'/images/products/' + item.image + '.jpg'} alt={item.alt} fetchPriority="high" className={'hero-image image-' + index} />
          </Link>
          <svg className="maker-mark" viewBox="0 0 110 110" aria-hidden="true">
            <defs><path id="seal-loop" d="M55,55m-40,0a40,40 0 1,1 80,0a40,40 0 1,1 -80,0"/></defs>
            <text fill="currentColor" fontSize="10" letterSpacing="2"><textPath href="#seal-loop" textLength="250">MATI • HANDMADE • BANGLADESH • </textPath></text>
            <g stroke="currentColor" fill="none" strokeWidth="1.5" strokeLinecap="round">
              <path d="M45 38h20m-17 1v6c0 4-13 6-12 16q1 10 10 13h18q9-3 10-13c1-10-12-12-12-16v-6M38 56q17 5 34 0M37 61q18 5 36 0M46 78h18"/>
            </g>
          </svg>
          <div className="slide-controls">
            <button type="button" aria-label="Previous collection" onClick={() => move(-1)}><Icon name="arrow" className="h-5 w-5 rotate-180" /></button>
            <span className="tabular-nums">0{index+1} / 03</span>
            <button type="button" aria-label="Next collection" onClick={() => move(1)}><Icon name="arrow" className="h-5 w-5" /></button>
            <Link to={link}>{item.category} ↗</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
