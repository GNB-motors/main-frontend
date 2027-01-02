/**
 * The home page's questions and answers. The accordion (Faq.jsx) shows them and
 * the build writes the same list into the page's FAQPage structured data, so
 * what a visitor reads and what a crawler is told are one text.
 */
const FAQS = [
  {
    q: 'What exactly is GNB Edge?',
    a: 'GNB Edge is a unified fleet operating platform. It brings vehicle tracking, trip and dispatch management, ERP, CRM, GST and e-way bill compliance, ledgers, payments and reporting onto one system, replacing the disconnected stack most transport businesses run today.',
  },
  {
    q: 'Who is GNB Edge built for?',
    a: 'Three kinds of operation: single owners running one or two trucks, contract fleets serving dedicated clients, and enterprise networks with multiple depots, entities and GSTINs. The same platform scales across all three.',
  },
  {
    q: 'Do you have a mobile app?',
    a: 'Yes. There are two surfaces: a mobile app for owners and drivers, and the web platform for owners and office staff. In the app a driver sees his assigned vehicle and trip details and raises advances for fuel, tolls and food and sees his own earnings and trip payouts; the owner approves every request and tracks trips, fuel and mileage. Everything reads and writes the same record, and the public API covers the rest.',
  },
  {
    q: 'Does it replace my existing software?',
    a: 'In most cases, yes. GNB Edge consolidates tracking, dispatch, ERP, CRM, invoicing, ledgers, payments and reporting so your team stops logging into separate systems. Where you want to keep a tool, we integrate with it instead.',
  },
  {
    q: 'How does GST and e-way bill filing work?',
    a: 'Both are generated directly from the trip and consignment record. Invoices come out GSTR-ready with HSN, place of supply and reverse charge handled, and e-way bills can be generated, extended or cancelled without re-entering data.',
  },
  {
    q: 'How does fuel theft detection work?',
    a: 'For every trip, an odometer photo and a fuel bill photo are uploaded through the app, the web platform or the WhatsApp bot. GNB Edge calculates the vehicle’s actual mileage using the full-tank-to-full-tank method, then compares it against fuel consumption data from vehicle hardware and telematics and other available data points. Anything outside the expected range is flagged as unusual fuel usage or potential theft, with a fuel audit raised against the trip and vehicle.',
  },
  {
    q: 'Is fleet data updated in real time?',
    a: 'Yes. Telemetry refreshes across the live fleet map every 30 seconds, and trip, expense and ledger data updates as it happens rather than in overnight batches.',
  },
  {
    q: 'How long does implementation take?',
    a: 'A single-depot fleet is typically live within a week. Multi-depot networks average four days of rollout per region once master data is mapped, with a dedicated implementation team on Enterprise plans.',
  },
  {
    q: 'How do I get started?',
    a: 'Book a demo. We walk your current operation, map which of your systems consolidate onto GNB Edge, and show tracking, dispatch, compliance and finance working together on live data from your own routes.',
  },
];

export default FAQS;
