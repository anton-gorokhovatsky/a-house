import { eventDate } from './calendar.mjs';
import { festivalEditionLink } from './festival-routes.mjs';
import { festivalPhoto } from './home-projects.mjs';

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const link = (url, label) => `<a href="${escape(url)}">${escape(label)}</a>`;

function storyHeading(title) {
  return title.replace(/\S+/gu, word => `<span class="wrap-group">${escape(word)}</span>`);
}

function storyPhoto(photo, event, priority = false) {
  if (photo === 'cover') photo = event.photos[0];
  if (photo === 'work') photo = event.festivalArchive.work.photo;
  return festivalPhoto(photo, 'fest-story-photo photo-natural-width', priority);
}

function storySection(section, event, attendance) {
  const { id, title, paragraphs = [], entries = [], photo, links = [] } = section;
  const titleId = 'heading-' + escape(id);
  const sticky = photo ? '' : ' class="sticky-section-heading"';
  const hasCopy = paragraphs.length || attendance || links.length;
  return `<section class="fest-story-section" id="${escape(id)}" tabindex="-1" aria-labelledby="${titleId}">
    <header class="fest-story-heading">
      <h2 id="${titleId}"${sticky}>${storyHeading(title)}</h2>
      ${hasCopy ? `<div class="fest-story-copy">
        ${paragraphs.map(text => '<p>' + escape(text) + '</p>').join('\n')}
        ${attendance ? '<p>' + escape(attendance) + '</p>' : ''}
        ${links.length ? `<div class="home-links fest-links">${links.map(item => link(item.url, item.label)).join('\n')}</div>` : ''}
      </div>` : ''}
    </header>
    ${storyPhoto(photo, event)}
    ${entries.length ? `<ul class="fest-story-entries" role="list">${entries.map(entry =>
      `<li><div class="fest-story-entry-copy"><h3>${storyHeading(entry.title)}</h3><p>${escape(entry.text)}</p></div>${storyPhoto(entry.photo, event)}</li>`
    ).join('\n')}</ul>` : ''}
  </section>`;
}

export function renderFestivalStory(event, story, events) {
  const year = event.start.slice(0, 4);
  const sections = story.sections;
  const sources = story.sources || [];
  const otherYears = events.filter(other => other.id !== event.id && other.projectId === event.projectId && festivalEditionLink(other))
    .sort((a, b) => b.start.localeCompare(a.start));
  return `<main id="site-content" class="home-editorial fest-page fest-story" tabindex="-1" data-restore-fragment>
    <div class="fest-story-return">${link('@@ROOT@@a-fest/#' + event.id, 'Архив A–Fest')}</div>
    <header class="fest-opening">
      <div class="fest-intro">
        <h1 class="section-title">A–Fest ${year}</h1>
        <p class="home-meta fest-story-date">${eventDate(event)} · ${escape(event.venue)}</p>
        <p class="fest-lede">${escape(event.summary)}</p>
        <nav class="section-contents fest-story-contents" aria-label="Содержание A–Fest ${year}">
          <ul role="list">${sections.map(section => '<li>' + link('#' + section.id, section.navLabel || section.title) + '</li>').join('\n')}</ul>
        </nav>
      </div>
      ${storyPhoto('cover', event, true)}
    </header>
    ${sections.map((section, index) => storySection(section, event, index === sections.length - 1 && event.festivalArchive.attendance)).join('\n')}
    <div class="fest-story-footer">
      ${sources.length ? `<section aria-labelledby="fest-sources"><h2 id="fest-sources">${storyHeading('Материалы фестиваля')}</h2>
        <ul class="fest-materials" role="list">${sources.map(source => '<li>' + link(source.url, source.label) + '</li>').join('\n')}</ul></section>` : ''}
      <nav class="home-links fest-links" aria-label="Архив фестиваля">
        ${otherYears.map(other => link(festivalEditionLink(other).url, 'A–Fest ' + other.start.slice(0, 4))).join('\n')}
        ${link('@@ROOT@@a-fest/#editions', 'Все фестивали')}
      </nav>
    </div>
  </main>`;
}
