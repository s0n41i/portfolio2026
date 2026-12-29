/* Writes a real page for every address, from index.html (the only file to edit by hand).
   Each page gets its own title, description, link preview, structured data and readable text,
   because most AI crawlers do not run scripts. No dependencies: `npm run build`. */
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import vm from 'node:vm';

const SITE = 'https://www.sonali.ca';
const LINKEDIN = 'https://www.linkedin.com/in/per-sonali/';
const FILM_DATE = '2026-12-22T01:45:48+00:00';
const root = new URL('../', import.meta.url);
const src = readFileSync(new URL('index.html', root), 'utf8');

const cut = (a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error('build-pages: cannot find ' + a);
  return src.slice(i, j);
};
const { META, PROJECTS, PHOTOS, PHOTO_SETS } = vm.runInNewContext(cut('const IMG =', 'const isNarrow') + ';({ META, PROJECTS, PHOTOS, PHOTO_SETS })');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const webpSize = path => {
  const b = readFileSync(new URL('.' + path, root)), kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  const n = b.readUInt32LE(21);
  return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1];
};
const img = (path, alt, first) => {
  const [w, h] = webpSize(path);
  return `<figure><img src="${path}" alt="${esc(alt)}" width="${w}" height="${h}"${first ? '' : ' loading="lazy"'}><figcaption>${esc(alt)}</figcaption></figure>`;
};

/* the about text is read out of the template, so it is only ever written once */
const aboutBlock = cut('{{ isAbout }}', 'See more');
const about = [...aboutBlock.matchAll(/<span>([^<]{120,})<\/span>/g)].map(m => m[1].replace(/\s+/g, ' ').trim());
if (about.length !== 2) throw new Error('build-pages: about text not found');

const ME = { '@id': SITE + '/#sonali' };
const person = {
  '@type': 'Person', ...ME, name: 'Sonali Patel', url: SITE + '/', jobTitle: 'Designer',
  description: META.about.desc, image: SITE + '/img/sonali-patel.webp',
  nationality: { '@type': 'Country', name: 'Canada' },
  affiliation: [
    { '@type': 'CollegeOrUniversity', name: 'Royal College of Art', url: 'https://www.rca.ac.uk/' },
    { '@type': 'CollegeOrUniversity', name: 'Imperial College London', url: 'https://www.imperial.ac.uk/' }
  ],
  knowsAbout: ['Speculative design', 'Robotics', 'Healthcare design', 'Wearable technology', 'UX design', 'Packaging design'],
  sameAs: [LINKEDIN, 'https://www.personali.co/']
};
const website = { '@type': 'WebSite', '@id': SITE + '/#website', url: SITE + '/', name: 'Sonali Patel', inLanguage: 'en', publisher: ME };
const crumbs = (...c) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [['Sonali Patel', '/'], ...c].map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p }))
});

const nav = '<nav><a href="/">Sonali Patel</a> / <a href="/about">about</a> / <a href="/design">design</a> / <a href="/photography">photography</a> / <a href="/contact">contact</a></nav>';
const list = PROJECTS.map(p => `<li><a href="/design/${p.key}">${esc(p.title)}</a> (${esc(p.tag)}, ${p.year}). ${esc(p.desc)}</li>`).join('\n      ');

const pages = [
  {
    path: '/', meta: META.cover, og: 'home', images: ['/img/sonali-patel.webp'],
    body: `<h1>Sonali Patel</h1>\n    <p>${about[0]}</p>\n    <h2>Design projects</h2>\n    <ul>\n      ${list}\n    </ul>`,
    ld: [website, person]
  },
  {
    path: '/about', meta: META.about, og: 'home', images: ['/img/sonali-patel.webp'],
    body: `<h1>Meet Sonali Patel</h1>\n    ${img('/img/sonali-patel.webp', 'Portrait of Sonali Patel', true)}\n    <p>Studying: Innovation Design Engineering, Royal College of Art &amp; Imperial College</p>\n    ${about.map(t => `<p>${t}</p>`).join('\n    ')}\n    <p><a href="${LINKEDIN}">LinkedIn</a></p>`,
    ld: [website, { '@type': 'ProfilePage', '@id': SITE + '/about', url: SITE + '/about', name: META.about.seo, isPartOf: { '@id': website['@id'] }, mainEntity: person }, crumbs(['About', '/about'])]
  },
  {
    path: '/design', meta: META.design, og: 'home', images: [],
    body: `<h1>Design projects by Sonali Patel</h1>\n    <ul>\n      ${list}\n    </ul>`,
    ld: [website, person, {
      '@type': 'CollectionPage', '@id': SITE + '/design', url: SITE + '/design', name: META.design.seo, about: ME, isPartOf: { '@id': website['@id'] },
      mainEntity: { '@type': 'ItemList', itemListElement: PROJECTS.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.title, url: SITE + '/design/' + p.key })) }
    }, crumbs(['Design', '/design'])]
  },
  {
    path: '/contact', meta: META.contact, og: 'home', images: [],
    body: `<h1>Contact Sonali Patel</h1>\n    <p>Send a message with the form on this page, or find Sonali on <a href="${LINKEDIN}">LinkedIn</a>.</p>`,
    ld: [website, person, { '@type': 'ContactPage', '@id': SITE + '/contact', url: SITE + '/contact', name: META.contact.seo, about: ME, isPartOf: { '@id': website['@id'] } }, crumbs(['Contact', '/contact'])]
  },
  {
    path: '/photography', meta: META.photography, og: 'home', images: PHOTOS.map(p => p.full),
    body: `<h1>Photography by Sonali Patel</h1>\n    <ul>${PHOTO_SETS.map(c => `<li><a href="/photography/${c.key}">${c.key}</a></li>`).join('')}</ul>\n    ${PHOTOS.map((p, n) => img(p.full, p.alt, !n)).join('\n    ')}`,
    ld: [website, person, { '@type': 'ImageGallery', '@id': SITE + '/photography', url: SITE + '/photography', name: META.photography.seo, creator: ME, isPartOf: { '@id': website['@id'] },
      image: PHOTOS.map(p => ({ '@type': 'ImageObject', contentUrl: SITE + p.full, caption: p.alt, creator: ME })) }, crumbs(['Photography', '/photography'])]
  },
  ...PHOTO_SETS.map(c => ({
    path: '/photography/' + c.key, meta: c, og: 'home', images: [],
    body: `<h1>${esc(c.seo.split(' | ')[0])} by Sonali Patel</h1>\n    ${c.photos.map((p, n) => img(p.full, p.alt, !n)).join('\n    ')}`,
    ld: [website, person, { '@type': 'ImageGallery', '@id': SITE + '/photography/' + c.key, url: SITE + '/photography/' + c.key, name: c.seo, creator: ME, isPartOf: { '@id': SITE + '/photography' } },
      crumbs(['Photography', '/photography'], [c.key, '/photography/' + c.key])]
  })),
  ...PROJECTS.map((p, i) => {
    const path = '/design/' + p.key, next = PROJECTS[(i + 1) % PROJECTS.length];
    const shots = [{ full: p.coverFull, alt: p.alt }, ...p.galleryV];
    const film = p.film && {
      '@type': 'VideoObject', name: p.title + ' film', description: p.filmAlt, contentUrl: SITE + p.film,
      thumbnailUrl: SITE + p.filmPoster, uploadDate: FILM_DATE
    };
    return {
      path, meta: p, og: p.key, ogAlt: p.alt, images: shots.map(s => s.full),
      body: `<article>\n    <h1>${esc(p.title)}</h1>\n    <p>${esc(p.tag)}, ${p.year}, by <a href="/about">Sonali Patel</a></p>\n    <p>${esc(p.text)}</p>\n    ${shots.map((s, n) => img(s.full, s.alt, !n)).join('\n    ')}\n    ${p.film ? `<p><a href="${p.film}">${esc(p.filmAlt)}</a></p>\n    ` : ''}</article>\n    <p>Next: <a href="/design/${next.key}">${esc(next.title)}</a></p>`,
      ld: [website, person, {
        '@type': 'CreativeWork', '@id': SITE + path, url: SITE + path, name: p.title, headline: p.seo.split(' | ')[0],
        description: p.text, genre: p.tag, dateCreated: p.year, inLanguage: 'en', creator: ME, isPartOf: { '@id': website['@id'] },
        image: shots.map(s => ({ '@type': 'ImageObject', contentUrl: SITE + s.full, caption: s.alt })),
        ...(film ? { video: film } : {})
      }, crumbs(['Design', '/design'], [p.title, path])]
    };
  })
];

const between = (html, name, inner) => {
  const re = new RegExp(`(<!-- seo:${name}[^>]*-->)[\\s\\S]*?([ \\t]*<!-- /seo:${name} -->)`);
  if (!re.test(html)) throw new Error('build-pages: marker missing: ' + name);
  return html.replace(re, (_, a, b) => a + '\n' + inner + '\n' + b);
};
const render = p => {
  const url = SITE + p.path, og = `${SITE}/og/${p.og}.jpg`;
  const head = [
    `<title>${esc(p.meta.seo)}</title>`,
    `<meta name="description" content="${esc(p.meta.desc)}">`,
    `<link rel="canonical" href="${url}">`,
    `<meta name="robots" content="max-image-preview:large">`,
    `<meta property="og:type" content="${p.path === '/about' ? 'profile' : p.ogAlt ? 'article' : 'website'}">`,
    `<meta property="og:site_name" content="Sonali Patel">`,
    `<meta property="og:title" content="${esc(p.meta.seo)}">`,
    `<meta property="og:description" content="${esc(p.meta.desc)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${og}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${esc(p.ogAlt || 'Sonali Patel')}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': p.ld }).replace(/</g, '\\u003c')}</script>`
  ].map(l => '  ' + l).join('\n');
  return between(between(src, 'head', head), 'body', `  <main class="plain">\n    ${nav}\n    ${p.body}\n  </main>`);
};

for (const d of ['about', 'design', 'contact', 'photography']) rmSync(new URL(d, root), { recursive: true, force: true });
for (const p of pages) {
  const dir = new URL('.' + (p.path === '/' ? '/' : p.path + '/'), root);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('index.html', dir), render(p));
}
writeFileSync(new URL('sitemap.xml', root), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.map(p => `  <url><loc>${SITE}${p.path}</loc>${p.images.map(i => `<image:image><image:loc>${SITE}${i}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>
`);
writeFileSync(new URL('robots.txt', root), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
for (const p of pages) if (p.meta.desc.length > 165 || p.meta.seo.length > 65) console.warn('long:', p.path, p.meta.seo.length, p.meta.desc.length);
console.log('built', pages.length, 'pages');
