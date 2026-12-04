import { divider, grid, path, repeater, row, stack, text, type Json, type Obj } from './nodes.js';

const URDU = 'DS Nastaliq, DS Sans';
const INK = '#111111';

function textSections(prefix: string, source: string): Obj {
  return repeater(prefix, source, [
    stack(
      `${prefix}-item`,
      [
        text(`${prefix}-title`, [path('title')], {
          background: INK,
          color: '#ffffff',
          fontSize: 8.5,
          fontWeight: 'bold',
          padding: [0.7, 2, 0.7, 2],
        }),
        stack(
          `${prefix}-box`,
          [
            repeater(`${prefix}-lines`, 'lines', [
              text(
                `${prefix}-line`,
                [path('text')],
                { fontSize: 8, overflowWrap: 'anywhere' },
                {
                  styleWhen: [
                    {
                      when: path('rtl'),
                      style: {
                        fontFamily: URDU,
                        direction: 'rtl',
                        textAlign: 'start',
                        fontSize: 9,
                      },
                    },
                  ],
                },
              ),
            ]),
          ],
          {
            style: {
              border: { width: 0.26, color: INK, style: 'dashed' },
              padding: [1, 1.5, 1, 1.5],
            },
          },
        ),
      ],
      { align: 'stretch', gap: 0, break: { inside: 'avoid' } },
    ),
  ]);
}

const header: Obj = {
  height: 70,
  children: [
    stack(
      'hdr',
      [
        row(
          'hdr-banner',
          [
            {
              id: 'hdr-logo',
              type: 'image',
              src: 'asset:hospital-logo',
              alt: 'Hospital logo',
              fit: 'contain',
              width: 46,
              height: 16,
            },
            stack(
              'hdr-name',
              [
                text('hdr-hospital', [path('hospital.name')], {
                  fontSize: 13,
                  fontWeight: 'bold',
                  textAlign: 'center',
                }),
                text('hdr-urdu', [path('hospital.urduName')], {
                  fontFamily: URDU,
                  fontSize: 11,
                  direction: 'rtl',
                  textAlign: 'center',
                }),
                text('hdr-address', [path('hospital.address')], {
                  fontSize: 7.5,
                  textAlign: 'center',
                  color: '#475569',
                }),
                text('hdr-contact', [path('hospital.tel'), ' | ', path('hospital.email')], {
                  fontSize: 7.5,
                  textAlign: 'center',
                  color: '#475569',
                }),
              ],
              { align: 'center', gap: 0.4 },
            ),
            { id: 'hdr-qr', type: 'qr', value: path('hospital.trackUrl'), size: 16 },
          ],
          { justify: 'between', align: 'center' },
        ),
        text('hdr-title', [path('reportTitle')], {
          background: INK,
          color: '#ffffff',
          fontSize: 10,
          fontWeight: 'bold',
          textAlign: 'center',
          padding: [1.2, 0, 1.2, 0],
          margin: [1.5, 0, 1.5, 0],
        }),
        grid(
          'hdr-info',
          ['1fr', '1fr'],
          [
            repeater('info', 'infoFields', [
              row(
                'info-field',
                [
                  text(
                    'info-label',
                    [path('label')],
                    { fontSize: 8, fontWeight: 'bold' },
                    { width: 24 },
                  ),
                  text('info-value', [path('value')], { fontSize: 8 }),
                ],
                { gap: 1.5 },
              ),
            ]),
          ],
          { gap: 0.8 },
        ),
      ],
      { style: { fontFamily: 'DS Sans', color: INK } },
    ),
  ],
};

const footer: Obj = {
  height: 10,
  children: [
    stack(
      'ftr',
      [
        divider('ftr-rule', '#cbd5e1', 0.2),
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
      { gap: 1, style: { fontFamily: 'DS Sans', color: '#444444' } },
    ),
  ],
};

const medicationTable: Obj = {
  id: 'meds',
  type: 'table',
  source: path('medications'),
  repeatHeader: true,
  rowBreak: 'avoid',
  headerStyle: { background: INK, color: '#ffffff', fontSize: 8, fontWeight: 'bold', padding: 1 },
  style: { fontSize: 8, border: { width: 0.26, color: INK, style: 'dashed' } },
  columns: [
    {
      id: 'name',
      header: 'Medicine Name',
      cell: path('name'),
      width: { mode: 'percent', value: 28.6 },
    },
    {
      id: 'freqUnit',
      header: 'Freq.Unit',
      cell: path('freqUnit', '-'),
      width: { mode: 'percent', value: 10.7 },
    },
    {
      id: 'frequency',
      header: 'Frequency',
      cell: path('frequency', '-'),
      width: { mode: 'percent', value: 19.6 },
    },
    {
      id: 'route',
      header: 'Route',
      cell: path('route', '-'),
      width: { mode: 'percent', value: 12.5 },
    },
    { id: 'days', header: 'Days', cell: path('days', '-'), width: { mode: 'percent', value: 7.1 } },
    {
      id: 'remarks',
      header: 'Remarks',
      cell: path('remarks', '-'),
      width: { mode: 'percent', value: 21.4 },
    },
  ],
  emptyState: { mode: 'message', text: '-' },
};

const body: readonly Json[] = [
  stack(
    'ds',
    [
      textSections('before', 'sectionsBeforeMedication'),
      stack(
        'meds-block',
        [
          text('meds-title', ['Discharge Medication'], {
            background: INK,
            color: '#ffffff',
            fontSize: 8.5,
            fontWeight: 'bold',
            padding: [0.7, 2, 0.7, 2],
          }),
          medicationTable,
        ],
        { align: 'stretch', gap: 0 },
      ),
      textSections('after', 'sectionsAfterMedication'),
      stack(
        'signature',
        [
          text('sig-name', [path('consultantName')], { fontSize: 8.5, fontWeight: 'bold' }),
          text('sig-label', ['Consultant Signature'], { fontSize: 8 }),
        ],
        { gap: 0.5, break: { inside: 'avoid' }, style: { margin: [10, 0, 0, 0] } },
      ),
    ],
    { gap: 3.5, style: { fontFamily: 'DS Sans', fontSize: 8, color: INK } },
  ),
];

export const dischargeTemplate: Obj = {
  schemaVersion: '1.0.0',
  name: 'Discharge summary',
  config: { page: { size: 'A4', margins: 8.5 }, locale: 'en', missingData: 'placeholder' },
  page: { header, footer },
  body,
};

function lines(...items: readonly string[]): readonly Obj[] {
  return items.map((item) => ({ text: item }));
}

function section(title: string, items: readonly Obj[]): Obj {
  return { title, lines: items };
}

const DRUGS: readonly Obj[] = [
  {
    name: 'Ceftriaxone injection 1 g',
    freqUnit: '1 g',
    frequency: 'Twice daily',
    route: 'Intravenous',
    days: '5',
    remarks: 'Review culture result',
  },
  {
    name: 'Pantoprazole tablet 40 mg',
    freqUnit: '40 mg',
    frequency: 'Once daily',
    route: 'Oral',
    days: '14',
    remarks: 'Before breakfast',
  },
  {
    name: 'Enoxaparin injection 40 mg',
    freqUnit: '40 mg',
    frequency: 'Once daily',
    route: 'Subcutaneous',
    days: '10',
    remarks: 'Hold if bleeding',
  },
  {
    name: 'Metoprolol tablet 50 mg',
    freqUnit: '50 mg',
    frequency: 'Twice daily',
    route: 'Oral',
    days: '30',
    remarks: 'Check pulse before dose',
  },
  {
    name: 'Paracetamol tablet 500 mg',
    freqUnit: '500 mg',
    frequency: 'Three times daily',
    route: 'Oral',
    days: '5',
    remarks: '',
  },
  {
    name: 'Insulin glargine 100 units/mL',
    freqUnit: '12 units',
    frequency: 'Once daily',
    route: 'Subcutaneous',
    days: '30',
    remarks: 'Rotate injection sites',
  },
];

export function dischargeData(drugCount: number, courseParagraphs: number): Obj {
  const meds: Obj[] = [];
  for (let i = 0; i < drugCount; i += 1) {
    const base = DRUGS[i % DRUGS.length];
    if (base !== undefined) meds.push(base);
  }
  const course: Obj[] = [];
  for (let i = 0; i < courseParagraphs; i += 1) {
    course.push({
      text: `Day ${String(i + 1)}: The patient remained haemodynamically stable. Oral intake improved, inflammatory markers trended down and mobilisation with physiotherapy progressed without complication. Wound review showed clean edges and no collection.`,
    });
  }
  return {
    reportTitle: 'Discharge Summary',
    hospital: {
      name: 'Northgate Medical Centre',
      urduName: 'نارتھ گیٹ میڈیکل سینٹر',
      address: '12 Harbour Road, Northgate',
      tel: '+00 000 000 0000',
      email: 'records@northgate.example',
      trackUrl: 'https://northgate.example/track/ADM-2026-00391',
    },
    printedBy: 'J. Ortiz',
    printedAt: '03/12/2026 04:20 PM',
    infoFields: [
      { label: 'PIN', value: 'MRN004217' },
      { label: 'Patient Name', value: 'Sample Patient' },
      { label: 'Doctor', value: 'Dr. Amelia Hart' },
      { label: 'Phone', value: '+00 111 222 3333' },
      { label: 'Age/Gender', value: '41 Y / Female' },
      { label: 'Department', value: 'Internal Medicine' },
      { label: 'Room/Bed No', value: 'Ward B / 14' },
      { label: 'Admission No', value: 'ADM-2026-00391' },
      { label: 'Admission Date', value: '24/11/2026 09:10 AM' },
      { label: 'Discharge Date', value: '03/12/2026 02:30 PM' },
    ],
    sectionsBeforeMedication: [
      section(
        'Chief Complaints',
        lines('Fever with chills for four days', 'Right flank pain and burning urination'),
      ),
      section('Diagnosis', lines('Acute pyelonephritis', 'Type 2 diabetes mellitus')),
      section('Course', course.length > 0 ? course : lines('-')),
      section(
        'Investigations',
        lines(
          'Urine culture: Escherichia coli, sensitive to ceftriaxone',
          'Ultrasound abdomen: no obstruction',
        ),
      ),
    ],
    medications: meds,
    sectionsAfterMedication: [
      {
        title: 'Instructions and Followup',
        lines: [
          { text: 'Review in the outpatient clinic after seven days with repeat urine analysis.' },
          {
            text: 'Maintain oral fluids above two litres a day and monitor blood glucose before meals.',
          },
          {
            text: 'ایک ہفتے بعد او پی ڈی میں دوبارہ معائنہ کروائیں اور شوگر کی نگرانی جاری رکھیں۔',
            rtl: true,
          },
        ],
      },
      section(
        'Condition on Discharge',
        lines('Stable, afebrile, tolerating oral diet, ambulatory'),
      ),
    ],
    consultantName: 'Dr. Amelia Hart',
  };
}
