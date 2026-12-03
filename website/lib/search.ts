import GithubSlugger from 'github-slugger';
import { getAllDocs, getArticles, getFeatures } from './content';
import { EXAMPLES } from './examples';

export interface SearchEntry {
  readonly title: string;
  readonly url: string;
  readonly section: string;
  readonly text: string;
}

const HEADING = /^#{2,3}\s+(.+)$/gm;

function plain(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*_|:-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildSearchIndex(): readonly SearchEntry[] {
  const entries: SearchEntry[] = [];
  for (const doc of getAllDocs()) {
    entries.push({
      title: doc.title,
      url: doc.url,
      section: doc.section,
      text: `${doc.description} ${doc.origin === 'api' ? '' : plain(doc.body).slice(0, 900)}`.trim(),
    });
    if (doc.origin === 'api') {
      const slugger = new GithubSlugger();
      for (const match of doc.body.matchAll(HEADING)) {
        const name = match[1];
        if (name === undefined) continue;
        const id = slugger.slug(name);
        if (!/^[A-Za-z_$][\w$]*$/.test(name)) continue;
        entries.push({ title: name, url: `${doc.url}#${id}`, section: doc.title, text: '' });
      }
    }
  }
  for (const feature of getFeatures()) {
    entries.push({
      title: feature.title,
      url: feature.url,
      section: 'Features',
      text: `${feature.description} ${plain(feature.body).slice(0, 600)}`,
    });
  }
  for (const article of getArticles()) {
    entries.push({
      title: article.title,
      url: article.url,
      section: 'Articles',
      text: `${article.description} ${plain(article.body).slice(0, 600)}`,
    });
  }
  for (const example of EXAMPLES) {
    entries.push({
      title: `${example.title} example`,
      url: `/examples/${example.slug}`,
      section: 'Examples',
      text: example.description,
    });
  }
  return entries;
}
