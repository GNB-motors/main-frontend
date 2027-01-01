import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import typeStyle, { PLACE_GROUP } from './placeTypes.js';
import { DRAIN_COLOR, RISK_COLOR } from '../placeHubStyle.js';

const colour = (type) => typeStyle(type).color;

describe('place colours', () => {
  it('gives every type of a group one colour', () => {
    expect(new Set(['LOADING', 'UNLOADING', 'PLANT'].map(colour)).size).toBe(1);
    expect(new Set(['WAREHOUSE', 'YARD'].map(colour)).size).toBe(1);
    expect(new Set(['PARKING', 'DHABA', 'WORKSHOP', 'SERVICE'].map(colour)).size).toBe(1);
  });

  it('gives every group its own colour, never the red of a risk or the amber of a fuel drop', () => {
    const colours = Object.values(PLACE_GROUP).map((group) => group.color);
    expect(new Set(colours).size).toBe(colours.length);
    expect(colours).not.toContain(RISK_COLOR);
    expect(colours).not.toContain(DRAIN_COLOR);
  });

  it('draws a type it does not know as unknown', () => {
    expect(colour('SOMETHING_NEW')).toBe(PLACE_GROUP.unknown.color);
    expect(colour(undefined)).toBe(PLACE_GROUP.unknown.color);
  });

  it('is equal to the colours of the map layers', () => {
    const css = readFileSync(resolve('src/styles/redesign/tokens.css'), 'utf8');
    const token = (name) => css.match(new RegExp(`${name}: (#[0-9a-f]{6})`))?.[1];
    for (const { color, token: name } of Object.values(PLACE_GROUP))
      if (name) expect([name, token(name)]).toEqual([name, color]);
    for (const name of ['--rd-pl-dhaba', '--rd-pl-workshop'])
      expect(token(name)).toBe(PLACE_GROUP.roadside.color);
  });
});
