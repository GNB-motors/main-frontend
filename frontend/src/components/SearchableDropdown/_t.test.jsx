import { useState } from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import SearchableSelect from './SearchableSelect';
afterEach(cleanup);
function Form({ onChange = () => {} }) {
  const [value, setValue] = useState('');
  return (
    <form aria-label="Example form">
      <label htmlFor="vehicle-choice">Vehicle</label>
      <SearchableSelect
        id="vehicle-choice"
        name="vehicleId"
        required
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          onChange(event);
        }}
      >
        <option value="" disabled>
          Choose vehicle
        </option>
        <optgroup label="Fleet">
          <option value="v1">Tata Prima</option>
          <option value="v2" disabled>
            Unavailable truck
          </option>
          <option value="v3">Ashok Leyland</option>
        </optgroup>
      </SearchableSelect>
    </form>
  );
}
it('timing', async () => {
  let t = Date.now();
  const lap = (l) => { console.log('LAP', l, Date.now() - t); t = Date.now(); };
  render(<Form />);
  lap('render');
  const trigger = screen.getByRole('combobox', { name: 'Vehicle' });
  lap('getByRole combobox');
  fireEvent.click(trigger);
  lap('click');
  await new Promise((r) => setTimeout(r, 200));
  lap('wait200');
  console.log('INPUT', !!document.querySelector('input[aria-label="Search options"]'), document.body.querySelectorAll('*').length);
  lap('qs');
  screen.getByLabelText('Search options', { selector: 'input' });
  lap('getByLabelText');
  const search = screen.getByRole('textbox', { name: 'Search options' });
  lap('getByRole textbox');
  screen.getByRole('textbox', { name: 'Search options', hidden: true });
  lap('getByRole textbox hidden:true');
  screen.getByText('Unavailable truck');
  lap('getByText');
  screen.getByRole('option', { name: 'Unavailable truck' });
  lap('getByRole option');
  fireEvent.change(search, { target: { value: 'tata' } });
  lap('change');
}, 120000);
