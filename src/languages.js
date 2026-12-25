// The card's texts: one file per language (src/translations), the same names in each — a text's
// name is its path: i18n('ui.label.add'). A new language: its file, copied from en.json and
// translated, then added here

import en from "./translations/en.json";
import fr from "./translations/fr.json";
import de from "./translations/de.json";
import es from "./translations/es.json";
import nl from "./translations/nl.json";
import pl from "./translations/pl.json";
import sv from "./translations/sv.json";
import da from "./translations/da.json";
import sk from "./translations/sk.json";
import ru from "./translations/ru.json";

const LANGUAGES = { en, fr, de, es, nl, pl, sv, da, sk, ru };
const DEFAULT_LANGUAGE = 'en';

let language = DEFAULT_LANGUAGE;

// The card's language: Home Assistant's, its region left aside ('en-GB', 'pt_BR'), English
// when the card isn't translated into it
export function setLanguage(l)
{
    const _l = l.split(/[-_]/)[0];
    language = _l in LANGUAGES ? _l : DEFAULT_LANGUAGE;
}

const _textIn = (l, name) => name.split('.').reduce((o, k) => o?.[k], LANGUAGES[l]);

// A text in the card's language, in English when it isn't translated; %1 in it: n
export function i18n(name, n)
{
    const _text = _textIn(language, name) ?? _textIn(DEFAULT_LANGUAGE, name);
    return _text && n ? _text.replace('%1', n) : _text;
}
