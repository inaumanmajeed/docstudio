import { divider, grid, path, repeater, row, stack, text, type Json, type Obj } from './nodes.js';

const URDU = 'DS Nastaliq, DS Sans';

const VITALS: readonly { readonly key: string; readonly label: string; readonly unit: string }[] = [
  { key: 'pulse', label: 'Pulse', unit: ' bpm' },
  { key: 'spo2', label: 'SpO2', unit: ' %' },
  { key: 'bp', label: 'BP', unit: ' mmHg' },
  { key: 'respiration', label: 'Resp. rate', unit: ' /min' },
  { key: 'temperature', label: 'Temp', unit: ' C' },
  { key: 'height', label: 'Height', unit: ' cm' },
  { key: 'weight', label: 'Weight', unit: ' kg' },
  { key: 'bmi', label: 'BMI', unit: '' },
];

function vitalChip(item: (typeof VITALS)[number]): Obj {
  return row(
    `vital-${item.key}`,
    [
      text(`vital-${item.key}-label`, [`${item.label}:`], { fontWeight: 'bold', fontSize: 8.5 }),
      text(`vital-${item.key}-value`, [path(`vitals.${item.key}`), item.unit], { fontSize: 8.5 }),
    ],
    { gap: 1.2, when: { fn: 'exists', args: [path(`vitals.${item.key}`)] } },
  );
}

function bullets(id: string, source: string): Obj {
  return repeater(
    id,
    source,
    [text(`${id}-line`, ['• ', path('text')], { fontSize: 9.5, lineHeight: 1.4 })],
    [text(`${id}-empty`, ['-'], { fontSize: 8.5 })],
  );
}

function sectionTitle(id: string, label: string): Obj {
  return text(id, [label], { fontSize: 9, fontWeight: 'bold' });
}

function medication(): Obj {
  return stack(
    'med',
    [
      row(
        'med-head',
        [
          text('med-name', [path('drugName'), ' ', path('strength')], {
            fontSize: 9,
            fontWeight: 'bold',
          }),
          text(
            'med-dose',
            [' - ', path('frequency'), ', ', path('route'), ', ', path('duration')],
            { fontSize: 9.5 },
          ),
        ],
        { gap: 0 },
      ),
      grid(
        'med-instruction',
        ['1fr', '1fr'],
        [
          text('med-english', [path('instructionEnglish')], {
            fontSize: 9.5,
            padding: [0, 2, 0, 0],
          }),
          text('med-urdu', [path('instructionUrdu')], {
            fontFamily: URDU,
            fontSize: 10,
            direction: 'rtl',
            textAlign: 'start',
            padding: [0, 0, 0, 2],
          }),
        ],
        { gap: 2 },
      ),
      divider('med-rule', '#a3a3a3', 0.2, {
        when: {
          fn: 'lt',
          args: [path('$index'), { fn: 'sub', args: [path('$count'), 1] }],
        },
        style: { margin: [1, 0, 0, 0] },
      }),
    ],
    { gap: 1, break: { inside: 'avoid' } },
  );
}

const header: Obj = {
  height: 40,
  children: [
    stack(
      'hdr',
      [
        row(
          'hdr-row',
          [
            {
              id: 'hdr-logo',
              type: 'image',
              src: 'asset:hospital-logo',
              alt: 'Hospital logo',
              fit: 'contain',
              width: 56,
              height: 19,
            },
            stack(
              'hdr-doctor',
              [
                text('hdr-doctor-name', [path('doctor.name')], {
                  fontSize: 20,
                  fontWeight: 'bold',
                  lineHeight: 1.2,
                }),
                text('hdr-doctor-cred', [path('doctor.credentials')], { fontSize: 10 }),
                text('hdr-dept', [path('doctor.department')], { fontSize: 10 }),
                text('hdr-hospital', [path('hospital.name')], { fontSize: 10 }),
                text('hdr-hospital-urdu', [path('hospital.urduName')], {
                  fontFamily: URDU,
                  fontSize: 11,
                  direction: 'rtl',
                }),
              ],
              { align: 'end', gap: 0.5 },
            ),
          ],
          { justify: 'between', align: 'start' },
        ),
        divider('hdr-rule', '#000000', 0.3, { style: { margin: [1.5, 0, 0, 0] } }),
      ],
      { style: { fontFamily: 'DS Sans', color: '#000000' } },
    ),
  ],
};

const footer: Obj = {
  height: 10,
  children: [
    stack(
      'ftr',
      [
        row(
          'ftr-row',
          [
            text('ftr-printed', ['Printed By: ', path('printedBy'), ' at ', path('printedAt')], {
              fontSize: 7,
            }),
            {
              id: 'ftr-page',
              type: 'pageNumber',
              format: 'Page {n} of {total}',
              style: { fontSize: 7, textAlign: 'end' },
            },
          ],
          { justify: 'between' },
        ),
      ],
      { style: { fontFamily: 'DS Sans', color: '#444444' } },
    ),
  ],
};

const body: readonly Json[] = [
  stack(
    'rx',
    [
      row(
        'banner',
        [
          stack(
            'banner-info',
            [
              text(
                'banner-line',
                [
                  path('patient.pin'),
                  ' | ',
                  path('patient.name'),
                  ' | ',
                  path('patient.age'),
                  ' Y | ',
                  path('patient.gender'),
                ],
                { fontSize: 11.5, fontWeight: 'bold' },
              ),
              row(
                'banner-visit',
                [
                  text('banner-visit-label', ['Visit Date'], {
                    fontWeight: 'bold',
                    fontSize: 10.5,
                  }),
                  text('banner-visit-value', [path('visitDate')], { fontSize: 10.5 }),
                ],
                { gap: 2 },
              ),
            ],
            { gap: 1 },
          ),
          {
            id: 'banner-barcode',
            type: 'barcode',
            value: path('patient.pin'),
            format: 'code128',
            width: 52,
            height: 11,
          },
        ],
        { justify: 'between', align: 'center' },
      ),
      divider('rule-banner', '#000000', 0.3),
      sectionTitle('vitals-title', 'VITALS'),
      grid('vitals', ['1fr', '1fr', '1fr', '1fr'], VITALS.map(vitalChip), { gap: 1.5 }),
      divider('rule-vitals', '#000000', 0.3),
      sectionTitle('notes-title', 'CLINICAL NOTES'),
      stack(
        'notes',
        [
          stack(
            'notes-cc',
            [
              text('notes-cc-title', ['Chief Complaints'], { fontSize: 9.5, fontWeight: 'bold' }),
              bullets('cc', 'chiefComplaints'),
            ],
            { gap: 1 },
          ),
          stack(
            'notes-ex',
            [
              text('notes-ex-title', ['Examination'], { fontSize: 9.5, fontWeight: 'bold' }),
              bullets('ex', 'examinations'),
            ],
            { gap: 1 },
          ),
          stack(
            'notes-dx',
            [
              text('notes-dx-title', ['Diagnosis'], { fontSize: 9.5, fontWeight: 'bold' }),
              bullets('dx', 'diagnoses'),
            ],
            { gap: 1 },
          ),
        ],
        { gap: 2 },
      ),
      divider('rule-notes', '#000000', 0.3),
      sectionTitle('med-title', 'MEDICATION'),
      repeater(
        'meds',
        'medications',
        [medication()],
        [text('meds-empty', ['-'], { fontSize: 10 })],
      ),
      divider('rule-meds', '#000000', 0.3),
      stack('lab', [sectionTitle('lab-title', 'LABORATORY'), bullets('labs', 'laboratoryTests')], {
        gap: 1,
        break: { inside: 'avoid' },
      }),
      stack('rad', [sectionTitle('rad-title', 'RADIOLOGY'), bullets('rads', 'radiologyTests')], {
        gap: 1,
        break: { inside: 'avoid' },
      }),
    ],
    { gap: 1.2, style: { fontFamily: 'DS Sans', fontSize: 10.5, color: '#000000' } },
  ),
];

export const prescriptionTemplate: Obj = {
  schemaVersion: '1.0.0',
  name: 'Prescription',
  config: { page: { size: 'A4', margins: 8.5 }, locale: 'en', missingData: 'placeholder' },
  page: { header, footer },
  body,
};

function lines(...items: readonly string[]): readonly Obj[] {
  return items.map((item) => ({ text: item }));
}

const MEDS: readonly Obj[] = [
  {
    drugName: 'Metformin',
    strength: '500 mg tablet',
    frequency: 'Twice daily',
    route: 'Oral',
    duration: '30 days',
    instructionEnglish: 'Take after meals with a full glass of water.',
    instructionUrdu: 'کھانے کے بعد پانی کے ساتھ لیں۔',
  },
  {
    drugName: 'Amlodipine',
    strength: '5 mg tablet',
    frequency: 'Once daily',
    route: 'Oral',
    duration: '30 days',
    instructionEnglish: 'Take in the morning at the same time each day.',
    instructionUrdu: 'ہر روز صبح ایک ہی وقت پر لیں۔',
  },
  {
    drugName: 'Atorvastatin',
    strength: '20 mg tablet',
    frequency: 'Once daily',
    route: 'Oral',
    duration: '60 days',
    instructionEnglish: 'Take at night. Avoid grapefruit juice.',
    instructionUrdu: 'رات کو لیں۔ گریپ فروٹ کا جوس نہ پیئیں۔',
  },
  {
    drugName: 'Omeprazole',
    strength: '20 mg capsule',
    frequency: 'Once daily',
    route: 'Oral',
    duration: '14 days',
    instructionEnglish: 'Take 30 minutes before breakfast.',
    instructionUrdu: 'ناشتے سے تیس منٹ پہلے لیں۔',
  },
  {
    drugName: 'Paracetamol',
    strength: '500 mg tablet',
    frequency: 'Three times daily',
    route: 'Oral',
    duration: '5 days',
    instructionEnglish: 'Take only if fever or pain persists. Do not exceed four grams a day.',
    instructionUrdu: 'صرف بخار یا درد کی صورت میں لیں۔',
  },
];

export function prescriptionData(medicationCount: number): Obj {
  const meds: Obj[] = [];
  for (let i = 0; i < medicationCount; i += 1) {
    const base = MEDS[i % MEDS.length];
    if (base !== undefined) meds.push(base);
  }
  return {
    hospital: { name: 'Northgate Medical Centre', urduName: 'نارتھ گیٹ میڈیکل سینٹر' },
    doctor: { name: 'Dr. Amelia Hart', credentials: 'MBBS, MD', department: 'Internal Medicine' },
    patient: { pin: 'MRN004217', name: 'Sample Patient', age: '41', gender: 'Female' },
    visitDate: '03/12/2026 10:42 AM',
    printedBy: 'J. Ortiz',
    printedAt: '03/12/2026 11:05 AM',
    vitals: {
      pulse: 78,
      spo2: 98,
      bp: '128/82',
      respiration: 16,
      temperature: 36.8,
      height: 164,
      weight: 71,
      bmi: 26.4,
    },
    chiefComplaints: lines(
      'Intermittent headache for two weeks',
      'Increased thirst and frequent urination',
      'Mild fatigue in the evening',
    ),
    examinations: lines(
      'Alert and oriented, no acute distress',
      'Chest clear on auscultation',
      'Abdomen soft and non tender',
    ),
    diagnoses: lines(
      'Type 2 diabetes mellitus, uncontrolled',
      'Essential hypertension',
      'Hyperlipidaemia',
    ),
    medications: meds,
    laboratoryTests: lines('HbA1c', 'Fasting lipid profile', 'Renal function panel'),
    radiologyTests: lines('Chest X-ray, posteroanterior view'),
  };
}
