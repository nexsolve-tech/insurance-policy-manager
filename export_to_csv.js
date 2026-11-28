const fs = require('fs');
const path = require('path');

const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'extracted_policies.json'), 'utf8'));

const headers = [
  'Policy_ID',
  'Date',
  'Customer_Name',
  'Mobile_Number',
  'Policy_Number',
  'Vehicle_Number',
  'Vehicle',
  'Chassis_Number',
  'Engine_Number',
  'HP_Bank',
  'Insurance_Type',
  'Insurance_Company',
  'Policy_Start_Date',
  'Policy_End_Date',
  'OD_Net_Premium',
  'Premium',
  'Renewal_Status',
  'PDF_Filename',
  'Created_At'
];

function escapeCsv(val) {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

const rows = [headers.join(',')];

for (let i = 0; i < data.length; i++) {
  const p = data[i];
  const id = `POL-${1000 + i + 1}`;
  
  let renewalStatus = 'Active';
  if (p.policy_end_date) {
    const end = new Date(p.policy_end_date);
    const now = new Date();
    const diffDays = Math.ceil((end - now) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) renewalStatus = 'Expired';
    else if (diffDays <= 7) renewalStatus = 'Expiring_7D';
    else if (diffDays <= 15) renewalStatus = 'Expiring_15D';
    else if (diffDays <= 30) renewalStatus = 'Expiring_30D';
    else if (diffDays <= 60) renewalStatus = 'Expiring_60D';
  }

  const row = [
    escapeCsv(id),
    escapeCsv(p.issue_date || ''),
    escapeCsv(p.customer_name || ''),
    escapeCsv(p.mobile_number || ''),
    escapeCsv(p.policy_number || ''),
    escapeCsv(p.vehicle_number || ''),
    escapeCsv(p.vehicle || ''),
    escapeCsv(p.chassis_number || ''),
    escapeCsv(p.engine_number || ''),
    escapeCsv(p.hp_bank || 'None'),
    escapeCsv(p.insurance_type || ''),
    escapeCsv(p.insurance_company || ''),
    escapeCsv(p.policy_start_date || ''),
    escapeCsv(p.policy_end_date || ''),
    escapeCsv(p.od_net_premium || 0),
    escapeCsv(p.premium || 0),
    escapeCsv(renewalStatus),
    escapeCsv(p.file || ''),
    escapeCsv(new Date().toISOString())
  ];
  rows.push(row.join(','));
}

const csvContent = rows.join('\r\n');
const csvPath = path.join(__dirname, 'Insurance_Policies_Master.csv');
fs.writeFileSync(csvPath, csvContent, 'utf8');

console.log(`Generated ${csvPath} with ${data.length} records.`);
