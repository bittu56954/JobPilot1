export const APPLICATION_COLUMNS = [
  { key: 'companyAndRole', label: 'COMPANY & POSITION', minWidth: '180px' },
  { key: 'status', label: 'STATUS', minWidth: '130px' },
  { key: 'matchScore', label: 'MATCH SCORE', minWidth: '100px' },
  { key: 'details', label: 'DETAILS & REASON', minWidth: '220px' },
  { key: 'submissionDate', label: 'SUBMISSION DATE', minWidth: '140px' },
  { key: 'actions', label: 'ACTIONS', minWidth: '100px', align: 'right' }
];

export const INVOICE_COLUMNS = [
  { key: 'invoiceId', label: 'Invoice ID' },
  { key: 'amount', label: 'Amount' },
  { key: 'status', label: 'Status' },
  { key: 'date', label: 'Date' },
  { key: 'receipt', label: 'Receipt Link' }
];

export const OTP_REQUIRED_COLUMNS = [
  { key: 'companyAndRole', label: 'COMPANY & JOB TITLE', minWidth: '180px' },
  { key: 'location', label: 'JOB LOCATION', minWidth: '140px' },
  { key: 'matchScore', label: 'MATCH SCORE', minWidth: '100px' },
  { key: 'otpStatus', label: 'OTP STATUS / ACTIONS', minWidth: '140px' }
];

export const CONFIRMED_APPLIED_COLUMNS = [
  { key: 'titleAndCompany', label: 'JOB TITLE & COMPANY', minWidth: '180px' },
  { key: 'locationAndMode', label: 'LOCATION & WORK MODE', minWidth: '140px' },
  { key: 'description', label: 'JOB DESCRIPTION', minWidth: '200px', maxWidth: '280px' },
  { key: 'matchScore', label: 'MATCH SCORE', minWidth: '110px' },
  { key: 'statusAndVerification', label: 'STATUS & VERIFICATION', minWidth: '160px' },
  { key: 'appliedDate', label: 'APPLIED DATE', minWidth: '110px' },
  { key: 'actions', label: 'ACTIONS', minWidth: '90px', align: 'right' }
];

export const ACTION_REQUIRED_COLUMNS = [
  { key: 'titleAndCompany', label: 'JOB TITLE & COMPANY', minWidth: '180px' },
  { key: 'locationAndMode', label: 'LOCATION & WORK MODE', minWidth: '140px' },
  { key: 'matchScore', label: 'MATCH SCORE', minWidth: '110px' },
  { key: 'reasonAndGuidance', label: 'BLOCKED REASON & ACTION REQUIRED', minWidth: '220px' },
  { key: 'actions', label: 'ACTIONS', minWidth: '130px', align: 'right' }
];
