export interface InspectionItem {
  readonly item: string;
  readonly status: string;
  readonly notes: string;
}

export interface SampleData {
  readonly report: {
    readonly number: string;
    readonly site: string;
    readonly technician: string;
    readonly date: string;
    readonly generatedOn: string;
    readonly summary: string;
  };
  readonly equipment: {
    readonly photoUrl: string;
  };
  readonly summary: {
    readonly passed: boolean;
  };
  readonly inspectionItems: readonly InspectionItem[];
}

export const sampleDataA: SampleData = {
  report: {
    number: 'FSR-2048',
    site: 'Harbor Terminal 4',
    technician: 'Priya Nkosi',
    date: '2026-12-08',
    generatedOn: '2026-12-08',
    summary: 'Routine quarterly inspection of conveyor unit C-12. No critical defects found.',
  },
  equipment: {
    photoUrl: 'https://placehold.co/320x220/0f2e27/e8e9ea.png?text=Unit+C-12',
  },
  summary: { passed: true },
  inspectionItems: [
    { item: 'Drive belt tension', status: 'Pass', notes: 'Within specification' },
    { item: 'Safety guard', status: 'Pass', notes: 'Secure, no damage' },
    { item: 'Lubrication', status: 'Attention', notes: 'Schedule refill within 30 days' },
    { item: 'Emergency stop', status: 'Pass', notes: 'Tested, responsive' },
  ],
};

export const sampleDataB: SampleData = {
  report: {
    number: 'FSR-2091',
    site: 'Riverside Depot 2',
    technician: 'Owen Castillo',
    date: '2026-12-09',
    generatedOn: '2026-12-09',
    summary: 'Follow-up inspection after belt replacement on conveyor unit C-12. One item outstanding.',
  },
  equipment: {
    photoUrl: 'https://placehold.co/320x220/9a5b13/f6ead8.png?text=Unit+C-12',
  },
  summary: { passed: false },
  inspectionItems: [
    { item: 'Drive belt tension', status: 'Pass', notes: 'New belt fitted, within specification' },
    { item: 'Safety guard', status: 'Pass', notes: 'Secure, no damage' },
    { item: 'Lubrication', status: 'Pass', notes: 'Refilled during this visit' },
    { item: 'Emergency stop', status: 'Attention', notes: 'Delayed response, needs replacement' },
  ],
};
