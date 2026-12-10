import printEditions from './print-editions.json' with { type: 'json' };

const rubric = (id, label, topics) => ({
  id, label, topics: topics.map(([id, label]) => ({ id, label }))
});

const pressSeries = ['a-news', 'a-kids', 'a-sport', 'a-focus', 'a-state'];
export const journalPress = rubric('press', 'A–H Press', pressSeries.map(id =>
  [id, printEditions.find(edition => edition.seriesId === id).edition]));

export const journalRubrics = [
  rubric('architecture', 'Архитектура', [
    ['buildings', 'Большая архитектура'], ['interiors', 'Интерьеры'],
    ['landscape', 'Ландшафт'], ['urbanism', 'Урбанистика'], ['exhibitions', 'Выставки']
  ]),
  rubric('design', 'Дизайн', [
    ['graphics', 'Графика'], ['lighting', 'Свет'], ['objects', 'Предметы']
  ]),
  rubric('development', 'Девелопмент', [
    ['housing', 'Жильё'], ['retail', 'Ритейл'], ['offices', 'Офисы'], ['technology', 'Технологии']
  ]),
  rubric('lifestyle', 'Образ жизни', [
    ['fashion', 'Мода'], ['art', 'Искусство'], ['cinema', 'Кино'],
    ['sport', 'Спорт'], ['photography', 'Фотография']
  ]),
  journalPress
];

const journalTopics = new Map(journalRubrics.flatMap(section =>
  section.topics.map(topic => [`${section.id}/${topic.id}`, { section, topic }])));

export function journalTopicsFor(story) {
  const keys = story.rubrics ?? [];
  if (!keys.length || new Set(keys).size !== keys.length) {
    throw new Error(`Missing or duplicate A–News rubrics for ${story.source}`);
  }
  return keys.map(key => {
    const entry = journalTopics.get(key);
    if (!entry || entry.section === journalPress) throw new Error(`Invalid A–News article rubric ${key} for ${story.source}`);
    return entry;
  });
}

export function journalListSlug({ section, topic, view, number = 1 } = {}) {
  const parts = ['news'];
  if (section) parts.push('rubrics', section.id);
  if (topic) parts.push(topic.id);
  if (view === 'chronology') parts.push(view);
  if (number > 1) parts.push('page', String(number));
  return parts.join('/');
}
