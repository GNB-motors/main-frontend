import { computeVisibleNav } from '../../utils/sideNavUtils.js';

/**
 * The screens App usage reports on for any organization: the menu an owner
 * sees with every module on. The super admin reads another org's usage, so
 * the menu cannot come from the super admin's own session; without the full
 * list a screen the org never opened would not show at all.
 */
export function fullCatalog() {
  return computeVisibleNav(() => true, 'OWNER').items;
}

/** The menu paths a catalog offers, once each, without route parameters. */
export function surfacesOf(catalog = []) {
  return [
    ...new Set(
      catalog
        .flatMap((item) => (item.type === 'group' ? item.children || [] : [item]))
        .map((item) => item.to)
        .filter((path) => path && !path.includes(':')),
    ),
  ];
}
