const KOLKATA_TZ = 'Asia/Kolkata';

export function formatDateTime(dtStr) {
  if (!dtStr) return '-';
  const d = new Date(dtStr);
  if (Number.isNaN(d.getTime())) return dtStr;
  return d.toLocaleString('en-US', {
    timeZone: KOLKATA_TZ,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatSlipDate(dtStr) {
  if (!dtStr) return '-';
  const d = new Date(dtStr);
  if (Number.isNaN(d.getTime())) return dtStr;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: KOLKATA_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).formatToParts(d);
  const map = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  return `${map.day}-${map.month}-${map.year}`;
}

export function formatSlipTime(dtStr) {
  if (!dtStr) return '-';
  const d = new Date(dtStr);
  if (Number.isNaN(d.getTime())) return dtStr;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: KOLKATA_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(d);
}

export function getTodayInputDate() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: KOLKATA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const map = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  return `${map.year}-${map.month}-${map.day}`;
}

export const ID_PROOF_OPTIONS = [
  {
    value: 'Aadhaar Card',
    hint: 'Aadhaar must contain exactly 12 digits.',
    placeholder: 'Enter 12-digit Aadhaar number'
  },
  {
    value: 'PAN Card',
    hint: 'PAN format: ABCDE1234F (5 letters + 4 digits + 1 letter).',
    placeholder: 'Enter 10-character PAN'
  },
  {
    value: 'Passport',
    hint: 'Example format: A1234567 (1 letter + 7 digits).',
    placeholder: 'Enter 8-character passport number'
  },
  {
    value: 'Driving Licence',
    hint: 'Example format: KA0120110012345 (state code + RTO code + year + licence number).',
    placeholder: 'Enter driving licence number (15 characters)'
  },
  {
    value: 'Voter ID Card',
    hint: 'Example format: ABC1234567 (3 letters + 7 digits).',
    placeholder: 'Enter 10-character Voter ID'
  },
  {
    value: 'Other Government-Issued Photo ID',
    hint: 'Enter the identification number (4-30 characters, letters/digits/- or /).',
    placeholder: 'Enter ID number as printed on document'
  }
];

const VALID_ID_PROOF_TYPES = new Set(ID_PROOF_OPTIONS.map((opt) => opt.value));

export function validateIdProof(idProofType, idProofNumber) {
  if (!idProofType || !VALID_ID_PROOF_TYPES.has(idProofType)) {
    return 'Please select a valid ID Proof Type.';
  }
  const trimmedId = String(idProofNumber || '').trim();
  if (!trimmedId) {
    return 'ID Proof Number is required.';
  }
  const upper = trimmedId.toUpperCase();

  switch (idProofType) {
    case 'Aadhaar Card':
      return /^[0-9]{12}$/.test(trimmedId) ? '' : 'Aadhaar Card must contain exactly 12 digits.';
    case 'PAN Card':
      return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(upper)
        ? ''
        : 'PAN Card format must be ABCDE1234F (5 letters + 4 digits + 1 letter).';
    case 'Passport':
      return /^[A-Z]{1,2}[0-9]{6,7}$/.test(upper)
        ? ''
        : 'Passport number must start with 1-2 letters followed by 6-7 digits (e.g. A1234567).';
    case 'Driving Licence': {
      const normalizedDl = upper.replace(/[\s-]+/g, '');
      return /^[A-Z]{2}[0-9]{2}(?=(?:.*[0-9]){7})[A-Z0-9]{9,12}$/.test(normalizedDl)
        ? ''
        : 'Driving Licence must follow a valid Indian licence format (e.g. KA0120110012345).';
    }
    case 'Voter ID Card':
      return /^[A-Z]{3}[0-9]{7}$/.test(upper)
        ? ''
        : 'Voter ID Card format must be 3 letters followed by 7 digits (e.g. ABC1234567).';
    case 'Other Government-Issued Photo ID': {
      const alnumCount = trimmedId.replace(/[^A-Za-z0-9]/g, '').length;
      return /^[A-Za-z0-9][A-Za-z0-9\s\-/]{2,28}[A-Za-z0-9]$/.test(trimmedId) && alnumCount >= 4
        ? ''
        : 'Government ID number must be 4-30 valid characters (letters, digits, spaces, - or /).';
    }
    default:
      return 'Please select a valid ID Proof Type.';
  }
}
