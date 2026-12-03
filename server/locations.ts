export interface LocationEntry {
  id: string;
  state: string;
  district: string;
  mandal: string;
  village: string;
}

export const DEFAULT_LOCATIONS: LocationEntry[] = [
  // Andhra Pradesh — Kadapa (YSR)
  { id: 'loc-ap-kdp-1', state: 'Andhra Pradesh', district: 'Kadapa', mandal: 'Kadapa Urban', village: 'Kadapa City' },
  { id: 'loc-ap-kdp-2', state: 'Andhra Pradesh', district: 'Kadapa', mandal: 'Kadapa Urban', village: 'Chinna Chowk' },
  { id: 'loc-ap-kdp-3', state: 'Andhra Pradesh', district: 'Kadapa', mandal: 'Badvel', village: 'Badvel Town' },
  { id: 'loc-ap-kdp-4', state: 'Andhra Pradesh', district: 'Kadapa', mandal: 'Badvel', village: 'Gopavaram' },
  { id: 'loc-ap-kdp-5', state: 'Andhra Pradesh', district: 'Kadapa', mandal: 'Proddatur', village: 'Proddatur Town' },
  { id: 'loc-ap-kdp-6', state: 'Andhra Pradesh', district: 'Kadapa', mandal: 'Proddatur', village: 'Bollavaram' },
  { id: 'loc-ap-kdp-7', state: 'Andhra Pradesh', district: 'Kadapa', mandal: 'Pulivendula', village: 'Pulivendula Town' },
  { id: 'loc-ap-kdp-8', state: 'Andhra Pradesh', district: 'Kadapa', mandal: 'Pulivendula', village: 'Lingala' },

  // Andhra Pradesh — Anantapur
  { id: 'loc-ap-atp-1', state: 'Andhra Pradesh', district: 'Anantapur', mandal: 'Anantapur Urban', village: 'Anantapur City' },
  { id: 'loc-ap-atp-2', state: 'Andhra Pradesh', district: 'Anantapur', mandal: 'Anantapur Urban', village: 'Rudrampeta' },
  { id: 'loc-ap-atp-3', state: 'Andhra Pradesh', district: 'Anantapur', mandal: 'Dharmavaram', village: 'Dharmavaram Town' },
  { id: 'loc-ap-atp-4', state: 'Andhra Pradesh', district: 'Anantapur', mandal: 'Tadipatri', village: 'Tadipatri Town' },

  // Andhra Pradesh — Nellore
  { id: 'loc-ap-nlr-1', state: 'Andhra Pradesh', district: 'Nellore', mandal: 'Nellore Urban', village: 'Nellore City' },
  { id: 'loc-ap-nlr-2', state: 'Andhra Pradesh', district: 'Nellore', mandal: 'Nellore Urban', village: 'Magunta Layout' },
  { id: 'loc-ap-nlr-3', state: 'Andhra Pradesh', district: 'Nellore', mandal: 'Kavali', village: 'Kavali Town' },

  // Andhra Pradesh — Tirupati & Guntur & Vijayawada
  { id: 'loc-ap-tpt-1', state: 'Andhra Pradesh', district: 'Tirupati', mandal: 'Tirupati Urban', village: 'Tirupati City' },
  { id: 'loc-ap-tpt-2', state: 'Andhra Pradesh', district: 'Tirupati', mandal: 'Renigunta', village: 'Renigunta' },
  { id: 'loc-ap-gnt-1', state: 'Andhra Pradesh', district: 'Guntur', mandal: 'Guntur East', village: 'Guntur City' },
  { id: 'loc-ap-vja-1', state: 'Andhra Pradesh', district: 'NTR (Vijayawada)', mandal: 'Vijayawada Central', village: 'Benz Circle' },

  // Telangana
  { id: 'loc-ts-hyd-1', state: 'Telangana', district: 'Hyderabad', mandal: 'Serilingampally', village: 'Madhapur' },
  { id: 'loc-ts-hyd-2', state: 'Telangana', district: 'Hyderabad', mandal: 'Kukatpally', village: 'KPHB Colony' },
  { id: 'loc-ts-wgl-1', state: 'Telangana', district: 'Warangal', mandal: 'Hanamkonda', village: 'Hanamkonda Town' },
];
