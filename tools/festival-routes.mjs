export function festivalEditionLink(event) {
  return event.links?.find(link => link.role === 'edition-archive');
}

export function festivalEditionRoutes(pages, events) {
  const hub = pages.find(page => page.slug === 'a-fest');
  const routes = [];
  for (const event of events) {
    const archive = festivalEditionLink(event);
    if (!archive) continue;
    const path = /^@@ROOT@@(a-fest\/(\d{4}))\/$/.exec(archive.url);
    if (!path || path[2] !== event.start.slice(0, 4)) {
      throw new Error('Invalid festival archive address for ' + event.id);
    }
    const [, slug, year] = path;
    const title = 'A–Fest ' + year;
    const exhibition = event.links.find(link => link.role === 'edition-site');
    routes.push({
      slug, festivalEdition: event, title: title + ' — выставка и программа фестиваля',
      description: event.summary, searchTitle: title,
      searchExactQuery: event.searchExactQuery,
      searchKeywords: [exhibition?.label, event.title, event.venue, event.kind].filter(Boolean).join(' '),
      shareImage: event.photos[0].file, styles: hub.styles, icon: hub.icon
    });
  }
  return routes;
}
