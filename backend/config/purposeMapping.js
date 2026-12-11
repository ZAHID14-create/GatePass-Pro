const SEED_EMPLOYEES = [
  { employeeId: 1, name: 'Mohamed Zahidulla', designation: 'HR Manager', department: 'Human Resources', floor: '1st Floor', room: '101' },
  { employeeId: 2, name: 'Joshua Jebaasir A', designation: 'Software Engineer', department: 'IT', floor: '3rd Floor', room: '301' },
  { employeeId: 3, name: 'Mohammed Ali Farooq', designation: 'Store Manager', department: 'Logistics', floor: 'Ground Floor', room: 'G03' },
  { employeeId: 4, name: 'Hemanth M', designation: 'Project Manager', department: 'Operations', floor: '2nd Floor', room: '201' },
  { employeeId: 5, name: 'B K Bhojraj', designation: 'Administrative Executive', department: 'Administration', floor: 'Ground Floor', room: 'G02' },
  { employeeId: 6, name: 'Kannappan Subramanian', designation: 'Business Development Manager', department: 'Sales', floor: '2nd Floor', room: '205' },
  { employeeId: 7, name: 'Mohammad Faiyaz Ahamad', designation: 'Finance Executive', department: 'Finance', floor: '1st Floor', room: '105' },
  { employeeId: 8, name: 'Mohammed Arfath', designation: 'Security Officer', department: 'Security', floor: 'Ground Floor', room: 'G01' },
  { employeeId: 9, name: 'Ryan Michael', designation: 'Facility Manager', department: 'Maintenance', floor: '4th Floor', room: '401' },
  { employeeId: 10, name: 'Shivam Chilkoti', designation: 'Training Manager', department: 'Learning & Development', floor: '5th Floor', room: '501' }
];

const SEED_BY_ID = new Map(SEED_EMPLOYEES.map((e) => [e.employeeId, e]));

// Authoritative purpose -> employeeId + pass prefix mapping (single source of truth)
const PURPOSE_CONFIG = new Map([
  ['Official Meeting', { employeeIds: [1], prefix: 'O' }],
  ['Interview', { employeeIds: [1], prefix: 'I' }],
  ['Business Discussion', { employeeIds: [6], prefix: 'B' }],
  ['Client Consultation', { employeeIds: [6], prefix: 'C' }],
  ['Project / Work Discussion', { employeeIds: [4, 2], prefix: 'P' }],
  ['Document Submission / Collection', { employeeIds: [5], prefix: 'D' }],
  ['Delivery / Pickup', { employeeIds: [3], prefix: 'L' }],
  ['Maintenance / Repair', { employeeIds: [9], prefix: 'M' }],
  ['Training / Workshop', { employeeIds: [10], prefix: 'T' }],
  ['Personal Visit', { employeeIds: [1], prefix: 'V' }],
  ['Other', { employeeIds: [5], prefix: 'X' }]
]);

const PURPOSE_MAP = new Map(
  Array.from(PURPOSE_CONFIG.entries()).map(([purpose, cfg]) => [
    purpose,
    cfg.employeeIds.map((empId) => ({
      ...SEED_BY_ID.get(empId),
      prefix: cfg.prefix
    }))
  ])
);

const roundRobinCounters = new Map();

const ID_PROOF_TYPES = [
  'Aadhaar Card',
  'PAN Card',
  'Passport',
  'Driving Licence',
  'Voter ID Card',
  'Other Government-Issued Photo ID'
];

function getAllPurposes() {
  return Array.from(PURPOSE_CONFIG.keys());
}

function getEligibleHosts(purpose) {
  return PURPOSE_MAP.get(purpose) || [];
}

function getHostDetails(purpose) {
  const hosts = PURPOSE_MAP.get(purpose);
  if (!hosts || hosts.length === 0) return null;
  if (hosts.length === 1) return hosts[0];

  const currentCount = roundRobinCounters.get(purpose) || 0;
  roundRobinCounters.set(purpose, currentCount + 1);
  const index = Math.abs(currentCount % hosts.length);
  return hosts[index];
}

function resetRoundRobinCounters() {
  roundRobinCounters.clear();
}

function getPurposePreviewMapping() {
  const preview = {};
  for (const [purpose, hosts] of PURPOSE_MAP.entries()) {
    const primary = hosts[0];
    preview[purpose] = {
      name: hosts.length > 1 ? hosts.map((h) => h.name).join(' / ') : primary.name,
      desig: hosts.length > 1 ? hosts.map((h) => h.designation).join(' / ') : primary.designation,
      dept: hosts.length > 1 ? hosts.map((h) => h.department).join(' / ') : primary.department,
      loc: hosts.length > 1 ? hosts.map((h) => `${h.floor}, Room ${h.room}`).join(' / ') : `${primary.floor}, Room ${primary.room}`,
      prefix: primary.prefix
    };
  }
  return preview;
}

module.exports = {
  PURPOSE_CONFIG,
  PURPOSE_MAP,
  SEED_EMPLOYEES,
  ID_PROOF_TYPES,
  getAllPurposes,
  getEligibleHosts,
  getHostDetails,
  resetRoundRobinCounters,
  getPurposePreviewMapping
};
