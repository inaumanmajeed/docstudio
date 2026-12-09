export const sampleTemplate: unknown = {
  schemaVersion: '1.1.0',
  name: 'Field inspection report',
  page: {
    regions: [
      {
        id: 'brand',
        slot: 'header',
        show: 'all',
        height: 14,
        gap: 0,
        children: [
          {
            id: 'brandRow',
            type: 'row',
            justify: 'between',
            align: 'center',
            children: [
              {
                id: 'brandLeft',
                type: 'row',
                gap: 2,
                align: 'center',
                children: [
                  { id: 'brandIcon', type: 'icon', name: 'shield', size: 6, color: '#1d4d3f' },
                  {
                    id: 'brandText',
                    type: 'text',
                    content: [{ text: 'Meridian Field Services', style: { fontWeight: 'bold', fontSize: 11 } }],
                  },
                ],
              },
              { id: 'brandDate', type: 'text', content: [{ path: 'report.generatedOn' }] },
            ],
          },
        ],
      },
      {
        id: 'title',
        slot: 'header',
        show: 'first',
        height: 12,
        gap: 1,
        children: [
          {
            id: 'titleText',
            type: 'text',
            content: [{ text: 'Field Inspection Report', style: { fontWeight: 'bold', fontSize: 15 } }],
          },
        ],
      },
      {
        id: 'footerAll',
        slot: 'footer',
        show: 'all',
        height: 9,
        gap: 0,
        children: [
          {
            id: 'footerRow',
            type: 'row',
            justify: 'between',
            align: 'center',
            children: [
              { id: 'footerNote', type: 'text', content: ['Meridian Field Services, confidential'] },
              { id: 'pn', type: 'pageNumber', format: 'Page {n} of {total}', counterStyle: 'lowerRoman' },
            ],
          },
        ],
      },
    ],
    watermark: {
      text: ['SAMPLE'],
      opacity: 0.1,
      rotate: -28,
      style: { fontSize: 90, fontWeight: 'bold', color: '#9a5b13' },
    },
  },
  body: [
    {
      id: 'summaryFields',
      type: 'fieldList',
      columns: 2,
      gap: 4,
      layout: 'stacked',
      items: [
        { id: 'reportNo', label: ['Report number'], value: { path: 'report.number' } },
        { id: 'site', label: ['Site'], value: { path: 'report.site' } },
        { id: 'technician', label: ['Technician'], value: { path: 'report.technician' } },
        { id: 'date', label: ['Inspection date'], value: { path: 'report.date' } },
        { id: 'summaryNote', label: ['Summary'], value: { path: 'report.summary' }, span: 2 },
      ],
      style: { margin: [0, 0, 4, 0] },
    },
    { id: 'divider1', type: 'divider', thickness: 0.6, color: '#d8dbdc', line: 'solid' },
    {
      id: 'photoRow',
      type: 'row',
      gap: 6,
      align: 'start',
      style: { margin: [4, 0, 4, 0] },
      children: [
        {
          id: 'photo',
          type: 'image',
          src: { path: 'equipment.photoUrl' },
          alt: 'Equipment photo',
          fit: 'cover',
          width: 48,
          height: 33,
          style: { border: { width: 0.5, color: '#bcc0c2', style: 'solid', radius: 2 } },
        },
        {
          id: 'statusStack',
          type: 'stack',
          gap: 2,
          children: [
            {
              id: 'statusRow',
              type: 'row',
              gap: 2,
              align: 'center',
              children: [
                { id: 'statusCheckbox', type: 'checkbox', checked: { path: 'summary.passed' } },
                {
                  id: 'statusText',
                  type: 'text',
                  content: [
                    'Overall inspection passed: ',
                    { text: { path: 'summary.passed' }, style: { fontWeight: 'bold' } },
                  ],
                },
              ],
            },
            {
              id: 'checkIconRow',
              type: 'row',
              gap: 2,
              align: 'center',
              children: [
                { id: 'checkIcon', type: 'icon', name: 'check', size: 5, color: '#2f5d50', strokeWidth: 2.5 },
                { id: 'checkIconLabel', type: 'text', content: ['Inspected against the quarterly checklist'] },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'itemsTable',
      type: 'table',
      source: { path: 'inspectionItems' },
      columns: [
        { id: 'item', header: 'Item', cell: { path: 'item' } },
        { id: 'status', header: 'Status', cell: { path: 'status' }, align: 'center' },
        { id: 'notes', header: 'Notes', cell: { path: 'notes' } },
      ],
      zebra: true,
      rules: {
        outer: { width: 0.6, color: '#1b1f23' },
        header: { width: 0.8, color: '#1b1f23' },
        rows: { width: 0.3, color: '#d8dbdc' },
        columns: { style: 'none' },
      },
    },
  ],
};
