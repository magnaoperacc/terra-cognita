import { useState } from 'react';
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
    body: 'Drop in a CSV or JSON keyed by ISO code or region name. Download a template listing every code the importer accepts — 251 national, 4,596 subnational.'
  },
  {
    n: '03',
    title: 'Style and animate',
    body: 'Colour regions by any numeric or categorical field, pick a ramp and a linear, quantile, or log scale, then animate a year-by-year timeline.'
  },
  {
    n: '04',
    title: 'Export or share',
    body: 'Save a PNG, JPEG, or animated GIF, or copy a link that carries the whole visualization. Share it view-only when you want it looked at, not edited.'
  }
];

const FEATURES = [
  {
    title: '3D globe and 2D map',
    body: 'The same data on a WebGL globe or six 2D projections — Natural Earth, Robinson, Winkel Tripel, Mercator, Equirectangular, Van der Grinten.'
  },
  {
    title: 'National and subnational',
    body: '251 countries and 4,596 first-level subdivisions, with full 10m coastlines dissolved from one shared topology so both views agree exactly.'
  },
  {
    title: 'Choropleths that read the data',
    body: 'Numeric and categorical fields are detected on import. Sequential, diverging, and custom two- or three-colour ramps, with clamps and a live legend.'
  },
  {
    title: 'An area of focus',
    body: 'Mark one country, state, or province as the subject. Its boundary is outlined and everything around it recedes, in both views and in every export.'
  },
  {
    title: 'Timelines',
    body: 'One wide CSV — region down the first column, year across the top — becomes an animation. Lock the colour scale so frames stay comparable.'
  },
  {
    title: 'Exports that carry context',
    body: 'PNG, JPEG, or GIF at up to 3× resolution, with the colour scale, the active year, and value labels drawn exactly as they appear on screen.'
  },
  {
    title: 'Private and offline-capable',
    body: 'Everything runs in your browser. Nothing you import is uploaded, and the whole app can be saved as a single self-contained HTML file.'
  }
];

/**
 * The live example is deliberately click-to-load: the full country geometry is
 * several megabytes, and a landing page should not spend that before a visitor
 * has asked to see anything.
 */
function ExampleStage() {
  const [shown, setShown] = useState(false);

  return (
    <section className="site-shell home-example">
      <div className="home-section-head">
        <h2>See it with real data</h2>
        <p className="dim">
          Land area measured from the map's own polygons, on a logarithmic colour scale.
          Hover a region to read its value.
        </p>
      </div>
      <div className="example-stage">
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
        <HeroGlobe />
        <div className="home-hero-copy">
          <h1>Turn geographic data into an interactive world.</h1>
          <p className="site-lead">
            Terra Cognita puts your own data on a 3D globe and on 2D maps. Import a CSV,
            colour regions by any field, animate it year by year, and export or share
            the result — all in the browser, with nothing uploaded anywhere.
          </p>
        </div>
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
          <h2>What is in it</h2>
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
        <p className="dim small">
          Terra Cognita is part of{' '}
          <span>Magna Opera</span>.
        </p>
      </section>
    </SitePage>
  );
}
