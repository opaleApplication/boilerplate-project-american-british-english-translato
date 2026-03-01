const americanOnly = require('./american-only.js');
const americanToBritishSpelling = require('./american-to-british-spelling.js');
const americanToBritishTitles = require('./american-to-british-titles.js');
const britishOnly = require('./british-only.js');

class Translator {
  constructor() {
    this.americanOnly = this.normalizeDictionary(americanOnly);
    this.americanToBritishSpelling = this.normalizeDictionary(americanToBritishSpelling);
    this.americanToBritishTitles = this.normalizeDictionary(americanToBritishTitles);
    this.britishOnly = this.normalizeDictionary(britishOnly);
    this.britishToAmericanSpelling = this.reverseDictionary(americanToBritishSpelling);
    this.britishToAmericanTitles = this.reverseDictionary(americanToBritishTitles);
  }

  normalizeDictionary(dictionary) {
    const normalized = {};
    Object.keys(dictionary).forEach((key) => {
      normalized[key.toLowerCase()] = dictionary[key];
    });
    return normalized;
  }

  reverseDictionary(dictionary) {
    const reversed = {};
    Object.keys(dictionary).forEach((key) => {
      reversed[dictionary[key].toLowerCase()] = key;
    });
    return reversed;
  }

  escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  applyCase(matchedText, replacement) {
    if (matchedText.toUpperCase() === matchedText) {
      return replacement.toUpperCase();
    }

    const startsWithUpper = matchedText.charAt(0) === matchedText.charAt(0).toUpperCase();
    const remainder = matchedText.slice(1);

    if (startsWithUpper && remainder === remainder.toLowerCase()) {
      return replacement.charAt(0).toUpperCase() + replacement.slice(1);
    }

    return replacement;
  }

  createToken(replacement, tokenStore) {
    const token = `\u0000${Object.keys(tokenStore).length}\u0000`;
    tokenStore[token] = `<span class="highlight">${replacement}</span>`;
    return token;
  }

  applyDictionary(text, dictionary, tokenStore) {
    let output = text;
    let changed = false;

    const dictionaryKeys = Object.keys(dictionary).sort((a, b) => b.length - a.length);

    dictionaryKeys.forEach((key) => {
      const regex = new RegExp(`(^|[^A-Za-z0-9])(${this.escapeRegExp(key)})(?=[^A-Za-z0-9]|$)`, 'gi');

      output = output.replace(regex, (fullMatch, prefix, matchedText) => {
        changed = true;
        const translated = this.applyCase(matchedText, dictionary[key]);
        const token = this.createToken(translated, tokenStore);
        return `${prefix}${token}`;
      });
    });

    return { text: output, changed };
  }

  applyTimeFormat(text, locale, tokenStore) {
    let output = text;
    let changed = false;

    const regex = locale === 'american-to-british'
      ? /\b(\d{1,2}):(\d{2})\b/g
      : /\b(\d{1,2})\.(\d{2})\b/g;
    const separator = locale === 'american-to-british' ? '.' : ':';

    output = output.replace(regex, (fullMatch, first, second) => {
      changed = true;
      const translated = `${first}${separator}${second}`;
      const token = this.createToken(translated, tokenStore);
      return token;
    });

    return { text: output, changed };
  }

  finalizeTranslation(text, tokenStore) {
    return text.replace(/\u0000\d+\u0000/g, (token) => tokenStore[token]);
  }

  translate(text, locale) {
    let output = text;
    const tokenStore = {};
    let hasChanges = false;

    if (locale === 'american-to-british') {
      let dictionaryResult = this.applyDictionary(output, this.americanOnly, tokenStore);
      output = dictionaryResult.text;
      hasChanges = hasChanges || dictionaryResult.changed;

      dictionaryResult = this.applyDictionary(output, this.americanToBritishSpelling, tokenStore);
      output = dictionaryResult.text;
      hasChanges = hasChanges || dictionaryResult.changed;

      dictionaryResult = this.applyDictionary(output, this.americanToBritishTitles, tokenStore);
      output = dictionaryResult.text;
      hasChanges = hasChanges || dictionaryResult.changed;

      const timeResult = this.applyTimeFormat(output, locale, tokenStore);
      output = timeResult.text;
      hasChanges = hasChanges || timeResult.changed;
    } else if (locale === 'british-to-american') {
      let dictionaryResult = this.applyDictionary(output, this.britishOnly, tokenStore);
      output = dictionaryResult.text;
      hasChanges = hasChanges || dictionaryResult.changed;

      dictionaryResult = this.applyDictionary(output, this.britishToAmericanSpelling, tokenStore);
      output = dictionaryResult.text;
      hasChanges = hasChanges || dictionaryResult.changed;

      dictionaryResult = this.applyDictionary(output, this.britishToAmericanTitles, tokenStore);
      output = dictionaryResult.text;
      hasChanges = hasChanges || dictionaryResult.changed;

      const timeResult = this.applyTimeFormat(output, locale, tokenStore);
      output = timeResult.text;
      hasChanges = hasChanges || timeResult.changed;
    }

    if (!hasChanges) {
      return 'Everything looks good to me!';
    }

    return this.finalizeTranslation(output, tokenStore);
  }

}

module.exports = Translator;
