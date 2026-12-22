import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { validateContent } from './src/content.js';
import { escapeHtml, renderFast, renderLoader } from './src/fast/render.js';
import { buildJsonLd } from './scripts/agent-files.js';
import { productionCsp } from './scripts/csp.js';

function loadContent() {
  const content = JSON.parse(readFileSync(new URL('./content/site.json', import.meta.url), 'utf8'));
  const errors = validateContent(content);
  if (errors.length) {
    throw new Error(`Contenu invalide :\n- ${errors.join('\n- ')}`);
  }
  return content;
}

// Balises d'aperçu de lien (réseaux, messageries) : même texte que la description, aucune image inventée.
const SITE_URL = 'https://clement4-g.github.io/';
function previewTags(content) {
  const description = escapeHtml(content.identity.tagline.fr);
  return [
    `<link rel="canonical" href="${SITE_URL}" />`,
    `<link rel="alternate" hreflang="fr" href="${SITE_URL}" />`,
    `<link rel="alternate" hreflang="en" href="${SITE_URL}?lang=en" />`,
    `<link rel="alternate" hreflang="x-default" href="${SITE_URL}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:url" content="${SITE_URL}" />`,
    '<meta property="og:title" content="Clément GAST · Business × IA" />',
    `<meta property="og:description" content="${description}" />`,
    '<meta property="og:locale" content="fr_FR" />',
    '<meta property="og:locale:alternate" content="en_US" />',
  ].map((line) => `    ${line}`).join('\n');
}

// Écrit la version rapide en français directement dans index.html :
// le contenu est lisible même sans JavaScript et sans 3D.
function prerenderFast() {
  return {
    name: 'prerender-fast',
    transformIndexHtml(html) {
      const content = loadContent();
      // « < » est neutralisé pour qu'aucun texte du contenu ne puisse fermer la balise.
      const jsonLd = JSON.stringify(buildJsonLd(content)).replace(/</g, '\\u003c');
      return html
        .replace('<!--JSONLD-->', `<script type="application/ld+json">${jsonLd}</script>`)
        .replace('<!--FAST-->', renderFast(content, 'fr'))
        .replace('<!--LOADER-->', renderLoader(content, 'fr'))
        .replace('<!--DESCRIPTION-->', `<meta name="description" content="${escapeHtml(content.identity.tagline.fr)}" />\n${previewTags(content)}`);
    },
  };
}

export default defineConfig({
  base: '/',
  plugins: [prerenderFast(), { name: 'csp-production', apply: 'build', transformIndexHtml: productionCsp }],
  build: { target: 'es2022' },
});
