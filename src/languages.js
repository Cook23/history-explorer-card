// The card's texts: one file per language (src/translations), the same names in each — a text's
// name is its path: i18n('ui.label.add'). A new language: its file, copied from en.json and
// translated, then added here

import en from "./translations/en.json" with { type: 'json' };
import fr from "./translations/fr.json" with { type: 'json' };
import de from "./translations/de.json" with { type: 'json' };
import es from "./translations/es.json" with { type: 'json' };
import nl from "./translations/nl.json" with { type: 'json' };
import pl from "./translations/pl.json" with { type: 'json' };
import sv from "./translations/sv.json" with { type: 'json' };
import da from "./translations/da.json" with { type: 'json' };
import sk from "./translations/sk.json" with { type: 'json' };
import ru from "./translations/ru.json" with { type: 'json' };

const LANGUAGES = { en, fr, de, es, nl, pl, sv, da, sk, ru };
const DEFAULT_LANGUAGE = 'en';

// The names of the colors in language l and in English (colors: by CSS name, its names, separated by
// commas): name → CSS name
const _colorNames = l => new Map([DEFAULT_LANGUAGE, l].flatMap(x => Object.entries(LANGUAGES[x].colors).flatMap(([c, names]) => names.split(', ').map(n => [n, c]))));

let language = DEFAULT_LANGUAGE, colorNames = _colorNames(DEFAULT_LANGUAGE);

// The card's language: Home Assistant's, its region left aside ('en-GB', 'pt_BR'), English
// when the card isn't translated into it
export function setLanguage(l)
{
    const _l = ( l || DEFAULT_LANGUAGE ).split(/[-_]/)[0];
    language = _l in LANGUAGES ? _l : DEFAULT_LANGUAGE;
    colorNames = _colorNames(language);
}

const _textIn = (l, name) => name.split('.').reduce((o, k) => o?.[k], LANGUAGES[l]);

// A text in the card's language, in English when it isn't translated; %1 in it: n
export function i18n(name, n)
{
    const _text = _textIn(language, name) ?? _textIn(DEFAULT_LANGUAGE, name);
    return _text && n ? _text.replace('%1', n) : _text;
}

// The color a text names (history-default-colors.js colorIn): the first of its words, whole ones,
// that is a color's name in the card's language or in English (its case left aside) → its CSS name,
// else undefined
export const colorNamed = text => colorNames.get(String(text).toLowerCase().split(/[^\p{L}]+/u).find(x => colorNames.has(x)));
