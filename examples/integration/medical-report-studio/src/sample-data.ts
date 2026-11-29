import type { JsonValue } from 'docstudio/core';

export type SampleKey = 'standard' | 'long' | 'missing';

export interface Sample {
  readonly key: SampleKey;
  readonly label: string;
  readonly data: JsonValue;
}

const FACILITY: JsonValue = {
  name: 'Northwind General Hospital',
  logoText: 'NGH',
  address: '120 Harbor Road, Lakeside, Sample City',
  phone: '+1 555 0100',
};

const DOCTOR: JsonValue = {
  name: 'Dr. Samuel Okafor',
  designation: 'Consultant Physician',
  registration: 'SC-48213',
};

const REPORT: JsonValue = {
  number: 'MR-2026-004217',
  title: 'Clinical Consultation Report',
  date: '2026-03-05',
  department: 'Internal Medicine',
  generatedAt: '2026-03-05',
  disclaimer:
    'This report is generated from sample data for software testing. It is not medical advice and does not describe a real patient.',
};

const PATIENT: JsonValue = {
  name: 'Amelia Hart',
  mrn: 'MRN-0048213',
  age: 46,
  gender: 'Female',
  dateOfBirth: '1979-08-14',
  phone: '+1 555 0142',
};

const ENCOUNTER: JsonValue = {
  visitNumber: 'V-88231',
  department: 'Internal Medicine',
};

const INVESTIGATIONS: readonly JsonValue[] = [
  { name: 'Hemoglobin', result: '11.2', unit: 'g/dL', range: '12.0 - 15.5', status: 'Low' },
  {
    name: 'White cell count',
    result: '7.4',
    unit: '10^9/L',
    range: '4.0 - 11.0',
    status: 'Normal',
  },
  { name: 'Platelets', result: '251', unit: '10^9/L', range: '150 - 400', status: 'Normal' },
  { name: 'Fasting glucose', result: '6.4', unit: 'mmol/L', range: '3.9 - 5.5', status: 'High' },
  { name: 'HbA1c', result: '6.2', unit: '%', range: '4.0 - 5.6', status: 'High' },
  { name: 'Creatinine', result: '74', unit: 'umol/L', range: '45 - 90', status: 'Normal' },
  { name: 'Total cholesterol', result: '5.1', unit: 'mmol/L', range: '< 5.2', status: 'Normal' },
];

const MEDICATIONS: readonly JsonValue[] = [
  { name: 'Metformin', dose: '500 mg', frequency: 'Twice daily', duration: '3 months' },
  { name: 'Ferrous sulfate', dose: '200 mg', frequency: 'Once daily', duration: '2 months' },
  { name: 'Vitamin C', dose: '500 mg', frequency: 'Once daily', duration: '2 months' },
];

const STANDARD: JsonValue = {
  facility: FACILITY,
  doctor: DOCTOR,
  report: REPORT,
  patient: PATIENT,
  encounter: ENCOUNTER,
  clinical: {
    chiefComplaint: 'Fatigue and increased thirst for the past three weeks.',
    history:
      'No known drug allergies. Family history of type 2 diabetes. Reports reduced exercise tolerance and occasional night-time urination. No chest pain, fever or weight loss.',
    diagnosis: 'Impaired fasting glucose with mild iron deficiency anaemia.',
    examination:
      'Alert and comfortable. Blood pressure 124/78 mmHg, pulse 72 per minute, temperature 36.8 C. Mild conjunctival pallor. Chest clear. Abdomen soft and non-tender.',
    recommendations:
      'Dietary review with a nutritionist, 30 minutes of moderate exercise on five days a week, and a repeat fasting glucose and HbA1c in three months.',
    followUp: 'Return to the outpatient clinic in four weeks with the repeat blood count.',
    medications: [...MEDICATIONS],
  },
  investigations: [...INVESTIGATIONS],
};

const PARAGRAPH =
  'The patient was reviewed in detail, including a structured symptom history, medication reconciliation and a focused examination. Findings were discussed with the patient and the family, who asked appropriate questions and agreed with the proposed plan. ';

function repeat(text: string, times: number): string {
  return Array.from({ length: times }, () => text).join('');
}

const LONG_INVESTIGATIONS: readonly JsonValue[] = Array.from({ length: 64 }, (_, index) => {
  const base = INVESTIGATIONS[index % INVESTIGATIONS.length];
  const record = typeof base === 'object' && base !== null && !Array.isArray(base) ? base : {};
  return {
    ...record,
    name: `${typeof record['name'] === 'string' ? record['name'] : 'Test'} (panel ${String(Math.floor(index / INVESTIGATIONS.length) + 1)})`,
  };
});

const LONG: JsonValue = {
  facility: FACILITY,
  doctor: DOCTOR,
  report: REPORT,
  patient: PATIENT,
  encounter: ENCOUNTER,
  clinical: {
    chiefComplaint: repeat(PARAGRAPH, 4),
    history: repeat(PARAGRAPH, 22),
    diagnosis: repeat(
      'Impaired fasting glucose with mild iron deficiency anaemia and a long list of contributing factors. ',
      12,
    ),
    examination: repeat(PARAGRAPH, 18),
    recommendations: repeat(PARAGRAPH, 14),
    followUp: repeat(PARAGRAPH, 4),
    medications: Array.from({ length: 14 }, (_, index) => ({
      name: `Medication ${String(index + 1)}`,
      dose: `${String((index + 1) * 25)} mg`,
      frequency: 'Twice daily',
      duration: `${String(index + 1)} weeks`,
    })),
  },
  investigations: [...LONG_INVESTIGATIONS],
};

const MISSING: JsonValue = {
  facility: { name: 'Northwind General Hospital', logoText: 'NGH' },
  doctor: { name: 'Dr. Samuel Okafor' },
  report: { number: 'MR-2026-004218', title: 'Clinical Consultation Report', date: '2026-03-06' },
  patient: { name: 'Jordan Reyes' },
  encounter: {},
  clinical: {
    chiefComplaint: 'Annual review.',
    medications: [],
  },
  investigations: [],
};

export const SAMPLES: readonly Sample[] = [
  { key: 'standard', label: 'Standard report', data: STANDARD },
  { key: 'long', label: 'Long report (multi-page)', data: LONG },
  { key: 'missing', label: 'Missing data', data: MISSING },
];
