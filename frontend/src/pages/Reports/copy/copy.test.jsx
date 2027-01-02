import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import LanguageContext from '@/contexts/languageContext';
import { languageOf } from '@/i18n/languages';
import { translate } from '@/i18n/translate';
import { LABELS } from '@/lib/vocabulary';
import { fillExplanation } from '../../Mileage/fillExplanations';
import { REPORT_GROUPS } from '../reportCatalog';
import { RESULT_KEY, RESULT_WHY_KEY, resultLabel } from '../reports/dieselReportModel';
import { ReportDateRange, ReportFooter } from '../reports/ReportFrame';
import { rangeLabel } from '../reports/reportFilters';
import { tripGroupColumns } from '../reports/tripReportModel';
import { tripReportSummary } from '../reports/tripReportsUtils';
import REPORTS_COPY from './index';

const OTHERS = ['hinglish', 'hi', 'bn'];
const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const words = (lang) => (key, vars) => translate(REPORTS_COPY, lang, key, vars);

const inLanguage = (lang, ui) =>
  render(
    <LanguageContext.Provider value={{ lang, language: languageOf(lang), setLanguage: () => {} }}>
      {ui}
    </LanguageContext.Provider>,
  );

describe('Reports hub copy', () => {
  const keys = Object.keys(REPORTS_COPY.en).sort();

  it.each(OTHERS)('%s has every English key and no extra ones', (lang) => {
    expect(Object.keys(REPORTS_COPY[lang]).sort()).toEqual(keys);
  });

  it.each(OTHERS)('%s keeps the same placeholders as English', (lang) => {
    keys.forEach((key) => {
      expect([key, placeholders(REPORTS_COPY[lang][key])]).toEqual([
        key,
        placeholders(REPORTS_COPY.en[key]),
      ]);
    });
  });

  it.each(['en', ...OTHERS])('%s has no empty entry', (lang) => {
    const empty = keys.filter((key) => !String(REPORTS_COPY[lang][key] ?? '').trim());
    expect(empty).toEqual([]);
  });

  it.each(['hi', 'bn'])('%s keeps digits 0–9', (lang) => {
    const ownDigits = keys.filter((key) => /[०-९০-৯]/.test(REPORTS_COPY[lang][key]));
    expect(ownDigits).toEqual([]);
  });

  // A dictionary that only copies English would pass every check above.
  it.each(['hi', 'bn'])('%s is written in its own script', (lang) => {
    const script = lang === 'hi' ? /[\u0900-\u097F]/ : /[\u0980-\u09FF]/;
    // Unit-only strings ("km {gap}", "{range} {noun}") and product names stay as they are.
    const latinOnly = keys.filter((key) => !script.test(REPORTS_COPY[lang][key]));
    expect(latinOnly).toEqual(['cycCmpKm', 'cycOldDef', 'trpFooter']);
  });

  it('English result chips are the fleet vocabulary, word for word', () => {
    Object.entries(RESULT_KEY).forEach(([result, key]) => {
      expect([result, REPORTS_COPY.en[key]]).toEqual([result, LABELS.refuel[result]]);
    });
  });

  it('English result reasons are the Mileage hub explanations, word for word', () => {
    Object.entries(RESULT_WHY_KEY).forEach(([result, key]) => {
      expect([result, REPORTS_COPY.en[key]]).toEqual([result, fillExplanation({ result }).text]);
    });
  });

  it('every report in the side list has a name in each language, but the BD report keeps its own', () => {
    const entries = REPORT_GROUPS.flatMap((group) => [group, ...group.children]);
    const unnamed = entries.filter((entry) => !entry.labelKey).map((entry) => entry.id);
    expect(unnamed).toEqual(['bdReport']);
    entries
      .filter((entry) => entry.labelKey)
      .forEach((entry) => expect(keys).toContain(entry.labelKey));
  });
});

describe('Reports hub in another language', () => {
  it('a report model speaks the language it is handed', () => {
    const hi = words('hi');
    expect(resultLabel({ result: 'BILL_TOO_HIGH', raw: {} }, hi)).toBe('बिल ज़्यादा');
    expect(rangeLabel(2, 10, 54, hi)).toBe('54 में से 11–20');
    expect(tripGroupColumns('place', words('bn'))[0].label).toBe('লোডিংয়ের জায়গা');
  });

  it('a report model with no language stays English, so files do too', () => {
    expect(resultLabel({ result: 'BILL_TOO_HIGH', raw: {} })).toBe('Bill too high');
    expect(rangeLabel(2, 10, 54)).toBe('11–20 of 54');
    expect(tripGroupColumns('place')[0].label).toBe('Loading place');
  });

  it('the trip footer reads in the app language and keeps its figures', () => {
    const bn = words('bn');
    const summary = tripReportSummary({
      page: 1,
      total: 5000,
      noun: bn('trpNounTrips'),
      capNoun: bn('trpNounTrips'),
      truncated: true,
      pageSize: 10,
      t: bn,
    });
    expect(summary).toContain('1–10');
    expect(summary).toContain('5,000');
    expect(summary).toContain('ট্রিপ');
    expect(summary).not.toMatch(/capped|narrow/);
  });

  it('the pager follows the saved language', () => {
    inLanguage('hi', <ReportFooter summary="—" page={2} totalPages={5} onPage={() => {}} />);
    expect(screen.getByRole('button', { name: 'पिछला' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'अगला' })).toBeInTheDocument();
    expect(screen.getByText('5 में से पेज 2')).toBeInTheDocument();
  });

  it('the date range follows the saved language', () => {
    inLanguage('bn', <ReportDateRange from="2026-12-01" to="2026-12-07" onChange={() => {}} />);
    expect(screen.getByRole('combobox', { name: /সময়কাল বাছুন/ })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Quick range/i })).toBeNull();
  });
});
