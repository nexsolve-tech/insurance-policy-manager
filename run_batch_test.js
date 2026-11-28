const fs = require('fs');
const path = require('path');
const { extractPolicyData } = require('./master_extractor');

const dir = path.join(__dirname, 'debug_extracted');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.txt'));

console.log(`Running extraction on ${files.length} sample text files...\n`);

const results = [];

for (const f of files) {
  const originalPdf = f.replace(/\.txt$/, '');
  const txt = fs.readFileSync(path.join(dir, f), 'utf8');
  const data = extractPolicyData(txt, originalPdf);
  data.file = originalPdf;
  results.push(data);
}

// Write JSON output
fs.writeFileSync(path.join(__dirname, 'extracted_policies.json'), JSON.stringify(results, null, 2), 'utf8');

// Display nicely formatted table
console.log(JSON.stringify(results.map(r => ({
  File: r.file,
  Date: r.issue_date,
  Customer: r.customer_name,
  Mobile: r.mobile_number,
  PolicyNo: r.policy_number,
  VehicleNo: r.vehicle_number,
  Vehicle: r.vehicle,
  Chassis: r.chassis_number,
  Engine: r.engine_number,
  HPBank: r.hp_bank,
  Type: r.insurance_type,
  Company: r.insurance_company,
  StartDate: r.policy_start_date,
  EndDate: r.policy_end_date,
  GrossPrem: r.premium,
  ODNetPrem: r.od_net_premium
})), null, 2));
