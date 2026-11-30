// Labeled sample data. Every item carries isSample: true so it can be removed in one action.
// Sources are Wikipedia articles only. Where a claim is contested, the summary says so.
// No mystery is marked Solved. Dates are fixed so tests are reproducible.

const T0 = '2026-01-10T09:00:00.000Z';
const wiki = (title, path, note) => ({ title: `Wikipedia: ${title}`, url: `https://en.wikipedia.org/wiki/${path}`, ...(note ? { note } : {}) });

const rec = (n, id, title, category, status, confidence, importance, tags, summary, sources) => ({
  id: `sample-rec-${id}`, title, summary, category, status, tags, sources, confidence, importance,
  notes: '', favorite: false, isSample: true,
  createdAt: `2026-01-${String(10 + (n % 10)).padStart(2, '0')}T09:00:00.000Z`,
  updatedAt: `2026-02-${String(1 + n).padStart(2, '0')}T09:00:00.000Z`,
});

const records = [
  rec(1, 'antikythera', 'Antikythera mechanism', 'Science & Technology', 'Restored', 'High', 5,
    ['ancient', 'astronomy', 'gears', 'shipwreck'],
    'A hand-powered ancient Greek device recovered from a shipwreck near the island of Antikythera in 1901. Its bronze gears modeled astronomical cycles. Fragments of the device are held at the National Archaeological Museum in Athens, and scholars still debate details of its design and use.',
    [wiki('Antikythera mechanism', 'Antikythera_mechanism')]),
  rec(2, 'semmelweis', 'Semmelweis and handwashing', 'Science & Technology', 'Restored', 'High', 4,
    ['medicine', 'hygiene', 'vienna', 'rejected-ideas'],
    'In 1847 the Hungarian physician Ignaz Semmelweis observed lower deaths from childbed fever in a Vienna clinic after doctors washed their hands with a chlorinated solution. His findings were largely rejected by contemporaries and were accepted more widely only after germ theory developed.',
    [wiki('Ignaz Semmelweis', 'Ignaz_Semmelweis')]),
  rec(3, 'analytical-engine', 'Babbage Analytical Engine', 'Inventions', 'Lost', 'High', 5,
    ['computing', 'babbage', 'victorian', 'unbuilt'],
    'Charles Babbage proposed the Analytical Engine in 1837 as a general-purpose mechanical computer with a store, a mill, and punched card input. It was never completed in his lifetime. Its design anticipated several ideas of later electronic computers.',
    [wiki('Analytical Engine', 'Analytical_Engine')]),
  rec(4, 'lovelace-notes', 'Ada Lovelace and the 1843 Notes', 'Historical Discoveries', 'Archived', 'High', 4,
    ['computing', 'lovelace', 'babbage', 'victorian'],
    'In 1843 Ada Lovelace published extensive notes on a description of the Analytical Engine. Note G contains a method for computing Bernoulli numbers, often described as an early published computer program. Historians differ on how much of the program was her own work.',
    [wiki('Ada Lovelace', 'Ada_Lovelace')]),
  rec(5, 'mpemba', 'The Mpemba effect', 'Research', 'Under Investigation', 'Low', 3,
    ['physics', 'freezing', 'disputed', 'replication'],
    'The claim that hot water can sometimes freeze faster than cold water. Reports date back to antiquity and were revisited in 1963 by the Tanzanian student Erasto Mpemba. Experiments give conflicting results, and some researchers argue the effect depends on how the experiment is defined and measured.',
    [wiki('Mpemba effect', 'Mpemba_effect')]),
  rec(6, 'voynich', 'The Voynich manuscript', 'Unsolved Mysteries', 'Under Investigation', 'Medium', 5,
    ['manuscript', 'cipher', 'undeciphered', 'yale'],
    'An illustrated codex written in an unknown script, held by the Beinecke Library at Yale as MS 408. Radiocarbon dating of the vellum places it in the early fifteenth century. No proposed reading of the text has been accepted by scholars, and its purpose and origin remain debated.',
    [wiki('Voynich manuscript', 'Voynich_manuscript')]),
  rec(7, 'tunguska', 'The Tunguska event', 'Unsolved Mysteries', 'Under Investigation', 'Medium', 4,
    ['siberia', 'impact', '1908', 'explosion'],
    'On 30 June 1908 an explosion flattened an estimated 80 million trees over a remote area of Siberia. No impact crater has been found. The leading scientific explanation is an airburst of a stony asteroid or comet fragment, though details are still studied and debated.',
    [wiki('Tunguska event', 'Tunguska_event')]),
  rec(8, 'wow-signal', 'The Wow! signal', 'Unsolved Mysteries', 'Under Investigation', 'Medium', 4,
    ['radio', 'seti', '1977', 'signal'],
    'A strong narrowband radio signal recorded on 15 August 1977 by the Big Ear radio telescope in Ohio. Astronomer Jerry Ehman circled the data and wrote Wow! beside it. The signal was never detected again, and its source has not been established.',
    [wiki('Wow! signal', 'Wow!_signal')]),
  rec(9, 'roanoke', 'The lost colony of Roanoke', 'Forgotten Stories', 'Under Investigation', 'Medium', 4,
    ['colony', 'america', '1587', 'disappearance'],
    'An English settlement on Roanoke Island was founded in 1587. When governor John White returned in 1590 after a supply delay, the settlers were gone and the word CROATOAN was carved on a post. What happened to the colonists has not been established.',
    [wiki('Roanoke Colony', 'Roanoke_Colony')]),
  rec(10, 'phaistos', 'The Phaistos Disc', 'Unsolved Mysteries', 'Under Investigation', 'Medium', 3,
    ['crete', 'minoan', 'undeciphered', 'script'],
    'A fired clay disc stamped with symbols in a spiral, found in 1908 at the Minoan palace site of Phaistos on Crete. The script is undeciphered, and the small number of signs makes a reliable reading difficult. Its date and purpose remain debated.',
    [wiki('Phaistos Disc', 'Phaistos_Disc')]),
  rec(11, 'baghdad-battery', 'The Baghdad battery debate', 'Research', 'Under Investigation', 'Low', 2,
    ['artifact', 'electricity', 'disputed', 'parthian'],
    'Clay jars with a copper cylinder and an iron rod were found near Baghdad and are sometimes proposed to be ancient batteries. Most archaeologists doubt that claim and favor other explanations, such as storage of scrolls. The question of their function is unresolved.',
    [wiki('Baghdad Battery', 'Baghdad_Battery')]),
  rec(12, 'greek-fire', 'Greek fire', 'Lost Ideas', 'Lost', 'Medium', 4,
    ['byzantine', 'weapon', 'lost-recipe', 'naval'],
    'An incendiary weapon used by the Byzantine Empire from about the seventh century, notably in naval battles. It was projected through tubes and burned on water. The exact composition was a state secret, and historians do not agree on what it contained.',
    [wiki('Greek fire', 'Greek_fire')]),
  rec(13, 'roman-concrete', 'Roman concrete', 'Lost Ideas', 'Restored', 'Medium', 4,
    ['rome', 'materials', 'engineering', 'durability'],
    'Ancient Roman builders used a volcanic ash based concrete in structures such as the Pantheon, many of which still stand. Modern researchers have studied why it lasted, and recent work proposes that lime clasts help the material repair small cracks. Interpretations are still being tested.',
    [wiki('Roman concrete', 'Roman_concrete')]),
  rec(14, 'memex', 'Vannevar Bush and the Memex', 'Lost Ideas', 'Archived', 'High', 4,
    ['memex', 'hypertext', '1945', 'bush'],
    'In his 1945 essay As We May Think, Vannevar Bush described the Memex, a desk-sized device for storing books and records and linking them by associative trails. It was never built as described. It is often cited as an early vision of hypertext.',
    [wiki('Memex', 'Memex')]),
  rec(15, 'mother-of-all-demos', 'Engelbart and the Mother of All Demos', 'Inventions', 'Archived', 'High', 4,
    ['hypertext', 'mouse', '1968', 'engelbart'],
    'On 9 December 1968 Douglas Engelbart demonstrated the oN-Line System in San Francisco. The session showed a mouse, windows, hypertext links, and shared screen collaboration. Many of these ideas reached mainstream computers only years later.',
    [wiki('The Mother of All Demos', 'The_Mother_of_All_Demos')]),
  rec(16, 'zuse-z3', 'Konrad Zuse and the Z3', 'Inventions', 'Lost', 'High', 4,
    ['computing', 'zuse', '1941', 'relay'],
    'Konrad Zuse completed the Z3 in Berlin in 1941, a programmable computer built from electromechanical relays. The original was destroyed in a bombing raid in 1943. A reconstruction was later built, and the machine is a subject of discussion in the early history of computing.',
    [wiki('Z3 (computer)', 'Z3_(computer)')]),
  rec(17, 'wardenclyffe', 'Tesla and Wardenclyffe Tower', 'Lost Ideas', 'Lost', 'Medium', 3,
    ['tesla', 'wireless', 'longisland', 'unfinished'],
    'Nikola Tesla began building Wardenclyffe Tower on Long Island in the early 1900s to explore wireless transmission. Funding ran short, the project was not completed, and the tower was demolished in 1917. Claims about what it could have achieved are not supported by working results.',
    [wiki('Wardenclyffe Tower', 'Wardenclyffe_Tower')]),
];

const relation = (n, a, b, type, note) => ({
  id: `sample-rel-${n}`, fromId: `sample-rec-${a}`, toId: `sample-rec-${b}`, type, note, isSample: true,
});

const relations = [
  relation(1, 'lovelace-notes', 'analytical-engine', 'Expands upon', 'The notes describe and extend the engine.'),
  relation(2, 'analytical-engine', 'zuse-z3', 'Related to', 'Both are early programmable machine designs.'),
  relation(3, 'memex', 'mother-of-all-demos', 'Inspired by', 'Engelbart cited Bush as an influence.'),
  relation(4, 'voynich', 'phaistos', 'Related to', 'Both are undeciphered scripts.'),
  relation(5, 'tunguska', 'wow-signal', 'Related to', 'Both are single events with debated causes.'),
  relation(6, 'baghdad-battery', 'antikythera', 'Related to', 'Both are ancient artifacts whose function is debated.'),
  relation(7, 'antikythera', 'roman-concrete', 'Related to', 'Both show ancient engineering skill.'),
  relation(8, 'greek-fire', 'roman-concrete', 'Same subject', 'Both are lost or partly lost ancient technologies.'),
  relation(9, 'semmelweis', 'mpemba', 'Related to', 'Both involve claims that met resistance.'),
  relation(10, 'mpemba', 'baghdad-battery', 'Requires further investigation', 'Both claims lack agreed explanations.'),
  relation(11, 'wardenclyffe', 'zuse-z3', 'Related to', 'Both are unfinished or destroyed early technology.'),
  relation(12, 'roanoke', 'voynich', 'Requires further investigation', 'Both depend on scarce primary evidence.'),
];

const mystery = (n, id, title, question, status, linked) => ({
  id: `sample-mys-${id}`, title, question, status, linkedRecordIds: linked.map((x) => `sample-rec-${x}`), explanations: [],
  isSample: true, createdAt: T0, updatedAt: `2026-02-${String(10 + n)}T09:00:00.000Z`,
});

const mysteries = [
  mystery(1, 'voynich', 'Who wrote the Voynich manuscript and why?', 'What language or system does the text use, who made it, and what was it for?', 'Investigating', ['voynich']),
  mystery(2, 'wow', 'What produced the Wow! signal?', 'Was the 1977 signal natural, human made, or something not yet identified, given that it never repeated?', 'Unresolved', ['wow-signal']),
  mystery(3, 'roanoke', 'What happened to the Roanoke colonists?', 'Did the colonists relocate, merge with nearby peoples, or meet another fate?', 'Evidence Collected', ['roanoke']),
  mystery(4, 'phaistos', 'What does the Phaistos Disc say?', 'Is the disc writing in a language, and what is its date and origin?', 'Unexplored', ['phaistos']),
  mystery(5, 'tunguska', 'What exactly exploded over Tunguska?', 'Which object produced the 1908 airburst, and how well do models explain the damage pattern?', 'Investigating', ['tunguska']),
  mystery(6, 'greek-fire', 'What was in Greek fire?', 'Which materials did Byzantine engineers use, and how was the mixture projected?', 'Unresolved', ['greek-fire']),
  mystery(7, 'mpemba', 'Is the Mpemba effect real?', 'Under which defined conditions, if any, does hotter water freeze first in repeatable tests?', 'Investigating', ['mpemba']),
];

const entry = (n, body, ids, date) => ({
  id: `sample-jrn-${n}`, body, recordIds: ids.map((x) => `sample-rec-${x}`), isSample: true, createdAt: date,
});

const journal = [
  entry(1, 'Reading the Beinecke catalog entry for MS 408. Noting that the radiocarbon result dates the vellum, not the ink. Next step: find the published dating paper.', ['voynich'], '2026-02-02T18:30:00.000Z'),
  entry(2, 'Comparing the two undeciphered scripts. The Phaistos Disc has very few signs, which limits any statistical approach. This is a note about method, not a finding.', ['phaistos', 'voynich'], '2026-02-04T20:10:00.000Z'),
  entry(3, 'The Mpemba effect sources disagree. Need to separate what is measured (freezing onset or full freezing) before comparing studies.', ['mpemba'], '2026-02-06T08:45:00.000Z'),
  entry(4, 'Tracing the line from Bush to Engelbart. Engelbart acknowledged the Memex essay. Looking for his own wording in a primary text.', ['memex', 'mother-of-all-demos'], '2026-02-08T21:00:00.000Z'),
];

const collections = [
  { id: 'sample-col-undeciphered', name: 'Undeciphered scripts', recordIds: ['sample-rec-voynich', 'sample-rec-phaistos'], isSample: true },
  { id: 'sample-col-computing', name: 'Early computing lineage', recordIds: ['sample-rec-analytical-engine', 'sample-rec-lovelace-notes', 'sample-rec-zuse-z3', 'sample-rec-memex', 'sample-rec-mother-of-all-demos'], isSample: true },
];

/**
 * Get a fresh deep copy of the labeled sample data.
 * @returns {{records: object[], relations: object[], mysteries: object[], journal: object[], collections: object[]}}
 */
export function getSampleData() {
  return structuredClone({ records, relations, mysteries, journal, collections });
}
