import type { JsonValue } from 'docstudio/core';

const NAVY = '#0b2e59';
const MUTED = '#5b6b82';
const RULE = '#d5dde8';

function labelled(id: string, label: string, path: string): JsonValue {
  return {
    id,
    type: 'stack',
    gap: 0.6,
    children: [
      { id: `${id}-label`, type: 'text', styleRef: 'label', content: [label] },
      {
        id: `${id}-value`,
        type: 'text',
        styleRef: 'value',
        content: [{ path }],
      },
    ],
  };
}

function section(id: string, title: string, path: string, condition?: JsonValue): JsonValue {
  return {
    id,
    type: 'stack',
    gap: 1.2,
    ...(condition === undefined ? {} : { when: condition }),
    break: { inside: 'auto' },
    children: [
      { id: `${id}-title`, type: 'text', styleRef: 'heading', content: [title] },
      { id: `${id}-text`, type: 'text', styleRef: 'prose', content: [{ path }] },
    ],
  };
}

function exists(path: string): JsonValue {
  return { fn: 'exists', args: [{ path }] };
}

export const REPORT_TEMPLATE: JsonValue = {
  schemaVersion: '1.0.0',
  name: 'Clinical consultation report',
  description: 'Reusable medical report. Every value is read from the report data.',
  config: {
    page: { size: 'A4', orientation: 'portrait', margins: [14, 14, 14, 14], direction: 'ltr' },
    locale: 'en',
    missingData: 'placeholder',
  },
  styles: {
    title: { fontSize: 17, fontWeight: 'bold', color: NAVY },
    facility: { fontSize: 12, fontWeight: 'bold', color: NAVY },
    meta: { fontSize: 8.5, color: MUTED },
    label: { fontSize: 7.5, color: MUTED },
    value: { fontSize: 10, color: '#101828', fontWeight: 'bold' },
    heading: { fontSize: 10.5, fontWeight: 'bold', color: NAVY },
    prose: { fontSize: 10, lineHeight: 1.5, color: '#1d2939' },
    running: { fontSize: 8, color: MUTED },
  },
  page: {
    header: {
      height: 12,
      children: [
        {
          id: 'running-header',
          type: 'row',
          justify: 'between',
          gap: 4,
          children: [
            {
              id: 'running-facility',
              type: 'text',
              styleRef: 'running',
              content: [{ path: 'facility.name' }, ' | ', { path: 'report.title' }],
            },
            {
              id: 'running-patient',
              type: 'text',
              styleRef: 'running',
              content: [{ path: 'patient.name' }, ' | MRN ', { path: 'patient.mrn' }],
            },
          ],
        },
        {
          id: 'running-rule',
          type: 'divider',
          thickness: 0.2,
          color: RULE,
        },
      ],
    },
    footer: {
      height: 30,
      children: [
        { id: 'footer-rule', type: 'divider', thickness: 0.2, color: RULE },
        {
          id: 'footer-row',
          type: 'row',
          gap: 6,
          justify: 'between',
          align: 'center',
          children: [
            {
              id: 'footer-doctor',
              type: 'stack',
              gap: 0.4,
              children: [
                {
                  id: 'footer-doctor-name',
                  type: 'text',
                  styleRef: 'value',
                  content: [{ path: 'doctor.name' }],
                },
                {
                  id: 'footer-doctor-title',
                  type: 'text',
                  styleRef: 'meta',
                  content: [
                    { path: 'doctor.designation' },
                    ' | Reg. ',
                    { path: 'doctor.registration' },
                  ],
                },
              ],
            },
            {
              id: 'footer-signature',
              type: 'stack',
              gap: 0.4,
              width: 50,
              children: [
                { id: 'footer-signature-line', type: 'divider', thickness: 0.3, color: '#98a2b3' },
                {
                  id: 'footer-signature-label',
                  type: 'text',
                  styleRef: 'label',
                  content: ['Signature'],
                },
              ],
            },
            {
              id: 'footer-generated',
              type: 'text',
              styleRef: 'meta',
              content: [
                'Generated ',
                { fn: 'format', args: ['date', { path: 'report.generatedAt' }, 'medium'] },
              ],
            },
          ],
        },
        {
          id: 'footer-disclaimer',
          type: 'text',
          styleRef: 'label',
          content: [{ path: 'report.disclaimer' }],
        },
        {
          id: 'footer-pages',
          type: 'pageNumber',
          styleRef: 'meta',
          style: { textAlign: 'end' },
          format: 'Page {n} of {total}',
        },
      ],
    },
  },
  body: [
    {
      id: 'report',
      type: 'stack',
      gap: 5,
      children: [
        {
          id: 'report-header',
          type: 'row',
          gap: 6,
          justify: 'between',
          align: 'start',
          children: [
            {
              id: 'brand',
              type: 'row',
              gap: 4,
              align: 'center',
              children: [
                {
                  id: 'logo',
                  type: 'fixed',
                  size: { w: 18, h: 18 },
                  children: [
                    {
                      id: 'logo-mark',
                      type: 'shape',
                      shape: 'ellipse',
                      fill: '#e8eefc',
                      stroke: NAVY,
                      strokeWidth: 0.5,
                      frame: { x: 0, y: 0, w: 18, h: 18 },
                    },
                    {
                      id: 'logo-text',
                      type: 'text',
                      style: { fontSize: 7, fontWeight: 'bold', color: NAVY, textAlign: 'center' },
                      content: [{ path: 'facility.logoText' }],
                      frame: { x: 0, y: 6.5, w: 18, h: 6 },
                    },
                  ],
                },
                {
                  id: 'facility',
                  type: 'stack',
                  gap: 0.6,
                  children: [
                    {
                      id: 'facility-name',
                      type: 'text',
                      styleRef: 'facility',
                      content: [{ path: 'facility.name' }],
                    },
                    {
                      id: 'facility-address',
                      type: 'text',
                      styleRef: 'meta',
                      content: [{ path: 'facility.address' }],
                    },
                    {
                      id: 'facility-phone',
                      type: 'text',
                      styleRef: 'meta',
                      content: ['Tel ', { path: 'facility.phone' }],
                    },
                  ],
                },
              ],
            },
            {
              id: 'report-meta',
              type: 'stack',
              gap: 0.8,
              children: [
                {
                  id: 'report-title',
                  type: 'text',
                  styleRef: 'title',
                  style: { textAlign: 'end' },
                  content: [{ path: 'report.title' }],
                },
                {
                  id: 'report-number',
                  type: 'text',
                  styleRef: 'meta',
                  style: { textAlign: 'end' },
                  content: ['Report No. ', { path: 'report.number' }],
                },
                {
                  id: 'report-date',
                  type: 'text',
                  styleRef: 'meta',
                  style: { textAlign: 'end' },
                  content: [
                    'Date ',
                    { fn: 'format', args: ['date', { path: 'report.date' }, 'long'] },
                    ' | ',
                    { path: 'report.department' },
                  ],
                },
              ],
            },
          ],
        },
        { id: 'header-rule', type: 'divider', thickness: 0.5, color: NAVY },
        {
          id: 'patient-section',
          type: 'stack',
          gap: 2,
          children: [
            {
              id: 'patient-title',
              type: 'text',
              styleRef: 'heading',
              content: ['Patient information'],
            },
            {
              id: 'patient-grid',
              type: 'grid',
              columns: ['1fr', '1fr', '1fr'],
              gap: 3,
              style: {
                padding: 2.5,
                background: '#f5f8fc',
                border: { width: 0.2, color: RULE, style: 'solid', radius: 1.5 },
              },
              children: [
                labelled('f-name', 'Patient name', 'patient.name'),
                labelled('f-mrn', 'Patient ID / MR number', 'patient.mrn'),
                labelled('f-visit', 'Visit number', 'encounter.visitNumber'),
                labelled('f-age', 'Age', 'patient.age'),
                labelled('f-gender', 'Gender', 'patient.gender'),
                {
                  id: 'f-dob',
                  type: 'stack',
                  gap: 0.6,
                  children: [
                    {
                      id: 'f-dob-label',
                      type: 'text',
                      styleRef: 'label',
                      content: ['Date of birth'],
                    },
                    {
                      id: 'f-dob-value',
                      type: 'text',
                      styleRef: 'value',
                      content: [
                        { fn: 'format', args: ['date', { path: 'patient.dateOfBirth' }, 'medium'] },
                      ],
                    },
                  ],
                },
                labelled('f-phone', 'Phone number', 'patient.phone'),
                labelled('f-doctor', 'Doctor / consultant', 'doctor.name'),
                labelled('f-department', 'Department', 'encounter.department'),
              ],
            },
          ],
        },
        {
          id: 'clinical',
          type: 'stack',
          gap: 4,
          children: [
            {
              id: 'clinical-title',
              type: 'text',
              styleRef: 'title',
              style: { fontSize: 12 },
              content: ['Clinical information'],
            },
            section('s-complaint', 'Chief complaint', 'clinical.chiefComplaint'),
            section('s-history', 'Clinical history', 'clinical.history'),
            section('s-diagnosis', 'Diagnosis', 'clinical.diagnosis'),
            section('s-exam', 'Examination findings', 'clinical.examination'),
            {
              id: 's-investigations',
              type: 'stack',
              gap: 1.5,
              children: [
                {
                  id: 's-investigations-title',
                  type: 'text',
                  styleRef: 'heading',
                  content: ['Investigation results'],
                },
                {
                  id: 'investigations-table',
                  type: 'table',
                  source: { path: 'investigations' },
                  repeatHeader: true,
                  zebra: true,
                  rowBreak: 'avoid',
                  headerStyle: { fontWeight: 'bold', color: '#ffffff', background: NAVY },
                  emptyState: {
                    mode: 'message',
                    text: 'No investigations were recorded for this visit.',
                  },
                  columns: [
                    {
                      id: 'inv-name',
                      header: 'Investigation',
                      cell: { path: 'name' },
                      width: { mode: 'percent', value: 32 },
                    },
                    {
                      id: 'inv-result',
                      header: 'Result',
                      cell: { path: 'result' },
                      align: 'end',
                      width: { mode: 'percent', value: 14 },
                    },
                    {
                      id: 'inv-unit',
                      header: 'Unit',
                      cell: { path: 'unit' },
                      width: { mode: 'percent', value: 12 },
                    },
                    {
                      id: 'inv-range',
                      header: 'Reference range',
                      cell: { path: 'range' },
                      width: { mode: 'percent', value: 24 },
                    },
                    {
                      id: 'inv-status',
                      header: 'Status',
                      cell: { path: 'status' },
                      width: { mode: 'percent', value: 18 },
                    },
                  ],
                  footer: [
                    {
                      cells: [
                        { text: 'Tests reported', span: 4 },
                        { expr: { fn: 'count', args: [{ path: '$rows' }] }, align: 'end' },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              id: 's-medication',
              type: 'stack',
              gap: 1.2,
              break: { inside: 'auto' },
              children: [
                {
                  id: 's-medication-title',
                  type: 'text',
                  styleRef: 'heading',
                  content: ['Treatment and medication'],
                },
                {
                  id: 'medication-list',
                  type: 'repeater',
                  source: { path: 'clinical.medications' },
                  as: 'medication',
                  children: [
                    {
                      id: 'medication-row',
                      type: 'row',
                      gap: 4,
                      justify: 'between',
                      children: [
                        {
                          id: 'medication-name',
                          type: 'text',
                          styleRef: 'prose',
                          content: [
                            { fn: 'add', args: [{ path: '$index' }, 1] },
                            '. ',
                            { path: 'name' },
                            ' ',
                            { path: 'dose' },
                          ],
                        },
                        {
                          id: 'medication-schedule',
                          type: 'text',
                          styleRef: 'meta',
                          content: [{ path: 'frequency' }, ' for ', { path: 'duration' }],
                        },
                      ],
                    },
                  ],
                  empty: [
                    {
                      id: 'medication-none',
                      type: 'text',
                      styleRef: 'prose',
                      content: ['No medication prescribed.'],
                    },
                  ],
                },
              ],
            },
            section('s-recommendations', 'Recommendations', 'clinical.recommendations'),
            section(
              's-followup',
              'Follow-up instructions',
              'clinical.followUp',
              exists('clinical.followUp'),
            ),
          ],
        },
      ],
    },
  ],
};
