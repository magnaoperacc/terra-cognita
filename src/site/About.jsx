import { MagnaOperaLink, ParentBrand } from './Brand.jsx';
import { SitePage } from './SiteChrome.jsx';
import { CONTACT_LINKS } from './contact.js';

export default function About({ path }) {
  return (
    <SitePage
      path={path}
      title="About Terra Cognita"
      lead="A passion project about geography, data, and looking at the world properly."
    >
      <div className="site-shell prose">
        <ParentBrand />
        <p>
          Terra Cognita is my passion project. I’m obsessed with geography and data, and I
          wasn’t able to find a tool that brought together the flexibility, visual quality,
          and ease of exploration I wanted—so I started building one.
        </p>
        <p>
          Terra Cognita is for anyone who wants to understand the world spatially. It combines
          interactive 3D and 2D maps, custom datasets, choropleths, timelines, and shareable
          exports in one browser-based workspace.
        </p>
        <p>
          Terra Cognita is part of{' '}
          <MagnaOperaLink>Magna Opera</MagnaOperaLink>,
          where I make other focused tools for exploring data and answering interesting
          questions.
        </p>

        <h2>How it is built</h2>
        <p>
          The app runs in your browser. Data you import stays on your machine — there is
          no account and no upload. The one exception is a map you ask an AI assistant to make,
          which is <a href="/support#ai">saved on the server</a> so that it can have a link.
          Geography comes from{' '}
          <a href="https://www.naturalearthdata.com" target="_blank" rel="noreferrer">Natural Earth</a>,
          which is in the public domain.
        </p>

        {!!CONTACT_LINKS.length && <>
          <h2>Elsewhere</h2>
          <ul className="link-list">
            {CONTACT_LINKS.map((link) => (
              <li key={link.label}>
                <span className="cu-label">{link.label}</span>
                <a href={link.href} target="_blank" rel="noreferrer">{link.href}</a>
              </li>
            ))}
          </ul>
        </>}
      </div>
    </SitePage>
  );
}
