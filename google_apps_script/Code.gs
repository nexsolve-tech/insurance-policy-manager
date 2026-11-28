/**
 * Google Apps Script Web App for Insurance Policy Database
 * 
 * Instructions:
 * 1. Open your Google Sheet: https://docs.google.com/spreadsheets/d/1d4T9ns4-3lbv9QXTxUL3QSTgkmdWYs0kxnxBXS61BxQ/edit
 * 2. Click Extensions > Apps Script
 * 3. Replace any existing code with this file
 * 4. Click Deploy > New deployment
 * 5. Select type: "Web app"
 * 6. Configuration:
 *    - Description: "Insurance Policy API"
 *    - Execute as: "Me"
 *    - Who has access: "Anyone"
 * 7. Click Deploy, Authorize access, and copy the Web App URL!
 */

function setupSheetTabs() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // 1. Policies_Master Tab
  var masterSheet = ss.getSheetByName('Policies_Master');
  if (!masterSheet) {
    masterSheet = ss.insertSheet('Policies_Master');
  }
  
  var headers = [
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
  
  masterSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  masterSheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#E8F0FE');
  masterSheet.setFrozenRows(1);
  
  // 2. Renewal_Followups Tab
  var followSheet = ss.getSheetByName('Renewal_Followups');
  if (!followSheet) {
    followSheet = ss.insertSheet('Renewal_Followups');
  }
  
  var followHeaders = [
    'Followup_ID',
    'Policy_Number',
    'Customer_Name',
    'Vehicle_Number',
    'Policy_End_Date',
    'Assigned_Agent',
    'Contact_Status',
    'Notes',
    'Quoted_Premium',
    'Last_Updated'
  ];
  
  followSheet.getRange(1, 1, 1, followHeaders.length).setValues([followHeaders]);
  followSheet.getRange(1, 1, 1, followHeaders.length).setFontWeight('bold').setBackground('#E8F0FE');
  followSheet.setFrozenRows(1);
}

function doPost(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Policies_Master');
    if (!sheet) {
      setupSheetTabs();
      sheet = ss.getSheetByName('Policies_Master');
    }
    
    var data = JSON.parse(e.postData.contents);
    var policies = Array.isArray(data) ? data : [data];
    
    var rows = [];
    var now = new Date().toISOString();
    
    for (var i = 0; i < policies.length; i++) {
      var p = policies[i];
      var id = Utilities.getUuid();
      
      // Calculate renewal status based on policy end date
      var renewalStatus = 'Active';
      if (p.policy_end_date) {
        var endDate = new Date(p.policy_end_date);
        var today = new Date();
        var diffDays = Math.ceil((endDate - today) / (1000 * 60 * 60 * 24));
        if (diffDays < 0) renewalStatus = 'Expired';
        else if (diffDays <= 7) renewalStatus = 'Expiring_7D';
        else if (diffDays <= 15) renewalStatus = 'Expiring_15D';
        else if (diffDays <= 30) renewalStatus = 'Expiring_30D';
        else if (diffDays <= 60) renewalStatus = 'Expiring_60D';
      }
      
      rows.push([
        id,
        p.issue_date || '',
        p.customer_name || '',
        p.mobile_number || '',
        p.policy_number || '',
        p.vehicle_number || '',
        p.vehicle || '',
        p.chassis_number || '',
        p.engine_number || '',
        p.hp_bank || 'None',
        p.insurance_type || '',
        p.insurance_company || '',
        p.policy_start_date || '',
        p.policy_end_date || '',
        p.od_net_premium || 0,
        p.premium || 0,
        renewalStatus,
        p.file || '',
        now
      ]);
    }
    
    if (rows.length > 0) {
      var lastRow = sheet.getLastRow();
      sheet.getRange(lastRow + 1, 1, rows.length, rows[0].length).setValues(rows);
    }
    
    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      insertedCount: rows.length
    })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: err.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Policies_Master');
    if (!sheet) {
      return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
    }
    
    var data = sheet.getDataRange().getValues();
    if (data.length <= 1) {
      return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
    }
    
    var headers = data[0];
    var results = [];
    
    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      var obj = {};
      for (var j = 0; j < headers.length; j++) {
        obj[headers[j]] = row[j];
      }
      results.push(obj);
    }
    
    return ContentService.createTextOutput(JSON.stringify(results)).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ error: err.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}
