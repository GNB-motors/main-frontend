/**
 * The public, indexable pages: the single list every SEO output is built from
 * (prerendered HTML, head tags, sitemap.xml, llms.txt, the hosting rewrites).
 *
 * A page belongs here only if a search engine should show it. Sign-in, password
 * and share-link routes are deliberately absent: everything not listed is served
 * the app shell, which carries noindex.
 *
 * `entry` is the page module, relative to the frontend root. The build uses it
 * to find the page's CSS and JS in Vite's manifest.
 * Titles stay within 60 characters and descriptions within 160, and each is
 * unique; publicPages.test.js holds them to that.
 */
const LANDING = 'src/pages/landing-page-v2';

const PUBLIC_PAGES = [
  {
    path: '/',
    entry: `${LANDING}/LandingPageV2.jsx`,
    name: 'Home',
    title: 'GNB Edge | AI Fleet Management Software for Truck Fleets',
    description:
      'GNB Edge is an AI-native fleet management platform: GPS tracking, trip dispatch, fuel and mileage, GST, e-way bills, ledgers and reporting on one system.',
  },
  {
    path: '/live-fleet-map',
    entry: `${LANDING}/live-fleet-map-v2/LiveFleetMapV2.jsx`,
    name: 'Live fleet map',
    title: 'Live Fleet Map: Every Truck and Trip on One Map | GNB Edge',
    description:
      'Every truck on one live map, with the trip, driver and consignment attached to each pin, so dispatch stops calling drivers to ask where the vehicle is.',
  },
  {
    path: '/vehicle-tracking',
    entry: `${LANDING}/vehicle-tracking-v2/VehicleTrackingV2.jsx`,
    name: 'Vehicle tracking',
    title: 'GPS Vehicle Tracking Software with Geofencing | GNB Edge',
    description:
      'GPS vehicle tracking for truck fleets: live telemetry, geofence entry and exit alerts, and halt detection that flags a stopped truck before the customer calls.',
  },
  {
    path: '/trips',
    entry: `${LANDING}/trip-management-v2/TripManagementV2.jsx`,
    name: 'Trip management',
    title: 'Trip Management Software: Booking to Invoice | GNB Edge',
    description:
      'Plan, cost and close every trip on one record. From booking to POD to invoice, each consignment carries its own vehicle, driver, expenses and paperwork.',
  },
  {
    path: '/driver-management',
    entry: `${LANDING}/driver-management-v2/DriverManagementV2.jsx`,
    name: 'Driver management',
    title: 'Driver Management Software for Truck Fleets | GNB Edge',
    description:
      'Licence expiry warnings a month out, duty hours counted against the trip, and driver advances settled against the same ledger your accounts team uses.',
  },
  {
    path: '/fuel-and-mileage',
    entry: `${LANDING}/fuel-and-mileage-v2/FuelAndMileageV2.jsx`,
    name: 'Fuel and mileage',
    title: 'Fuel Monitoring and Mileage Tracking for Trucks | GNB Edge',
    description:
      'Sensor readings and refuelling entries measured against GPS distance, per vehicle and per route, so fuel pilferage and mileage drift surface on their own.',
  },
  {
    path: '/single-owners',
    entry: `${LANDING}/single-owners-v2/SingleOwnersV2.jsx`,
    name: 'Single owners',
    title: 'Fleet Management App for Truck Owners | GNB Edge',
    description:
      'One truck or five, with no back office. GNB Edge handles tracking, e-way bills and invoices from your phone, so you spend the day driving, not filing.',
  },
  {
    path: '/contract-fleets',
    entry: `${LANDING}/contract-fleets-v2/ContractFleetsV2.jsx`,
    name: 'Contract fleets',
    title: 'Fleet Software for Contract Fleets and 3PL | GNB Edge',
    description:
      'Dedicated vehicles, agreed rates and monthly reporting your client trusts. Every trip carries its own evidence, so an SLA review takes minutes.',
  },
  {
    path: '/enterprise',
    entry: `${LANDING}/enterprise-v2/EnterpriseV2.jsx`,
    name: 'Enterprise',
    title: 'Enterprise Fleet Management Platform | GNB Edge',
    description:
      'An end-to-end fleet platform adopted one module at a time. GNB Edge runs alongside your existing stack and replaces it in phases, with rollback at every step.',
  },
  {
    path: '/about',
    entry: `${LANDING}/about-v2/AboutV2.jsx`,
    name: 'About',
    title: 'About GNB Edge | Fleet Software Built for Indian Fleets',
    description:
      'GNB Edge carries a trip from booking to invoice on one platform, with AI on top of the record it leaves behind. Built for Indian fleets, based in Kolkata.',
  },
  {
    path: '/contact-us',
    entry: `${LANDING}/contact-v2/ContactV2.jsx`,
    name: 'Contact',
    title: 'Contact GNB Edge | Book a Fleet Software Demo',
    description:
      'Tell us what you run and we will show you what changes. One form, one reply from a person who knows fleet operations.',
  },
];

export default PUBLIC_PAGES;
