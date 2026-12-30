import { useEffect, useRef, useState } from 'react';
import HeroGlobe from './HeroGlobe.jsx';
import { SitePage, SiteLink } from './SiteChrome.jsx';
import ExamplePreview from './ExamplePreview.jsx';

const STEPS = [
  {
    n: '01',
    title: 'Explore',
    body: 'Spin the 3D globe or pan a 2D projection. Search for a country, state, or province by name or code, click any region to inspect it, or focus on one to bring it forward.'
  },
  {
    n: '02',
    title: 'Add data',
    body: 'Drop in a CSV or JSON keyed by ISO code or region name. Download a template listing every code the importer accepts.'
  },
  {
    n: '03',
    title: 'Style and animate',
    body: 'Colour regions by any numeric or categorical field, pick a ramp and a linear, quantile, or log scale, then animate a year-by-year timeline.'
  },
  {
    n: '04',
    title: 'Export or share',
    body: 'Save a PNG, JPEG, animated GIF, or WebM video, download an interactive map that opens offline, or copy a short link to your map. Links can be view-only.'
  }
];

// Only what the steps above do not already say.
const FEATURES = [
  {
    title: 'World Bank data built in',
    body: 'Map GDP, population, GDP per capita, and life expectancy by year, and open a guide to any country.'
  },
  {
    title: 'National and subnational',
    body: '251 countries and 4,596 first-level subdivisions, on a 3D globe or six 2D projections.'
  },
  {
    title: 'Ask an AI assistant',
    body: 'Connect Claude, or another assistant that supports MCP, and ask for a map, or a timeline with the borders of each year. It opens beside the chat where the assistant allows it, with a link you can open and share.'
  },
  {
    title: 'You choose what is shared',
    body: 'Your work is saved in your own browser. A copy goes to our server only when you copy a share link, or when you ask an AI assistant to make a map.'
  }
];

/**
 * The live example loads itself once it is scrolled into view. Not on arrival:
 * the full country geometry is several megabytes and takes about a second to
 * decode and draw, which would stall the top of the page for visitors who never
 * get this far. A browser asking to save data keeps the button instead.
 */
function ExampleStage() {
  const [shown, setShown] = useState(false);
  const stage = useRef(null);

  useEffect(() => {
    if (navigator.connection?.saveData) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setShown(true);
    });
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="site-shell home-example">
      <div className="home-section-head">
        <h2>See it with real data</h2>
        <p className="dim">
          Land area measured from the map's own polygons, on a logarithmic colour scale.
          Hover a region to read its value.
        </p>
      </div>
      <div ref={stage} className="example-stage">
        {shown ? <ExamplePreview /> : (
          <div className="example-placeholder">
            <p>A live 2D map, coloured by an example dataset.</p>
            <button className="btn primary" onClick={() => setShown(true)}>Load the live example</button>
            <p className="dim small">Loads the full country geometry — a few megabytes.</p>
          </div>
        )}
      </div>
    </section>
  );
}

export default function Home({ path }) {
  return (
    <SitePage path={path} wide>
      <section className="site-shell home-hero">
        <div className="home-hero-copy">
          <h1>Turn geographic data into an interactive world.</h1>
          <p className="site-lead">
            Terra Cognita puts your own data on a 3D globe and on 2D maps. Import a CSV,
            colour regions by any field, animate it year by year, and export or share
            the result. There is nothing to install and no account.
          </p>
        </div>
        <HeroGlobe />
      </section>

      <section className="site-shell home-steps" aria-label="How it works">
        {STEPS.map((step) => (
          <article key={step.n} className="home-step">
            <span className="cu-label step-number">{step.n}</span>
            <h3>{step.title}</h3>
            <p className="dim">{step.body}</p>
          </article>
        ))}
      </section>

      <ExampleStage />

      <section className="site-shell home-features" aria-label="Features">
        <div className="home-section-head">
          <h2>Also included</h2>
        </div>
        <div className="feature-grid">
          {FEATURES.map((feature) => (
            <article key={feature.title} className="feature-card">
              <h3>{feature.title}</h3>
              <p className="dim">{feature.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="site-shell home-final">
        <h2>Start with your own data.</h2>
        <p className="dim">
          Bring a spreadsheet you already have, or open the app and explore the map first.
        </p>
        <div className="home-cta">
          <SiteLink to="/app" className="btn primary large">Go to app</SiteLink>
          <SiteLink to="/support" className="btn large">Read the guide</SiteLink>
        </div>
      </section>
    </SitePage>
  );
}
