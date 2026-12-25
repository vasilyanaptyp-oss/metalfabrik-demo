/* Sample data of the demo: people, customers, requests, wishlists and downloads are made up (example.com addresses).
   Products, SKUs and prices are from the real catalogue. Every screen marks these rows "Sample". */
export const SAMPLE_USERS = [
  { id: 'u1', name: 'Admin A', email: 'admin.a@example.com', role: 'admin', twofa: false },
  { id: 'u2', name: 'Editor B', email: 'editor.b@example.com', role: 'editor', twofa: false },
  { id: 'u3', name: 'Editor C', email: 'editor.c@example.com', role: 'editor', twofa: false },
];

export const SAMPLE_ACCOUNTS = [
  { id: 'a1', name: 'Architect A', company: 'Studio A', email: 'architect.a@example.com', role: 'Architect', access: true, since: '2026-09-14' },
  { id: 'a2', name: 'Landscape designer B', company: 'Bureau B', email: 'designer.b@example.com', role: 'Landscape architect', access: false, requested: '2026-12-18' },
  { id: 'a3', name: 'Municipality C', company: 'City C procurement', email: 'procurement.c@example.com', role: 'Municipality', access: true, since: '2026-06-02' },
  { id: 'a4', name: 'Contractor D', company: 'Builder D', email: 'contractor.d@example.com', role: 'Contractor', access: false },
  { id: 'a5', name: 'Architect E', company: 'Studio E', email: 'architect.e@example.com', role: 'Architect', access: false, requested: '2026-12-19' },
];

const o = (en, lv, ven, vlv) => ({ name: { en, lv }, value: { en: ven, lv: vlv } });
const STEEL = o('Material & finish', 'Materiāls un apstrāde', 'Carbon steel galvanized & painted', 'Cinkots un krāsots tērauds');
const PINE = o('Wood type', 'Koka veids', 'Pine wood', 'Priede');
export const SAMPLE_REQUESTS = [
  { ref: 'MF-20261221-A7KD', at: '2026-12-21T09:42:00Z', sample: true,
    contact: { name: 'Architect A', company: 'Studio A', projectRef: 'Riverside square', regNo: '', email: 'architect.a@example.com', delivery: 'delivery', country: 'Latvia', cityPostal: 'Riga', phone: '' },
    message: 'Please quote both benches with delivery to Riga in April. Is the solar bench available in RAL 7016?',
    lines: [{ id: 'bench-11210-solar', sku: '11210.SOLAR', qty: 2, price: 2115, exact: true, options: [STEEL] }, { id: 'bench-11209-seat', sku: '11209.SEAT.CARBON.PINE', qty: 4, price: 445, exact: true, options: [STEEL, PINE] }] },
  { ref: 'MF-20261217-Q3TM', at: '2026-12-17T13:05:00Z', sample: true,
    contact: { name: 'Municipality C', company: 'City C procurement', projectRef: 'Schoolyard 2027', regNo: '', email: 'procurement.c@example.com', delivery: 'delivery', country: 'Estonia', cityPostal: 'Tartu', phone: '' },
    message: 'We need 12 bike racks and 3 trash bins for a schoolyard. Please add the installation scheme.',
    lines: [{ id: '13208-modular-bike-rack', sku: '13208.CARBON.JUNIOR', qty: 12, price: 95, exact: true, options: [STEEL, o('Height, cm', 'Augstums, cm', '60 cm', '60 cm')] }, { id: 'trash-bin-12212', sku: '12212.65.CARBON', qty: 3, price: 390, exact: true, options: [STEEL, o('Volume', 'Tilpums', '65 l', '65 l')] }],
    handling: { status: 'progress', assignee: 'u2', note: 'Asked production about the delivery date.' } },
  { ref: 'MF-20261209-X8RC', at: '2026-12-09T08:18:00Z', sample: true,
    contact: { name: 'Contractor D', company: 'Builder D', projectRef: '', regNo: '', email: 'contractor.d@example.com', delivery: 'pickup', country: '', cityPostal: '', phone: '' },
    message: '',
    lines: [{ id: 'planter-14202-11-1', sku: '14202.11.1.CORTEN', qty: 6, price: 460, exact: true, options: [o('Material & finish', 'Materiāls un apstrāde', 'Corten steel', 'Corten tērauds')] }],
    handling: { status: 'sent', assignee: 'u3', note: 'Quote sent by e-mail, valid for 30 days.' } },
];

export const SAMPLE_WISHLISTS = [
  { id: 'w1', owner: 'Architect E', company: 'Studio E', email: 'architect.e@example.com', at: '2026-12-19T15:20:00Z', sample: true, items: [{ id: 'bench-11210-solar' }, { id: 'table-25104' }, { id: 'planter-14202-11-1' }] },
  { id: 'w2', owner: 'Landscape designer B', company: 'Bureau B', email: 'designer.b@example.com', at: '2026-12-15T10:02:00Z', sample: true, items: [{ id: '11205-bench' }, { id: 'trash-bin-12211' }] },
];

export const SAMPLE_DOWNLOADS = [
  { at: '2026-12-20T11:31:00Z', email: 'architect.a@example.com', name: 'Architect A', company: 'Studio A', id: 'bench-11210-solar', sku: '11210.SOLAR', file: 'Bench-11210.SOLAR-3D_r.sat', sample: true },
  { at: '2026-12-20T11:30:00Z', email: 'architect.a@example.com', name: 'Architect A', company: 'Studio A', id: 'bench-11210-solar', sku: '11210.SOLAR', file: 'Bench-11210.SOLAR-2D1_r.dwg', sample: true },
  { at: '2026-12-16T08:47:00Z', email: 'procurement.c@example.com', name: 'Municipality C', company: 'City C procurement', id: '13204-bike-rack', sku: '13204', file: '13204-3D_r.dwg', sample: true },
  { at: '2026-12-02T14:12:00Z', email: 'procurement.c@example.com', name: 'Municipality C', company: 'City C procurement', id: 'table-25104', sku: '25104', file: 'Table-25104-3D_r.dwg', sample: true },
];
