import lazyPage from './lazyPage.js';

/**
 * The public marketing pages by path. These are the pages the build prerenders
 * to static HTML; the paths must match src/seo/publicPages.js (a test holds the
 * two lists together).
 */
const marketingPages = {
  '/': lazyPage(() => import('../../pages/landing-page-v2/LandingPageV2.jsx')),
  '/live-fleet-map': lazyPage(
    () => import('../../pages/landing-page-v2/live-fleet-map-v2/LiveFleetMapV2.jsx'),
  ),
  '/vehicle-tracking': lazyPage(
    () => import('../../pages/landing-page-v2/vehicle-tracking-v2/VehicleTrackingV2.jsx'),
  ),
  '/trips': lazyPage(
    () => import('../../pages/landing-page-v2/trip-management-v2/TripManagementV2.jsx'),
  ),
  '/driver-management': lazyPage(
    () => import('../../pages/landing-page-v2/driver-management-v2/DriverManagementV2.jsx'),
  ),
  '/fuel-and-mileage': lazyPage(
    () => import('../../pages/landing-page-v2/fuel-and-mileage-v2/FuelAndMileageV2.jsx'),
  ),
  '/single-owners': lazyPage(
    () => import('../../pages/landing-page-v2/single-owners-v2/SingleOwnersV2.jsx'),
  ),
  '/contract-fleets': lazyPage(
    () => import('../../pages/landing-page-v2/contract-fleets-v2/ContractFleetsV2.jsx'),
  ),
  '/enterprise': lazyPage(
    () => import('../../pages/landing-page-v2/enterprise-v2/EnterpriseV2.jsx'),
  ),
  '/about': lazyPage(() => import('../../pages/landing-page-v2/about-v2/AboutV2.jsx')),
  '/contact-us': lazyPage(() => import('../../pages/landing-page-v2/contact-v2/ContactV2.jsx')),
};

export default marketingPages;
